#!/usr/bin/env node
// npm run reconcile: the Great Reconciler (docs/team-work.md s. 10, rules s. 19), and the sync helper of s. 9.
//
//   npm run reconcile -- run [--dry]        claims, documents and open pull requests; issues and one log entry
//   npm run reconcile -- report --a <path#Ln> --quote-a "<text>" --b <path#Ln> --quote-b "<text>"
//                       --people marta,jan --proposal "<how to solve it>" [--serious money|security|live-data|owner-decision]
//   npm run reconcile -- close <issue> --evidence "<both texts now agree: links>"     a contradiction, after reading
//   npm run reconcile -- read-done --sha <commit> --note "<what was read>"             the reading part of a run is done
//   npm run reconcile -- changes --since <commit|last-read> [--to <commit>]          what changed on main, for a sync
//
// The script part ("run") is the workflow "Reconciler", three times per working day. The reading part (contradictions
// in meaning) is a Claude Review thread that the owner's coordinator starts on the same schedule: it reads what
// "changes --since last-read" lists, files each contradiction with "report", then runs "read-done".
// It reads GitHub and Git and writes only issues and comments. It never changes a claim, a branch or a pull request.
//
// Exit 0: done. 1: refused. 2: usage, Git or GitHub error.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as C from '../checks/claims.mjs';
import * as R from '../checks/reconcile.mjs';
import { Store } from './claim.mjs';

const REMOTE = 'origin', MAIN = 'refs/reconcile/main';
const OPTIONS = ['a', 'b', 'quote-a', 'quote-b', 'people', 'proposal', 'serious', 'evidence', 'sha', 'note', 'since', 'to'];
const FLAGS = ['dry'];
/** Options that take free text: their value may start with "--". */
const TEXT = ['quote-a', 'quote-b', 'proposal', 'evidence', 'note'];
const DOCS = /^docs\/(specs\/.*|requirements\/nfr|requirements\/feature-register)\.md$/;
const ROWS = /^docs\/(specs\/.*|requirements\/nfr)\.md$/;

/** {command, names, ...options}. */
export function parseArgs(argv) {
  const out = { command: argv[0], names: [] };
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { out.names.push(a); continue; }
    const k = a.slice(2), key = k.replace(/-(\w)/g, (_, c) => c.toUpperCase());
    if (FLAGS.includes(k)) { out[key] = true; continue; }
    if (!OPTIONS.includes(k)) throw new Error(`unknown option "${a}"`);
    const v = argv[++i];
    if (v === undefined || (v.startsWith('--') && !TEXT.includes(k))) throw new Error(`${a} needs a value`);
    out[key] = v;
  }
  return out;
}

/** GitHub through `gh api` (REST only: Claude Code sessions refuse GraphQL). */
export class GitHub {
  constructor(gh) { this.gh = gh; }
  get(path) { return JSON.parse(this.gh(['api', path]) || 'null'); }
  send(method, path, data) { return JSON.parse(this.gh(['api', '-X', method, path, '--input', '-'], JSON.stringify(data)) || 'null'); }
  /** Every page of a list; `--paginate` can stop after one page in some sessions. */
  all(path) {
    const out = [];
    for (let page = 1; page < 50; page++) {
      const part = this.get(`${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`) || [];
      out.push(...part);
      if (part.length < 100) break;
    }
    return out;
  }
  openIssues(label) { return this.issues(`state=open&labels=${encodeURIComponent(label)}`); }
  /** Issues closed in the last 30 days, newest first: a finding closed by hand is reopened from here. */
  closedIssues(label, now) {
    const since = new Date(+new Date(now) - 30 * 864e5).toISOString();
    return this.issues(`state=closed&labels=${encodeURIComponent(label)}&since=${since}&sort=updated&direction=desc`);
  }
  issues(query) {
    return this.all(`repos/{owner}/{repo}/issues?${query}`).filter((i) => !i.pull_request)
      .map((i) => ({ number: i.number, title: i.title, body: i.body || '', createdAt: i.created_at, closedAt: i.closed_at || null, labels: (i.labels || []).map((l) => (typeof l === 'string' ? l : l.name)) }));
  }
  create(issue) { return this.send('POST', 'repos/{owner}/{repo}/issues', issue).number; }
  comment(n, body) { this.send('POST', `repos/{owner}/{repo}/issues/${n}/comments`, { body }); }
  label(n, labels) { this.send('POST', `repos/{owner}/{repo}/issues/${n}/labels`, { labels }); }
  /** Closes an issue and swaps the label "reconcile" for "reconcile done", so that the closed issues that still carry
   *  "reconcile" are exactly those closed by hand. */
  close(n, labels) { this.send('PATCH', `repos/{owner}/{repo}/issues/${n}`, { state: 'closed', state_reason: 'completed', labels: [...labels.filter((l) => l !== R.LABEL), R.DONE_LABEL] }); }
  reopen(n) { this.send('PATCH', `repos/{owner}/{repo}/issues/${n}`, { state: 'open' }); }
}

/** Text of a file at a commit, or '' when it does not exist there. */
const at = (store, ref, f) => { try { return store.git(['show', `${ref}:${f}`]); } catch { return ''; } };
const listAt = (store, ref, re) => store.git(['ls-tree', '-r', '--name-only', ref, 'docs/']).split('\n').filter((f) => re.test(f));

/** Fetches main and returns its commit. */
function fetchMain(store) {
  store.git(['fetch', '--quiet', '--no-tags', REMOTE, `+refs/heads/main:${MAIN}`]);
  return store.git(['rev-parse', MAIN]).trim();
}

/** Requirement IDs whose row changed between two commits. */
function movedRows(store, from, to) {
  const files = store.git(['diff', '--name-only', '--no-renames', '-z', from, to, '--', 'docs/']).split('\0').filter((f) => ROWS.test(f));
  return R.rowsChanged(files.map((f) => [at(store, from, f), at(store, to, f)]));
}

/** The open pull requests with what they change and what moved under them on main. A pull request on another branch
 *  (a stack) is compared with that branch, so it does not count the rows of the one below. One that cannot be read is
 *  skipped and named in the log; it does not stop the run. */
function pullRequests(store, gh, main) {
  const prs = [], skipped = [];
  for (const p of gh.all('repos/{owner}/{repo}/pulls?state=open')) {
    try {
      const ref = `refs/reconcile/pr/${p.number}`, base = `refs/reconcile/base/${p.number}`;
      store.git(['fetch', '--quiet', '--no-tags', REMOTE, `+refs/pull/${p.number}/head:${ref}`, `+refs/heads/${p.base.ref}:${base}`]);
      const own = store.git(['merge-base', base, ref]).trim(), fromMain = store.git(['merge-base', main, ref]).trim();
      prs.push({ number: p.number, author: p.user?.login || 'unknown', draft: !!p.draft, rows: movedRows(store, own, ref), claims: R.claimedIds(p.body), movedOnMain: movedRows(store, fromMain, main) });
    } catch (e) {
      skipped.push({ number: p.number, why: R.quiet(String(e.stderr || e.message).trim().split('\n')[0]) });
    }
  }
  return { prs, skipped };
}

/** One run of the script part. Returns the log entry. */
function run(o, { store, gh, cfg, now, out }) {
  const main = fetchMain(store);
  const files = new Map(listAt(store, main, DOCS).map((f) => [f, at(store, main, f)]));
  const { claims } = store.read();
  const tips = store.tips([...claims.values()].filter((c) => c.state !== 'released').map((c) => c.branch));
  const { prs, skipped: unread } = pullRequests(store, gh, main);
  const findings = [...R.claimFindings(claims, { now, tips, cfg }), ...R.docFindings(files), ...R.prFindings(prs)];
  // What an unread pull request would have shown stays as it is: its "behind" issue, and every overlap.
  const gone = new Set(unread.map((x) => x.number)), skipped = unread.map((x) => `pull request #${x.number} (${x.why})`);
  const unknown = (k) => (k.startsWith('behind:') && gone.has(+k.slice(7))) || (gone.size > 0 && k.startsWith('overlap:'));
  // A run entry counts from the workflow's token or from the team, not from anyone who can comment.
  const runners = new Set(['github-actions[bot]', cfg.ownerLogin, ...Object.values(cfg.people)].filter(Boolean).map((x) => x.toLowerCase()));
  const log = logIssue(gh, !o.dry), lastRun = log && gh.all(`repos/{owner}/{repo}/issues/${log}/comments`).filter((c) => /<!-- run:/.test(String(c.body)) && runners.has(String(c.user?.login).toLowerCase())).at(-1)?.created_at || null;
  const issues = gh.openIssues(R.LABEL), p = R.plan({ findings, issues, closed: gh.closedIssues(R.LABEL, now), lastRun, unknown, now, cfg });
  if (o.dry) {
    out([`Dry run on main ${main.slice(0, 12)}: ${findings.length} findings.`, ...p.open.map((f) => `open: ${f.title}`), ...p.close.map((x) => `close: #${x.issue.number} ${x.issue.title}`),
      ...p.reopen.map((x) => `reopen: #${x.issue.number} ${x.issue.title}`), ...p.escalate.map((x) => `to owner: #${x.issue.number} ${x.issue.title}`),
      ...p.keep.map((i) => `keep: #${i.number} ${i.title}`), ...skipped.map((x) => `not read: ${x}`)].join('\n'));
    return 0;
  }
  const opened = [], closed = [], escalated = [], open = [...p.keep];
  for (const f of p.open) {
    const issue = R.issueFor(f, { cfg }), n = gh.create(issue);
    opened.push(n);
    open.push({ number: n, title: issue.title, labels: issue.labels });
    if (f.serious) escalated.push(n);
  }
  for (const { issue } of p.reopen) {
    gh.reopen(issue.number);
    gh.comment(issue.number, `Reopened by the reconciler run on main ${main.slice(0, 12)}: the cause is still there. Correct the text or the claim; the next run closes the issue when the cause is gone.`);
    open.push(issue);
  }
  for (const { issue, reason } of p.close) {
    gh.comment(issue.number, `Closed by the reconciler run on main ${main.slice(0, 12)}: ${reason}.`);
    gh.close(issue.number, issue.labels);
    closed.push(issue.number);
  }
  for (const e of p.escalate) {
    // The comment first: if it fails, the issue has no label yet and the next run tries again.
    gh.comment(e.issue.number, R.escalation(e, { cfg }));
    gh.label(e.issue.number, [R.OWNER_LABEL]);
    escalated.push(e.issue.number);
  }
  const entry = R.logEntry({ now, sha: main, open: open.sort((a, b) => a.number - b.number), opened, closed, escalated, skipped, cfg });
  gh.comment(log, entry);
  out(entry.split('\n').slice(1).join('\n'));
  return 0;
}

/** The open log issue, created on the first run. */
function logIssue(gh, create = true) {
  const found = gh.openIssues(R.LOG_LABEL).find((i) => i.title === R.LOG_TITLE);
  if (found) return found.number;
  if (!create) return null;
  return gh.create({ title: R.LOG_TITLE, labels: [R.LOG_LABEL], body: 'One comment per reconciler run, and one per reading of the documents (docs/team-work.md s. 10). A run that did not happen leaves no comment: the weekly run R-CLM and each coordinator at the start of the day look at the date of the last one.' });
}

/** The commit of the last finished reading, from the log. Only a comment by the owner or a person of team.people
 *  counts: anyone else could write the mark and make the next reading skip documents. */
function lastRead(gh, cfg) {
  const n = gh.openIssues(R.LOG_LABEL).find((i) => i.title === R.LOG_TITLE)?.number;
  if (!n) throw new Error('no reconciler log yet: give --since <commit>');
  const team = new Set([cfg.ownerLogin, ...Object.values(cfg.people)].filter(Boolean).map((x) => x.toLowerCase()));
  if (!team.size) throw new Error('team.ownerLogin and team.people are empty, so no reading mark can be trusted: give --since <commit>');
  const shas = gh.all(`repos/{owner}/{repo}/issues/${n}/comments`).filter((c) => team.has(String(c.user?.login).toLowerCase())).map((c) => String(c.body).match(/<!-- read:([0-9a-f]{40}) -->/)?.[1]).filter(Boolean);
  if (!shas.length) throw new Error('the log holds no finished reading by the owner or a person of team.people yet: give --since <commit>');
  return shas.at(-1);
}

/** Runs one command. deps: cwd, cfg, now, gh, out; the tests replace them. */
export function main(argv, deps = {}) {
  const out = deps.out || ((s) => console.log(s)), cfg = deps.cfg || C.teamConfig(), now = deps.now || new Date();
  const store = new Store(deps.cwd);
  const gh = new GitHub(deps.gh || ((a, input) => execFileSync('gh', a, { cwd: deps.cwd, encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 64 << 20 })));
  try {
    const o = parseArgs(argv);
    if (!cfg.enabled && o.command !== 'changes') { out('Reconciler: team mode is off (team.enabled in loop.config.json). Nothing to do.'); return 0; }
    switch (o.command) {
      case 'run': return run(o, { store, gh, cfg, now, out });
      case 'report': {
        const f = R.contradiction({ a: o.a, b: o.b, quoteA: o.quoteA, quoteB: o.quoteB, people: (o.people || '').split(',').map((x) => x.trim()).filter(Boolean), proposal: o.proposal, serious: o.serious || null, cfg });
        // A serious contradiction that is already filed, open or closed by hand, still goes to the owner at once.
        const toOwner = (i) => {
          if (!f.serious || i.labels.includes(R.OWNER_LABEL)) return '';
          gh.comment(i.number, R.escalation({ serious: f.serious }, { cfg }));
          gh.label(i.number, [R.OWNER_LABEL]);
          return ' (to owner now)';
        };
        const same = gh.openIssues(R.LABEL).sort((a, b) => a.number - b.number).find((i) => R.keyOf(i.body) === f.key);
        if (same) { out(`Already open: #${same.number} ${same.title}${toOwner(same)}`); return 0; }
        // Closed by hand (it still carries the label "reconcile") while the texts still disagree: reopened, with its age.
        const shut = gh.closedIssues(R.LABEL, now).find((i) => R.keyOf(i.body) === f.key);
        if (shut) {
          gh.reopen(shut.number);
          gh.comment(shut.number, 'Reopened: the reading finds the same contradiction on main. Correct the text; a reading closes the issue when both texts agree.');
          out(`Reopened #${shut.number}: ${shut.title}${toOwner(shut)}`);
          return 0;
        }
        const n = gh.create(R.issueFor(f, { cfg }));
        out(`Opened #${n}: ${f.title}${f.serious ? ' (to owner now)' : ''}`);
        return 0;
      }
      case 'close': {
        const n = Number(o.names[0]);
        if (!Number.isInteger(n) || n < 1) throw new Error('close takes an issue number');
        if (!/\S{3,}/.test(o.evidence || '')) throw new C.Refused('--evidence quotes or links both texts as they are now; "solved" alone is not evidence');
        const i = gh.openIssues(R.LABEL).find((x) => x.number === n);
        if (!i || !R.keyOf(i.body)?.startsWith('contradiction:')) throw new C.Refused(`#${n} is not an open contradiction of the reconciler. Other findings close themselves when their cause is gone.`);
        gh.comment(n, `Resolved, checked by reading the texts on main: ${R.quiet(o.evidence)}`);
        gh.close(n, i.labels);
        out(`Closed #${n}.`);
        return 0;
      }
      case 'read-done': {
        if (!/^[0-9a-f]{40}$/.test(o.sha || '')) throw new Error('--sha takes the full commit of main that was read');
        if (!/\S{3,}/.test(o.note || '')) throw new Error('--note says what was read and found');
        const main = fetchMain(store);
        try { store.git(['merge-base', '--is-ancestor', o.sha, main]); } catch { throw new C.Refused(`${o.sha.slice(0, 12)} is not a commit of main`); }
        gh.comment(logIssue(gh), `<!-- read:${o.sha} -->\nReading of the documents up to main ${o.sha.slice(0, 12)}, ${new Date(now).toISOString()}: ${R.quiet(o.note)}`);
        out('Recorded.');
        return 0;
      }
      case 'changes': {
        if (!o.since) throw new Error('changes takes --since <commit> or --since last-read');
        const commit = (x) => { try { return store.git(['rev-parse', '--verify', '--quiet', `${x}^{commit}`]).trim(); } catch { throw new C.Refused(`"${x}" is not a commit here; fetch it first, or give a full commit of main`); } };
        const to = o.to ? commit(o.to) : fetchMain(store);
        const from = o.since === 'last-read' ? lastRead(gh, cfg) : commit(o.since);
        const files = store.git(['diff', '--name-only', '--no-renames', '-z', from, to]).split('\0').filter(Boolean);
        const rows = Object.fromEntries(files.filter((f) => ROWS.test(f)).map((f) => [f, C.changedRows(at(store, from, f), at(store, to, f))]));
        out(R.changesText({ from, to, files, rows, versions: [R.instructionsVersion(at(store, from, 'PROJECT-INSTRUCTIONS.md')), R.instructionsVersion(at(store, to, 'PROJECT-INSTRUCTIONS.md'))] }));
        return 0;
      }
      default: throw new Error(`unknown command "${o.command ?? ''}"`);
    }
  } catch (e) {
    if (e instanceof C.Refused) { out(`Refused: ${e.message}`); return 1; }
    out(`reconcile: ${String(e.stderr || '').trim() || e.message}`);
    return 2;
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) process.exitCode = main(process.argv.slice(2));
