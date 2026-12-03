// Forma Takeoff Studio — team website (Cloudflare Workers).
// Serves the app from ../public, adds a team passcode login, keeps the team's
// projects in D1 (one row per project) and plan images / project data in R2,
// and runs AI analysis with the OPENAI_API_KEY secret.
//
// Secrets (set with `wrangler secret put`): TEAM_PASSCODE, SESSION_SECRET,
// and optionally OPENAI_API_KEY. Bindings: ASSETS, DB (D1), FILES (R2).
import { handleAI } from '../server/analysis.mjs';

const COOKIE = 'forma_session';
const SESSION_DAYS = 30;
const MAX_FILE = 25 * 1024 * 1024;
const MAX_RECORD = 256 * 1024;
const enc = new TextEncoder();

const json = (v, status = 200, headers = {}) => new Response(JSON.stringify(v), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers } });
const b64url = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = s => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
const toB64url = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function hmac(secret, data) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(await crypto.subtle.sign('HMAC', key, enc.encode(data)));
}
function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0;
}
async function sha(s) { return b64url(await crypto.subtle.digest('SHA-256', enc.encode(s))); }

async function makeSession(env, name) {
  const exp = Date.now() + SESSION_DAYS * 864e5;
  const body = toB64url(name) + '.' + exp;
  return body + '.' + await hmac(env.SESSION_SECRET, body);
}
async function readSession(request, env) {
  const m = (request.headers.get('Cookie') || '').match(new RegExp('(?:^|;\\s*)' + COOKIE + '=([^;]+)'));
  if (!m || !env.SESSION_SECRET) return null;
  const [n, exp, sig] = m[1].split('.');
  if (!n || !exp || !sig || Number(exp) < Date.now()) return null;
  if (!safeEqual(sig, await hmac(env.SESSION_SECRET, n + '.' + exp))) return null;
  try { return fromB64url(n); } catch { return null; }
}
const cookie = (value, maxAge) => `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;

function cleanName(v) { return typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 40) : ''; }

async function login(request, env) {
  if (!env.TEAM_PASSCODE || !env.SESSION_SECRET) return json({ error: 'The team passcode is not set up on the server yet.' }, 503);
  let b; try { b = await request.json(); } catch { return json({ error: 'Invalid request.' }, 400); }
  const name = cleanName(b?.name);
  if (!name) return json({ error: 'Type your name.' }, 400);
  await new Promise(r => setTimeout(r, 400)); // slow down guessing
  if (!safeEqual(await sha(String(b?.passcode || '')), await sha(env.TEAM_PASSCODE))) return json({ error: 'That passcode is not right.' }, 401);
  return json({ name }, 200, { 'Set-Cookie': cookie(await makeSession(env, name), SESSION_DAYS * 86400) });
}

async function version(env) {
  const r = await env.DB.prepare('SELECT value FROM meta WHERE key = ?').bind('version').first();
  return r ? Number(r.value) : 0;
}
async function bump(env) {
  await env.DB.prepare("INSERT INTO meta (key, value) VALUES ('version', 1) ON CONFLICT(key) DO UPDATE SET value = value + 1").run();
}

async function team(request, env, url, name) {
  const parts = url.pathname.split('/').filter(Boolean); // api team <kind> <id>
  const kind = parts[2], id = parts[3];
  const idOK = typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id);
  if (kind === 'projects' && !id && request.method === 'GET') {
    const v = await version(env);
    if (url.searchParams.get('since') === String(v)) return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store', 'X-Version': String(v) } });
    const { results } = await env.DB.prepare('SELECT id, data FROM projects').all();
    return json({ version: v, projects: results.map(r => ({ id: r.id, data: JSON.parse(r.data) })) });
  }
  if (kind === 'projects' && idOK && request.method === 'PUT') {
    const text = await request.text();
    if (text.length > MAX_RECORD) return json({ error: 'Project record too large.' }, 413);
    let rec; try { rec = JSON.parse(text); } catch { return json({ error: 'Invalid project record.' }, 400); }
    if (!rec || typeof rec !== 'object' || typeof rec.json !== 'string') return json({ error: 'Invalid project record.' }, 400);
    rec.updatedBy = name; rec.createdBy = cleanName(rec.createdBy) || name;
    await env.DB.prepare('INSERT INTO projects (id, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at').bind(id, JSON.stringify(rec), Date.now()).run();
    await bump(env);
    return json({ ok: true });
  }
  if (kind === 'projects' && idOK && request.method === 'DELETE') {
    await env.DB.prepare('DELETE FROM projects WHERE id = ?').bind(id).run();
    await bump(env);
    return json({ ok: true });
  }
  if (kind === 'files' && !id && request.method === 'POST') {
    const len = Number(request.headers.get('Content-Length') || 0);
    if (len > MAX_FILE) return json({ error: 'File too large.' }, 413);
    const type = (request.headers.get('Content-Type') || 'application/octet-stream').split(';')[0];
    if (!/^(image\/(jpeg|png)|application\/json)$/.test(type)) return json({ error: 'File type not allowed.' }, 415);
    const body = await request.arrayBuffer();
    if (body.byteLength > MAX_FILE) return json({ error: 'File too large.' }, 413);
    const fid = crypto.randomUUID().replace(/-/g, '');
    await env.FILES.put('files/' + fid, body, { httpMetadata: { contentType: type }, customMetadata: { by: name } });
    return json({ id: fid });
  }
  if (kind === 'files' && idOK && request.method === 'GET') {
    const obj = await env.FILES.get('files/' + id);
    if (!obj) return new Response('Not found', { status: 404 });
    return new Response(obj.body, { headers: { 'Content-Type': obj.httpMetadata?.contentType || 'application/octet-stream', 'Cache-Control': 'private, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' } });
  }
  if (kind === 'files' && idOK && request.method === 'DELETE') {
    await env.FILES.delete('files/' + id);
    return json({ ok: true });
  }
  return json({ error: 'Not found.' }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const p = url.pathname;
    if (p === '/api/login' && request.method === 'POST') return login(request, env);
    if (p === '/api/logout' && request.method === 'POST') return json({ ok: true }, 200, { 'Set-Cookie': cookie('', 0) });
    if (p.startsWith('/api/')) {
      const name = await readSession(request, env);
      if (!name) return json({ error: 'Sign in with the team passcode.' }, 401);
      if (request.method !== 'GET' && request.method !== 'HEAD' && request.headers.get('Origin') && request.headers.get('Origin') !== url.origin) return json({ error: 'Request origin was not accepted.' }, 403);
      if (p === '/api/me') return json({ name });
      if (p.startsWith('/api/team/')) return team(request, env, url, name);
      if (p.startsWith('/api/ai/')) {
        const h = new Headers(request.headers); h.set('oai-authenticated-user-id', name);
        return handleAI(new Request(request, { headers: h }), env);
      }
      return json({ error: 'Not found.' }, 404);
    }
    return env.ASSETS.fetch(request);
  },
};
