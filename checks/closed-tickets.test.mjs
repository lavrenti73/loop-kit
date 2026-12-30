// The list of closed tickets that wait for a second look (NF-OPS28).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { closedFindings, COLUMNS, fields, readBacks, toCsv, verdicts, VERDICTS, waiting } from '../scripts/closed-tickets.mjs';
import { ROOT } from './config.mjs';

const HEAD = 'issue,checked_at,commit,verdict,evidence,our_result,decided\n';
const issue = (number, severity, over = {}) => ({ number, title: `T${number}`, state: 'closed', state_reason: 'completed', closed_at: '2026-01-10T00:00:00Z', labels: [{ name: 'finding' }, ...(severity ? [{ name: `severity: ${severity}` }] : []), { name: 'activity: A1' }], ...over });
const ids = (list) => list.map((r) => r.issue);

test('NF-OPS28: a ticket waits until a verdict after its last closing says that it is solved', () => {
  const v = (day, verdict, result = 'confirmed', n = 5) => `${n},2026-01-${day}T00:00:00Z,abc,${verdict},"path, line",${result},\n`;
  const list = (rows) => ids(waiting([issue(5, 'low')], verdicts(HEAD + rows)));
  assert.deepEqual(list(''), [5]);
  for (const good of ['Verified fixed', 'Fixed by our read-back', 'Justifiably closed']) {
    for (const r of ['confirmed', 'not repeated']) assert.deepEqual(list(v(11, good, r)), [], `${good}, ${r}`);
    assert.deepEqual(list(v(11, good, 'refuted')), [5], `${good}, but our own check refuted it`);
  }
  for (const bad of ['Partially fixed', 'Not fixed', 'Regressed', 'Inconclusive']) {
    assert.deepEqual(list(v(11, bad)), [5], `${bad}, and nobody reopened it`);
    assert.deepEqual(list(v(11, bad, 'refuted')), [], `${bad}, refuted by our own check`);
  }
  assert.deepEqual(list(v(10, 'Verified fixed')), [], 'at the same time');
  assert.deepEqual(list(v('09', 'Verified fixed')), [5], 'closed again after the verdict');
  assert.deepEqual(list(v(12, 'Not fixed') + v(11, 'Verified fixed')), [5], 'the newest verdict counts, in any order of rows');
  assert.deepEqual(list(v(11, 'Not fixed') + v(12, 'Verified fixed')), []);
  assert.deepEqual(list(v(11, 'Verified fixed', 'confirmed', 55)), [5]);
});

test('NF-OPS28: a verdict, a result or a time that cannot be read is an error, never a pass', () => {
  for (const l of ['5,2026-01-11T00:00:00Z,abc,Not checked,,confirmed,', '5,2026-01-11T00:00:00Z,abc,verified fixed,,confirmed,', '5,2026-01-11T00:00:00Z,abc,Verified fixed,,,', '5,2026-01-11,abc,Verified fixed,,confirmed,', '5,2026-01-11 13:00,abc,Verified fixed,,confirmed,']) assert.throws(() => verdicts(HEAD + l), /cannot read/, l);
});

test('NF-OPS28: the verdicts are those of the instructions for the reviewer', () => {
  const md = readFileSync(join(ROOT, 'docs/reviews/external/README.md'), 'utf8'), table = md.slice(md.indexOf('| Verdict | Use it when'));
  const named = [...table.slice(0, table.indexOf('\n\n')).matchAll(/^\| ([^|]+) \|/gm)].map((m) => m[1]).filter((n) => !/^(Verdict|-+)$/.test(n));
  assert.deepEqual(named.sort(), [...Object.keys(VERDICTS), 'Not checked'].sort());
});

test('NF-OPS28: the groups put the serious tickets first; open issues and pull requests are left out', () => {
  const got = waiting([issue(9, 'low'), issue(8, 'low', { state_reason: 'not_planned' }), issue(7, null), issue(6, 'medium'), issue(4, 'high', { state_reason: 'not_planned' }), issue(30, 'critical'), issue(2, 'high', { state: 'open' }), issue(1, 'high', { pull_request: {} })], new Map());
  assert.deepEqual(got.map((r) => [r.issue, r.group]), [[4, 1], [30, 1], [6, 2], [7, 2], [8, 3], [9, 4]]);
  assert.equal(got[3].severity, 'unrated');
  const two = issue(1, 'low', { state_reason: null }); two.labels.push({ name: 'severity: high' }, { name: 'activity: A16' });
  assert.deepEqual(waiting([two], new Map()).map((r) => [r.severity, r.activity, r.closed_as]), [['high', 'A1 A16', 'completed']]);
});

test('NF-OPS28: a waiting ticket about a cloud setting is named for a read-back; another one, or one that no longer waits, is not', () => {
  const cloud = (n) => { const i = issue(n, 'low'); i.labels.push({ name: 'fix: dashboard' }); return i; };
  const issues = [cloud(5), cloud(6), issue(7, 'low')], seen = verdicts(`${HEAD}6,2026-01-11T00:00:00Z,abc,Fixed by our read-back,"read at 09:00",confirmed,\n`);
  assert.deepEqual(readBacks(issues, waiting(issues, seen)), [5]);
});

test('NF-OPS28: a title with a comma, a quote or a line break stays one field of one line', () => {
  const csv = toCsv(waiting([issue(5, 'low', { title: 'a, "b"\nc' })], new Map())), lines = csv.trim().split('\n');
  assert.equal(lines.length, 2); assert.equal(lines[0], COLUMNS);
  assert.equal(fields(lines[1]).length, COLUMNS.split(',').length); assert.equal(fields(lines[1]).at(-1), 'a, "b" c');
  assert.deepEqual(fields('5,,"x, ""y""",'), ['5', '', 'x, "y"', '']);
});

test('NF-OPS28: every page of the closed issues is read', () => {
  const asked = [];
  const all = closedFindings(([, url]) => { asked.push(url); return JSON.stringify(Array.from({ length: asked.length < 3 ? 100 : 1 }, (_, i) => ({ number: i }))); });
  assert.equal(all.length, 201); assert.match(asked[2], /labels=finding&state=closed&per_page=100&page=3$/);
});

test('NF-OPS28: verifications.csv has the columns that the list reads', () => {
  assert.equal(readFileSync(join(ROOT, 'docs/operations/progress/verifications.csv'), 'utf8').split('\n')[0] + '\n', HEAD);
});
