#!/usr/bin/env node
// npm run pr:gates: the report gate (NF-OPS7, NF-OPS25, RSK-10) and the diagram gate G7 (NF-OPS8) of one pull request.
//
//   npm run pr:gates -- --pr <number>                       reads the pull request with gh api; the trees from git
//   npm run pr:gates -- --body-file <file> [--draft] [--base <ref>]   a body on disk; base defaults to origin/main
//   node scripts/pr-gates.mjs --event                       in the workflow: PR_BODY, PR_DRAFT, BASE_SHA, HEAD_SHA
//
// The base tree is the merge base of the base and the head, so commits on main after the branch point do not count.
// The head is HEAD_SHA, the pull request's head, or HEAD for --body-file. It reads only; it changes no file and posts
// nothing. Exit 0: both gates pass. Exit 1: a finding. Exit 2: usage or git error.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { reportFindings, diagramFindings, registerPaths, factsOf } from '../checks/pr-gates.mjs';
import { isMain } from './is-main.mjs';

const USAGE = 'usage: npm run pr:gates -- --pr <number> | --body-file <file> [--draft] [--base <ref>] | --event';
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'pipe'] });

/** Reads the options. */
export function parseArgs(argv) {
  const out = { draft: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--draft') out.draft = true;
    else if (a === '--event') out.event = true;
    else if (['--pr', '--body-file', '--base'].includes(a)) {
      const v = argv[++i];
      if (v === undefined || v.startsWith('--')) throw new Error(`${a} needs a value`);
      out[a.slice(2).replace('-file', 'File')] = v;
    } else throw new Error(`unknown argument "${a}"`);
  }
  if ([out.pr, out.bodyFile, out.event].filter(Boolean).length !== 1) throw new Error('give one of --pr, --body-file, --event');
  return out;
}

/** {body, draft, base, head} of the run. */
function input(o) {
  if (o.event) {
    return { body: process.env.PR_BODY || '', draft: process.env.PR_DRAFT === 'true', base: process.env.BASE_SHA, head: process.env.HEAD_SHA };
  }
  if (o.pr) {
    if (!/^\d+$/.test(o.pr)) throw new Error('--pr takes a number');
    const pr = JSON.parse(execFileSync('gh', ['api', `repos/{owner}/{repo}/pulls/${o.pr}`], { encoding: 'utf8' }));
    for (const sha of [pr.base.sha, pr.head.sha]) {
      try { git('cat-file', '-e', `${sha}^{commit}`); } catch { git('fetch', '-q', 'origin', sha); }
    }
    return { body: pr.body || '', draft: !!pr.draft, base: pr.base.sha, head: pr.head.sha };
  }
  return { body: readFileSync(o.bodyFile, 'utf8'), draft: o.draft, base: o.base || 'origin/main', head: 'HEAD' };
}

/** The register of the head; for a branch made before the register existed, the one of the base. */
function register(inp) {
  for (const sha of [inp.head, inp.base]) {
    try { return registerPaths(git('show', `${sha}:docs/architecture/diagrams.md`)); } catch { /* next */ }
  }
  throw new Error('docs/architecture/diagrams.md is in neither the head nor the base');
}

function main() {
  try { return run(); } catch (e) {
    console.error(`pr:gates: ${(e.stderr && String(e.stderr).trim()) || e.message}`);
    return 2;
  }
}

function run() {
  let o, inp, mb;
  try {
    o = parseArgs(process.argv.slice(2));
    inp = input(o);
    if (!inp.base || !inp.head) throw new Error('no base or head commit');
    mb = git('merge-base', inp.base, inp.head).trim();
  } catch (e) {
    console.error(`pr:gates: ${e.message}\n${USAGE}`);
    return 2;
  }
  const changes = git('diff', '--name-status', '--no-renames', mb, inp.head).split('\n').filter(Boolean)
    .map((l) => { const [status, path] = l.split('\t'); return { status, path }; });
  const at = (sha) => (p) => git('show', `${sha}:${p}`);
  const srcAt = (sha) => git('ls-tree', '-r', '--name-only', sha, '--', 'src').split('\n').filter(Boolean);
  const report = reportFindings({ body: inp.body, draft: inp.draft, files: changes });
  const g7 = diagramFindings({
    body: inp.body, changes,
    base: factsOf(at(mb), srcAt(mb)), head: factsOf(at(inp.head), srcAt(inp.head)),
    register: register(inp),
  });
  const line = (name, list) => (list.length ? `${name}: ${list.length} finding${list.length > 1 ? 's' : ''}\n${list.map((x) => `- ${x}`).join('\n')}` : `${name}: pass`);
  console.log(`${line(`Report gate (${inp.draft ? 'draft: stop point only' : 'ready: stop point and report'})`, report)}\n${line('Diagram gate G7', g7)}`);
  console.log(`base ${mb.slice(0, 7)}, head ${git('rev-parse', '--short', inp.head).trim()}, ${changes.length} files changed`);
  return report.length || g7.length ? 1 : 0;
}

if (isMain(import.meta.url)) process.exitCode = main();
