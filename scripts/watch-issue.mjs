#!/usr/bin/env node
// Opens or updates the one issue of a scheduled report (docs/operations/run-process.md section 4a; NF-OPS4, NF-OPS5).
//
//   node scripts/watch-issue.mjs "<issue title>" audit    reads all.json and prod.json (npm audit --json, all packages
//                                                         and --omit=dev)
//   node scripts/watch-issue.mjs "<issue title>" check    reads check.txt (output of npm run check), if any
//
// Needs GH_TOKEN, GITHUB_REPOSITORY, RUN_URL and GITHUB_SHA, as GitHub Actions sets them. An open issue with the same
// title gets a comment; otherwise a new issue with labels finding, activity: run, unproven. Uses the REST API only.
// Exit 0: audit clean, nothing written. Exit 1: an issue was opened or commented (the run shows red). Exit 3: the
// audit itself did not run (no registry answer); no issue, the run shows red.
import { readFileSync, existsSync } from 'node:fs';
import { isMain } from './is-main.mjs';

export const LABELS = ['finding', 'activity: run', 'unproven'];
const MAX = 60000;

/** 'error' when npm audit gave no result (registry down, bad lockfile), 'clean' with no advisory, else 'advisories'. */
export function auditState(audit) {
  const v = audit?.metadata?.vulnerabilities;
  if (!audit || audit.error || !v) return 'error';
  return Object.entries(v).some(([k, n]) => k !== 'total' && n > 0) ? 'advisories' : 'clean';
}

/** The body for an npm audit report. audit is the parsed `npm audit --json`; prodExit is '0' when the run without dev
 *  packages found nothing, '1' when it found some, 'unknown' when it did not run. */
export function auditBody(audit, prodExit, runUrl, sha) {
  const counts = audit?.metadata?.vulnerabilities || {};
  const total = Object.entries(counts).filter(([k]) => k !== 'total').reduce((a, [, n]) => a + n, 0);
  const rows = Object.values(audit?.vulnerabilities || {}).map((v) => {
    const via = (v.via || []).filter((x) => typeof x === 'object').map((x) => `${x.title || 'advisory'}${x.url ? ` (${x.url})` : ''}`);
    const how = via.length ? via.join('; ') : `through ${(v.via || []).join(', ')}`;
    return `| ${v.name} | ${v.severity} | ${v.isDirect ? 'direct' : 'transitive'} | ${String(how).replace(/\|/g, '/')} | ${v.fixAvailable ? 'yes' : 'no'} |`;
  });
  const head = [
    `Daily watch D1 (docs/operations/run-process.md section 4a; NF-OPS4). \`npm audit --package-lock-only\` on \`main\` at ${sha} reports ${total} vulnerable package(s): ${Object.entries(counts).filter(([k, n]) => k !== 'total' && n).map(([k, n]) => `${n} ${k}`).join(', ') || 'none counted'}.`,
    `Without dev packages: ${prodExit === '0' ? 'none (dev or build packages only)' : prodExit === 'unknown' ? 'unknown (that audit did not run)' : 'some remain (reaches the page or the Worker build)'}.`,
  ];
  const tail = ['', `Run: ${runUrl}`, '', 'Next: counter-analysis (rules s. 8), then a rating by reachability (run process, section 7). Labelled `unproven` until then.'];
  const table = ['', '| Package | npm severity | Dependency | Advisory | Fix available |', '|---|---|---|---|---|'];
  let size = [...head, ...table, ...tail].join('\n').length + 200;
  for (const row of rows) {
    if (size + row.length + 1 > MAX) { table.push(`| ${rows.length - (table.length - 3)} more rows cut to stay under ${MAX} characters; see the run | | | | |`); break; }
    table.push(row); size += row.length + 1;
  }
  return [...head, ...table, ...tail].join('\n');
}

/** The body for a failed nightly check: the last lines of the output. */
export function checkBody(output, runUrl, sha) {
  const tail = output == null ? 'No output: the run failed before `npm run check` (install or set-up). Read the run.' : '```\n' + output.split('\n').slice(-80).join('\n').slice(-MAX + 2000) + '\n```';
  return [
    `Nightly check D2 (docs/operations/run-process.md section 4a; NF-OPS5). \`npm run check\` failed on \`main\` at ${sha}.`,
    '',
    tail,
    '',
    `Run: ${runUrl}`,
    '',
    'Next: counter-analysis (rules s. 8): run the failing step again on a fresh clone before rating. Labelled `unproven` until then.',
  ].join('\n');
}

/** The open issue with exactly this title, or null. */
export const findOpen = (issues, title) => issues.find((i) => !i.pull_request && i.state === 'open' && i.title === title) || null;

const parse = (text) => { try { return text == null ? null : JSON.parse(text); } catch { return null; } };
const fileReader = (name) => (existsSync(name) ? readFileSync(name, 'utf8') : null);

/** Writes the report; returns the exit code (see the header). fetch, env and read are passed in for the tests. */
export async function run(title, kind, { fetch = globalThis.fetch, env = process.env, read = fileReader } = {}) {
  const repo = env.GITHUB_REPOSITORY, runUrl = env.RUN_URL || '', sha = (env.GITHUB_SHA || '').slice(0, 7);
  const api = async (path, init = {}) => {
    const r = await fetch(`https://api.github.com${path}`, {
      ...init,
      headers: { authorization: `Bearer ${env.GH_TOKEN}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'content-type': 'application/json' },
    });
    if (!r.ok) throw new Error(`${init.method || 'GET'} ${path}: ${r.status} ${await r.text()}`);
    return r.json();
  };
  let body;
  if (kind === 'audit') {
    const all = parse(read('all.json')), prod = parse(read('prod.json'));
    const state = auditState(all);
    if (state === 'error') { console.error(`npm audit did not run: ${all?.error?.summary || all?.message || all?.error?.code || 'no result'}`); return 3; }
    if (state === 'clean') { console.log('npm audit: no advisories'); return 0; }
    const ps = auditState(prod);
    body = auditBody(all, ps === 'error' ? 'unknown' : ps === 'clean' ? '0' : '1', runUrl, sha);
  } else {
    body = checkBody(read('check.txt'), runUrl, sha);
  }
  const open = findOpen(await api(`/repos/${repo}/issues?state=open&labels=finding&per_page=100`), title);
  if (open) {
    await api(`/repos/${repo}/issues/${open.number}/comments`, { method: 'POST', body: JSON.stringify({ body: `Again on ${new Date().toISOString().slice(0, 10)}.\n\n${body}` }) });
    console.log(`commented on #${open.number}`);
  } else {
    const i = await api(`/repos/${repo}/issues`, { method: 'POST', body: JSON.stringify({ title, body, labels: LABELS }) });
    console.log(`opened #${i.number}`);
  }
  return 1;
}

if (isMain(import.meta.url)) {
  const [title, kind] = process.argv.slice(2);
  if (!title || !['audit', 'check'].includes(kind)) { console.error('usage: watch-issue.mjs "<title>" audit|check'); process.exit(2); }
  run(title, kind).then((code) => process.exit(code), (e) => { console.error(e.message); process.exit(1); });
}
