#!/usr/bin/env node
// npm run closed-tickets: the closed review tickets that no outside review has confirmed yet (rules s. 8, "Closed
// tickets are checked again"; NF-OPS28). A thread runs it before an outside review starts and commits the file.
//
//   npm run closed-tickets                 writes docs/operations/progress/closed-tickets.csv
//   npm run closed-tickets -- --dry-run    prints it
//
// It reads the closed issues with the label "finding" through `gh api`, and the verdicts of earlier reviews from
// docs/operations/progress/verifications.csv. A ticket waits until, after its last closing, a review found it solved or
// our own check refuted the review. So a ticket that was reopened and closed waits again, and so does one whose verdict
// was "Not fixed" or "Inconclusive" and that nobody reopened. It changes nothing on GitHub.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isMain } from './is-main.mjs';

const DIR = 'docs/operations/progress';
export const COLUMNS = 'issue,group,severity,activity,closed_at,closed_as,last_verdict,title';

/** Fields of one CSV line; a quoted field may hold commas and doubled quotes. */
export const fields = (line) => [...line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map((m) => (m[1] ?? m[2] ?? '').replaceAll('""', '"'));
const quote = (v) => (/[",\n]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v);

/** The verdicts of docs/reviews/external/README.md s. 3a that need a row; true: the ticket is solved. */
export const VERDICTS = { 'Verified fixed': true, 'Fixed by our read-back': true, 'Justifiably closed': true, 'Partially fixed': false, 'Not fixed': false, Regressed: false, Inconclusive: false };
const RESULTS = ['confirmed', 'refuted', 'not repeated'];

/** Newest verdict per issue, from verifications.csv: {at, verdict, ends}. A word or a time it cannot read is an error. */
export function verdicts(csv) {
  const out = new Map();
  for (const l of csv.trim().split('\n').slice(1).filter(Boolean)) {
    const [issue, at, , verdict, , result] = fields(l);
    if (!(verdict in VERDICTS) || !RESULTS.includes(result) || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(at)) throw new Error(`verifications.csv: cannot read "${l}"`);
    if (!out.has(issue) || Date.parse(out.get(issue).at) < Date.parse(at)) out.set(issue, { at, verdict, ends: VERDICTS[verdict] !== (result === 'refuted') });
  }
  return out;
}

/** 1 Critical and High; 2 Medium and unrated; 3 other tickets closed without a fix; 4 the rest, Low and fixed. */
const group = (severity, as) => (['critical', 'high'].includes(severity) ? 1 : severity !== 'low' ? 2 : as === 'completed' ? 4 : 3);

/** The waiting tickets, most serious first. issues: closed issues of the REST API. */
export function waiting(issues, known) {
  const label = (i, start) => i.labels.map((l) => l.name || l).filter((n) => n.startsWith(start)).map((n) => n.slice(start.length));
  return issues.filter((i) => !i.pull_request && i.state === 'closed').flatMap((i) => {
    const last = known.get(String(i.number));
    if (last?.ends && Date.parse(last.at) >= Date.parse(i.closed_at)) return [];
    const severity = ['critical', 'high', 'medium', 'low'].find((s) => label(i, 'severity: ').includes(s)) || 'unrated', as = i.state_reason || 'completed';
    return [{ issue: i.number, group: group(severity, as), severity, activity: label(i, 'activity: ').sort().join(' '), closed_at: i.closed_at, closed_as: as, last_verdict: last?.verdict || '', title: i.title }];
  }).sort((a, b) => a.group - b.group || a.issue - b.issue);
}

/** The waiting tickets with the label "fix: dashboard": code cannot prove them, so each needs a read-back (README s. 6, step 3). */
export function readBacks(issues, list) {
  const inCloud = new Set(issues.filter((i) => i.labels.some((l) => (l.name || l) === 'fix: dashboard')).map((i) => i.number));
  return list.map((r) => r.issue).filter((n) => inCloud.has(n));
}

export const toCsv = (list) => [COLUMNS, ...list.map((r) => COLUMNS.split(',').map((c) => quote(String(r[c]).replace(/\s+/g, ' '))).join(','))].join('\n') + '\n';

/** Every closed issue with the label "finding", all pages. */
export function closedFindings(gh) {
  const out = [];
  for (let page = 1; ; page++) {
    const got = JSON.parse(gh(['api', `repos/{owner}/{repo}/issues?labels=finding&state=closed&per_page=100&page=${page}`]));
    out.push(...got);
    if (got.length < 100) return out;
  }
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.some((a) => a !== '--dry-run')) { console.error('usage: npm run closed-tickets [-- --dry-run]'); process.exit(2); }
  const root = join(import.meta.dirname, '..'), seen = join(root, DIR, 'verifications.csv');
  const issues = closedFindings((a) => execFileSync('gh', a, { cwd: root, encoding: 'utf8', maxBuffer: 64 << 20 }));
  const list = waiting(issues, verdicts(existsSync(seen) ? readFileSync(seen, 'utf8') : '')), csv = toCsv(list);
  if (args.length) process.stdout.write(csv); else writeFileSync(join(root, DIR, 'closed-tickets.csv'), csv);
  console.error(`${issues.length} closed finding tickets read, ${list.length} waiting for a check. By group: ${[1, 2, 3, 4].map((g) => list.filter((r) => r.group === g).length).join(', ')}`);
  const cloud = readBacks(issues, list);
  if (cloud.length) console.error(`Need a read-back before the review: ${cloud.map((n) => `#${n}`).join(', ')}`);
}
