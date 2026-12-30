// The files of the daily figures (docs/operations/progress/README.md; NF-OPS44): their form, what each figure is read
// from, and what a person should look at. `npm run count-figures` reads GitHub with these functions, `npm run figures`
// draws the page. A cell that is empty means "not counted", never 0.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isDay } from './ecosystem.mjs';
import { col, tables } from './trace/model.mjs';
import { fields } from '../scripts/closed-tickets.mjs';

const DIR = 'docs/operations/progress';
export const FILE = `${DIR}/figures.csv`;
export const DAILY = `${DIR}/daily.csv`;
export const COLUMNS = 'date,counted_at,night_run,tests,tests_failed,tests_skipped,test_minutes,own_findings,own_findings_open,past_own_review,past_unsorted,test_questions,test_questions_proven,role_questions,role_questions_yes,check_minutes,highs_before_live'.split(',');
/** What a night run can end in. Only the first is good. */
export const NIGHT = ['green', 'test failed', 'cut off', 'other step failed', 'failed for a cause not read', 'unfinished', 'missing'];
/** One of these labels says, for each issue of an outside review, whether our own review had seen the fault. */
export const SEEN = { missed: 'own review: missed', knew: 'own review: knew', apart: 'own review: not asked' };
const NAMED = new Set(['date', 'counted_at', 'night_run', 'highs_before_live', 'complete', 'note']);

/** The day of a moment, as yyyy-mm-dd in the owner's time zone. */
export const dayOf = (at, timeZone) => new Intl.DateTimeFormat('sv-SE', { timeZone, dateStyle: 'short' }).format(new Date(at));
/** The day n days after a day. */
export const plus = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

/** The rows of one file: {file, columns, rows: [{…cells, line}]}. */
export function readRows(root, file) {
  const [head = '', ...lines] = readFileSync(join(root, file), 'utf8').split('\n');
  const columns = head.trim().split(',');
  return { file, columns, rows: lines.flatMap((l, i) => (l.trim() ? [{ ...Object.fromEntries(columns.map((c, n) => [c, fields(l.trim())[n] ?? ''])), size: fields(l.trim()).length, line: i + 2 }] : [])) };
}
export const readFigures = (root) => ({ figures: readRows(root, FILE), daily: readRows(root, DAILY) });

/** What breaks the form of the two files, as sentences. The page would then show something wrong. */
export function formErrors({ figures, daily }) {
  const out = [];
  if (figures.columns.join() !== COLUMNS.join()) out.push(`${FILE}:1 the columns are not those of checks/figures.mjs`);
  for (const { file, columns, rows } of [figures, daily]) {
    let last = '';
    for (const r of rows) {
      const say = (text) => out.push(`${file}:${r.line} ${text}`);
      if (r.size !== columns.length) say(`has ${r.size} cells instead of ${columns.length}`);
      if (!isDay(r.date)) say(`"${r.date}" is no date, or lies in the future`);
      else if (r.date <= last) say(`${r.date} does not come after ${last}`);
      last = r.date;
      for (const c of columns) if (!NAMED.has(c) && !/^(\d+(\.\d+)?)?$/.test(r[c])) say(`"${r[c]}" under ${c} is no number`);
      if (file === FILE && r.counted_at && Number.isNaN(Date.parse(r.counted_at))) say(`"${r.counted_at}" under counted_at is no time`);
      if (file === FILE && r.night_run && !NIGHT.includes(r.night_run)) say(`"${r.night_run}" is no result of a night run`);
      if (file === FILE && !/^((none|\d+( \d+)*))?$/.test(r.highs_before_live)) say(`"${r.highs_before_live}" is no list of issue numbers`);
    }
  }
  return out;
}

/** What a person should look at, as sentences. */
export function notes({ figures, daily }) {
  const out = [], now = figures.rows.at(-1), day = daily.rows.at(-1);
  if (day && day.date !== now?.date) out.push(`the newest day of daily.csv is ${day.date}, of figures.csv ${now?.date ?? 'none'}`);
  if (!now) return out;
  if (now.night_run && now.night_run !== 'green') out.push(`the night run after ${now.date} ended with "${now.night_run}"`);
  if (Number(now.past_unsorted)) out.push(`${now.past_unsorted} issues of outside reviews do not say whether our own review had seen the fault, or have no rating`);
  const empty = COLUMNS.filter((c) => now[c] === '');
  if (empty.length) out.push(`not counted on ${now.date}: ${empty.join(', ')}`);
  return out;
}

/** The sums that Node's test runner prints at the end of each of its runs: {tests, failed, skipped, minutes}, or null.
 *  A sum that the log does not hold is null too. */
export function testSummary(log) {
  // eslint-disable-next-line no-control-regex
  const text = log.replace(/\u001b\[[0-9;]*m/g, '');
  const sum = (word) => {
    const all = [...text.matchAll(new RegExp(`^(?:\\d{4}-\\S+Z )?(?:ℹ|#) ${word} ([\\d.]+)\\s*$`, 'gm'))];
    return all.length ? all.reduce((n, m) => n + Number(m[1]), 0) : null;
  };
  const tests = sum('tests');
  if (tests === null) return null;
  const ms = sum('duration_ms');
  return { tests, failed: sum('fail'), skipped: sum('skipped'), minutes: ms === null ? null : (ms / 6e4).toFixed(2) };
}

/** How a night run ended, from GitHub's run (undefined: there was none) and its log. */
export function nightResult(run, log = '') {
  if (!run) return 'missing';
  if (run.status !== 'completed') return 'unfinished';
  if (run.conclusion === 'success') return 'green';
  if (testSummary(log)?.failed) return 'test failed';
  return ['cancelled', 'timed_out'].includes(run.conclusion) || /has timed out after|exceeded the maximum execution time/.test(log) ? 'cut off' : 'other step failed';
}

const has = (issue, name) => issue.labels.some((l) => (l.name ?? l) === name);
const ENDED = /^\W*(fixed|accepted|dismissed|refuted|unproven)\b/i;
/** The findings of our own reviews: the rows of each table with a column "End" in the issues "Review findings: …". */
export function ownFindings(issues) {
  let all = 0, open = 0;
  const unread = [];
  for (const i of issues.filter((x) => !x.pull_request && /^Review findings:/.test(x.title))) {
    const ends = tables(i.body ?? '').flatMap((t) => (col(t, 'End') < 0 ? [] : t.rows.map((r) => r.cells[col(t, 'End')] ?? '')));
    if (!ends.length) unread.push(i.number);
    all += ends.length;
    open += ends.filter((x) => !ENDED.test(x)).length;
  }
  return { all, open, unread };
}

/**
 * What got past our own review: the faults that an outside review found, that we rate Medium or higher, and that no
 * review of ours had seen. `numbers` are the issues of findings.csv. A dismissed one does not count. An issue without
 * one of the three labels, or without a rating where that matters, is counted apart as unsorted.
 */
export function pastOwnReview(issues, numbers) {
  const ours = issues.filter((i) => numbers.has(String(i.number)) && !has(i, 'refuted') && !has(i, 'unproven'));
  const rated = (i, list) => list.some((s) => has(i, `severity: ${s}`));
  const missed = ours.filter((i) => has(i, SEEN.missed));
  return {
    past: missed.filter((i) => rated(i, ['critical', 'high', 'medium'])).length,
    unsorted: ours.filter((i) => !Object.values(SEEN).some((l) => has(i, l))).length + missed.filter((i) => !rated(i, ['critical', 'high', 'medium', 'low'])).length,
  };
}

/** Minutes that GitHub bills for jobs: each one in whole minutes, rounded up. null while one is still running. */
export function billedMinutes(jobs) {
  const ran = jobs.filter((j) => j.conclusion !== 'skipped' && j.started_at);
  if (ran.some((j) => !j.completed_at)) return null;
  return ran.reduce((n, j) => n + Math.max(1, Math.ceil((Date.parse(j.completed_at) - Date.parse(j.started_at)) / 6e4)), 0);
}

/** The open issues rated High or Critical that must be closed before the first live release: of kind legal or release. */
export function highsBeforeLive(issues, kinds) {
  return issues.filter((i) => !i.pull_request && i.state === 'open' && ['legal', 'release'].includes(kinds.get(String(i.number)))
    && (has(i, 'severity: high') || has(i, 'severity: critical'))).map((i) => i.number).sort((a, b) => a - b);
}
