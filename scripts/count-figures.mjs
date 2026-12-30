#!/usr/bin/env node
// npm run count-figures: adds yesterday's row to docs/operations/progress/figures.csv, and rows for the days that are
// missing before it (docs/operations/progress/README.md, "The figures that a script counts"; NF-OPS44). The daily count
// runs it. It reads GitHub through `gh api` and the files of the repository, and changes nothing on GitHub.
//
//   npm run count-figures                 adds the rows
//   npm run count-figures -- --dry-run    prints them
//
// The night run after a day, its tests and the minutes are read for any day. The other figures describe this moment, so an older
// missing day leaves them empty. A figure that could not be read leaves its cells empty, is named, and gives exit code 1.
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isMain } from './is-main.mjs';
import * as f from '../checks/figures.mjs';
import { allQuestions, readQuestions } from '../checks/questions.mjs';
import { readRoles } from '../checks/role-questions.mjs';
import { CONFIG, ROOT } from '../checks/config.mjs';

const REPO = 'repos/{owner}/{repo}', DAY = 864e5;

/** Every item of a list of GitHub, all pages. `key` names the list inside the answer, if it is not the answer. */
function every(gh, path, key) {
  const out = [];
  for (let page = 1; ; page++) {
    const answer = JSON.parse(gh(`${REPO}/${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`)), got = key ? answer[key] : answer;
    out.push(...got);
    if (got.length < 100) return out;
  }
}

/** The runs that started on a day of the owner's time zone. GitHub filters by UTC days, so the days beside it are read too. */
const runsOf = (gh, path, day, timeZone) => every(gh, `${path}?created=${f.plus(day, -1)}..${f.plus(day, 1)}`, 'workflow_runs').filter((r) => f.dayOf(r.created_at, timeZone) === day);

/** The night run after a day and its tests: the scheduled run that started after `from`, up to `to`. The bad one of two
 *  counts, and a run that was started again counts with its first attempt. */
function night(gh, { day, from, to }, warn) {
  const utc = (ms) => new Date(ms).toISOString().slice(0, 10);
  const runs = every(gh, `actions/workflows/nightly.yml/runs?created=${utc(from)}..${utc(to)}`, 'workflow_runs')
    .filter((r) => r.event === 'schedule' && Date.parse(r.created_at) > from && Date.parse(r.created_at) <= to)
    .map((r) => (r.run_attempt > 1 ? JSON.parse(gh(`${REPO}/actions/runs/${r.id}/attempts/1`)) : r));
  const run = runs.find((r) => r.conclusion !== 'success') ?? runs[0];
  if (run?.status !== 'completed') return { night_run: f.nightResult(run) };
  let log;
  try {
    log = every(gh, `actions/runs/${run.id}/attempts/1/jobs`, 'jobs').map((j) => gh(`${REPO}/actions/jobs/${j.id}/logs`)).join('\n');
  } catch (e) {
    warn(`the log of the night run after ${day}: ${reason(e)}`);
    return { night_run: run.conclusion === 'success' ? 'green' : 'failed for a cause not read' };
  }
  const sum = f.testSummary(log);
  if (!sum && run.conclusion === 'success') warn(`the night run after ${day} is green, and its log shows no number of tests`);
  return { night_run: f.nightResult(run, log), ...(sum && { tests: sum.tests, tests_failed: sum.failed, tests_skipped: sum.skipped, test_minutes: sum.minutes }) };
}

const reason = (e) => String(e.stderr || e.message).trim().split('\n').at(-1);

/** The new rows for figures.csv, oldest first, and what could not be read. `gh(path)` gives the text of an address. */
export function count({ root, gh, now, timeZone }) {
  const problems = [], warn = (text) => problems.push(text), read = f.readFigures(root), yesterday = f.plus(f.dayOf(now, timeZone), -1);
  const errors = f.formErrors(read);
  if (errors.length) throw new Error(errors.join('\n'));
  const last = read.figures.rows.at(-1)?.date ?? f.plus(yesterday, -1), rows = [];
  /** Runs one figure. When it fails, its cells stay empty and the others are still counted. */
  const attempt = (name, make) => {
    try { return make(); } catch (e) { warn(`${name}: ${reason(e)}`); return {}; }
  };
  const isPrivate = last < yesterday && attempt('whether the repository is private', () => ({ is: JSON.parse(gh(REPO)).private })).is;
  // The night of a day ends when that day is counted, on the next morning. Each night starts where the one before ended, so
  // no run falls between two of them, however late GitHub starts it. A missing day ends at the hour of this count.
  let from = Date.parse(read.figures.rows.at(-1)?.counted_at);
  for (let day = f.plus(last, 1); day <= yesterday; day = f.plus(day, 1)) {
    const to = now - (Date.parse(yesterday) - Date.parse(day));
    if (!(from < to)) from = to - DAY;
    rows.push({
      date: day, counted_at: new Date(now).toISOString().replace(/\.\d+/, ''),
      ...attempt(`the night run after ${day}`, () => night(gh, { day, from, to }, warn)),
      ...(isPrivate && attempt(`the minutes of the checks of ${day}`, () => {
        const minutes = f.billedMinutes(runsOf(gh, 'actions/runs', day, timeZone).flatMap((r) => every(gh, `actions/runs/${r.id}/jobs?filter=all`, 'jobs')));
        if (minutes === null) warn(`the minutes of the checks of ${day}: a check is still running`);
        return { check_minutes: minutes ?? '' };
      })),
    });
    from = to;
  }
  if (rows.length) {
    Object.assign(rows.at(-1), attempt('the findings', () => {
      const issues = every(gh, 'issues?labels=finding&state=all'), own = f.ownFindings(issues);
      const numbers = new Set(f.readRows(root, 'docs/operations/progress/findings.csv').rows.map((r) => r.issue).filter(Boolean));
      if (own.unread.length) warn(`issues of our own reviews without a table with a column "End": ${own.unread.map((n) => `#${n}`).join(', ')}`);
      const { past, unsorted } = f.pastOwnReview(issues, numbers);
      return { own_findings: own.all, own_findings_open: own.open, past_own_review: past, past_unsorted: unsorted };
    }), attempt('the Highs before the first live release', () => {
      const kinds = new Map(f.readRows(root, 'docs/operations/progress/issue-kinds.csv').rows.map((r) => [r.issue, r.kind]));
      return { highs_before_live: f.highsBeforeLive(every(gh, 'issues?state=open'), kinds).join(' ') || 'none' };
    }), attempt('the questions', () => {
      const tests = allQuestions(readQuestions(root)), roles = allQuestions(readRoles(root));
      return {
        test_questions: tests.length, test_questions_proven: tests.filter((q) => q.answer === 'Proven').length,
        role_questions: roles.length, role_questions_yes: roles.filter((q) => q.today === 'Yes').length,
      };
    }));
  }
  return { rows, problems };
}

/** One row as a line of the file. */
export const line = (row) => f.COLUMNS.map((c) => row[c] ?? '').join(',');

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.some((a) => a !== '--dry-run')) { console.error('usage: npm run count-figures [-- --dry-run]'); process.exit(2); }
  const gh = (path) => execFileSync('gh', ['api', path], { cwd: ROOT, encoding: 'utf8', maxBuffer: 256 << 20, stdio: ['ignore', 'pipe', 'pipe'] });
  const { rows, problems } = count({ root: ROOT, gh, now: Date.now(), timeZone: CONFIG.app.timeZone });
  const text = rows.map((r) => `${line(r)}\n`).join('');
  if (args.length) process.stdout.write(text); else if (text) appendFileSync(join(ROOT, f.FILE), (readFileSync(join(ROOT, f.FILE), 'utf8').endsWith('\n') ? '' : '\n') + text);
  console.error(rows.length ? `${rows.length === 1 ? 'one day' : `${rows.length} days`} counted, up to ${rows.at(-1).date}` : 'yesterday is counted already; to count it again, take its row out first');
  for (const p of problems) console.error(`NOT COUNTED ${p}`);
  if (problems.length) process.exitCode = 1;
}
