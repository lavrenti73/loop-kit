// F001 (kit example): the health route (docs/specs/health.md). The test runs the Worker's fetch handler on a stub
// database, records the calls (checks/trace/recorder.mjs) and checks them against the sequence diagram F001-S1 (G5).
import test from 'node:test';
import assert from 'node:assert/strict';
import { record, bind, request, conforms } from './trace/recorder.mjs';

const { default: worker } = await import('../src/index.js');

/** A D1 stub whose d1_migrations holds n rows. */
const stubDb = (n) => ({ prepare: (sql) => ({ bind() { return this; }, first: async () => (/d1_migrations/.test(sql) ? { n } : null) }) });

test('F001-R1 F001-R2 F001-S1: GET /api/health says prelive with APP_ENV prelive, and reads the migration count from the bound database', async () => {
  let res;
  const env = bind({ APP_ENV: 'prelive', DB: stubDb(3) }, { DB: 'C2.D1' });
  const log = await record(() => request('C1.Threads', 'C2.Worker', 'GET', '/api/health', async () => {
    res = await worker.fetch(new Request('https://x/api/health'), env);
  }));
  assert.deepEqual(await res.json(), { ok: true, env: 'prelive', migrations: 3 });
  conforms(log, 'F001-S1');
});

test('F001-R1: without APP_ENV the answer says live; a second count is read as it is', async () => {
  const res = await worker.fetch(new Request('https://x/api/health'), { DB: stubDb(7) });
  assert.deepEqual(await res.json(), { ok: true, env: 'live', migrations: 7 });
});

test('F001-R3: a database that fails gives 503 and ok false, and the environment is still named', async () => {
  const broken = [
    { prepare: () => ({ first: async () => { throw new Error('D1_ERROR'); } }) },
    { prepare: () => { throw new Error('no binding'); } },
    { prepare: () => ({ first: async () => null }) },
  ];
  for (const DB of broken) {
    const res = await worker.fetch(new Request('https://x/api/health'), { APP_ENV: 'prelive', DB });
    assert.equal(res.status, 503);
    assert.deepEqual(await res.json(), { ok: false, env: 'prelive', migrations: null });
  }
});

test('F001-R3: a database that never answers gives 503 after 5 seconds, and an empty one is no fault', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let done = false;
  const answer = worker.fetch(new Request('https://x/api/health'), { DB: { prepare: () => ({ first: () => new Promise(() => {}) }) } });
  answer.then(() => { done = true; });
  t.mock.timers.tick(4999);
  await new Promise(setImmediate);
  assert.equal(done, false, 'it still waits before the limit');
  t.mock.timers.tick(1);
  assert.equal((await answer).status, 503);
  const empty = await worker.fetch(new Request('https://x/api/health'), { DB: stubDb(0) });
  assert.equal(empty.status, 200);
  assert.deepEqual(await empty.json(), { ok: true, env: 'live', migrations: 0 });
});

test('F001-R1: any other path or method answers 404', async () => {
  assert.equal((await worker.fetch(new Request('https://x/api/other'), { DB: stubDb(0) })).status, 404);
  assert.equal((await worker.fetch(new Request('https://x/api/health', { method: 'POST' }), { DB: stubDb(0) })).status, 404);
});
