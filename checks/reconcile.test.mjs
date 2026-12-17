// NF-OPS15 NF-OPS16: the Great Reconciler and the sync helper (rules s. 19, docs/team-work.md s. 9 and 10). The first
// part tests the decisions on plain data; the second runs the tool against a real Git remote with a recorded GitHub.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import * as C from './claims.mjs';
import * as R from './reconcile.mjs';
import { ROOT } from './config.mjs';
import { main, parseArgs } from '../scripts/reconcile.mjs';
import { main as claim } from '../scripts/claim.mjs';

const cfg = C.teamConfig({ app: { timeZone: 'Europe/Warsaw' }, github: { owner: 'boss' }, team: { enabled: true, people: { marta: 'marta-gh', jan: 'jan-gh' } } });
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
  assert.match(f[0].evidence.join('\n'), /docs\/specs\/a\.md#L7.*answers 200[\s\S]*docs\/specs\/b\.md#L7.*answers 204/);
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
  const early = R.plan({ findings: f, issues: [issue(3, 'dup-id:F001-R1'), issue(5, `claim:${A}:long`)], now: at(3.9), cfg });
  assert.deepEqual(early.escalate.map((e) => e.issue.number), [5]);
  const later = R.plan({ findings: f, issues: [issue(3, 'dup-id:F001-R1'), issue(5, `claim:${A}:long`, MON, [R.LABEL, R.OWNER_LABEL])], now: at(4), cfg });
  assert.deepEqual(later.escalate.map((e) => e.issue.number), [3]);
  const friday = R.plan({ findings: f.slice(0, 1), issues: [issue(3, 'dup-id:F001-R1', '2026-12-18T17:00:00Z')], now: '2026-12-21T08:00:00Z', cfg });
  assert.deepEqual(friday.escalate, [], 'Friday 18:00 to Monday 09:00 Warsaw holds 3 working hours');
  assert.match(R.escalation(later.escalate[0], { cfg }), /^@boss: still open after 4 h working hours/);
});

test('NF-OPS15: a contradiction stays open until a reading closes it, and escalates like the others', () => {
  const p = R.plan({ findings: [], issues: [issue(6, 'contradiction:abc'), issue(7, 'contradiction:abc')], now: at(5), cfg });
  assert.deepEqual(p.close, []);
  assert.deepEqual(p.keep.map((i) => i.number), [6], 'a second issue with the same key is not counted twice');
  assert.deepEqual(p.escalate.map((e) => e.issue.number), [6]);
});

test('NF-OPS15: an issue body carries its key, the evidence, the people, the proposal and the next step; serious ones carry the owner label', () => {
  const f = R.contradiction({ a: 'docs/specs/a.md#L7', b: 'docs/specs/b.md#L3', quoteA: 'one', quoteB: 'two', proposal: 'keep one', people: ['marta'], serious: 'security', cfg });
  const i = R.issueFor(f, { cfg });
  assert.equal(R.keyOf(i.body), f.key);
  assert.deepEqual(i.labels, [R.LABEL, R.OWNER_LABEL]);
  for (const re of [/\*\*Evidence:\*\*/, /> one/, /> two/, /@marta-gh/, /\*\*Proposal:\*\* keep one/, /goes to @boss now/, /never decides/]) assert.match(i.body, re);
  assert.match(R.issueFor({ ...f, serious: null }, { cfg }).body, /Still open after 4 working hours, it goes to @boss/);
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
  const s = { issues: [], comments: {}, calls: [] };
  const gh = (args, input) => {
    const method = args[1] === '-X' ? args[2] : 'GET', path = args[1] === '-X' ? args[3] : args[1], data = input ? JSON.parse(input) : null;
    s.calls.push(`${method} ${path.replace(/[?&]per_page=100&page=\d+/, '')}`);
    let m;
    if (method === 'GET' && (m = path.match(/issues\?state=open&labels=([^&]+)/))) {
      const page = +path.match(/[?&]page=(\d+)/)[1];
      return JSON.stringify(page > 1 ? [] : s.issues.filter((i) => i.state === 'open' && i.labels.includes(decodeURIComponent(m[1]))).map((i) => ({ ...i, labels: i.labels.map((name) => ({ name })) })));
    }
    if (method === 'GET' && /pulls\?state=open/.test(path)) return JSON.stringify(+path.match(/[?&]page=(\d+)/)[1] > 1 ? [] : prs);
    if (method === 'GET' && (m = path.match(/issues\/(\d+)\/comments/))) return JSON.stringify(+path.match(/[?&]page=(\d+)/)[1] > 1 ? [] : (s.comments[m[1]] || []).map((body) => ({ body })));
    if (method === 'POST' && /\/issues$/.test(path)) { const n = s.issues.length + 1; s.issues.push({ number: n, state: 'open', created_at: s.now, ...data }); return JSON.stringify({ number: n }); }
    if (method === 'POST' && (m = path.match(/issues\/(\d+)\/comments/))) { (s.comments[m[1]] ||= []).push(data.body); return '{}'; }
    if (method === 'POST' && (m = path.match(/issues\/(\d+)\/labels/))) { s.issues[m[1] - 1].labels.push(...data.labels); return '[]'; }
    if (method === 'PATCH' && (m = path.match(/issues\/(\d+)$/))) { Object.assign(s.issues[m[1] - 1], data); return '{}'; }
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

    const { s, gh } = fakeGitHub([{ number: 12, user: { login: 'jan-gh' }, body: 'Claims: F001-R2#1' }]);
    s.now = at(5);
    const first = run(c, ['run'], { gh, now: new Date(at(5)) });
    assert.equal(first.code, 0, first.text);
    const titles = s.issues.filter((i) => i.labels.includes(R.LABEL)).map((i) => i.title);
    assert.deepEqual(titles, [`Claim expired: ${A} (F001-R5#1)`, 'Requirement ID defined twice: F001-R1', 'Pull request #12 works on an older text of F001-R2']);
    const log = s.issues.find((i) => i.title === R.LOG_TITLE);
    assert.ok(log.labels.includes(R.LOG_LABEL));
    assert.match(s.comments[log.number][0], /3 open\.[\s\S]*New: #1, #2, #3\./);
    assert.match(first.text, /3 open/);

    // The same state again: nothing new opens. Four working hours later all three go to the owner, once.
    const again = run(c, ['run'], { gh, now: new Date(at(6)) });
    assert.equal(again.code, 0, again.text);
    assert.equal(s.issues.length, 4);
    run(c, ['run'], { gh, now: new Date(at(10)) });
    assert.deepEqual(s.issues.filter((i) => i.labels.includes(R.OWNER_LABEL)).map((i) => i.number), [1, 2, 3]);
    assert.match(s.comments[1].at(-1), /^@boss: still open after/);
    run(c, ['run'], { gh, now: new Date(at(11)) });
    assert.equal(s.comments[1].length, 1, 'escalated once');

    // The duplicate row is removed and the claim released: their issues close, with a reason.
    git(c, 'rm', '-q', 'docs/specs/b.md'); git(c, 'commit', '-qm', 'one row'); git(c, 'push', '-q', 'origin', 'main');
    assert.equal(claim(['release', '--holder', A], { cwd: c, cfg, now: new Date(at(11)), out: () => {}, gh: () => '' }), 0);
    run(c, ['run'], { gh, now: new Date(at(12)) });
    assert.deepEqual(s.issues.filter((i) => i.state === 'open' && i.labels.includes(R.LABEL)).map((i) => i.number), [3]);
    assert.match(s.comments[2].at(-1), /Closed by the reconciler run on main [0-9a-f]{12}: the cause is gone/);
    assert.match(s.comments[log.number].at(-1), /1 open\.\n- #3 .* \(to owner\)\nClosed: #1, #2\./);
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
