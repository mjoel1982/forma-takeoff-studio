// Forma Takeoff Studio — local runner (no npm install needed).
// Serves public/ and the existing AI handler on THIS computer only (127.0.0.1).
//
// Security boundary: the original Sites host injected `oai-authenticated-user-*`
// headers after its own sign-in. Here, identity comes only from the fact that the
// request arrived over loopback with a localhost Host header. Any client-supplied
// oai-* header is stripped first, so it can never be spoofed. Do NOT expose this
// server to a network or the internet; it has no login of its own.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleAI } from '../server/analysis.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = path.join(root, 'public');
const PORT = Number(process.env.PORT) || 5180;
const HOST = '127.0.0.1';
const MAX_BODY = 12_500_000;

// Optional .env.local in the project folder: KEY=value lines. Never served, never logged.
export function loadEnvFile(file) {
  const env = {};
  if (!existsSync(file)) return env;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    if (line.trim().startsWith('#')) continue;
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  return env;
}
const fileEnv = loadEnvFile(path.join(root, '.env.local'));
const env = {
  OPENAI_API_KEY: process.env.OPENAI_API_KEY || fileEnv.OPENAI_API_KEY || '',
  OPENAI_MODEL: process.env.OPENAI_MODEL || fileEnv.OPENAI_MODEL || '',
};

const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon' };
const localHosts = new Set(['localhost', '127.0.0.1', '[::1]']);
const loopback = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

export function isLocalRequest(req) {
  const host = String(req.headers.host || '').toLowerCase().replace(/:\d+$/, '');
  return loopback.has(req.socket.remoteAddress) && localHosts.has(host);
}

// Build a Fetch Request for handleAI with trusted identity set server-side only.
export function toTrustedRequest(req, body) {
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (k.startsWith('oai-authenticated-user')) continue; // never trust the browser
    if (typeof v === 'string') headers.set(k, v);
  }
  headers.set('oai-authenticated-user-id', 'local-owner');
  const url = `http://${req.headers.host}${req.url}`;
  return new Request(url, { method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : body });
}

function send(res, status, body, type = 'text/plain; charset=utf-8', extra = {}) {
  res.writeHead(status, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY', ...extra });
  res.end(body);
}

async function readBody(req) {
  const chunks = []; let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > MAX_BODY) throw Object.assign(new Error('too large'), { code: 413 });
    chunks.push(c);
  }
  return Buffer.concat(chunks);
}

export const server = createServer(async (req, res) => {
  try {
    if (!isLocalRequest(req)) return send(res, 403, 'Forma local server only accepts requests from this computer via http://localhost.');
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/ai/')) {
      let body;
      if (!['GET', 'HEAD'].includes(req.method)) {
        try { body = await readBody(req); }
        catch (e) { return send(res, e.code === 413 ? 413 : 400, JSON.stringify({ error: 'Plan request is too large.' }), 'application/json'); }
      }
      const r = await handleAI(toTrustedRequest(req, body), env);
      return send(res, r.status, Buffer.from(await r.arrayBuffer()), r.headers.get('content-type') || 'application/json', { 'Cache-Control': 'no-store' });
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed');
    let rel;
    try { rel = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname); }
    catch { return send(res, 400, 'Bad request'); }
    const file = path.resolve(publicDir, '.' + rel);
    if (!file.startsWith(publicDir + path.sep)) return send(res, 403, 'Forbidden');
    const info = await stat(file).catch(() => null);
    if (!info?.isFile()) return send(res, 404, 'Not found');
    send(res, 200, req.method === 'HEAD' ? '' : await readFile(file), types[path.extname(file)] || 'application/octet-stream', { 'Cache-Control': 'no-cache' });
  } catch (e) {
    console.error('Request failed:', e?.message);
    if (!res.headersSent) send(res, 500, 'Server error');
  }
});

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  server.listen(PORT, HOST, () => {
    console.log(`Forma Takeoff Studio is running: http://localhost:${PORT}`);
    console.log(env.OPENAI_API_KEY ? 'AI: server key found (value not shown).' : 'AI: no OPENAI_API_KEY set. Manual tools work; AI analysis stays off.');
    console.log('Close this window (or press Ctrl+C) to stop.');
  });
}
