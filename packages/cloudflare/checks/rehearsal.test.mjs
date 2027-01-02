// The rehearsal of going back and restoring (packages/cloudflare/recovery.md s. 7, NF-OPS43). A made-up platform in memory runs
// the very code that the command prints: versions and deployments of a Worker, and a database (SQLite) with a history.
// It follows Cloudflare's API description of 2026-12-30. It is not Cloudflare, and nothing here reaches the network.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { answer, compare, current, GAP, GROUPS, passed, report, ROWS, start, STEPS, stop, waitFor } from './rehearsal.mjs';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const LIVE_ID = '99999999-9999-4999-8999-999999999999';
const CFG = { name: 'hut', d1_databases: [{ database_name: 'hut-live', database_id: LIVE_ID }] };
const ALLOW = { requireJurisdiction: 'eu', previews: { d1_databases: [{ database_name: 'hut-prelive', database_id: 'pre' }] } };
const copy = (x) => JSON.parse(JSON.stringify(x));

/** The made-up platform. `faults` changes one behaviour; `calls` lists what was asked. */
function platform(clock, faults = {}) {
  const workers = { hut: { versions: [], deployments: [] } }, dbs = { [LIVE_ID]: { name: 'hut-live', log: [] } }, calls = [];
  let n = 0;
  const uuid = () => `${String(++n).padStart(8, '0')}-0000-4000-8000-000000000000`;
  // The history of a database is the list of its writes. A restore is one more entry that points back.
  const at = (log, i) => { const db = new DatabaseSync(':memory:'); db.exec('PRAGMA foreign_keys = ON'); let from = i; const run = []; while (from > 0) { const e = log[from - 1]; if (e.to !== undefined) from = e.to; else { run.unshift(e.batch); from--; } } for (const b of run) exec(db, b); return db; };
  const exec = (db, batch) => batch.map(({ sql, params = [] }) => { const q = db.prepare(sql); return { success: true, results: /^SELECT/.test(sql) ? q.all() : (q.run(...params), []) }; });
  const routes = [
    ['GET', /^\/workers\/scripts$/, () => Object.keys(workers).map((id) => ({ id }))],
    ['PUT', /^\/workers\/scripts\/([^/]+)$/, async ([w], { body }) => {
      assert.equal(JSON.parse(await body.get('metadata').text()).main_module, 'w.js'); assert.match(await body.get('w.js').text(), /export default/);
      const id = uuid(); (workers[w] ??= { versions: [], deployments: [] }).versions.unshift(id);
      workers[w].deployments.unshift({ id: uuid(), created_on: new Date(clock.now += 1000).toISOString(), versions: [{ version_id: id, percentage: 100 }] }); return {};
    }],
    ['DELETE', /^\/workers\/scripts\/([^/]+)$/, ([w]) => { delete workers[w]; return null; }],
    ['GET', /^\/workers\/scripts\/([^/]+)\/deployments$/, ([w]) => ({ deployments: workers[w].deployments })],
    ['GET', /^\/workers\/scripts\/([^/]+)\/versions$/, ([w]) => ({ items: workers[w].versions.map((id) => ({ id })) })],
    ['POST', /^\/workers\/scripts\/([^/]+)\/deployments$/, ([w], { body }) => { const d = { id: uuid(), created_on: new Date(clock.now += 1000).toISOString(), versions: body.versions }; if (!faults.backDoesNothing) workers[w].deployments.unshift(d); return d; }],
    ['GET', /^\/d1\/database$/, (_, { query }) => Object.entries(dbs).filter(([, d]) => d.name.includes(query.name)).map(([id, d]) => ({ uuid: id, name: d.name }))],
    ['POST', /^\/d1\/database$/, (_, { body }) => { assert.equal(body.jurisdiction, 'eu'); const id = faults.givesLive ? LIVE_ID : uuid(); dbs[id] = { name: body.name, log: [] }; return { uuid: id, name: body.name }; }],
    ['DELETE', /^\/d1\/database\/([^/]+)$/, ([d]) => { if (!faults.databaseStays) delete dbs[d]; return null; }],
    ['POST', /^\/d1\/database\/([^/]+)\/query$/, ([d], { body }) => {
      const { log } = dbs[d], db = at(log, log.length), out = exec(db, body.batch);
      if (body.batch.some((q) => !/^SELECT/.test(q.sql))) log.push({ t: clock.now, batch: copy(body.batch) });
      return out;
    }],
    ['GET', /^\/d1\/database\/([^/]+)\/time_travel\/bookmark$/, ([d]) => ({ bookmark: `b-${dbs[d].log.length}` })],
    ['POST', /^\/d1\/database\/([^/]+)\/time_travel\/restore$/, ([d], { query }) => {
      const { log } = dbs[d], before = log.length;
      const to = query.bookmark ? Number(query.bookmark.slice(2)) : log.filter((e) => e.t <= Date.parse(query.timestamp)).length;
      if (!faults.restoreDoesNothing) log.push({ t: clock.now, to });
      const spoil = query.timestamp ? faults.afterRestore : faults.afterUndo;
      if (spoil) log.push({ t: clock.now, batch: [{ sql: spoil }] });
      return { bookmark: `b-${to}`, previous_bookmark: `b-${before}` };
    }],
  ];
  const request = async ({ method, path, body, query }) => {
    clock.now += 500; calls.push(`${method} ${path}`);
    const p = path.replace('/accounts/acc', '');
    for (const [m, re, f] of routes) if (m === method && re.test(p)) return { success: true, result: copy((await f(re.exec(p).slice(1), { body, query })) ?? null) };
    throw new Error(`no such call: ${method} ${path}`);
  };
  /** Runs the text that the command prints, as the connector would. */
  return { calls, workers, dbs, run: async (code) => copy(await vm.runInNewContext(`(${code})()`, { cloudflare: { request }, accountId: 'acc', FormData, Blob })) };
}

/** Carries a rehearsal to its end, or to the first wrong answer. */
async function rehearse(faults, until = null) {
  const clock = { now: Date.parse('2026-01-05T10:00:00Z') }, p = platform(clock, faults), s = start(CFG, ALLOW, clock.now);
  for (;;) {
    const st = current(s);
    if (!st || st.id === until) return { s, p, clock, errors: [] };
    clock.now += waitFor(s, clock.now) * 1000 + 10_000; // the thread's own work
    const errors = answer(s, await p.run(st.call(s)), clock.now);
    if (errors.length) return { s, p, clock, errors };
  }
}

test('NF-OPS43: the whole rehearsal passes on a platform that restores, and deletes only what it made', async () => {
  const { s, p } = await rehearse();
  assert.ok(passed(s)); assert.equal(s.name, 'hut-rehearsal');
  assert.deepEqual([Object.keys(p.workers), Object.keys(p.dbs)], [['hut'], [LIVE_ID]], 'live is there, the copy is gone');
  for (const c of p.calls.filter((x) => !x.startsWith('GET'))) assert.ok(c.includes('hut-rehearsal') || c === 'POST /accounts/acc/d1/database' || c.includes(s.data.db), `a write to something else: ${c}`);
  const r = report(s);
  assert.match(r, /\*\*Passed\.\*\*/); assert.doesNotMatch(r, /not reached/); assert.match(r, /Last tried: 2026-01-05/);
});

test('NF-OPS43: the clock measures from one answer to another', async () => {
  const { s } = await rehearse();
  s.done.faulty = 1_000; s.done['back-read'] = 126_000;
  assert.match(report(s), /read back \| 2 min 5 s \|/);
});

test('NF-OPS43: each way in which going back or a restore can go wrong is noticed at its step', async () => {
  const cases = [
    ['back-read', { backDoesNothing: true }, /not the good version/],
    ['restore-read', { restoreDoesNothing: true }, /rows 1 is missing/],
    ['restore-read', { afterRestore: 'DELETE FROM rehearsal_rows WHERE id = 24' }, /^rows 24 is missing\nthe moment came from this machine's clock/],
    ['restore-read', { afterRestore: 'UPDATE rehearsal_rows SET amount = amount + 1 WHERE id = 7' }, /^rows 7 differs/],
    ['restore-read', { afterRestore: "UPDATE rehearsal_groups SET name = 'Lodz' WHERE id = 3" }, /^groups 3 differs/],
    ['undo-read', { afterUndo: 'DELETE FROM rehearsal_rows WHERE id = 102' }, /^rows 102 is missing$/],
    ['database', { givesLive: true }, /belongs to live or prelive/],
    ['clean', { databaseStays: true }, /the database .* exists/],
  ];
  for (const [step, faults, message] of cases) {
    const { s, errors } = await rehearse(faults);
    assert.equal(current(s)?.id, step, JSON.stringify(faults)); assert.match(errors.join('\n'), message);
    assert.equal(passed(s), false); assert.doesNotMatch(report(s), /Last tried/);
  }
});

test('NF-OPS43: the comparison names a row that is missing, changed, added or given twice', () => {
  const good = { groups: GROUPS, rows: ROWS };
  assert.deepEqual(compare(good, copy(good)), []);
  assert.deepEqual(compare(good, { groups: GROUPS, rows: [...ROWS].reverse() }), [], 'the order does not matter');
  assert.deepEqual(compare(good, { ...good, rows: ROWS.slice(1) }), ['rows 1 is missing']);
  assert.deepEqual(compare(good, { ...good, rows: [...ROWS, { ...ROWS[0], id: 25 }] }), ['rows 25 should not be there']);
  assert.deepEqual(compare(good, { ...good, rows: [...ROWS, ROWS[0]] }), ['rows: an id comes twice']);
  assert.equal(compare(good, { ...good, rows: ROWS.map((r) => (r.id === 3 ? { ...r, amount: String(r.amount) } : r)) }).length, 1, 'text is not a number');
  assert.equal(compare(good, { ...good, rows: ROWS.map((r) => (r.id === 3 ? { ...r, more: null } : r)) }).length, 1, 'a column more');
  assert.equal(compare(good, {}).length, 2);
});

test('NF-OPS43: the damage waits until the moment to restore to is clear', async () => {
  const { s, clock } = await rehearse({}, 'damage');
  assert.equal(waitFor(s, clock.now), GAP);
  assert.match(answer(s, {}, clock.now)[0], /too early/);
  assert.equal(waitFor(s, clock.now + GAP * 1000), 0);
  assert.ok(Date.parse(s.data.moment) > s.done.rows && Date.parse(s.data.moment) < s.done.rows + GAP * 1000);
});

test('NF-OPS43: giving up deletes what was made, and nothing when the name was taken', async () => {
  const { s, p } = await rehearse({ restoreDoesNothing: true });
  assert.ok(stop(s, 'the restore did nothing')); assert.equal(stop(s, 'again'), false);
  assert.equal(current(s).id, 'clean');
  assert.deepEqual(answer(s, await p.run(current(s).call(s)), Date.now()), []);
  assert.deepEqual([Object.keys(p.workers), Object.keys(p.dbs)], [['hut'], [LIVE_ID]]);
  assert.equal(passed(s), false); assert.match(report(s), /NOT passed\. Stopped at "Compare every row with its old state": the restore did nothing/);
  const other = start(CFG, ALLOW, 0);
  assert.deepEqual(answer(other, { workers: ['hut-rehearsal'], databases: [] }, 1), ['the Worker hut-rehearsal exists']);
  assert.ok(stop(other, 'the name is taken')); assert.equal(current(other), null, 'a Worker of somebody else is not deleted');
});

test('NF-OPS43: an unfilled or taken name starts nothing; an answer that is no object is wrong at every step', () => {
  assert.throws(() => start({ name: `{{${'slug'}}}` }, ALLOW, 0), /Fill the template first/);
  assert.throws(() => start({ ...CFG, d1_databases: [{ database_name: 'hut-rehearsal' }] }, ALLOW, 0), /already has a database/);
  for (const a of [null, [], 'x', {}, { error: 'refused' }]) for (let i = 0; i < STEPS.length; i++) {
    const s = { ...start(CFG, ALLOW, 0), step: i, done: { rows: 0 }, data: { good: 'g', bad: 'b', old: { groups: [], rows: [] } } };
    assert.ok(answer(s, a, 1e9).length, `${STEPS[i].id}: ${JSON.stringify(a)}`); assert.equal(s.step, i);
  }
});

test('NF-OPS43: the command leads through the steps, keeps its state in dist and reaches no network', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'rehearsal-')); t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const d of ['scripts', 'packages', 'prelive']) cpSync(join(ROOT, d), join(dir, d), { recursive: true });
  writeFileSync(join(dir, 'wrangler.jsonc'), JSON.stringify(CFG));
  const run = (...args) => spawnSync(process.execPath, [join(dir, 'packages/cloudflare/scripts/rehearsal.mjs'), ...args], { cwd: dir, encoding: 'utf8' });
  assert.equal(run().status, 0); assert.equal(existsSync(join(dir, 'dist')), false, 'looking starts nothing');
  assert.equal(run('--answer', 'x').status, 1); assert.equal(run('--answer').status, 2); assert.equal(run('--start', 'x').status, 2); assert.equal(run('--delete').status, 2);
  assert.match(run('--start').stdout, /Step 1 of 15/); assert.equal(run('--start').status, 1, 'a second one would leave the first behind');
  const p = platform({ now: Date.now() }), give = async () => {
    const out = run().stdout; writeFileSync(join(dir, 'a.json'), JSON.stringify(await p.run(out.slice(out.indexOf('async () =>'))))); return run('--answer', 'a.json');
  };
  assert.match((await give()).stdout, /Step 2 of 15/);
  writeFileSync(join(dir, 'bad.json'), '{'); assert.equal(run('--answer', 'bad.json').status, 2);
  writeFileSync(join(dir, 'bad.json'), '{}'); assert.equal(run('--answer', 'bad.json').status, 1);
  assert.match((await give()).stdout, /Step 3 of 15/);
  assert.equal(run('--stop', 'enough').status, 0);
  const end = await give(); assert.equal(end.status, 1, 'stopped is not passed'); assert.match(end.stdout, /NOT passed/);
  assert.match(readFileSync(join(dir, 'dist/rehearsal/report.md'), 'utf8'), /enough/);
  assert.deepEqual(Object.keys(p.dbs), [LIVE_ID]);
  assert.equal(run('--start').status, 0);
  for (const f of ['checks/rehearsal.mjs', 'scripts/rehearsal.mjs']) assert.doesNotMatch(readFileSync(join(ROOT, 'packages/cloudflare', f), 'utf8'), /\bfetch\(["'`]|node:(http|https|net|tls|child_process)/);
});
