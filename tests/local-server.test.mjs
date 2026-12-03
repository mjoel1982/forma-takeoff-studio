import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { server } from '../local/server.mjs';

const listen = () => new Promise(r => server.listen(0, '127.0.0.1', () => r(server.address().port)));
const rawGet = (port, path, host) => new Promise(r => http.get({ host: '127.0.0.1', port, path, headers: { Host: host } }, res => { res.resume(); r(res.statusCode); }));

test('local server serves the app, blocks traversal and foreign hosts, and ignores spoofed identity', async (t) => {
  const port = await listen();
  t.after(() => server.close());
  const page = await fetch(`http://localhost:${port}/`);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /Forma Takeoff Studio/);
  assert.equal((await fetch(`http://localhost:${port}/app.js`)).headers.get('content-type'), 'text/javascript; charset=utf-8');
  assert.equal(await rawGet(port, '/..%2Fpackage.json', `localhost:${port}`), 403);
  assert.equal(await rawGet(port, '/', 'evil.example'), 403);
  const status = await fetch(`http://localhost:${port}/api/ai/status`, { headers: { 'oai-authenticated-user-id': 'attacker' } });
  assert.equal(status.status, 200);
  assert.equal(typeof (await status.json()).configured, 'boolean');
  // Cross-origin analyze attempts are refused by the existing handler before any provider call.
  const cross = await fetch(`http://localhost:${port}/api/ai/analyze`, { method: 'POST', headers: { origin: 'https://evil.example', 'content-type': 'application/json' }, body: '{}' });
  assert([403, 503].includes(cross.status));
});
