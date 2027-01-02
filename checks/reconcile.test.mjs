// NF-OPS15 NF-OPS16: the Great Reconciler and the sync helper (rules s. 19, docs/team-work.md s. 9 and 10). The first
// part tests the decisions on plain data; the second runs the tool against a real Git remote with a recorded GitHub.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import * as C from './claims.mjs';
import * as R from './reconcile.mjs';
import { ROOT } from './config.mjs';
import { main, parseArgs, GitHub } from '../scripts/reconcile.mjs';
import { main as claim } from '../scripts/claim.mjs';

const cfg = C.teamConfig({ app: { timeZone: 'Europe/Warsaw' }, team: { enabled: true, ownerLogin: 'boss', people: { marta: 'marta-gh', jan: 'jan-gh' } } });
const MON = '2026-12-14T08:00:00Z';   // Monday, 09:00 in Warsaw
const at = (hours, from = MON) => new Date(+new Date(from) + hours * 3600000).toISOString();
const A = 'marta/build-a', B = 'jan/build-b';
const held = (names, holder = A, o = {}) => new Map(C.take({ claims: new Map(), names, holder, now: MON, cfg, ...o }).records.map((c) => [c.name, c]));
const spec = (rows) => `# s\n\n## Requirements\n\n| ID | Requirement |\n|---|---|\n${rows.map(([id, t]) => `| ${id} | ${t} |`).join('\n')}\n`;
const register = (rows) => `# r\n\n| F | Title | Priority | Maturity | Decision record | Specification |\n|---|---|---|---|---|---|\n${rows.join('\n')}\n`;

/* ---------- Claims ---------- */

test('NF-OPS15: a claim gets one ping near its end and one when it expires, grouped per holder, with the login of the person', () => {
  const claims = held(['F001-R1', 'F001-R2']);
  assert.deepEqual(R.claimFindings(claims, { now: at(2), cfg }), [], 'two of four hours left: no ping');
  const near = R.claimFindings(claims, { now: at(3), cfg });
  assert.equal(near.length, 1);
  assert.equal(near[0].key, `claim:${A}:near`);
  assert.match(near[0].title, /F001-R1#1, F001-R2#1/);
  assert.deepEqual(near[0].people, ['@marta-gh']);
  const exp = R.claimFindings(claims, { now: at(4), cfg });
  assert.deepEqual(exp.map((f) => f.key), [`claim:${A}:expired`]);
  assert.equal(exp[0].serious, null, 'an expired claim is the holder\'s to answer first');
  assert.match(R.claimFindings(held(['F001-R1'], 'nobody/x'), { now: at(4), cfg })[0].people[0], /no GitHub login in team.people/);
});

test('NF-OPS15: a commit on the branch renews the claim, so no ping; a night does not count', () => {
  const claims = held(['F001-R1'], A, { branch: 'build-a' });
  assert.deepEqual(R.claimFindings(claims, { now: at(4), tips: new Map([['build-a', at(2)]]), cfg }), []);
  assert.deepEqual(R.claimFindings(claims, { now: '2026-12-15T07:30:00Z', tips: new Map([['build-a', '2026-12-14T17:30:00Z']]), cfg }), [], '18:30 to 08:30 next day in Warsaw holds 2 working hours');
});

test('NF-OPS15: a claim held for more than four leases goes to the owner at once; an outside change is named', () => {
  let claims = held(['migrations', 'F001-R1'], A, { branch: 'build-a' });
  claims = new Map([...claims, ...C.external({ claims, names: ['migrations'], holder: A, what: '0004 on prelive', now: MON }).records.map((c) => [c.name, c])]);
  const f = R.claimFindings(claims, { now: at(24 * 4 + 1), tips: new Map([['build-a', at(24 * 4)]]), cfg });
  const long = f.find((x) => x.key.endsWith(':long'));
  assert.equal(long.serious, 'owner-decision');
  assert.ok(long.evidence.some((e) => /0004 on prelive/.test(e)));
});

/* ---------- Documents ---------- */

test('NF-OPS15: one requirement ID with two rows, in one file or two, is a conflict with both rows quoted', () => {
  const files = new Map([
    ['docs/specs/a.md', spec([['F001-R1', 'answers 200'], ['F001-R2', 'counts rows']])],
    ['docs/specs/b.md', spec([['F001-R1', 'answers 204']])],
    ['docs/requirements/feature-register.md', register(['| F001 | x | P1 | M3 | d | [a.md](../specs/a.md) |'])],
  ]);
  const f = R.docFindings(files);
  assert.deepEqual(f.map((x) => x.key), ['dup-id:F001-R1']);
  assert.equal(f[0].evidence.length, 2);
  assert.match(f[0].evidence.join('\n'), /docs\/specs\/a\.md#L7`:\n {2}~~~text\n {2}\| F001-R1 \| answers 200 \|\n {2}~~~[\s\S]*docs\/specs\/b\.md#L7[\s\S]*answers 204/);
});

test('NF-OPS15: the register and the specifications must agree: number once, link exists, M3 has a specification, no orphan feature', () => {
  const files = new Map([
    ['docs/specs/a.md', spec([['F001-R1', 'x'], ['F009-R1', 'y']])],
    ['docs/requirements/feature-register.md', register([
      '| F001 | x | P1 | M3 | d | [a.md](../specs/a.md) |',
      '| F002 | y | P1 | M4 | d | none |',
      '| F002 | z | P2 | M1 | d | |',
      '| F003 | w | P1 | M3 | d | [gone.md](../specs/gone.md) |',
    ])],
  ]);
  assert.deepEqual(R.docFindings(files).map((x) => x.key).sort(), ['register:F002:nospec', 'register:F002:twice', 'register:F003:spec', 'register:F009:missing']);
});

/* ---------- Pull requests ---------- */

test('NF-OPS15: two open pull requests on one requirement row, and a branch whose row moved on main, are reported', () => {
  const prs = [
    { number: 7, author: 'marta-gh', rows: ['F001-R1'], claims: ['F001-R1'], movedOnMain: [] },
    { number: 8, author: 'jan-gh', rows: ['F001-R1', 'F001-R2'], claims: [], movedOnMain: ['F001-R2'] },
    { number: 9, author: 'jan-gh', rows: [], claims: ['F001-R5'], movedOnMain: ['F001-R5', 'F001-R6'] },
  ];
  const f = R.prFindings(prs);
  assert.deepEqual(f.map((x) => x.key), ['overlap:F001-R1', 'behind:8', 'behind:9']);
  assert.deepEqual(f[0].people, ['@marta-gh', '@jan-gh']);
  assert.match(f[0].evidence.join('\n'), /#7 by marta-gh, with the claim[\s\S]*#8 by jan-gh, without the claim/);
  assert.match(f[2].title, /F001-R5$/, 'a row it neither claims nor changes is not its concern');
  assert.deepEqual(R.claimedIds('Claims: F001-R1#2, migrations#1'), ['F001-R1']);
  assert.deepEqual(R.claimedIds('no line'), []);
});

/* ---------- Contradictions ---------- */

test('NF-OPS15: a contradiction is filed only with both passages quoted and a proposal; the same pair gives the same key', () => {
  const ok = { a: 'docs/specs/a.md#L7', b: 'docs/decisions/x.md#L12', quoteA: 'prices include VAT', quoteB: 'prices exclude VAT', proposal: 'follow the decision', people: ['marta', '@jan-gh'], cfg };
  const f = R.contradiction(ok);
  assert.deepEqual(f.people, ['@marta-gh', '@jan-gh']);
  assert.equal(R.contradiction({ ...ok, a: ok.b, b: ok.a, quoteA: ok.quoteB, quoteB: ok.quoteA }).key, f.key);
  for (const bad of [{ quoteA: '' }, { quoteB: ' ' }, { proposal: '' }, { a: 'a b' }, { b: ok.a }, { serious: 'urgent' }]) assert.throws(() => R.contradiction({ ...ok, ...bad }));
  assert.equal(R.contradiction({ ...ok, serious: 'money' }).serious, 'money');
});

/* ---------- The plan ---------- */

const issue = (n, key, created = MON, labels = [R.LABEL]) => ({ number: n, title: `t${n}`, body: `${R.marker(key)}\nx`, createdAt: created, labels });

test('NF-OPS15: a new finding opens one issue; one already open is kept, not opened again; a gone cause closes it', () => {
  const f = [{ key: 'dup-id:F001-R1', serious: null }, { key: 'overlap:F001-R2', serious: null }];
  const p = R.plan({ findings: f, issues: [issue(3, 'dup-id:F001-R1'), issue(4, 'behind:9')], now: at(1), cfg });
  assert.deepEqual(p.open.map((x) => x.key), ['overlap:F001-R2']);
  assert.deepEqual(p.keep.map((i) => i.number), [3]);
  assert.deepEqual(p.close.map((x) => x.issue.number), [4]);
  assert.deepEqual(p.escalate, []);
});

test('NF-OPS15: an issue goes to the owner after 4 working hours open, or at once when serious, and only once', () => {
  const f = [{ key: 'dup-id:F001-R1', serious: null }, { key: `claim:${A}:long`, serious: 'owner-decision' }];
  const early = R.plan({ findings: f, issues: [issue(3, 'dup-id:F001-R1'), issue(5, `claim:${A}:long`)], now: at(3.4), cfg });
  assert.deepEqual(early.escalate.map((e) => e.issue.number), [5]);
  const later = R.plan({ findings: f, issues: [issue(3, 'dup-id:F001-R1'), issue(5, `claim:${A}:long`, MON, [R.LABEL, R.OWNER_LABEL])], now: at(4), cfg });
  assert.deepEqual(later.escalate.map((e) => e.issue.number), [3]);
  const friday = R.plan({ findings: f.slice(0, 1), issues: [issue(3, 'dup-id:F001-R1', '2026-12-18T17:00:00Z')], now: '2026-12-21T08:00:00Z', cfg });
  assert.deepEqual(friday.escalate, [], 'Friday 18:00 to Monday 09:00 Warsaw holds 3 working hours');
  assert.match(R.escalation(later.escalate[0], { cfg }), /^@boss: still open after 4 h working hours/);
});

test('NF-OPS15: a contradiction stays open until a reading closes it, and escalates like the others', () => {
  const p = R.plan({ findings: [], issues: [issue(6, 'contradiction:abc'), issue(7, 'contradiction:abc')], now: at(5), cfg });
  assert.deepEqual(p.keep.map((i) => i.number), [6], 'a second issue with the same key is not counted twice');
  assert.deepEqual(p.close.map((x) => [x.issue.number, x.reason]), [[7, 'a second issue for the same finding as #6']]);
  assert.deepEqual(p.escalate.map((e) => e.issue.number), [6]);
});

test('NF-OPS15: an issue body carries its key, the evidence, the people, the proposal and the next step; serious ones carry the owner label', () => {
  const f = R.contradiction({ a: 'docs/specs/a.md#L7', b: 'docs/specs/b.md#L3', quoteA: 'one', quoteB: 'two', proposal: 'keep one', people: ['marta'], serious: 'security', cfg });
  const i = R.issueFor(f, { cfg });
  assert.equal(R.keyOf(i.body), f.key);
  assert.deepEqual(i.labels, [R.LABEL, R.OWNER_LABEL]);
  for (const re of [/\*\*Evidence:\*\*/, /~~~text\n {2}one\n {2}~~~/, /~~~text\n {2}two\n/, /@marta-gh/, /\*\*Proposal:\*\* keep one/, /goes to @boss now/, /never decides/]) assert.match(i.body, re);
  const calm = R.issueFor({ ...f, serious: null }, { cfg }).body;
  assert.match(calm, /Still open after 4 working hours, it goes to the owner \(boss\)/);
  assert.doesNotMatch(calm, /@boss/, 'only the escalation comment notifies the owner');
});

test('NF-OPS15: the log says "All is ok" when nothing is open, and lists what is open otherwise; the owner is mentioned only for new escalations', () => {
  const ok = R.logEntry({ now: at(1), sha: 'a'.repeat(40), open: [], opened: [], closed: [4], escalated: [], cfg });
  assert.match(ok, /\*\*All is ok\.\*\* Closed: #4\./);
  assert.match(ok, /^<!-- run:a{40} -->/);
  const list = R.logEntry({ now: at(1), sha: 'b'.repeat(40), open: [{ number: 3, title: 'x', labels: [R.LABEL] }, { number: 5, title: 'y', labels: [R.LABEL, R.OWNER_LABEL] }], opened: [5], closed: [], escalated: [], cfg });
  assert.match(list, /2 open\.\n- #3 x\n- #5 y \(to owner\)\nNew: #5\./);
  assert.doesNotMatch(list, /@boss/);
  assert.match(R.logEntry({ now: at(1), sha: 'c'.repeat(40), open: [{ number: 3, title: 'x', labels: [] }], opened: [], closed: [], escalated: [3], cfg }), /@boss Now with you: #3\./);
});

/* ---------- Sync ---------- */

test('NF-OPS16: the project instructions carry a version, read from one line', () => {
  assert.equal(R.instructionsVersion(readFileSync(join(ROOT, 'PROJECT-INSTRUCTIONS.md'), 'utf8')) > 0, true);
  assert.equal(R.instructionsVersion('x\nInstructions version: 12\n'), 12);
  assert.equal(R.instructionsVersion('Instructions version: two'), null);
});

test('NF-OPS16: the changes are grouped by who must be told, with the requirement IDs, and an unchanged version is a warning', () => {
  const t = R.changesText({ from: 'a'.repeat(40), to: 'b'.repeat(40), files: ['src/x.js', 'docs/specs/a.md', 'docs/rules.md', 'PROJECT-INSTRUCTIONS.md', 'docs/decisions/d.md'], rows: { 'docs/specs/a.md': ['F001-R1'] }, versions: [2, 2] });
  assert.match(t, /Rules and instructions[^\n]*\n- PROJECT-INSTRUCTIONS\.md\n- docs\/rules\.md\nSpecifications[^\n]*\n- docs\/specs\/a\.md: F001-R1\nDecisions:\n- docs\/decisions\/d\.md\nCode and other files:\n- src\/x\.js/);
  assert.match(t, /WARNING: PROJECT-INSTRUCTIONS\.md changed and its version stayed 2/);
  assert.match(R.changesText({ from: 'a'.repeat(40), to: 'b'.repeat(40), files: ['PROJECT-INSTRUCTIONS.md'], rows: {}, versions: [2, 3] }), /Instructions version 2 to 3: each person pastes/);
  assert.match(R.changesText({ from: 'a'.repeat(40), to: 'b'.repeat(40), files: [], rows: {}, versions: [1, 1] }), /^Nothing changed/);
});

test('NF-OPS16, NF-OPS17: a new handoff is listed in its own group, before code, so the coordinator briefs the successor with it', () => {
  const t = R.changesText({ from: 'a'.repeat(40), to: 'b'.repeat(40), files: ['src/x.js', 'docs/handoffs/2026-12-19-build-f003.md'], rows: {}, versions: [3, 3] });
  assert.match(t, /Handoffs: [^\n]*docs\/handoffs\/README\.md\)?:\n- docs\/handoffs\/2026-12-19-build-f003\.md\nCode and other files:\n- src\/x\.js/);
});

/* ---------- The tool, on a real Git remote ---------- */

const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
function remote() {
  const dir = mkdtempSync(join(tmpdir(), 'reconcile-')), bare = join(dir, 'remote.git'), c = join(dir, 'c');
  git(dir, 'init', '-q', '--bare', '-b', 'main', bare);
  git(dir, 'clone', '-q', bare, c);
  git(c, 'config', 'user.name', 'p'); git(c, 'config', 'user.email', 'p@localhost');
  git(c, 'checkout', '-q', '-B', 'main');
  mkdirSync(join(c, 'docs/specs'), { recursive: true }); mkdirSync(join(c, 'docs/requirements'), { recursive: true });
  writeFileSync(join(c, 'docs/specs/a.md'), spec([['F001-R1', 'one'], ['F001-R2', 'two']]));
  writeFileSync(join(c, 'docs/requirements/feature-register.md'), register(['| F001 | x | P1 | M3 | d | [a.md](../specs/a.md) |']));
  writeFileSync(join(c, 'PROJECT-INSTRUCTIONS.md'), 'Instructions version: 1\n');
  git(c, 'add', '.'); git(c, 'commit', '-qm', 'start'); git(c, 'push', '-q', 'origin', 'main');
  return { dir, bare, c, end: () => rmSync(dir, { recursive: true, force: true }) };
}

/** A recorded GitHub: issues, comments and pull requests in memory, answering the REST paths the tool uses. */
function fakeGitHub(prs = []) {
  const s = { issues: [], comments: {}, times: {}, calls: [] };
  const gh = (args, input) => {
    const method = args[1] === '-X' ? args[2] : 'GET', path = args[1] === '-X' ? args[3] : args[1], data = input ? JSON.parse(input) : null;
    s.calls.push(`${method} ${path.replace(/[?&]per_page=100&page=\d+/, '')}`);
    if (s.fail?.(method, path)) throw new Error(`HTTP 502 on ${method} ${path}`);
    let m;
    if (method === 'GET' && (m = path.match(/issues\?state=(open|closed)&labels=([^&]+)/))) {
      const page = +path.match(/[?&]page=(\d+)/)[1];
      const all = s.issues.filter((i) => i.state === m[1] && i.labels.includes(decodeURIComponent(m[2]))).map((i) => ({ ...i, labels: i.labels.map((name) => ({ name })) }));
      return JSON.stringify([...all, ...(s.pr ? [{ number: 99, title: 'a pull request', body: all[0]?.body, labels: [{ name: decodeURIComponent(m[2]) }], pull_request: {} }] : [])].slice((page - 1) * 100, page * 100));
    }
    if (method === 'GET' && /pulls\?state=open/.test(path)) return JSON.stringify(+path.match(/[?&]page=(\d+)/)[1] > 1 ? [] : prs);
    if (method === 'GET' && (m = path.match(/issues\/(\d+)\/comments/))) { const page = +path.match(/[?&]page=(\d+)/)[1]; return JSON.stringify((s.comments[m[1]] || []).map((body, i) => ({ body, created_at: s.times[m[1]]?.[i], user: { login: s.authors?.[m[1]]?.[i] || 'boss' } })).slice((page - 1) * 100, page * 100)); }
    if (method === 'POST' && /\/issues$/.test(path)) { const n = s.issues.length + 1; s.issues.push({ number: n, state: 'open', created_at: s.now, ...data }); return JSON.stringify({ number: n }); }
    if (method === 'POST' && (m = path.match(/issues\/(\d+)\/comments/))) { (s.comments[m[1]] ||= []).push(data.body); (s.times[m[1]] ||= []).push(s.now); return '{}'; }
    if (method === 'POST' && (m = path.match(/issues\/(\d+)\/labels/))) { s.issues[m[1] - 1].labels.push(...data.labels); return '[]'; }
    if (method === 'PATCH' && (m = path.match(/issues\/(\d+)$/))) { Object.assign(s.issues[m[1] - 1], data, data.state === 'closed' ? { closed_at: s.now } : {}); return '{}'; }
    if (s.fail?.(method, path)) throw new Error(`HTTP 502 on ${method} ${path}`);
    throw new Error(`unexpected call ${method} ${path}`);
  };
  return { s, gh };
}
const run = (cwd, argv, o) => { const lines = []; const code = main(argv, { cwd, cfg, out: (x) => lines.push(x), ...o }); return { code, text: lines.join('\n') }; };

test('NF-OPS15: a whole run on a real remote: pings an expired claim, reports a duplicate ID and a pull request behind main, logs, then closes what is solved', () => {
  const r = remote();
  try {
    const { c } = r;
    // An open pull request on F001-R2, and main changes that row after the branch left.
    git(c, 'checkout', '-qb', 'work');
    writeFileSync(join(c, 'docs/specs/a.md'), spec([['F001-R1', 'one'], ['F001-R2', 'two, branch']]));
    git(c, 'commit', '-qam', 'branch'); git(c, 'push', '-q', 'origin', 'work:refs/pull/12/head');
    git(c, 'checkout', '-q', 'main');
    writeFileSync(join(c, 'docs/specs/b.md'), spec([['F001-R1', 'one, again']]));
    writeFileSync(join(c, 'docs/specs/a.md'), spec([['F001-R1', 'one'], ['F001-R2', 'two, main']]));
    git(c, 'add', '.'); git(c, 'commit', '-qm', 'main moves'); git(c, 'push', '-q', 'origin', 'main');
    assert.equal(claim(['take', 'F001-R5', '--holder', A, '--branch', 'gone'], { cwd: c, cfg, now: new Date(MON), out: () => {}, gh: () => '' }), 0);

    const { s, gh } = fakeGitHub([{ number: 12, user: { login: 'jan-gh' }, body: 'Claims: F001-R2#1', base: { ref: 'main' } }]);
    s.now = at(5);
    const first = run(c, ['run'], { gh, now: new Date(at(5)) });
    assert.equal(first.code, 0, first.text);
    const titles = s.issues.filter((i) => i.labels.includes(R.LABEL)).map((i) => i.title);
    assert.deepEqual(titles, [`Claim expired: ${A} (F001-R5#1)`, 'Requirement ID defined twice: F001-R1', 'Pull request #12 works on an older text of F001-R2']);
    const log = s.issues.find((i) => i.title === R.LOG_TITLE);
    assert.ok(log.labels.includes(R.LOG_LABEL));
    assert.equal(log.number, 1, 'the log exists before the first finding');
    assert.match(s.comments[log.number][0], /3 open\.[\s\S]*New: #2, #3, #4\./);
    assert.match(first.text, /3 open/);

    // The same state again: nothing new opens. Four working hours later all three go to the owner, once.
    const again = run(c, ['run'], { gh, now: new Date(at(6)) });
    assert.equal(again.code, 0, again.text);
    assert.equal(s.issues.length, 4);
    run(c, ['run'], { gh, now: new Date(at(10)) });
    assert.deepEqual(s.issues.filter((i) => i.labels.includes(R.OWNER_LABEL)).map((i) => i.number), [2, 3, 4]);
    assert.match(s.comments[2].at(-1), /^@boss: still open after/);
    run(c, ['run'], { gh, now: new Date(at(11)) });
    assert.equal(s.comments[2].length, 1, 'escalated once');

    // The duplicate row is removed and the claim released: their issues close, with a reason.
    git(c, 'rm', '-q', 'docs/specs/b.md'); git(c, 'commit', '-qm', 'one row'); git(c, 'push', '-q', 'origin', 'main');
    assert.equal(claim(['release', '--holder', A], { cwd: c, cfg, now: new Date(at(11)), out: () => {}, gh: () => '' }), 0);
    run(c, ['run'], { gh, now: new Date(at(12)) });
    assert.deepEqual(s.issues.filter((i) => i.state === 'open' && i.labels.includes(R.LABEL)).map((i) => i.number), [4]);
    assert.match(s.comments[3].at(-1), /Closed by the reconciler run on main [0-9a-f]{12}: the cause is gone/);
    assert.deepEqual(s.issues[2].labels, [R.OWNER_LABEL, R.DONE_LABEL], 'the tool swaps "reconcile" for "reconcile done" when it closes');
    assert.match(s.comments[log.number].at(-1), /1 open\.\n- #4 .* \(to owner\)\nClosed: #2, #3\./);
    assert.ok(s.calls.every((x) => !/claims|pulls\/12\b|merge/.test(x) || x.startsWith('GET')), 'it writes only issues and comments');
  } finally { r.end(); }
});

test('NF-OPS15: report, close and read-done: a contradiction is filed once, closed only with evidence, and readings leave a mark in the log', () => {
  const r = remote();
  try {
    const { c } = r, { s, gh } = fakeGitHub();
    s.now = MON;
    const args = ['report', '--a', 'docs/specs/a.md#L7', '--quote-a', 'one', '--b', 'docs/decisions/x.md#L3', '--quote-b', 'not one', '--people', 'marta,jan', '--proposal', 'follow the decision'];
    assert.match(run(c, args, { gh }).text, /^Opened #1: Contradiction/);
    assert.match(run(c, args, { gh }).text, /^Already open: #1/);
    assert.match(s.issues[0].body, /@marta-gh @jan-gh/);
    assert.equal(run(c, ['close', '1'], { gh }).code, 1, 'no evidence');
    assert.equal(run(c, ['report', '--a', 'docs/specs/a.md#L7', '--b', 'docs/x.md#L1', '--proposal', 'p q r'], { gh }).code, 2, 'no quotes');
    assert.equal(run(c, ['close', '1', '--evidence', 'a.md#L7 now says "not one" too'], { gh }).code, 0);
    assert.equal(s.issues[0].state, 'closed');

    const sha = git(c, 'rev-parse', 'HEAD').trim();
    assert.equal(run(c, ['read-done', '--sha', sha, '--note', 'read 1 specification, no contradiction'], { gh, now: new Date(MON) }).code, 0);
    writeFileSync(join(c, 'docs/specs/a.md'), spec([['F001-R1', 'one'], ['F001-R2', 'two, changed']]));
    writeFileSync(join(c, 'PROJECT-INSTRUCTIONS.md'), 'Instructions version: 2\n');
    git(c, 'commit', '-qam', 'change'); git(c, 'push', '-q', 'origin', 'main');
    const ch = run(c, ['changes', '--since', 'last-read'], { gh });
    assert.equal(ch.code, 0, ch.text);
    assert.match(ch.text, /- docs\/specs\/a\.md: F001-R2/);
    assert.match(ch.text, /Instructions version 1 to 2/);
  } finally { r.end(); }
});

test('NF-OPS15: with team mode off the reconciler does nothing and reads nothing', () => {
  const off = C.teamConfig({ app: {} });
  assert.deepEqual(run('/nonexistent', ['run'], { cfg: off, gh: () => { throw new Error('read'); } }), { code: 0, text: 'Reconciler: team mode is off (team.enabled in loop.config.json). Nothing to do.' });
  assert.deepEqual(parseArgs(['report', '--quote-a', 'x y', '--dry']), { command: 'report', names: [], quoteA: 'x y', dry: true });
  for (const bad of [['run', '--nope'], ['report', '--a']]) assert.throws(() => parseArgs(bad));
});

const TEMPLATE = 'docs/templates/reconciler.yml', INSTALLED = '.github/workflows/reconciler.yml';
const textOf = (p) => (existsSync(join(ROOT, p)) ? readFileSync(join(ROOT, p), 'utf8') : null);

test('NF-OPS15: with team mode on, the reconciler workflow is installed and equals its template; it writes issues only', () => {
  const on = C.teamConfig().enabled, installed = textOf(INSTALLED), tpl = textOf(TEMPLATE);
  if (on) assert.equal(installed, tpl, `team mode is on: copy ${TEMPLATE} to ${INSTALLED}`);
  else assert.equal(installed, null, `${INSTALLED} is installed and team mode is off`);
  assert.match(tpl, /^ {2}schedule:\n {4}- cron: '\d+ [\d,]+ \* \* 1-5'$/m);
  assert.match(tpl, /^permissions:\n {2}contents: read\n {2}issues: write\n {2}pull-requests: read\n\n/m);
  assert.match(tpl, /node scripts\/reconcile\.mjs run/);
  assert.match(tpl, /^ {6}- uses: actions\/checkout@[0-9a-f]{40} /m);
});

/* ---------- After the review of PR 5 ---------- */

test('NF-OPS15: the kit\'s own documents give no finding; an NF row that names its specification is one row in two places', () => {
  const read = (dir) => readdirSync(join(ROOT, dir)).filter((f) => f.endsWith('.md')).map((f) => `${dir}/${f}`);
  const files = new Map([...read('docs/specs'), 'docs/requirements/nfr.md', 'docs/requirements/feature-register.md'].map((f) => [f, readFileSync(join(ROOT, f), 'utf8')]));
  assert.deepEqual(R.docFindings(files).map((f) => f.key), []);
  const nf = (was) => `| ID | Was | Requirement |\n|---|---|---|\n| NF-PRE1 | ${was} | x |\n`;
  const two = (was) => new Map([['docs/requirements/nfr.md', nf(was)], ['docs/specs/prelive.md', spec([['NF-PRE1', 'x']])]]);
  assert.deepEqual(R.docFindings(two('specs/prelive.md')).map((f) => f.key), []);
  assert.deepEqual(R.docFindings(two('specs/other.md')).map((f) => f.key), ['dup-id:NF-PRE1']);
});

test('NF-OPS15: rows inside a code fence are examples, not requirements', () => {
  const f = new Map([['docs/specs/a.md', `${spec([['F001-R1', 'x']])}\n\`\`\`\n| F001-R1 | example |\n\`\`\`\n`], ['docs/requirements/feature-register.md', register(['| F001 | x | P1 | M3 | d | [a.md](../specs/a.md) |'])]]);
  assert.deepEqual(R.docFindings(f), []);
});

test('NF-OPS15: text from documents, claims and quotes notifies nobody, and a quote of several lines stays quoted', () => {
  const f = R.contradiction({ a: 'docs/a.md#L1', b: 'docs/b.md#L2', quoteA: 'ask @jan-gh\nsecond line', quoteB: 'two', proposal: 'cc @boss', cfg });
  assert.equal(f.evidence[0], '`docs/a.md#L1`:\n  ~~~text\n  ask @jan-gh\n  second line\n  ~~~', 'word for word, inside a fence: GitHub notifies nobody from code');
  assert.equal(f.proposal, 'cc @\u200bboss');
  assert.equal(R.quiet('mail bob@corp.com, see `@scope/pkg`'), 'mail bob@corp.com, see `@\u200bscope/pkg`', 'a backtick may open or close code: the @ is made inert');
  assert.match(R.fence('a\n~~~\nb'), /^ {2}~~~~text\n[\s\S]*\n {2}~~~~$/, 'the fence is longer than any tildes in the text');
  const moved = R.contradiction({ a: 'docs/a.md#L9', b: 'docs/b.md#L20', quoteA: 'ask @jan-gh\nsecond line', quoteB: 'two', proposal: 'keep the first', cfg });
  assert.equal(moved.key, f.key, 'the same contradiction after a line shift is the same issue');
  let claims = held(['migrations', 'F001-R1']);
  claims = new Map([...claims, ...C.external({ claims, names: ['migrations'], holder: A, what: 'asked @boss', now: MON }).records.map((c) => [c.name, c])]);
  assert.match(R.claimFindings(claims, { now: at(4), cfg })[0].evidence.join('\n'), /as recorded:\n {2}~~~text\n {2}asked @boss\n {2}~~~/);
});

test('NF-OPS15: each claim of a group shows its own lease; a released claim gives no finding', () => {
  let claims = held(['F001-R1', 'F001-R2'], A, { branch: 'build-a' });
  const f = R.claimFindings(claims, { now: at(4), cfg });
  assert.equal(f[0].evidence.filter((e) => /last work/.test(e)).length, 2);
  claims = new Map([...claims, ...C.release({ claims, holder: A, now: at(1) }).records.map((c) => [c.name, c])]);
  assert.deepEqual(R.claimFindings(claims, { now: at(30), cfg }), []);
});

test('NF-OPS15: one key found twice opens one issue; a finding closed by hand is reopened with its age, not opened anew', () => {
  const f = [{ key: 'register:F002:nospec', serious: null }, { key: 'register:F002:nospec', serious: null }, { key: 'dup-id:F001-R1', serious: null }];
  const shut = (n, closedAt) => ({ ...issue(n, 'dup-id:F001-R1'), closedAt });
  const p = R.plan({ findings: f, issues: [], closed: [shut(8, at(0.5)), shut(2, at(0.6))], lastRun: at(0.2), now: at(1), cfg });
  assert.deepEqual(p.open.map((x) => x.key), ['register:F002:nospec']);
  assert.deepEqual(p.reopen.map((x) => x.issue.number), [8]);
  const later = R.plan({ findings: f, issues: [], closed: [shut(8, at(0.5))], lastRun: at(0.7), now: at(30), cfg });
  assert.deepEqual(later.open.map((x) => x.key), ['register:F002:nospec', 'dup-id:F001-R1'], 'closed before the last run: a new incident gets a new issue');
  assert.deepEqual(R.plan({ findings: f, issues: [], closed: [shut(8, at(0.5))], lastRun: null, now: at(1), cfg }).reopen, []);
});

test('NF-OPS15: escalation reaches the first run after the grace time, even when a run starts some minutes early', () => {
  const p = (h) => R.plan({ findings: [{ key: 'k:1', serious: null }], issues: [issue(3, 'k:1', '2026-12-14T08:07:40Z')], now: at(h, '2026-12-14T08:07:00Z'), cfg }).escalate.length;
  assert.equal(p(3.4), 0);
  assert.equal(p(3.99), 1, 'a run at 13:06 still sends the issue opened at 09:07');
});

test('NF-OPS15: the log names what a run could not read, so a partial run never says "All is ok"', () => {
  const t = R.logEntry({ now: at(1), sha: 'a'.repeat(40), open: [], opened: [], closed: [], escalated: [], skipped: ['pull request #7 (no merge base)'], cfg });
  assert.doesNotMatch(t, /All is ok/);
  assert.match(t, /Not read: pull request #7/);
});

test('NF-OPS15: the GitHub reader takes every page, leaves pull requests out of the issues, and text options may start with "--"', () => {
  const pages = (path) => { const page = +path.match(/[?&]page=(\d+)/)[1]; return JSON.stringify(Array.from({ length: page === 1 ? 100 : page === 2 ? 100 : 7 }, (_, i) => ({ number: page * 1000 + i, title: 't', body: '', created_at: MON, labels: [], ...(i === 0 ? { pull_request: {} } : {}) }))); };
  const g = new GitHub((a) => pages(a[1]));
  assert.equal(g.openIssues('reconcile').length, 207 - 3);
  assert.deepEqual(parseArgs(['report', '--quote-a', '--not really', '--note', '--x']), { command: 'report', names: [], quoteA: '--not really', note: '--x' });
  assert.throws(() => parseArgs(['report', '--a', '--b']));
});

test('NF-OPS15: stacked, broken and hand-closed pull requests and issues on a real remote; a failed comment leaves no owner label', () => {
  const r = remote();
  try {
    const { c } = r;
    const push = (ref) => git(c, 'push', '-q', 'origin', ref);
    // PR 1 changes F001-R1; PR 2 sits on PR 1's branch and changes only code.
    git(c, 'checkout', '-qb', 'one'); writeFileSync(join(c, 'docs/specs/a.md'), spec([['F001-R1', 'one, changed'], ['F001-R2', 'two']])); git(c, 'commit', '-qam', '1'); push('one'); push('one:refs/pull/1/head');
    git(c, 'checkout', '-qb', 'two'); writeFileSync(join(c, 'x.js'), '1'); git(c, 'add', '.'); git(c, 'commit', '-qm', '2'); push('two:refs/pull/2/head');
    // PR 3 has no history in common with main.
    git(c, 'checkout', '-q', '--orphan', 'alone'); git(c, 'commit', '-qm', 'alone', '--allow-empty'); push('alone:refs/pull/3/head');
    // A duplicate row on main.
    git(c, 'checkout', '-q', 'main'); writeFileSync(join(c, 'docs/specs/b.md'), spec([['F001-R2', 'again']])); git(c, 'add', '.'); git(c, 'commit', '-qm', 'dup'); push('main');
    // The local checkout is elsewhere: the run reads main from the remote, not the working tree.
    git(c, 'checkout', '-q', 'two');
    const prs = [{ number: 1, user: { login: 'marta-gh' }, body: '', base: { ref: 'main' } }, { number: 2, user: { login: 'jan-gh' }, body: '', base: { ref: 'one' } }, { number: 3, user: { login: 'jan-gh' }, body: '', base: { ref: 'main' } }];
    const { s, gh } = fakeGitHub(prs);
    s.now = MON;
    s.pr = true;
    const one = run(c, ['run'], { gh, now: new Date(MON) });
    assert.equal(one.code, 0, one.text);
    const titles = s.issues.filter((i) => i.labels.includes(R.LABEL)).map((i) => i.title);
    assert.deepEqual(titles, ['Requirement ID defined twice: F001-R2'], 'no overlap of PR 1 and its stack, and the pull request in the issue list is left out');
    assert.match(one.text, /Not read: pull request #3/);

    // Closed by hand: reopened at the next run, with its age, so it goes on to the owner.
    const dup = s.issues[1];
    Object.assign(dup, { state: 'closed', closed_at: at(1) });
    s.now = at(5);
    s.fail = (m, p) => m === 'POST' && /issues\/2\/comments/.test(p) && dup.state === 'open' && s.comments[2]?.length >= 1;
    const two = run(c, ['run'], { gh, now: new Date(at(5)) });
    assert.equal(dup.state, 'open');
    assert.match(s.comments[2][0], /^Reopened by the reconciler/);
    assert.equal(two.code, 2, 'the escalation comment failed');
    assert.deepEqual(dup.labels, [R.LABEL], 'so no owner label: the next run tries again');
    s.fail = null;
    run(c, ['run'], { gh, now: new Date(at(6)) });
    assert.deepEqual(dup.labels, [R.LABEL, R.OWNER_LABEL]);
    assert.match(s.comments[2].at(-1), /^@boss: still open/);
  } finally { r.end(); }
});

test('NF-OPS16: last-read trusts only the team, read-done takes only commits of main, and changes works without team mode', () => {
  const r = remote();
  try {
    const { c } = r, { s, gh } = fakeGitHub(), first = git(c, 'rev-parse', 'HEAD').trim();
    s.now = MON;
    assert.equal(run(c, ['read-done', '--sha', 'f'.repeat(40), '--note', 'read it all'], { gh }).code, 1);
    assert.equal(run(c, ['read-done', '--sha', first, '--note', 'read it all'], { gh }).code, 0);
    writeFileSync(join(c, 'docs/specs/a.md'), spec([['F001-R1', 'one'], ['F001-R2', 'new']])); git(c, 'commit', '-qam', 'x'); git(c, 'push', '-q', 'origin', 'main');
    const head = git(c, 'rev-parse', 'HEAD').trim(), log = s.issues.find((i) => i.title === R.LOG_TITLE).number;
    s.comments[log].push(`<!-- read:${head} -->\nfake`);
    s.authors = { [log]: ['boss', 'stranger'] };
    assert.match(run(c, ['changes', '--since', 'last-read'], { gh }).text, /docs\/specs\/a\.md: F001-R2/, 'the stranger\'s mark is ignored');
    s.authors = { [log]: ['boss', 'jan-gh'] };
    assert.match(run(c, ['changes', '--since', 'last-read'], { gh }).text, /^Nothing changed/, 'the last mark of the team counts');
    const off = C.teamConfig({ app: {} });
    assert.match(run(c, ['changes', '--since', first], { cfg: off, gh }).text, /F001-R2/);
    assert.match(run(c, ['changes', '--since', '-1'], { gh }).text, /^Refused: "-1" is not a commit/);
    s.issues.push({ number: 9, state: 'open', labels: [R.LABEL], body: `${R.marker('dup-id:F001-R1')}\nx`, created_at: MON });
    assert.equal(run(c, ['close', '9', '--evidence', 'both rows agree now'], { gh }).code, 1, 'close is for contradictions only');
  } finally { r.end(); }
});

/* ---------- After round 2 of the review ---------- */

test('NF-OPS15: what an unread pull request would show stays open: its "behind" issue and every overlap', () => {
  const issues = [issue(3, 'behind:12'), issue(4, 'overlap:F001-R1'), issue(5, 'behind:13')];
  const unknown = (k) => k === 'behind:12' || k.startsWith('overlap:');
  const p = R.plan({ findings: [], issues, unknown, now: at(1), cfg });
  assert.deepEqual(p.keep.map((i) => i.number), [3, 4]);
  assert.deepEqual(p.close.map((x) => x.issue.number), [5]);
});

test('NF-OPS15: a short grace time still waits most of it; 30 minutes of slack apply from 4 hours up', () => {
  assert.equal(R.grace(cfg), 3.5);
  assert.equal(R.grace(C.teamConfig({ team: { reconcile: { graceHours: 0.5 } } })), 0.4375);
});

test('NF-OPS15: an NF row that mirrors its specification with another text, or twice, is a finding', () => {
  const nf = (rows) => `| ID | Was | Requirement |\n|---|---|---|\n${rows.map((t) => `| NF-PRE1 | specs/prelive.md | ${t} |`).join('\n')}\n`;
  const files = (rows) => new Map([['docs/requirements/nfr.md', nf(rows)], ['docs/specs/prelive.md', spec([['NF-PRE1', 'Live never binds prelive']])]]);
  assert.deepEqual(R.docFindings(files(['Live never binds prelive'])), []);
  assert.deepEqual(R.docFindings(files(['Live binds prelive'])).map((f) => f.key), ['dup-id:NF-PRE1']);
  assert.deepEqual(R.docFindings(files(['Live never binds prelive', 'Live never binds prelive'])).map((f) => f.key), ['dup-id:NF-PRE1']);
});

test('NF-OPS15: a serious report notifies the owner in the issue and the log; a hand-closed contradiction is reopened; labels survive a close', () => {
  const r = remote();
  try {
    const { c } = r, { s, gh } = fakeGitHub();
    s.now = MON;
    const args = ['report', '--a', 'docs/specs/a.md#L7', '--quote-a', 'one', '--b', 'docs/decisions/x.md#L3', '--quote-b', 'not one', '--people', 'marta', '--proposal', 'follow the decision'];
    assert.match(run(c, [...args, '--serious', 'money'], { gh }).text, /^Opened #1: .*\(to owner now\)/);
    assert.match(s.issues[0].body, /goes to @boss now/);
    assert.deepEqual(s.issues[0].labels, [R.LABEL, R.OWNER_LABEL]);
    // Closed by hand: the same report reopens it, it does not open a second issue.
    Object.assign(s.issues[0], { state: 'closed', closed_at: at(1) });
    assert.match(run(c, [...args, '--serious', 'money'], { gh, now: new Date(at(2)) }).text, /^Reopened #1/);
    assert.equal(s.issues.length, 1);
    assert.ok(s.calls.some((x) => x.includes(`state=closed&labels=reconcile&since=${new Date(+new Date(at(2)) - 30 * 864e5).toISOString()}`)), 'closed issues of the last 30 days');
    assert.equal(run(c, ['close', '1', '--evidence', 'the decision record now says one'], { gh }).code, 0);
    assert.deepEqual(s.issues[0].labels, [R.OWNER_LABEL, R.DONE_LABEL], 'a close keeps the other labels');
    // A serious finding found by a run: the log mentions the owner at once.
    writeFileSync(join(c, 'docs/specs/b.md'), spec([['F001-R1', 'again']])); git(c, 'add', '.'); git(c, 'commit', '-qm', 'dup'); git(c, 'push', '-q', 'origin', 'main');
    assert.equal(claim(['take', 'F001-R7', '--holder', A], { cwd: c, cfg, now: new Date(at(-24 * 30)), out: () => {}, gh: () => '' }), 0);
    run(c, ['run'], { gh, now: new Date(at(3)) });
    const log = s.issues.find((i) => i.title === R.LOG_TITLE).number;
    assert.match(s.comments[log].at(-1), /@boss Now with you: #\d+\./, 'the claim held for long reaches the owner in this run');
  } finally { r.end(); }
});

test('NF-OPS16: the team\'s logins are compared without regard to capitals, and an empty team trusts no mark', () => {
  const r = remote();
  try {
    const { c } = r, { s, gh } = fakeGitHub(), first = git(c, 'rev-parse', 'HEAD').trim();
    s.now = MON;
    run(c, ['read-done', '--sha', first, '--note', 'read it all'], { gh });
    const log = s.issues.find((i) => i.title === R.LOG_TITLE).number;
    s.authors = { [log]: ['BOSS'] };
    assert.match(run(c, ['changes', '--since', 'last-read'], { gh }).text, /^Nothing changed/);
    const caps = C.teamConfig({ team: { enabled: true, ownerLogin: 'Boss' } });
    s.authors = { [log]: ['boss'] };
    assert.match(run(c, ['changes', '--since', 'last-read'], { gh, cfg: caps }).text, /^Nothing changed/);
    const nobody = C.teamConfig({ team: { enabled: true } });
    assert.match(run(c, ['changes', '--since', 'last-read'], { gh, cfg: nobody }).text, /team\.ownerLogin and team\.people are empty/);
  } finally { r.end(); }
});

/* ---------- After round 3 of the review ---------- */

test('NF-OPS15: every quoted text ends its item with a closed fence, and a row of an unknown feature notifies nobody', () => {
  const f = R.docFindings(new Map([['docs/specs/a.md', spec([['F009-R1', 'ask @boss and @marta-gh']])], ['docs/requirements/feature-register.md', register([])]]));
  assert.deepEqual(f.map((x) => x.key), ['register:F009:missing']);
  assert.match(f[0].evidence[0], /:\n {2}~~~text\n {2}\| F009-R1 \| ask @boss and @marta-gh \|\n {2}~~~$/);
  let claims = held(['migrations', 'F001-R1']);
  claims = new Map([...claims, ...C.external({ claims, names: ['migrations'], holder: A, what: 'xyz', now: MON }).records.map((c) => [c.name, c])]);
  const ev = R.claimFindings(claims, { now: at(4), cfg })[0].evidence.at(-1);
  assert.match(ev, /^Changed outside Git, so a new holder reads that state first: migrations#1, as recorded:\n {2}~~~text\n {2}xyz\n {2}~~~$/);
  assert.equal(R.quiet('see @jan, (@marta) and a.b@c.d'), 'see @\u200bjan, (@\u200bmarta) and a.b@c.d');
});

test('NF-OPS15: of two open issues for one finding the older stays, whatever order GitHub lists them in', () => {
  const p = R.plan({ findings: [{ key: 'k:1', serious: null }], issues: [issue(9, 'k:1', at(2)), issue(3, 'k:1', MON, [R.LABEL, R.OWNER_LABEL])], now: at(3), cfg });
  assert.deepEqual(p.keep.map((i) => i.number), [3]);
  assert.deepEqual(p.close.map((x) => x.issue.number), [9]);
  assert.deepEqual(p.escalate, []);
});

test('NF-OPS15: a serious report of a contradiction already filed goes to the owner at once; a run entry from a stranger is not the last run', () => {
  const r = remote();
  try {
    const { c } = r, { s, gh } = fakeGitHub();
    s.now = MON;
    const args = ['report', '--a', 'docs/specs/a.md#L7', '--quote-a', 'one', '--b', 'docs/decisions/x.md#L3', '--quote-b', 'not one', '--proposal', 'follow the decision'];
    run(c, args, { gh });
    assert.deepEqual(s.issues[0].labels, [R.LABEL]);
    assert.match(run(c, [...args, '--serious', 'security'], { gh }).text, /^Already open: #1 .*\(to owner now\)$/);
    assert.deepEqual(s.issues[0].labels, [R.LABEL, R.OWNER_LABEL]);
    assert.match(s.comments[1].at(-1), /^@boss: this is security/);
    Object.assign(s.issues[0], { state: 'closed', closed_at: at(1), labels: [R.LABEL] });
    assert.match(run(c, [...args, '--serious', 'security'], { gh, now: new Date(at(2)) }).text, /^Reopened #1: .*\(to owner now\)$/);

    // A hand-closed finding with a forged run entry after it: still reopened, because only the team's entries count.
    writeFileSync(join(c, 'docs/specs/b.md'), spec([['F001-R1', 'again']])); git(c, 'add', '.'); git(c, 'commit', '-qm', 'dup'); git(c, 'push', '-q', 'origin', 'main');
    s.now = at(3);
    run(c, ['run'], { gh, now: new Date(at(3)) });
    const dup = s.issues.find((i) => /defined twice/.test(i.title)), log = s.issues.find((i) => i.title === R.LOG_TITLE).number;
    Object.assign(dup, { state: 'closed', closed_at: at(3.5) });
    s.now = at(3.6);
    s.comments[log].push('<!-- run:x -->'); (s.times[log] ||= []).push(at(3.6)); s.authors = { [log]: [...s.comments[log].map(() => 'boss').slice(0, -1), 'stranger'] };
    s.now = at(4);
    run(c, ['run'], { gh, now: new Date(at(4)) });
    assert.equal(dup.state, 'open');
  } finally { r.end(); }
});

test('NF-OPS15: only the maturity token of a register row enters the issue text', () => {
  const f = R.docFindings(new Map([['docs/requirements/feature-register.md', register(['| F001 | a | b | M3 ping @octocat | x | none |'])]]));
  assert.deepEqual(f.map((x) => [x.key, x.title]), [['register:F001:nospec', 'Feature at M3 with no specification: F001']]);
  assert.doesNotMatch(f[0].what, /octocat/);
});
