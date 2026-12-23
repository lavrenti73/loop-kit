// NF-OPS19: the Worker starts in the real runtime (packages/cloudflare/checks/startup.mjs, rules s. 9).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { start, startConfig, workerConfig, NO_FETCH } from './startup.mjs';

/** Runs f with the configuration of a Worker whose source is given. */
async function withSource(source, f) {
  const dir = mkdtempSync(join(tmpdir(), 'startup-src-'));
  try {
    writeFileSync(join(dir, 'index.js'), source);
    return await f({ ...workerConfig(), main: join(dir, 'index.js') });
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

test('NF-OPS19: the Worker of this repository starts in workerd', async () => {
  // start() throws when it does not. What the Worker answers is for the tests of its routes.
  const r = await start(workerConfig(), '/api/health');
  assert.ok(r.status || r.error, JSON.stringify(r));
  assert.doesNotMatch(r.error || '', NO_FETCH, 'the Worker has no fetch handler');
});

test('NF-OPS19: a Worker that starts passes, whether its route answers or reads a table that the empty database lacks', async () => {
  await withSource('export default { fetch() { return new Response("ok", { status: 201 }); } };', async (cfg) => assert.deepEqual(await start(cfg), { status: 201, body: 'ok' }));
  await withSource('export default { async fetch(q, env) { return Response.json(await env.DB.prepare("SELECT value FROM settings").all()); } };',
    async (cfg) => assert.match((await start(cfg)).error, /no such table: settings/));
});

test('NF-OPS19: a Worker without a fetch handler is told apart, as an object and as a class', async () => {
  for (const source of ['export default { scheduled() {} };', 'import { WorkerEntrypoint } from "cloudflare:workers";\nexport default class extends WorkerEntrypoint {}']) {
    await withSource(source, async (cfg) => assert.match((await start(cfg)).error, NO_FETCH, source));
  }
});

test('NF-OPS19: code that Node accepts and workerd refuses fails the check, in two forms', async () => {
  for (const top of ['const id = crypto.randomUUID();', 'const id = 1; setTimeout(() => {}, 1);']) {
    const source = `${top}\nexport default { fetch() { return new Response(String(id)); } };`;
    await import(`data:text/javascript,${encodeURIComponent(source)}`);
    await withSource(source, (cfg) => assert.rejects(start(cfg), /global scope/, top));
  }
});

test('NF-OPS19: a class that the configuration names and the code does not export fails the check', async () => {
  await withSource('export default { fetch() { return new Response("ok"); } };', (cfg) => assert.rejects(start({
    ...cfg, durable_objects: { bindings: [{ name: 'ROOM', class_name: 'Room' }] }, migrations: [{ tag: 'v1', new_sqlite_classes: ['Room'] }],
  }), /Room/));
});

test('NF-OPS19: a raw template and a configuration with bindings that need an account can both be started', () => {
  const text = `{ "name": "{{slug}}", "main": "src/index.js", // comment
    "d1_databases": [{ "binding": "DB", "database_name": "{{liveDatabase}}", "database_id": "{{liveDatabaseId}}", "remote": true }],
    "ai": { "binding": "AI" }, "assets": { "directory": "no-such-folder" }, "previews": { "vars": {} } }`;
  const cfg = startConfig(text, { root: '/r', config: { app: { slug: 'fieldnotes' }, cloudflare: { liveDatabase: 'live' } } });
  assert.deepEqual(cfg, { name: 'fieldnotes', main: '/r/src/index.js', d1_databases: [{ binding: 'DB', database_name: 'live', database_id: 'stand-in' }] });
});
