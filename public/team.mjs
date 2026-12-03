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

async function dataUrlToBlob(u) { return (await fetch(u)).blob(); }
async function blobToDataUrl(b) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(b); });
}
const assetUrl = id => '/_blob/' + id;

async function upload(blob) { return (await assets.upload(blob)).id; }

async function pushProject(p) {
  const rec = remote.get(p.id);
  const body = bodyOf(p);
  if (p._team?.hash === body && rec && rec.updatedAt === p._team.at) return false;
  const sheets = { ...(rec?.sheets || {}) };
  for (const s of p.sheets) {
    if (!sheets[s.id] && typeof s.image === 'string' && s.image.startsWith('data:')) sheets[s.id] = await upload(await dataUrlToBlob(s.image));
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
    for (const p of api.projects()) { try { if (await pushProject(p)) n++; } catch (e) { api.status('Team save failed for “' + p.name + '”: ' + (e?.message || e?.code || 'error') + '. It is still saved on this browser.'); } }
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

export async function start(hooks) {
  api = hooks;
  if (!window.claude || typeof window.claude.use !== 'function') return;
  [db, assets, user] = await Promise.all(['db', 'assets', 'user'].map(n => window.claude.use(n).catch(() => null)));
  if (!db) return;
  canWrite = !!assets;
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
    }, err => { if (!done) { done = true; clearTimeout(t); resolve(null); } api.status('Team workspace unavailable (' + (err?.code || 'error') + '). Projects stay on this browser.'); });
  });
  if (first) { api.status('Team workspace connected'); schedule(); }
}
