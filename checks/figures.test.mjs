// NF-OPS44: the figures that a script counts each morning, and their page (docs/operations/progress/README.md).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createContext, runInContext } from 'node:vm';
import * as f from './figures.mjs';
import { CONFIG, ROOT } from './config.mjs';
import { count, line, merged } from '../scripts/count-figures.mjs';
import { days, page } from '../scripts/figures.mjs';

const TMP = [];
after(() => TMP.forEach((d) => rmSync(d, { recursive: true, force: true })));
const P = 'docs/operations/progress', DAILY = readFileSync(join(ROOT, f.DAILY), 'utf8').split('\n')[0];
/** A project with these files of the daily count; the lists of questions are those of the kit. */
function project(files = {}) {
  const root = mkdtempSync(join(tmpdir(), 'figures-'));
  TMP.push(root);
  cpSync(join(ROOT, 'docs'), join(root, 'docs'), { recursive: true });
  for (const [name, text] of Object.entries(files)) { mkdirSync(dirname(join(root, name)), { recursive: true }); writeFileSync(join(root, name), text); }
  return root;
}
const csv = (columns, ...rows) => `${[columns.join(','), ...rows.map((r) => columns.map((c) => r[c] ?? '').join(','))].join('\n')}\n`;
const figures = (...rows) => csv(f.COLUMNS, ...rows), daily = (...rows) => csv(DAILY.split(','), ...rows);

const SPEC = '2026-01-02T03:00:00.1Z ℹ tests 12\n2026-01-02T03:00:00.1Z ℹ pass 9\n2026-01-02T03:00:00.1Z ℹ fail 2\n2026-01-02T03:00:00.1Z ℹ skipped 1\n2026-01-02T03:00:00.1Z ℹ duration_ms 90000.5\n';

test('NF-OPS44: the sums of the test runner are read from a log, every run of it, in both of its forms', () => {
  assert.deepEqual(f.testSummary(SPEC), { tests: 12, failed: 2, skipped: 1, minutes: '1.50' });
  assert.deepEqual(f.testSummary(`${SPEC}# tests 3\n# fail 0\n# skipped 0\n# duration_ms 30000\n`), { tests: 15, failed: 2, skipped: 1, minutes: '2.00' });
  assert.equal(f.testSummary('\u001b[34mℹ tests 4\u001b[39m\n\u001b[34mℹ fail 0\u001b[39m\nℹ skipped 0\nℹ duration_ms 6000').tests, 4, 'with colours');
  assert.deepEqual(f.testSummary('# tests 5\n'), { tests: 5, failed: null, skipped: null, minutes: null }, 'a sum that is not there is not 0');
  assert.equal(f.testSummary('✔ a test about "ℹ tests 5" (1ms)\nprints ℹ tests 5\nno sums'), null);
});

test('NF-OPS44: only a run that ended well is green', () => {
  const run = (conclusion, status = 'completed') => ({ status, conclusion });
  assert.equal(f.nightResult(undefined), 'missing');
  assert.equal(f.nightResult(run(null, 'in_progress')), 'unfinished');
  assert.equal(f.nightResult(run('success'), SPEC), 'green');
  assert.equal(f.nightResult(run('failure'), SPEC), 'test failed');
  assert.equal(f.nightResult(run('failure'), "##[error]The action 'npm run check' has timed out after 12 minutes."), 'cut off');
  assert.equal(f.nightResult(run('failure'), 'The job has exceeded the maximum execution time of 15m0s'), 'cut off');
  for (const c of ['cancelled', 'timed_out']) assert.equal(f.nightResult(run(c)), 'cut off');
  assert.equal(f.nightResult(run('failure'), 'eslint: 1 problem'), 'other step failed');
});

const issue = (number, title, labels = [], more = {}) => ({ number, title, labels: labels.map((name) => ({ name })), state: 'open', ...more });
const table = (...ends) => `Text.\n\n| No. | Claim | End |\n|---|---|---|\n${ends.map((e, i) => `| ${i + 1} | a \\| b | ${e} |`).join('\n')}\n`;

test('NF-OPS44: the findings of our own reviews are the rows of their tables; a row without an end is open', () => {
  const own = f.ownFindings([
    issue(1, 'Review findings: PR 7', [], { body: table('Fixed, abc', '**Accepted** as it is', 'Dismissed', 'refuted', 'unproven', 'Planned', '', 'Open: fixed soon') }),
    issue(2, 'Review findings: PR 8', [], { body: 'No table.' }),
    issue(3, 'Another issue', [], { body: table('Planned') }),
    issue(4, 'Review findings: PR 9', [], { body: table('Planned'), pull_request: {} }),
  ]);
  assert.deepEqual(own, { all: 8, open: 3, unread: [2] });
});

test('NF-OPS44: past our own review counts missed faults of Medium or higher; what is not sorted is counted apart', () => {
  const { missed, knew, apart } = f.SEEN, all = [
    issue(1, 'a', [missed, 'severity: medium']), issue(2, 'b', [missed, 'severity: high'], { state: 'closed' }), issue(3, 'c', [missed, 'severity: critical']),
    issue(4, 'd', [missed, 'severity: low']), issue(5, 'e', [missed]), issue(6, 'f', [knew, 'severity: high']), issue(7, 'g', [apart, 'severity: high']),
    issue(8, 'h', ['severity: high']), issue(9, 'i', [missed, 'severity: high', 'refuted']), issue(10, 'j', ['unproven']), issue(11, 'k', [missed, 'severity: high']),
  ];
  assert.deepEqual(f.pastOwnReview(all, new Set(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'])), { past: 3, unsorted: 2 }, 'issue 11 is of no outside review');
});

test('NF-OPS44: a job is billed in whole minutes, rounded up; a skipped one is free; a running one gives no sum', () => {
  const job = (seconds, more) => ({ started_at: '2026-01-02T03:00:00Z', completed_at: new Date(Date.parse('2026-01-02T03:00:00Z') + seconds * 1000).toISOString(), conclusion: 'success', ...more });
  assert.equal(f.billedMinutes([job(61), job(60), job(1), job(0), job(500, { conclusion: 'skipped' })]), 5);
  assert.equal(f.billedMinutes([job(61), { started_at: '2026-01-02T03:00:00Z', completed_at: null }]), null);
  assert.equal(f.billedMinutes([]), 0);
});

test('NF-OPS44: the Highs before the first live release are open, rated High or Critical, and of kind legal or release', () => {
  const kinds = new Map([['1', 'legal'], ['2', 'release'], ['3', 'fault'], ['4', 'legal'], ['5', 'legal'], ['6', 'release']]);
  const list = [issue(2, '', ['severity: critical']), issue(1, '', ['severity: high']), issue(3, '', ['severity: high']), issue(4, '', ['severity: medium']), issue(5, '', ['severity: high'], { state: 'closed' }), issue(6, '', ['severity: high'], { pull_request: {} })];
  assert.deepEqual(f.highsBeforeLive(list, kinds), [1, 2]);
});

/** A stand-in for `gh api`: night runs by start time, and the other answers. It fails for an address in `broken`. */
function github({ nights = [], runs = [], issues = [], isPrivate = false, broken = [], log = SPEC, end = '2026-01-02T03:01:01Z' } = {}) {
  const asked = [];
  const gh = (path) => {
    asked.push(path);
    const p = path.replace('repos/{owner}/{repo}', ''), page = Number(p.match(/[?&]page=(\d+)/)?.[1] ?? 1), cut = (list) => list.slice((page - 1) * 100, page * 100);
    const bad = broken.find((b) => p.startsWith(b));
    if (bad) throw Object.assign(new Error('Command failed'), { stderr: `gh: Gone (HTTP 410)\n` });
    const between = (list) => { const [, a, b] = p.match(/created=([\d-]+)\.\.([\d-]+)/); return list.filter((r) => r.created_at.slice(0, 10) >= a && r.created_at.slice(0, 10) <= b); };
    if (p === '') return JSON.stringify({ private: isPrivate });
    if (p.startsWith('/actions/workflows/nightly.yml/runs')) return JSON.stringify({ workflow_runs: cut(between(nights)) });
    if (p.startsWith('/actions/runs?')) return JSON.stringify({ workflow_runs: cut(between(runs)) });
    if (/^\/actions\/runs\/\d+\/attempts\/1$/.test(p)) return JSON.stringify(nights.find((r) => p.includes(`/${r.id}/`)).first);
    if (/^\/actions\/runs\/\d+(\/attempts\/1)?\/jobs/.test(p)) return JSON.stringify({ jobs: [{ id: 5, started_at: '2026-01-02T03:00:00Z', completed_at: end, conclusion: 'success' }] });
    if (p.startsWith('/actions/jobs/5/logs')) return log;
    if (p.startsWith('/issues?')) return JSON.stringify(cut(issues.filter((i) => p.includes('state=all') || i.state === 'open')));
    throw new Error(`not expected: ${p}`);
  };
  return { gh, asked };
}
const run = (id, created_at, conclusion = 'success', more = {}) => ({ id, created_at, conclusion, status: 'completed', event: 'schedule', run_attempt: 1, ...more });
const NOW = Date.parse('2026-01-05T06:00:00Z'), timeZone = 'Europe/Warsaw';

test('NF-OPS44: the first count writes yesterday; its cells come from GitHub and from the files', () => {
  const root = project({ [`${P}/findings.csv`]: 'finding,review,file,reviewer_rating,issue\nX-1,a,b,high,900\n', [`${P}/issue-kinds.csv`]: 'issue,kind\n901,release\n' });
  const many = Array.from({ length: 120 }, (_, i) => issue(i + 1, 'Review findings: PR 1', [], { body: table('Planned'), state: i % 2 ? 'closed' : 'open' }));
  const { gh } = github({ nights: [run(1, '2026-01-05T02:40:00Z')], issues: [...many, issue(900, 'Outside', [f.SEEN.missed, 'severity: high']), issue(901, 'Legal', ['severity: high'])] });
  const { rows, problems } = count({ root, gh, now: NOW, timeZone });
  assert.deepEqual(problems, []);
  assert.equal(rows.length, 1);
  const { test_questions: t, role_questions: r, ...row } = rows[0];
  assert.deepEqual(row, {
    date: '2026-01-04', counted_at: '2026-01-05T06:00:00Z', night_run: 'green', tests: 12, tests_failed: 2, tests_skipped: 1, test_minutes: '1.50',
    own_findings: 120, own_findings_open: 120, past_own_review: 1, past_unsorted: 0, test_questions_proven: 0, role_questions_yes: 0, highs_before_live: '901',
  });
  assert.ok(t > 50 && r > 50);
  writeFileSync(join(root, f.FILE), `${f.COLUMNS.join(',')}\n${line(rows[0])}\n`);
  assert.deepEqual(f.formErrors(f.readFigures(root)), []);
  assert.deepEqual(count({ root, gh: () => assert.fail('nothing to ask'), now: NOW, timeZone }), { rows: [], mended: [], problems: [] }, 'a day is counted once');
});

test('NF-OPS44: a missing day gets its row, with what GitHub still knows of it; a day is that of the owner', () => {
  const root = project({ [f.FILE]: figures({ date: '2026-01-01' }) });
  const { gh } = github({ nights: [run(1, '2026-01-03T02:40:00Z'), run(2, '2026-01-05T02:40:00Z', 'failure'), run(3, '2026-01-04T04:00:00Z', 'failure', { event: 'workflow_dispatch' })] });
  const { rows } = count({ root, gh, now: NOW, timeZone });
  assert.deepEqual(rows.map((r) => [r.date, r.night_run, r.own_findings]), [['2026-01-02', 'green', undefined], ['2026-01-03', 'missing', undefined], ['2026-01-04', 'test failed', 0]]);
  assert.equal(rows[2].highs_before_live, 'none');
  const broken = project({ [f.FILE]: figures({ date: '2026-01-01', night_run: 'fine' }) });
  assert.throws(() => count({ root: broken, gh, now: NOW, timeZone }), /"fine" is no result/, 'nothing is added to a file that breaks the form');
  assert.match(line(rows[1]), /^2026-01-03,2026-01-05T06:00:00Z,missing,,,,,,/);
});

test('NF-OPS44: the row written in a morning holds last night, and a run that starts late is never lost', () => {
  const nights = [run(1, '2026-01-04T02:40:00Z'), run(2, '2026-01-05T02:40:00Z', 'failure')];
  const at = (root, runs, now = NOW, zone = timeZone) => count({ root, gh: github({ nights: runs }).gh, now, timeZone: zone }).rows.map((r) => [r.date, r.night_run]);
  assert.deepEqual(at(project(), nights), [['2026-01-04', 'test failed']], 'the red run of this morning, not the green one of the day before');
  // The count before was at 06:00 and the run started at 06:05: the next count, some minutes later in the day, still has it.
  const root = project({ [f.FILE]: figures({ date: '2026-01-03', counted_at: '2026-01-04T06:00:00Z', night_run: 'missing' }) });
  assert.deepEqual(at(root, [run(1, '2026-01-04T06:05:00Z', 'failure')], NOW + 6e5), [['2026-01-04', 'test failed']]);
  assert.deepEqual(at(root, [run(1, '2026-01-04T05:55:00Z', 'failure')], NOW - 6e5), [['2026-01-04', 'missing']], 'a run counts for one night only');
  const gap = project({ [f.FILE]: figures({ date: '2026-01-02', counted_at: '2026-01-03T06:00:00Z' }) });
  assert.deepEqual(at(gap, [run(1, '2026-01-04T02:40:00Z'), run(2, '2026-01-04T20:00:00Z', 'failure')]), [['2026-01-03', 'green'], ['2026-01-04', 'test failed']], 'a later run of the same date belongs to the next night');
  assert.deepEqual(at(gap, [run(1, '2026-01-04T02:40:00Z', 'failure'), run(2, '2026-01-05T02:40:00Z')]), [['2026-01-03', 'test failed'], ['2026-01-04', 'green']], 'and a bad one marks its own night only');
  // A run that starts at the very moment of a count belongs to the night that ends there, and to no other.
  assert.deepEqual(at(root, [run(1, '2026-01-04T06:00:00Z', 'failure')]), [['2026-01-04', 'missing']]);
  assert.deepEqual(at(root, [run(1, '2026-01-05T06:00:00Z', 'failure')]), [['2026-01-04', 'test failed']]);
  assert.deepEqual(at(project(), [run(1, '2026-01-04T05:00:00Z', 'failure'), run(2, '2026-01-05T02:40:00Z')]), [['2026-01-04', 'green']], 'the first night of a file is one day long');
  // West of UTC the run starts shortly before midnight, or late after it.
  const west = project({ [f.FILE]: figures({ date: '2026-01-01', counted_at: '2026-01-02T10:00:00Z' }) });
  assert.deepEqual(at(west, [run(1, '2026-01-03T02:33:00Z'), run(2, '2026-01-04T03:13:00Z'), run(3, '2026-01-05T02:33:00Z')], Date.parse('2026-01-05T10:00:00Z'), 'America/Sao_Paulo'), [['2026-01-02', 'green'], ['2026-01-03', 'green'], ['2026-01-04', 'green']]);
  assert.deepEqual(at(project(), [], Date.parse('2026-01-04T23:30:00Z')), [['2026-01-04', 'missing']], 'yesterday is that of the owner: it is the 5th in Warsaw');
  const running = count({ root: project(), gh: github({ nights: [run(1, '2026-01-05T02:40:00Z', null, { status: 'in_progress' })] }).gh, now: NOW, timeZone }).rows[0];
  assert.deepEqual([running.night_run, running.tests], ['unfinished', undefined]);
});

test('NF-OPS44: a run that was still going at its count is read again by the next one', () => {
  const row = { date: '2026-01-03', counted_at: '2026-01-04T02:45:00Z', night_run: 'unfinished', own_findings: 7 };
  const text = figures({ date: '2026-01-02', counted_at: '2026-01-03T02:45:00Z', night_run: 'green' }, row), root = project({ [f.FILE]: text });
  const at = (conclusion, more = {}, now = Date.parse('2026-01-05T02:45:00Z')) => count({ root, gh: github({ nights: [run(1, '2026-01-04T02:40:00Z', conclusion, more), run(2, '2026-01-05T02:40:00Z')], ...more }).gh, now, timeZone });
  const { rows, mended } = at('failure');
  assert.deepEqual(mended.map((r) => [r.date, r.night_run, r.tests, r.own_findings]), [['2026-01-03', 'test failed', 12, '7']]);
  assert.deepEqual(rows.map((r) => [r.date, r.night_run]), [['2026-01-04', 'green']], 'and it counts for that night only');
  const lines = merged(text, mended, rows).split('\n');
  assert.deepEqual([lines.length, lines[1], lines[4]], [5, text.split('\n')[1], '']);
  assert.match(lines[2], /^2026-01-03,2026-01-04T02:45:00Z,test failed,12,2,1,1\.50,7,/);
  assert.match(lines[3], /^2026-01-04,/);
  assert.equal(merged(text.trimEnd(), [], rows), merged(text, [], rows), 'a file without a line end at its end');
  assert.equal(at('failure', {}, Date.parse('2026-01-04T05:00:00Z')).mended.length, 1, 'also a second count on the same morning');
  assert.deepEqual(at(null, { status: 'in_progress' }).mended, [], 'it is still going');
  const lost = at('failure', { broken: ['/actions/workflows'] });
  assert.deepEqual(lost.mended, []);
  assert.match(lost.problems.join(), /the night run after 2026-01-03: gh: Gone/);
  const missing = project({ [f.FILE]: text.replace('unfinished', 'missing') });
  assert.deepEqual(count({ root: missing, gh: github({ nights: [run(1, '2026-01-04T02:40:00Z', 'failure')] }).gh, now: NOW, timeZone }).mended, [], 'a night without a run is not read again');
  // A count at 00:30 in Warsaw is still on the day before in UTC; the night ends at that count, not a day earlier.
  const midnight = project({ [f.FILE]: figures({ ...row, counted_at: '2026-01-03T23:30:00Z' }) });
  assert.deepEqual(count({ root: midnight, gh: github({ nights: [run(1, '2026-01-03T23:20:00Z', 'failure')] }).gh, now: Date.parse('2026-01-04T05:00:00Z'), timeZone }).mended.map((r) => r.night_run), ['test failed']);
  // The night of the unfinished row starts at the count before it, not a day before its own.
  const later = project({ [f.FILE]: figures({ date: '2026-01-02', counted_at: '2026-01-03T06:00:00Z', night_run: 'green' }, { ...row, counted_at: '2026-01-04T05:00:00Z' }) });
  const early = [run(1, '2026-01-03T05:30:00Z', 'failure'), run(2, '2026-01-04T02:40:00Z')];
  assert.deepEqual(count({ root: later, gh: github({ nights: early }).gh, now: Date.parse('2026-01-04T07:00:00Z'), timeZone }).mended.map((r) => r.night_run), ['green']);
  // Two days that one count wrote: the older one ended a day before the count.
  const two = project({ [f.FILE]: figures({ date: '2026-01-02', counted_at: '2026-01-04T02:45:00Z', night_run: 'unfinished' }, { date: '2026-01-03', counted_at: '2026-01-04T02:45:00Z', night_run: 'green' }) });
  const nights = [run(1, '2026-01-03T02:40:00Z', 'cancelled'), run(2, '2026-01-04T02:40:00Z')];
  assert.deepEqual(count({ root: two, gh: github({ nights, log: '' }).gh, now: Date.parse('2026-01-04T05:00:00Z'), timeZone }).mended.map((r) => [r.date, r.night_run]), [['2026-01-02', 'cut off']]);
});

test('NF-OPS44: the command writes the mended rows and the new ones into the file; a dry run writes nothing', () => {
  const now = Date.now(), day = (days) => f.plus(f.dayOf(now, CONFIG.app.timeZone), -days), counted = `${day(1)}T12:00:00Z`;
  const text = figures({ date: day(2), counted_at: counted, night_run: 'unfinished', own_findings: 7 }), root = project({ [f.FILE]: text });
  for (const dir of ['checks', 'scripts', 'packages']) if (existsSync(join(ROOT, dir))) cpSync(join(ROOT, dir), join(root, dir), { recursive: true });
  for (const file of ['package.json', 'loop.config.json']) if (existsSync(join(ROOT, file))) cpSync(join(ROOT, file), join(root, file));
  // A stand-in for `gh`: one night run, which was cancelled an hour before the older count.
  const runs = JSON.stringify({ workflow_runs: [run(1, `${day(1)}T11:00:00Z`, 'cancelled')] });
  mkdirSync(join(root, 'bin'));
  writeFileSync(join(root, 'bin/gh'), `#!/bin/sh\ncase "$2" in *nightly.yml*) echo '${runs}';; */jobs*) echo '{"jobs":[]}';; */issues*) echo '[]';; *) echo '{"private":false}';; esac\n`, { mode: 0o755 });
  const command = (...args) => spawnSync(process.execPath, [join(root, 'scripts/count-figures.mjs'), ...args], { cwd: root, encoding: 'utf8', env: { ...process.env, PATH: `${join(root, 'bin')}:${process.env.PATH}` } });
  const file = () => readFileSync(join(root, f.FILE), 'utf8'), dry = command('--dry-run');
  assert.equal(dry.status, 0, dry.stderr);
  assert.equal(file(), text);
  const wrote = command();
  assert.equal(wrote.status, 0, wrote.stderr);
  const lines = file().trimEnd().split('\n');
  assert.deepEqual(lines.slice(1), dry.stdout.trimEnd().split('\n').map((l, i) => (i ? l.replace(/^([^,]*),[^,]*/, `$1,${lines[2].split(',')[1]}`) : l)));
  assert.match(lines[1], new RegExp(`^${day(2)},${counted},cut off,,,,,7,`));
  assert.match(lines[2], new RegExp(`^${day(1)},[^,]+,missing,`));
});

test('NF-OPS44: a run that was started again counts with its first attempt, and a bad run is not hidden by a good one', () => {
  const root = project(), again = run(1, '2026-01-05T02:40:00Z', 'success', { run_attempt: 2, first: run(1, '2026-01-05T02:40:00Z', 'failure') });
  assert.equal(count({ root, gh: github({ nights: [again] }).gh, now: NOW, timeZone }).rows[0].night_run, 'test failed');
  const first = github({ nights: [again] });
  count({ root, gh: first.gh, now: NOW, timeZone });
  assert.ok(first.asked.some((p) => p.includes('/actions/runs/1/attempts/1/jobs')), 'the log is that of the first attempt');
  const two = [run(2, '2026-01-04T20:00:00Z'), run(1, '2026-01-05T02:40:00Z', 'cancelled')];
  for (const nights of [two, [...two].reverse()]) assert.equal(count({ root, gh: github({ nights, log: '' }).gh, now: NOW, timeZone }).rows[0].night_run, 'cut off');
});

test('NF-OPS44: what cannot be read stays empty and is named; the rest is still counted', () => {
  const root = project(), nights = [run(1, '2026-01-05T02:40:00Z')];
  const at = (broken, more = {}) => count({ root, gh: github({ nights, broken, ...more }).gh, now: NOW, timeZone });
  let { rows: [row], problems } = at(['/actions/jobs']);
  assert.deepEqual([row.night_run, row.tests, row.own_findings], ['green', undefined, 0]);
  assert.match(problems[0], /the log of the night run after 2026-01-04: gh: Gone \(HTTP 410\)/);
  ({ rows: [row], problems } = at(['/actions/jobs'], { nights: [run(1, '2026-01-05T02:40:00Z', 'failure')] }));
  assert.equal(row.night_run, 'failed for a cause not read');
  assert.equal(problems.length, 1);
  ({ rows: [row], problems } = at([], { log: 'no sums' }));
  assert.deepEqual([row.night_run, row.tests, problems.length], ['green', undefined, 1]);
  ({ rows: [row], problems } = at(['/actions/workflows']));
  assert.deepEqual([row.night_run, row.own_findings, problems.length], [undefined, 0, 1]);
  ({ rows: [row], problems } = at(['/issues']));
  assert.deepEqual([row.night_run, row.own_findings, row.highs_before_live, problems.length], ['green', undefined, undefined, 2]);
  assert.ok(row.test_questions > 0);
  ({ rows: [row], problems } = at([], { issues: [issue(3, 'Review findings: PR 1', [], { body: 'none' })] }));
  assert.match(problems[0], /without a table with a column "End": #3/);
});

test('NF-OPS44: the minutes of the checks are counted for a private repository only', () => {
  const root = project(), runs = [run(1, '2026-01-04T02:40:00Z'), run(2, '2026-01-04T10:00:00Z', 'failure', { event: 'push' }), run(3, '2026-01-03T10:00:00Z'), run(4, '2026-01-03T23:30:00Z')];
  const open = github({ runs });
  assert.equal('check_minutes' in count({ root, gh: open.gh, now: NOW, timeZone }).rows[0], false);
  assert.ok(!open.asked.some((p) => p.includes('/actions/runs?')));
  const closed = github({ runs, isPrivate: true });
  assert.equal(count({ root, gh: closed.gh, now: NOW, timeZone }).rows[0].check_minutes, 6, 'three runs of the owner\'s day, one of them the day before in UTC');
  assert.ok(closed.asked.some((p) => p.includes('/actions/runs/2/jobs?filter=all')), 'every attempt is billed');
  const { rows: [row], problems } = count({ root, gh: github({ runs, isPrivate: true, end: null }).gh, now: NOW, timeZone });
  assert.equal(row.check_minutes, '');
  assert.match(problems.join(), /minutes of the checks of 2026-01-04: a check is still running/);
});

test('NF-OPS44: a row that breaks the form is named with its line', () => {
  const errors = (a, b = daily()) => f.formErrors(f.readFigures(project({ [f.FILE]: a, [f.DAILY]: b })));
  assert.deepEqual(errors(figures({ date: '2026-01-01', night_run: 'green', tests: 3, highs_before_live: '1 2' }, { date: '2026-01-02', highs_before_live: 'none' })), []);
  const one = (row, text) => assert.deepEqual(errors(figures({ date: '2026-01-02', ...row })), [`${f.FILE}:2 ${text}`]);
  one({ night_run: 'fine' }, '"fine" is no result of a night run');
  one({ counted_at: 'today' }, '"today" under counted_at is no time');
  one({ tests: 'many' }, '"many" under tests is no number');
  one({ highs_before_live: '#4' }, '"#4" is no list of issue numbers');
  for (const date of ['2026-13-02', '2026-02-30', '2999-01-01', 'x']) one({ date }, `"${date}" is no date, or lies in the future`);
  assert.match(errors(figures({ date: '2026-01-02' }, { date: '2026-01-02' })).join(), /:3 2026-01-02 does not come after 2026-01-02/);
  assert.match(errors(`${f.COLUMNS.join(',')}\n2026-01-02,x\n`).join(), /:2 has 2 cells instead of 17/);
  assert.match(errors('date,x\n').join(), /:1 the columns are not those/);
  assert.match(errors(figures(), daily({ date: '2026-01-02', open: 'x' })).join(), /daily\.csv:2 "x" under open is no number/);
  assert.deepEqual(errors(figures(), daily({ date: '2026-01-02', note: '"a, b"' })), [], 'a note is free, and may hold a comma');
});

test('NF-OPS44: the notes name a bad night, issues that are not sorted, empty cells and a file that lags', () => {
  const full = Object.fromEntries(f.COLUMNS.map((c) => [c, '0']));
  const at = (row, day = row.date) => f.notes(f.readFigures(project({ [f.FILE]: figures({ ...full, night_run: 'green', ...row }), [f.DAILY]: daily({ date: day }) })));
  assert.deepEqual(at({ date: '2026-01-02' }), []);
  assert.match(at({ date: '2026-01-02', night_run: 'missing' }).join(), /the night run after 2026-01-02 ended with "missing"/);
  assert.match(at({ date: '2026-01-02', past_unsorted: '3' }).join(), /^3 issues of outside reviews do not say/);
  assert.match(at({ date: '2026-01-02', tests: '' }).join(), /not counted on 2026-01-02: tests$/);
  assert.match(at({ date: '2026-01-02' }, '2026-01-03').join(), /newest day of daily\.csv is 2026-01-03, of figures\.csv 2026-01-02/);
  assert.match(f.notes(f.readFigures(project({ [f.FILE]: figures(), [f.DAILY]: daily({ date: '2026-01-03' }) }))).join(), /of figures\.csv none/);
});

test('NF-OPS44: a broken row stops the page and fails the trace', () => {
  const root = mkdtempSync(join(tmpdir(), 'figures-kit-')), out = join(root, 'page.html');
  TMP.push(root);
  cpSync(ROOT, root, { recursive: true, filter: (x) => !/(^|[/\\])(node_modules|\.git|dist)$/.test(x) });
  const start = (script, ...args) => spawnSync(process.execPath, [join(root, 'scripts', script), ...args], { encoding: 'utf8' });
  assert.equal(start('figures.mjs', '--out', out).status, 0);
  rmSync(out);
  writeFileSync(join(root, f.FILE), figures({ date: '2026-01-02', night_run: 'fine' }));
  assert.equal(start('figures.mjs', '--out', out).status, 1);
  assert.ok(!existsSync(out), 'no page is written');
  const trace = start('trace.mjs');
  assert.equal(trace.status, 1);
  assert.match(trace.stderr, /FORM docs\/operations\/progress\/figures\.csv:2 "fine" is no result/);
});

/** Runs the page's code on a stand-in for the browser's document. */
function open(q, facts = {}, limit = 10) {
  const parts = new Map(), find = (s) => parts.get(s) ?? parts.set(s, { textContent: '', innerHTML: '', insertAdjacentHTML(_, x) { this.innerHTML = x + this.innerHTML; } }).get(s);
  const html = page({ app: 'Shop', repo: 'https://github.com/o/r', commit: 'a'.repeat(40), commitDate: '2026-01-03T00:00:00Z', changed: false, ...facts }, q, limit);
  find('#data').textContent = html.match(/id="data">([\s\S]*?)<\/script>/)[1];
  runInContext(html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>')), createContext({ document: { querySelector: find, querySelectorAll: () => [] }, URL }));
  return { text: (s) => find(s).textContent, html: (s) => find(s).innerHTML, all: () => [...parts].filter(([k]) => k !== '#data').map(([, x]) => x.innerHTML).join('\n') };
}
const read = (a, b) => f.readFigures(project({ [f.FILE]: figures(...a), [f.DAILY]: daily(...b) }));
const D1 = '2026-01-01', D2 = '2026-01-02', D3 = '2026-01-03';

test('NF-OPS44: the page joins both files by day, and says how things stand', () => {
  const q = read([{ date: D1, night_run: 'test failed', tests: 1200, tests_failed: 2 }, { date: D3, night_run: 'green', tests: 1300, past_own_review: 4, past_unsorted: 1, highs_before_live: '12 15' }], [{ date: D1, open: 9 }, { date: D2, open: 7 }, { date: D3, open: 5, fault_high: 0, fault_medium: 10 }]);
  assert.deepEqual(days(q).map((d) => [d.date, d.open, d.tests]), [[D1, '9', '1200'], [D2, '7', undefined], [D3, '5', '1300']]);
  const at = open(q);
  assert.equal(at.text('#title'), '5 issues are open');
  assert.match(at.text('#state'), /^The newest day here is 3 Jan 2026\. All checks of the night after it passed/);
  assert.match(at.html('#now'), /<dt>10<\/dt><dd>Medium faults; the limit is 10<[\s\S]*<dt>1,300<\/dt>[\s\S]*<dt>4<\/dt><dd>faults got past/);
  assert.match(at.text('#limit'), /^New features may go on/);
  assert.match(at.html('#highs'), /href="https:\/\/github\.com\/o\/r\/issues\/12">#12<\/a>, <a[^>]*>#15</);
  assert.equal(at.html('#nights').match(/<i /g).length, 3);
  assert.match(at.html('#nights'), /class="red"[\s\S]*class="dots"[\s\S]*class="full"/);
  assert.match(at.html('#bad'), /after 1 Jan 2026<\/dt><dd>test failed, 2 tests/);
  assert.match(at.text('#unsorted'), /^1 issue of outside reviews is not sorted yet/);
  const calm = open(read([{ date: D1, night_run: 'cut off', highs_before_live: 'none' }], [{ date: D1, open: 1 }]));
  assert.match(calm.text('#state'), /The night run after it was not green: cut off/);
  assert.equal(calm.html('#highs'), 'No legal or release issue rated High is open.');
});

test('NF-OPS44: the page pauses features above the limit, for one High, and says when nobody counted', () => {
  const at = (row) => open(read([], [{ date: D1, ...row }])).text('#limit');
  assert.match(at({ fault_high: 0, fault_medium: 11 }), /^New features pause: 11 Medium faults are open, and the limit is 10/);
  assert.match(at({ fault_high: 1, fault_medium: 0 }), /^New features pause: 1 High or Critical fault open/);
  assert.match(at({}), /not counted/);
  const none = open(read([], []));
  assert.equal(none.text('#title'), 'No day is counted yet');
  assert.ok(!none.html('#open').includes('<svg') && none.html('#open').includes('Not counted yet'));
});

test('NF-OPS44: an older day never stands for the newest one', () => {
  const at = open(read([{ date: D1, night_run: 'green', tests: 431, past_unsorted: 2, highs_before_live: '7' }], [{ date: D1, open: 4, fault_high: 0, fault_medium: 1 }, { date: D2 }]));
  assert.match(at.text('#state'), /newest day here is 2 Jan 2026\. The night run after it is not counted/);
  assert.equal(at.text('#title'), 'Day by day');
  assert.match(at.html('#now'), /<dt>431<\/dt><dd>tests in the night run, on 1 Jan 2026<[\s\S]*<dt>–<\/dt><dd>faults got past our own review</);
  assert.match(at.text('#limit'), /not counted/);
  assert.match(open(read([], [{ date: D1, fault_high: 0, fault_medium: 1 }, { date: D2, fault_medium: 1 }])).text('#limit'), /not counted/);
  assert.match(at.html('#highs'), /^Not counted/);
  assert.equal(at.text('#unsorted'), '');
});

test('NF-OPS44: a gap breaks the line and is never drawn as 0', () => {
  const at = open(read([], [{ date: D1, open: 4 }, { date: D2 }, { date: D3, open: 8 }, { date: '2026-01-04', open: 0 }]));
  const [first] = at.html('#open').split('</figure>');
  assert.match(first, /<path class="line" d="M0\.5 55M2\.5 6L3\.5 104"\/>/);
  assert.equal(first.match(/class="dot"/g).length, 3);
  assert.match(first, /<strong>0<\/strong><output>4 Jan 2026</);
  assert.match(at.html('#all'), /<td>2 Jan 2026<\/td><td>–<\/td>/);
  const jump = open(read([], [{ date: D1, open: 4 }, { date: D3, open: 8 }])).html('#open').split('</figure>')[0];
  assert.match(jump, /d="M0\.5 55M2\.5 6"/, 'a day without a row is a gap too');
});

test('NF-OPS44: every text of the files is escaped', () => {
  const evil = `"'<evil>`, q = read([{ date: D1, night_run: 'green', highs_before_live: '1' }], [{ date: D1, open: 1 }]);
  q.figures.rows[0].night_run = evil; q.figures.rows[0].highs_before_live = evil; q.figures.rows[0].tests_failed = evil;
  const html = open(q, { app: evil, commit: evil, commitDate: evil, home: evil }).all();
  assert.ok(html.split('&#60;evil').length > 4);
  assert.doesNotMatch(html, /<evil|'&#60;evil|"(?:'|&#39;)&#60;evil/);
});
