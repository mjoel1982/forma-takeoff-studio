// Team workspace: when Forma runs as a shared Claude link, every project is kept
// in the link's shared database so the whole team sees and edits the same list.
// Plan images and the project data are stored as uploaded files; the database
// keeps one small record per project pointing at them.
// On the local server (start-forma.cmd) window.claude does not exist and this
// module does nothing: projects stay in this browser only, as before.

const COLLECTION = 'projects';
const SYNC_DELAY = 2500;
let db = null, assets = null, user = null, me = null, api = null;
let timer = null, syncing = false, again = false, started = false, canWrite = false, warned = false;
const remote = new Map();   // project id -> latest database record
const pending = new Map();  // project id -> downloaded project waiting to be applied
const deleted = new Set();  // ids this view deleted (ignore stale snapshots)
const names = new Map();    // user id -> display name

const strip = p => { const { _team, ...rest } = p; return rest; };
const bodyOf = p => JSON.stringify({ ...strip(p), sheets: p.sheets.map(({ image, ...s }) => s) });

// Decoded in place: the shared link's page may not fetch data: URLs.
function dataUrlToBlob(u) {
  const i = u.indexOf(','), head = u.slice(5, i), type = head.split(';')[0] || 'application/octet-stream';
  const raw = head.includes(';base64') ? atob(u.slice(i + 1)) : decodeURIComponent(u.slice(i + 1));
  const bytes = new Uint8Array(raw.length); for (let k = 0; k < raw.length; k++) bytes[k] = raw.charCodeAt(k);
  return new Blob([bytes], { type });
}
// Shows the team connection state on screen so problems are visible.
function badge(text, ok) {
  let el = document.getElementById('teamState');
  if (!el) { el = document.createElement('div'); el.id = 'teamState'; el.style.cssText = 'margin-top:10px;font-size:12px;line-height:1.35;padding:6px 8px;border-radius:6px'; document.querySelector('.rail-foot')?.appendChild(el); }
  el.textContent = text; el.style.background = ok ? '#d9f2a6' : '#f6d7c3'; el.style.color = '#1d2b22';
}
async function blobToDataUrl(b) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(b); });
}
let assetUrl = id => '/_blob/' + id;

async function upload(blob) { return (await assets.upload(blob)).id; }

async function pushProject(p) {
  const rec = remote.get(p.id);
  const body = bodyOf(p);
  if (p._team?.hash === body && rec && rec.updatedAt === p._team.at) return false;
  const sheets = { ...(rec?.sheets || {}) };
  for (const s of p.sheets) {
    if (!sheets[s.id] && typeof s.image === 'string' && s.image.startsWith('data:')) sheets[s.id] = await upload(dataUrlToBlob(s.image));
  }
  for (const id of Object.keys(sheets)) if (!p.sheets.some(s => s.id === id)) delete sheets[id];
  const json = await upload(new Blob([body], { type: 'application/json' }));
  const at = Date.now();
  const record = { name: String(p.name || 'Untitled').slice(0, 250), json, sheets, updatedAt: at, updatedBy: me, createdBy: rec?.createdBy || me, sheetCount: p.sheets.length, itemCount: (p.items || []).length };
  await db.collection(COLLECTION).doc(p.id).set(record);
  remote.set(p.id, record);
  p._team = { hash: body, at, by: me, createdBy: record.createdBy };
  if (rec?.json && rec.json !== json) assets.delete(rec.json).catch(() => {});
  return true;
}

async function pullProject(id, rec) {
  const body = await (await fetch(assetUrl(rec.json))).json();
  const sheets = [];
  for (const s of body.sheets || []) {
    const aid = rec.sheets?.[s.id];
    const image = aid ? await blobToDataUrl(await (await fetch(assetUrl(aid))).blob()) : '';
    sheets.push({ ...s, image });
  }
  const p = { ...body, id, sheets };
  p._team = { hash: bodyOf(p), at: rec.updatedAt, by: rec.updatedBy, createdBy: rec.createdBy };
  return p;
}

async function syncNow() {
  if (!started) return;
  if (!canWrite) { if (!warned) { warned = true; api.status('You can see the team’s projects, but your changes stay on this browser. Ask the owner for “can interact” access to save for the team.'); } return; }
  if (syncing) { again = true; return; }
  syncing = true;
  try {
    let n = 0;
    let failed = '';
    for (const p of api.projects()) { try { if (await pushProject(p)) n++; } catch (e) { failed = (e?.code || '') + ' ' + (e?.message || String(e)); api.status('Team save failed for “' + p.name + '”: ' + failed + '. It is still saved on this browser.'); } }
    badge(failed ? 'Team: save failed (' + failed.trim().slice(0, 80) + ')' : 'Team workspace: connected', !failed);
    for (const [id] of remote) {
      if (!api.projects().some(p => p.id === id) && !pending.has(id) && deleted.has(id)) { await db.collection(COLLECTION).doc(id).delete().catch(() => {}); remote.delete(id); }
    }
    if (n) api.status('Saved for the team • ' + new Date().toLocaleTimeString());
  } finally { syncing = false; if (again) { again = false; schedule(); } }
}

function schedule() { if (!started) return; clearTimeout(timer); timer = setTimeout(syncNow, SYNC_DELAY); }

// Apply downloaded projects. The project open on screen is only replaced when the
// person is on the projects list, so their work is never swapped mid-edit.
export function applyPending() {
  if (!pending.size) return false;
  const list = api.projects();
  let changed = false;
  for (const [id, p] of pending) {
    if (api.isOpen(id)) continue;
    const k = list.findIndex(x => x.id === id);
    if (k >= 0) list[k] = p; else list.push(p);
    pending.delete(id); changed = true;
  }
  if (changed) api.persist();
  return changed;
}

async function onRecords(docs) {
  const seen = new Set();
  for (const d of docs) {
    const rec = d.data(); if (!rec?.json) continue;
    seen.add(d.id);
    const old = remote.get(d.id);
    remote.set(d.id, rec);
    if (deleted.has(d.id)) continue;
    const local = api.projects().find(p => p.id === d.id);
    if (local?._team?.at >= rec.updatedAt) continue;
    if (old && old.updatedAt === rec.updatedAt && local) continue;
    try { pending.set(d.id, await pullProject(d.id, rec)); }
    catch { api.status('Could not download “' + rec.name + '” from the team. Try reloading.'); }
  }
  // Projects someone else deleted disappear here too, unless they were never shared.
  const list = api.projects();
  for (let k = list.length - 1; k >= 0; k--) {
    const p = list[k];
    if (p._team?.at && !seen.has(p.id) && !api.isOpen(p.id)) { list.splice(k, 1); api.persist(); }
  }
  for (const r of docs) { const v = r.data(); for (const u of [v?.updatedBy, v?.createdBy]) if (u && !names.has(u)) names.set(u, ''); }
  await loadNames();
  applyPending();
  api.refresh();
}

async function loadNames() {
  if (!user) return;
  const ids = [...names.keys()].filter(id => !names.get(id));
  if (!ids.length) return;
  try { const ps = await user.profiles(ids); for (const id of ids) names.set(id, ps?.[id]?.name || ''); } catch {}
}

export function who(p) {
  const t = p?._team; if (!t) return '';
  const name = id => id === me ? 'you' : (names.get(id) || 'a teammate');
  const when = t.at ? new Date(t.at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
  return `Started by ${name(t.createdBy || t.by)} · last saved by ${name(t.by)}${when ? ' · ' + when : ''}`;
}

export function active() { return started; }
export function queue() { schedule(); }
export function remove(id) { if (started) { deleted.add(id); schedule(); } }

// --- Team website mode (Cloudflare): same calls, answered by the site's own API. ---
async function webCall(method, path, body, type) {
  const r = await fetch(path, { method, body, headers: body ? { 'Content-Type': type || 'application/json' } : {}, credentials: 'same-origin' });
  if (r.status === 401) { showLogin(); throw Object.assign(new Error('Signed out'), { code: 'signed_out' }); }
  if (!r.ok && r.status !== 204) { let m = ''; try { m = (await r.json()).error } catch {} throw Object.assign(new Error(m || 'Server error ' + r.status), { code: 'http_' + r.status }); }
  return r;
}
function webAdapters(name) {
  const db = { collection: () => ({
    doc: id => ({
      set: rec => webCall('PUT', '/api/team/projects/' + encodeURIComponent(id), JSON.stringify(rec)),
      delete: () => webCall('DELETE', '/api/team/projects/' + encodeURIComponent(id)),
    }),
    onSnapshot(cb, onErr) {
      let ver = '', stopped = false, failures = 0;
      const tick = async () => {
        if (stopped) return;
        try {
          const r = await webCall('GET', '/api/team/projects' + (ver ? '?since=' + ver : ''));
          failures = 0;
          if (r.status !== 204) { const d = await r.json(); ver = String(d.version); await cb({ docs: d.projects.map(x => ({ id: x.id, data: () => x.data })) }); }
        } catch (e) { if (e.code === 'signed_out') { stopped = true; return; } if (++failures === 3) onErr?.(e); }
        setTimeout(tick, document.hidden ? 20000 : 5000);
      };
      tick();
      return () => { stopped = true; };
    },
  }) };
  const assets = {
    upload: async blob => ({ id: (await (await webCall('POST', '/api/team/files', blob, blob.type || 'application/octet-stream')).json()).id }),
    delete: id => webCall('DELETE', '/api/team/files/' + encodeURIComponent(id)),
  };
  const user = { id: async () => name, profiles: async ids => Object.fromEntries(ids.map(i => [i, { name: i }])) };
  return { db, assets, user };
}
function showLogin() {
  if (document.getElementById('teamLogin')) return;
  const wrap = document.createElement('div');
  wrap.id = 'teamLogin';
  wrap.style.cssText = 'position:fixed;inset:0;z-index:9999;display:grid;place-items:center;background:rgba(18,40,32,.72);padding:16px';
  wrap.innerHTML = '<form style="background:#fff;color:#1d2b22;border-radius:12px;padding:24px;width:min(360px,100%);display:grid;gap:12px;font:15px system-ui,sans-serif"><h2 style="margin:0;font-size:20px">Forma Takeoff Studio</h2><p style="margin:0;color:#556">Sign in with your name and the team passcode.</p><label style="display:grid;gap:4px">Your name<input name="name" required maxlength="40" autocomplete="name" style="padding:10px;border:1px solid #bbb;border-radius:8px;font:inherit"></label><label style="display:grid;gap:4px">Team passcode<input name="passcode" type="password" required autocomplete="current-password" style="padding:10px;border:1px solid #bbb;border-radius:8px;font:inherit"></label><p class="err" style="margin:0;color:#a33;min-height:1em"></p><button style="padding:11px;border:0;border-radius:8px;background:#244d3a;color:#fff;font:600 15px system-ui">Sign in</button></form>';
  document.body.appendChild(wrap);
  const f = wrap.querySelector('form');
  try { f.name.value = localStorage.getItem('forma-team-name') || ''; } catch {}
  f.onsubmit = async e => {
    e.preventDefault();
    const err = f.querySelector('.err'); err.textContent = '';
    const r = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: f.name.value, passcode: f.passcode.value }) }).catch(() => null);
    if (r?.ok) { try { localStorage.setItem('forma-team-name', f.name.value.trim()); } catch {} location.reload(); return; }
    try { err.textContent = (await r.json()).error; } catch { err.textContent = 'Could not reach the server. Try again.'; }
  };
}

export async function start(hooks) {
  api = hooks;
  if (!window.claude || typeof window.claude.use !== 'function') {
    let r = null;
    try { r = await fetch('/api/me', { credentials: 'same-origin', cache: 'no-store' }); } catch { return; }
    if (r.status === 401) { showLogin(); badge('Team workspace: sign in to see the team’s projects.', false); return; }
    if (!r.ok || !(r.headers.get('content-type') || '').includes('application/json')) return; // local server: browser only
    const name = (await r.json()).name;
    ({ db, assets, user } = webAdapters(name));
    assetUrl = id => '/api/team/files/' + id;
  } else {
    [db, assets, user] = await Promise.all(['db', 'assets', 'user'].map(n => window.claude.use(n).catch(() => null)));
  }
  if (!db) { badge('Team workspace: not available here. Sign in to Claude and open the shared link.', false); return; }
  canWrite = !!assets;
  if (!canWrite) badge('Team workspace: view only. Ask the owner for access that lets you use the page.', false);
  me = user ? await user.id().catch(() => null) : null;
  started = true;
  api.status('Connecting to the team workspace…');
  // Load what the team already has first, then upload anything only this browser has.
  const first = await new Promise(resolve => {
    let done = false;
    const t = setTimeout(() => { if (!done) { done = true; resolve(null); } }, 10000);
    db.collection(COLLECTION).onSnapshot(async snap => {
      await onRecords(snap.docs);
      if (!done) { done = true; clearTimeout(t); resolve(true); }
    }, err => { if (!done) { done = true; clearTimeout(t); resolve(null); } badge('Team: could not load (' + (err?.code || 'error') + ')', false); api.status('Team workspace unavailable (' + (err?.code || 'error') + '). Projects stay on this browser.'); });
  });
  if (first) { api.status('Team workspace connected'); if (canWrite) badge('Team workspace: connected', true); schedule(); }
  else badge('Team: no answer from the team storage. Reload the page.', false);
}
