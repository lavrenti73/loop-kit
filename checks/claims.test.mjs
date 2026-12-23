// NF-OPS13 NF-OPS14: claims for team work (rules s. 19, docs/team-work.md). The first part tests the decisions on plain
// data; the second part runs the tool against a real Git remote, with several clones that write at the same time.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import * as C from './claims.mjs';
import { ROOT } from './config.mjs';
import { main, parseArgs, Store, Moved } from '../scripts/claim.mjs';

const cfg = C.teamConfig({ app: { timeZone: 'Europe/Warsaw' }, team: { enabled: true } });
const MON = '2026-12-14T08:00:00Z';   // Monday, 09:00 in Warsaw
const at = (hours, from = MON) => new Date(+new Date(from) + hours * 3600000).toISOString();
const apply = (claims, r) => { const m = new Map(claims); for (const c of r.records) m.set(c.name, c); return m; };
const A = 'marta/build-a', B = 'jan/build-b';
const start = (names = ['F001-R1', 'migrations'], o = {}) => apply(new Map(), C.take({ claims: new Map(), names, holder: A, now: MON, cfg, ...o }));
const refused = (f, re) => assert.throws(f, (e) => e instanceof C.Refused && re.test(e.message) || assert.fail(`expected a refusal ${re}, got: ${e.message}`));

/* ---------- Working time ---------- */

test('NF-OPS13: the clock counts working hours only, in the project time zone, also across a change of summer time', () => {
  assert.equal(C.workingHours(MON, at(2), cfg), 2);
  assert.equal(C.workingHours('2026-12-14T18:00:00Z', '2026-12-15T08:00:00Z', cfg), 2, 'Monday 19:00 to 20:00 and Tuesday 08:00 to 09:00 in Warsaw');
  assert.equal(C.workingHours('2026-12-18T19:00:00Z', '2026-12-21T07:00:00Z', cfg), 0, 'Friday 20:00 to Monday 08:00');
  // Warsaw leaves summer time on Sunday 25 October 2026: 08:00 is 06:00 UTC on Friday and 07:00 UTC on Monday.
  assert.equal(C.workingHours('2026-10-23T06:00:00Z', '2026-10-26T08:00:00Z', cfg), 13);
  assert.equal(C.workingHours(at(1), MON, cfg), 0, 'time does not run backwards');
  assert.throws(() => C.workingHours(MON, at(1), { ...cfg, workingHours: ['20:00', '08:00'] }), /earlier to a later/);
  assert.equal(C.workingHours('2026-12-19T00:00:00Z', '2026-12-20T00:00:00Z', { ...cfg, workingDays: [1, 2, 3, 4, 5, 6, 7], workingHours: ['00:00', '24:00'] }), 24);
});

/* ---------- Lease ---------- */

test('NF-OPS13: a lease ends after 4 silent working hours for a thread and 12 for a person, and a commit renews it', () => {
  const c = start().get('F001-R1');
  assert.equal(C.lease(c, { now: at(3.99), cfg }).expired, false);
  assert.equal(C.lease(c, { now: at(4), cfg }).expired, true);
  assert.equal(C.lease(c, { now: at(5), tip: at(2), cfg }).expired, false, 'a commit at 2 h moves the end to 6 h');
  assert.equal(C.lease(c, { now: at(6), tip: at(2), cfg }).expired, true);
  const p = { ...c, kind: 'person' };
  assert.equal(C.lease(p, { now: at(4), cfg }).expired, false);
  assert.equal(C.lease(p, { now: at(24), cfg }).expired, true, 'Tuesday 09:00: 11 hours on Monday and 1 on Tuesday');
});

test('NF-OPS13: a commit dated in the future does not keep a claim alive; one a few minutes ahead counts as now', () => {
  const c = start().get('F001-R1');
  assert.equal(C.lease(c, { now: at(5), tip: at(5000), cfg }).expired, true);
  assert.equal(C.lease(c, { now: at(5), tip: at(5.1), cfg }).left, 4);
  assert.equal(C.lease(c, { now: at(5), tip: at(5.1), cfg }).lastWork, at(5));
});

test('NF-OPS13: a claim that is renewed again and again is shown as held for long', () => {
  const c = start().get('F001-R1');
  assert.equal(C.lease(c, { now: at(8), tip: at(8), cfg }).long, false);
  assert.equal(C.lease(c, { now: at(48), tip: at(48), cfg }).long, true, '24 working hours are more than 4 leases of 4 hours');
});

/* ---------- Take, reclaim ---------- */

test('NF-OPS13: a thread that builds a feature slice releases its set after each merge and takes the next set for the next pull request', () => {
  let claims = apply(start(), C.bind({ claims: start(), holder: A, pr: 12, branch: 'f001-a', now: at(1) }));
  claims = apply(claims, C.external({ claims, names: ['migrations'], holder: A, what: '0004_orders.sql on live', now: at(1) }));
  refused(() => C.take({ claims, names: ['F001-R2', 'migrations'], holder: A, now: at(2), cfg }), /already holds/);
  claims = apply(claims, C.release({ claims, holder: A, settled: 'merged in PR 12', now: at(2) }));
  claims = apply(claims, C.take({ claims, names: ['F001-R2', 'migrations'], holder: A, branch: 'f001-b', pr: 13, now: at(2), cfg }));
  const line = C.claimsLine([...claims.values()].filter((c) => c.state === 'held'));
  assert.match(line, /migrations#2/);
  const gate = (o) => C.gateFindings({ body: line, pr: 13, files: ['migrations/0005_items.sql'], rows: ['F001-R2'], claims, cfg, ...o });
  assert.deepEqual(gate({}), []);
  assert.ok(gate({ pr: 12 }).length, 'the claims of the second pull request do not serve the first');
});

test('NF-OPS13: a set is taken whole or not at all, and a held claim is refused', () => {
  const claims = start(['F001-R1']);
  refused(() => C.take({ claims, names: ['F001-R2', 'F001-R1'], holder: B, now: at(1), cfg }), /nothing was taken:\n- F001-R1#1 is held by marta\/build-a.*after 3 h more/);
});

test('NF-OPS13: a holder cannot add a claim to those it holds, so two holders never wait for each other', () => {
  refused(() => C.take({ claims: start(['F001-R1']), names: ['F001-R2'], holder: A, now: at(1), cfg }), /Release them, then take the whole set at once/);
});

test('NF-OPS13: an expired claim stays with its holder until someone takes it with --reclaim, and then gets a higher number', () => {
  const claims = start(['F001-R1']);
  refused(() => C.take({ claims, names: ['F001-R1'], holder: B, now: at(5), cfg }), /has expired.*Add --reclaim/);
  const r = C.take({ claims, names: ['F001-R1'], holder: B, now: at(5), reclaim: true, cfg });
  assert.equal(r.records[0].number, 2);
  assert.equal(r.records[0].takenFrom, A);
  assert.equal(C.take({ claims: start(['F001-R1'], { pr: 7 }), names: ['F001-R1'], holder: B, now: at(5), reclaim: true, cfg }).drafts[0], 7);
  refused(() => C.renew({ claims: apply(claims, r), holder: A, evidence: 'https://example.org/1', now: at(6) }), /someone has taken it over/);
});

test('NF-OPS13: --reclaim does not take a claim whose lease runs; the owner\'s word does, and is recorded', () => {
  const claims = start(['F001-R1']);
  refused(() => C.take({ claims, names: ['F001-R1'], holder: B, now: at(1), reclaim: true, cfg }), /can be taken after 3 h/);
  const r = C.take({ claims, names: ['F001-R1'], holder: B, now: at(1), reclaim: true, ownerWord: '"give it to Jan", 10:02', cfg });
  assert.equal(r.records[0].ownerWord, '"give it to Jan", 10:02');
});

test('NF-OPS13: names, holders and components are checked', () => {
  const t = (o) => () => C.take({ claims: new Map(), names: ['F001-R1'], holder: A, now: MON, cfg, ...o });
  refused(t({ names: ['C2.Worker'] }), /neither a requirement ID nor an exclusive resource.*--uses/);
  refused(t({ names: ['../heads/main'] }), /neither/);
  refused(t({ names: ['constructor'] }), /neither/);
  refused(t({ names: [] }), /at least one/);
  refused(t({ holder: 'marta' }), /<person>\/<thread>/);
  refused(t({ uses: ['Worker'] }), /component IDs/);
  refused(t({ kind: 'robot' }), /thread or person/);
});

test('NF-OPS13: a component is shown to others who use it and locks nobody out', () => {
  const claims = start(['F001-R1'], { uses: ['C2.Worker', 'C2.D1'] });
  const r = C.take({ claims, names: ['F001-R2'], holder: B, uses: ['C2.Worker'], now: at(1), cfg });
  assert.deepEqual(r.notices, ['marta/build-a also works on C2.Worker (F001-R1#1)']);
});

/* ---------- Waiting ---------- */

test('NF-OPS13: waiting keeps the requirements, frees the exclusive resources, and resume takes them back with a new number', () => {
  let claims = start();
  claims = apply(claims, C.wait({ claims, holder: A, now: at(1) }));
  assert.equal(claims.get('F001-R1').state, 'waiting');
  assert.equal(claims.get('migrations').state, 'released');
  assert.equal(C.lease(claims.get('F001-R1'), { now: at(26), cfg }).expired, false, 'a wait has its own, longer lease');
  const r = C.resume({ claims, holder: A, now: at(2) });
  assert.deepEqual(r.records.map(C.tag).sort(), ['F001-R1#1', 'migrations#2']);
  assert.ok(r.records.every((c) => c.state === 'held' && !('freed' in c)));
  const other = apply(claims, C.take({ claims, names: ['F001-R2', 'migrations'], holder: B, now: at(2), cfg }));
  refused(() => C.resume({ claims: other, holder: A, now: at(3) }), /nothing was resumed: migrations#2 is held by jan/);
});

test('NF-OPS13: a wait is refused when it would keep nothing, or twice', () => {
  refused(() => C.wait({ claims: start(['migrations']), holder: A, now: at(1) }), /holds no requirement/);
  const w = start(); const once = apply(w, C.wait({ claims: w, holder: A, now: at(1) }));
  refused(() => C.wait({ claims: once, holder: A, now: at(2) }), /already waiting/);
});

/* ---------- Changes outside Git ---------- */

test('NF-OPS13: a claim with a change outside Git is not freed by a wait, an expiry or a release without a statement', () => {
  let claims = start();
  claims = apply(claims, C.external({ claims, names: ['migrations'], holder: A, what: '0002_orders.sql on prelive', now: at(1) }));
  const waiting = apply(claims, C.wait({ claims, holder: A, now: at(1) }));
  assert.equal(waiting.get('migrations').state, 'held');
  refused(() => C.take({ claims, names: ['migrations'], holder: B, now: at(8), reclaim: true, cfg }), /changed something outside Git: "0002_orders\.sql on prelive".*--settled/);
  refused(() => C.release({ claims, holder: A, now: at(2) }), /--settled/);
  const r = C.take({ claims, names: ['migrations'], holder: B, now: at(8), reclaim: true, settled: 'd1_migrations read: 0002 applied, kept', cfg });
  assert.equal(r.records[0].settled, 'd1_migrations read: 0002 applied, kept');
  assert.equal(r.records[0].external, null);
});

test('NF-OPS14: a holder whose claim was taken over is refused before a change outside Git', () => {
  const claims = start(['F001-R1', 'migrations']);
  const after = apply(claims, C.take({ claims, names: ['migrations'], holder: B, now: at(5), reclaim: true, cfg }));
  refused(() => C.external({ claims: after, names: ['migrations'], holder: A, what: '0002 on live', now: at(5) }), /does not hold migrations\. Do not make the change/);
});

test('NF-OPS13: a handover moves every claim with new numbers, and a released claim keeps its number for the next holder', () => {
  let claims = start();
  claims = apply(claims, C.handover({ claims, holder: A, to: B, now: at(1) }));
  assert.ok([...claims.values()].every((c) => c.holder === B && c.number === 2));
  claims = apply(claims, C.release({ claims, holder: B, now: at(2) }));
  assert.equal(C.take({ claims, names: ['F001-R1'], holder: A, now: at(3), cfg }).records[0].number, 3);
});

/* ---------- The gate ---------- */

test('NF-OPS14: the "Claims:" line is read once, with numbers, outside HTML comments', () => {
  assert.deepEqual(C.parseClaimsLine('x\nClaims: F001-R1#3, `migrations#12`\n').entries, [{ name: 'F001-R1', number: 3 }, { name: 'migrations', number: 12 }]);
  assert.match(C.parseClaimsLine('<!--\nClaims: F001-R1#1\n-->').errors[0], /has no "Claims:" line/);
  assert.match(C.parseClaimsLine('Claims: F001-R1#1\nClaims: F001-R2#1').errors[0], /more than one/);
  assert.match(C.parseClaimsLine('Claims: F001-R1').errors[0], /not a claim with its number/);
  assert.match(C.parseClaimsLine('Claims: <F001-R1#1 or none>').errors[0], /not a claim with its number/);
  assert.match(C.parseClaimsLine('Claims: none').errors[0], /at least three words/);
  assert.deepEqual(C.parseClaimsLine('Claims: none, only a typo fixed').errors, []);
  assert.match(C.parseClaimsLine('Claims:').errors[0], /empty/);
});

const gate = (o) => C.gateFindings({ body: 'Claims: F001-R1#1, migrations#1', pr: 7, files: ['migrations/0002.sql'], rows: ['F001-R1'], claims: start(undefined, { pr: 7 }), cfg, ...o });
test('NF-OPS14: a pull request with current claims passes; one with an old number, a released or a foreign claim fails', () => {
  assert.deepEqual(gate({}), []);
  const claims = start(undefined, { pr: 7 });
  const taken = apply(claims, C.take({ claims, names: ['migrations'], holder: B, now: at(5), reclaim: true, cfg }));
  const f = gate({ claims: taken });
  assert.equal(f.length, 1);
  assert.match(f[0], /migrations#1: the claim is now migrations#2, held by jan\/build-b\. This pull request lost it and must not merge/);
  const rel = apply(claims, C.release({ claims, holder: A, now: at(1) }));
  assert.equal(gate({ claims: rel }).filter((x) => /is released/.test(x)).length, 2);
  assert.match(gate({ body: 'Claims: F001-R1#1, migrations#1, F001-R9#1' }).join(), /F001-R9#1: this claim was never taken/);
  assert.match(gate({ pr: 8 }).join(), /the claim names pull request 7, not 8/);
  assert.match(gate({ claims: start() }).join(), /the claim names no pull request/);
});

test('NF-OPS14: an exclusive file or a requirement row changed without its claim fails; a wait alone does not', () => {
  assert.match(gate({ body: 'Claims: F001-R1#1' }).join(), /changes migrations\/ and carries no claim on migrations/);
  assert.match(gate({ rows: ['F001-R1', 'F001-R2'] }).join(), /changes the row of F001-R2 and carries no claim/);
  assert.match(gate({ body: 'Claims: none, only a typo fixed' }).join(), /no claim on migrations/);
  const claims = start(undefined, { pr: 7 }), w = apply(claims, C.wait({ claims, holder: A, now: at(1) }));
  assert.deepEqual(gate({ claims: w, body: 'Claims: F001-R1#1', files: ['src/a.js'] }), []);
  assert.match(gate({ claims: w }).join(), /migrations#1: the claim is released/);
});

test('NF-OPS14: claims of two holders on one pull request fail', () => {
  const claims = start(['F001-R1'], { pr: 7 });
  const both = apply(claims, C.take({ claims, names: ['migrations'], holder: B, pr: 7, now: at(1), cfg }));
  assert.match(gate({ claims: both }).join(), /belong to 2 holders/);
});

test('NF-OPS14: changed rows and exclusive paths are read from the files', () => {
  const row = (id, t) => `| ${id} | ${t} | F |`;
  assert.deepEqual(C.changedRows([row('F001-R1', 'a'), row('F001-R2', 'b')].join('\n'), [row('F001-R1', 'a'), row('F001-R2', 'c'), row('F001-R3', 'd')].join('\n')), ['F001-R2', 'F001-R3']);
  assert.deepEqual(C.changedRows(row('F001-R1', 'a'), ''), ['F001-R1']);
  assert.deepEqual(C.touchedResources(['migrations/0001.sql', 'src/migrations/x.js'], cfg), ['migrations']);
  assert.deepEqual(C.touchedResources(['src/migrations/x.js', 'prelive/allow-list.json.md'], cfg), []);
});

test('NF-OPS14: a pull request that lost a requirement fails whatever its "Claims:" line says, until it holds the claim again', () => {
  let claims = start(['F001-R1'], { pr: 7 });
  const none = (pr) => C.gateFindings({ body: 'Claims: none, small refactor only', pr, files: ['src/a.js'], rows: [], claims, cfg });
  assert.match(none(7).join(), /F001-R1#1 is bound to this pull request and missing/);
  claims = apply(claims, C.take({ claims, names: ['F001-R1'], holder: B, pr: 8, now: at(5), reclaim: true, cfg }));
  assert.match(none(7).join(), /this pull request lost F001-R1, now F001-R1#2/);
  assert.deepEqual(none(9), []);
  claims = apply(claims, C.release({ claims, holder: B, now: at(6) }));
  assert.match(none(7).join(), /lost F001-R1/, 'also after the new holder is done');
  claims = apply(claims, C.take({ claims, names: ['F001-R1'], holder: 'eva/c', now: at(7), cfg }));
  assert.deepEqual(claims.get('F001-R1').displaced, [7], 'pull request 8 gave it up and is not marked');
  claims = apply(claims, C.release({ claims, holder: 'eva/c', now: at(7) }));
  claims = apply(claims, C.take({ claims, names: ['F001-R1'], holder: A, now: at(8), cfg }));
  claims = apply(claims, C.bind({ claims, holder: A, pr: 7, now: at(8) }));
  assert.deepEqual(C.gateFindings({ body: 'Claims: F001-R1#4', pr: 7, files: [], rows: [], claims, cfg }), []);
  assert.equal(claims.get('F001-R1').displaced, undefined, 'bind clears the mark');
  claims = apply(claims, C.release({ claims, holder: A, now: at(9) }));
  assert.deepEqual(none(7), []);
});

test('NF-OPS14: taking a resource that a waiting holder freed sets the waiting pull request to draft', () => {
  let claims = start(undefined, { pr: 7 });
  claims = apply(claims, C.wait({ claims, holder: A, now: at(1) }));
  assert.deepEqual(C.take({ claims, names: ['F001-R2', 'migrations'], holder: B, now: at(1), cfg }).drafts, [7]);
  assert.deepEqual(C.take({ claims, names: ['F001-R2'], holder: B, now: at(1), cfg }).drafts, []);
});

test('NF-OPS14: resume also sets another waiting pull request to draft that gave the resource back', () => {
  let claims = start(undefined, { pr: 7 });
  claims = apply(claims, C.wait({ claims, holder: A, now: at(1) }));
  claims = apply(claims, C.take({ claims, names: ['F001-R2', 'migrations'], holder: B, pr: 8, now: at(1), cfg }));
  claims = apply(claims, C.wait({ claims, holder: B, now: at(2) }));
  assert.deepEqual(C.resume({ claims, holder: A, now: at(2) }).drafts, [8]);
});

test('NF-OPS14: the holder of a claim can clear a pull request that lost it, with a reason, and nobody else can', () => {
  let claims = start(['F001-R1'], { pr: 7 });
  claims = apply(claims, C.take({ claims, names: ['F001-R1'], holder: B, pr: 8, now: at(5), reclaim: true, cfg }));
  const c = (o) => C.clear({ claims, names: ['F001-R1'], holder: B, pr: 7, reason: 'work removed in abc123', ...o });
  refused(() => c({ holder: A }), /only jan\/build-b may clear/);
  refused(() => c({ reason: '' }), /--reason/);
  refused(() => c({ pr: 9 }), /did not lose/);
  claims = apply(claims, C.release({ claims, holder: B, now: at(6) }));
  claims = apply(claims, c({}));
  assert.deepEqual(C.gateFindings({ body: 'Claims: none, work on it removed', pr: 7, files: [], rows: [], claims, cfg }), []);
  assert.match(claims.get('F001-R1').cleared, /7: work removed/);
});

test('NF-OPS13: an exclusive resource is not handed to a holder that waits', () => {
  let claims = start(['F001-R1']);
  claims = apply(claims, C.wait({ claims, holder: A, now: at(1) }));
  claims = apply(claims, C.take({ claims, names: ['migrations', 'F001-R2'], holder: B, now: at(1), cfg }));
  refused(() => C.handover({ claims, holder: B, to: A, names: ['migrations'], now: at(1) }), /is waiting and cannot hold.*jan\/build-b runs release, marta\/build-a runs resume/);
  assert.equal(C.handover({ claims, holder: B, to: A, names: ['F001-R2'], now: at(1) }).records[0].state, 'waiting');
});

test('NF-OPS13: a claim can be given back to a holder that kept the rest of its set, and joins its pull request', () => {
  let claims = start(undefined, { pr: 7, branch: 'a' });
  claims = apply(claims, C.take({ claims, names: ['migrations'], holder: B, pr: 8, branch: 'b', now: at(5), reclaim: true, cfg }));
  const r = C.handover({ claims, holder: B, to: A, now: at(5) });
  assert.deepEqual([r.records[0].number, r.records[0].pr, r.records[0].branch, r.records[0].holder, r.drafts], [3, 7, 'a', A, [8]]);
  const part = C.handover({ claims: start(undefined, { pr: 7, branch: 'a' }), holder: A, to: B, names: ['migrations'], now: at(1) });
  assert.deepEqual(part.records.map((c) => [C.tag(c), c.pr, c.branch]), [['migrations#2', null, null]]);
  assert.deepEqual(part.records[0].displaced, [7]);
  const whole = C.handover({ claims: start(undefined, { pr: 7, branch: 'a' }), holder: A, to: B, now: at(1) });
  assert.ok(whole.records.every((c) => c.pr === 7 && !c.displaced) && !whole.drafts.length, 'the same pull request goes on');
  refused(() => C.handover({ claims, holder: B, to: A, names: ['F001-R9'], now: at(5) }), /does not hold F001-R9/);
});

test('NF-OPS13: a requirement marked with an outside change can wait, and evidence is needed to renew', () => {
  let claims = start(['F001-R1']);
  claims = apply(claims, C.external({ claims, names: ['F001-R1'], holder: A, what: 'a KV setting on prelive', now: at(1) }));
  assert.equal(C.wait({ claims, holder: A, now: at(1) }).records[0].state, 'waiting');
  refused(() => C.renew({ claims, holder: A, now: at(1) }), /--evidence/);
});

/* ---------- The tool, on a real Git remote ---------- */

const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
/** A bare remote with one commit on main, and n clones. */
function remote(n) {
  const dir = mkdtempSync(join(tmpdir(), 'claims-')), bare = join(dir, 'remote.git');
  git(dir, 'init', '-q', '--bare', '-b', 'main', bare);
  const clones = Array.from({ length: n }, (_, i) => {
    const c = join(dir, `c${i}`);
    git(dir, 'clone', '-q', bare, c);
    git(c, 'config', 'user.name', `p${i}`); git(c, 'config', 'user.email', `p${i}@localhost`);
    git(c, 'checkout', '-q', '-B', 'main');
    if (i === 0) {
      mkdirSync(join(c, 'migrations')); writeFileSync(join(c, 'migrations/0001.sql'), 'x');
      git(c, 'add', '.'); git(c, 'commit', '-qm', 'start'); git(c, 'push', '-q', 'origin', 'main');
    } else { git(c, 'fetch', '-q'); git(c, 'reset', '-q', '--hard', 'origin/main'); }
    return c;
  });
  return { dir, bare, clones, end: () => rmSync(dir, { recursive: true, force: true }) };
}
const run = (cwd, line, o = {}) => { const lines = []; const code = main(Array.isArray(line) ? line : line.split(' '), { cwd, cfg, now: new Date(MON), out: (s) => lines.push(s), gh: () => '', ...o }); return { code, text: lines.join('\n') }; };

test('NF-OPS13: two people who read the same state and write: the second push is refused whole', () => {
  const r = remote(2);
  try {
    const [a, b] = r.clones.map((c) => new Store(c));
    const ra = a.read(), rb = b.read();
    assert.equal(ra.head, null);
    a.write(C.take({ claims: ra.claims, names: ['F001-R1'], holder: A, now: MON, cfg }).records, ra.head);
    assert.throws(() => b.write(C.take({ claims: rb.claims, names: ['F001-R2', 'F001-R1'], holder: B, now: MON, cfg }).records, rb.head), Moved);
    assert.deepEqual([...b.read().claims.keys()], ['F001-R1'], 'F001-R2 was not written either');
    const sa = a.read(), sb = b.read();
    b.write(C.handover({ claims: sb.claims, holder: A, to: B, now: at(1) }).records, sb.head);
    assert.throws(() => a.write(C.renew({ claims: sa.claims, holder: A, evidence: 'issue 12', now: at(1) }).records, sa.head), Moved);
    assert.equal(a.read().claims.get('F001-R1').holder, B);
  } finally { r.end(); }
});

/** Runs one `take` per clone, all at the same time, each in its own process. */
const race = (clones, namesOf) => {
  const code = `import(${JSON.stringify(new URL('../scripts/claim.mjs', import.meta.url).href)}).then((m) => { const [cwd, cfg, ...argv] = JSON.parse(process.argv[1]); process.exitCode = m.main(argv, { cwd, cfg, now: new Date('${MON}'), gh: () => '' }); })`;
  return Promise.all(clones.map((c, i) => new Promise((done) => {
    const p = spawn(process.execPath, ['-e', code, JSON.stringify([c, cfg, 'take', ...namesOf(i), '--holder', `p${i}/build`])], { stdio: ['ignore', 'pipe', 'pipe'] });
    let text = ''; p.stdout.on('data', (d) => { text += d; }); p.stderr.on('data', (d) => { text += d; });
    p.on('close', (status) => done({ status, text }));
  })));
};

test('NF-OPS13: of six processes that take overlapping sets at the same time exactly one succeeds, and it holds the whole set', async () => {
  const r = remote(6);
  try {
    const results = await race(r.clones, (i) => (i % 2 ? ['F001-R1', 'F001-R2', 'migrations'] : ['migrations', 'F001-R3', 'F001-R1']));
    const shown = results.map((x) => `${x.status}: ${x.text}`).join('\n');
    assert.deepEqual(results.map((x) => x.status).sort(), [0, 1, 1, 1, 1, 1], shown);
    const held = [...new Store(r.clones[0]).read().claims.values()];
    assert.equal(held.length, 3, shown);
    assert.deepEqual([...new Set(held.map((c) => c.holder))], [`p${results.findIndex((x) => x.status === 0)}/build`]);
  } finally { r.end(); }
});

test('NF-OPS13: six processes that take unrelated claims at the same time all succeed', async () => {
  const r = remote(6);
  try {
    const results = await race(r.clones, (i) => [`F001-R${i + 1}`]);
    assert.deepEqual(results.map((x) => x.status), [0, 0, 0, 0, 0, 0], results.map((x) => x.text).join('\n'));
    assert.deepEqual([...new Store(r.clones[0]).read().claims.values()].map((c) => `${c.name} ${c.holder}`).sort(), [0, 1, 2, 3, 4, 5].map((i) => `F001-R${i + 1} p${i}/build`));
  } finally { r.end(); }
});

test('NF-OPS14: a stalled holder loses the claim, its pull request becomes a draft, and the gate refuses it when it returns', () => {
  const r = remote(2);
  try {
    const [a, b] = r.clones;
    git(a, 'checkout', '-qb', 'build-a'); writeFileSync(join(a, 'migrations/0002.sql'), 'y');
    git(a, 'add', '.'); execFileSync('git', ['commit', '-qm', 'two'], { cwd: a, env: { ...process.env, GIT_COMMITTER_DATE: at(2), GIT_AUTHOR_DATE: at(2) } });
    git(a, 'push', '-q', 'origin', 'build-a');
    const t = run(a, `take F001-R1 migrations --holder ${A} --pr 7`);
    assert.equal(t.code, 0, t.text);
    assert.match(t.text, /Claims: F001-R1#1, migrations#1/);

    const verify = (body) => {
      const env = { PR_NUMBER: '7', PR_BODY: body, BASE_SHA: git(a, 'rev-parse', 'main').trim(), HEAD_SHA: git(a, 'rev-parse', 'build-a').trim() };
      const old = Object.fromEntries(Object.keys(env).map((k) => [k, process.env[k]]));
      Object.assign(process.env, env);
      try { return run(a, 'verify --event'); } finally { for (const [k, v] of Object.entries(old)) if (v === undefined) delete process.env[k]; else process.env[k] = v; }
    };
    assert.deepEqual(verify('Claims: F001-R1#1, migrations#1'), { code: 0, text: 'Claims: pass (pull request 7, 1 files)' });

    // The commit at 2 h renews the lease: at 5 h it still runs, at 6 h it has expired.
    const take = ['take', 'migrations', '--holder', B, '--reclaim', '--branch', 'build-b'];
    assert.match(run(b, take, { now: new Date(at(5)) }).text, /can be taken after 1 h more/);
    const calls = [];
    const won = run(b, take, { now: new Date(at(6)), gh: (x) => { calls.push(x.join(' ')); return ''; } });
    assert.equal(won.code, 0, won.text);
    assert.deepEqual(calls, ['pr ready 7 --undo']);

    const back = verify('Claims: F001-R1#1, migrations#1');
    assert.equal(back.code, 1);
    assert.match(back.text, /migrations#1: the claim is now migrations#2, held by jan\/build-b/);
    assert.equal(run(a, ['external', 'migrations', '--holder', A, '--what', '0002 on live']).code, 1, 'and it may not apply its migration');
    assert.match(run(a, 'status', { now: new Date(at(6)) }).text, /migrations#2 {2}held {2}jan\/build-b {2}build-b/);
  } finally { r.end(); }
});

test('NF-OPS14: verify reads changed rows and exclusive files from Git: behind main, renamed, and in a whole run', () => {
  const r = remote(1);
  try {
    const [a] = r.clones, spec = (t) => `# s\n\n| ID | Requirement |\n|---|---|\n| F001-R1 | ${t} |\n`;
    const commit = (m) => { git(a, 'add', '-A'); git(a, 'commit', '-qm', m); return git(a, 'rev-parse', 'HEAD').trim(); };
    mkdirSync(join(a, 'docs/specs'), { recursive: true }); writeFileSync(join(a, 'docs/specs/a.md'), spec('one')); commit('spec');
    git(a, 'checkout', '-qb', 'work'); git(a, 'mv', 'docs/specs/a.md', 'docs/a.md'); const moved = commit('moved away');
    git(a, 'checkout', '-q', '-B', 'plain', 'main'); writeFileSync(join(a, 'x.js'), '1'); const plain = commit('code');
    git(a, 'checkout', '-q', 'main'); writeFileSync(join(a, 'migrations/0002.sql'), 'y'); writeFileSync(join(a, 'docs/specs/a.md'), spec('two')); const base = commit('main moves');
    const verify = (head) => run(a, 'verify --pr 7', { gh: () => JSON.stringify({ body: 'Claims: none, small change only', base: { sha: base }, head: { sha: head } }) });
    assert.match(verify(moved).text, /changes the row of F001-R1/);
    assert.equal(verify(plain).code, 0, 'what main did since is not the work of the branch');
  } finally { r.end(); }
});

test('NF-OPS13: each command prints every claim the holder still holds, and main is not recorded as a branch', () => {
  const r = remote(1);
  try {
    const [a] = r.clones;
    const t = run(a, `take F001-R1 migrations --holder ${A}`);
    assert.match(t.text, /No branch is recorded/);
    assert.equal(new Store(a).read().claims.get('F001-R1').branch, null);
    run(a, `take F001-R9 --holder ${B}`);
    const all = /Claims: F001-R1#1, migrations#1$/;
    assert.match(run(a, ['external', 'migrations', '--holder', A, '--what', '0002 on prelive']).text, all);
    assert.match(run(a, `wait --holder ${A}`).text, all);
    assert.match(run(a, `resume --holder ${A}`).text, all);
  } finally { r.end(); }
});

test('NF-OPS14: the old pull request is set to draft in two ways; when both fail the tool says so and exits 3', () => {
  const r = remote(1);
  try {
    const [a] = r.clones;
    run(a, `take F001-R1 --holder ${A} --pr 7`);
    const x = run(a, ['take', 'F001-R1', '--holder', B, '--reclaim', '--pr', '8'], { now: new Date(at(5)), gh: () => { throw new Error('no token'); } });
    assert.equal(x.code, 3);
    assert.match(x.text, /NOT BLOCKED: pull request 7 .*no token/);
    // In a Claude Code session gh cannot use GraphQL; the second way is the session's own REST route.
    const calls = [];
    const y = run(a, ['take', 'F001-R1', '--holder', A, '--reclaim'], { now: new Date(at(10)), gh: (c) => { calls.push(c.join(' ')); if (c[0] === 'pr') throw new Error('HTTP 403: GitHub GraphQL is not available'); return ''; } });
    assert.equal(y.code, 0, y.text);
    assert.deepEqual(calls, ['pr ready 8 --undo', 'api -X POST repos/{owner}/{repo}/pulls/8/ccr/convert_to_draft']);
  } finally { r.end(); }
});

test('NF-OPS13: a failed push is an error, not a lost race; a history of records stays in Git', () => {
  const r = remote(1);
  try {
    const [a] = r.clones;
    assert.equal(run(a, `take F001-R1 --holder ${A}`).code, 0);
    assert.equal(run(a, `release --holder ${A}`).code, 0);
    assert.equal(git(r.bare, 'rev-list', '--count', 'claims').trim(), '2');
    writeFileSync(join(r.bare, 'hooks/pre-receive'), '#!/bin/sh\necho "claims is not allowed here" >&2\nexit 1\n', { mode: 0o755 });
    assert.equal(git(r.bare, 'ls-tree', '-r', '--name-only', 'claims').trim(), 'claims/F001-R1.json', 'the branch holds claims and no code');
    const x = run(a, `take F001-R1 --holder ${A}`);
    assert.equal(x.code, 2, x.text);
    assert.match(x.text, /not allowed here/);
  } finally { r.end(); }
});

test('NF-OPS14: with team mode off the gate passes without reading anything, and no claim can be taken', () => {
  const off = C.teamConfig({ app: {} });
  assert.equal(off.enabled, false);
  assert.deepEqual(run('/nonexistent', 'verify --event', { cfg: off }), { code: 0, text: 'Claims: pass. Team mode is off (team.enabled in loop.config.json).' });
  assert.equal(run('/nonexistent', `take F001-R1 --holder ${A}`, { cfg: off }).code, 2);
});

test('NF-OPS13: the options are read and wrong ones refused', () => {
  assert.deepEqual(parseArgs(['take', 'F001-R1', '--owner-word', 'yes, 10:00', '--pr', '7', '--reclaim']), { command: 'take', names: ['F001-R1'], ownerWord: 'yes, 10:00', pr: 7, reclaim: true });
  for (const bad of [['take', '--nope'], ['take', '--pr', 'x'], ['take', '--holder'], ['take', '--holder', '--reclaim']]) assert.throws(() => parseArgs(bad));
});

const TEMPLATE = 'docs/templates/claims.yml', INSTALLED = '.github/workflows/claims.yml';
/** Findings when team mode is on and the gate is not installed as the template has it. */
const installFindings = (enabled, installed, template) => (enabled === (installed !== null) && (!enabled || installed === template) ? [] : !enabled ? [`${INSTALLED} is installed and team mode is off`] : [`team mode is on, and ${INSTALLED} ${installed === null ? 'is missing' : 'differs from'} ${installed === null ? `(copy ${TEMPLATE})` : TEMPLATE}`]);
const textOf = (p) => (existsSync(join(ROOT, p)) ? readFileSync(join(ROOT, p), 'utf8') : null);

test('NF-OPS14: with team mode on, the gate workflow is installed and equals its template', () => {
  assert.deepEqual(installFindings(C.teamConfig().enabled, textOf(INSTALLED), textOf(TEMPLATE)), []);
  assert.deepEqual(installFindings(false, null, 'x'), []);
  assert.match(installFindings(false, 'x', 'x')[0], /team mode is off/);
  assert.match(installFindings(true, null, 'x')[0], /is missing \(copy docs\/templates\/claims\.yml\)/);
  assert.match(installFindings(true, 'y', 'x')[0], /differs from docs\/templates\/claims\.yml/);
});

test('NF-OPS14: the workflow runs the tool of main, on every event that can change the result, with no condition that skips it', () => {
  const w = textOf(TEMPLATE);
  for (const e of ['opened', 'edited', 'synchronize', 'reopened', 'ready_for_review']) assert.match(w, new RegExp(`types: \\[.*\\b${e}\\b`));
  assert.match(w, /ref: \$\{\{ github\.event\.pull_request\.base\.sha \}\}/);
  assert.match(w, /^ {2}pull_request_target:$/m);
  assert.doesNotMatch(w, /^ {2}pull_request:/m);
  assert.doesNotMatch(w, /ref: .*head/);
  assert.match(w, /node scripts\/claim\.mjs verify --event/);
  // GitHub counts a skipped required check as passed, so a job condition would open the gate.
  assert.doesNotMatch(w, /^\s*if:/m);
  assert.match(w, /^ {4}name: Claims$/m);
});
