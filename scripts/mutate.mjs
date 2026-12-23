#!/usr/bin/env node
// npm run mutate: the two mutation runs of a fix (rules s. 9; NF-OPS3).
//
//   npm run mutate -- --fix <commit> --test "<command>" [--narrow <patch>] [--timeout <seconds>]
//
//   Remove  the fix commit's source change is reverted on the working tree; the test command must fail.
//   Narrow  the patch limits the fix to the input that triggered the finding; the test command must fail.
//
// The source change of a fix is every file the commit changes except tests (*.test.*, the browser suites' .py files),
// test fixtures (checks/fixtures/) and documents (docs/, *.md). Code under checks/ that is not a test counts.
// The working tree must be clean, and the test command must pass on it first (the baseline). Each mutated file is
// restored from HEAD after its run, also when the run fails or is stopped; a file that was on disk before is never
// deleted. The command's output goes to a temporary file, so its size does not matter; each row quotes
// the first failing line of it. A timeout counts as killed. Prints a Markdown block for the PR report.
// Exit 0: every mutation was killed (the test failed). Exit 1: a mutation survived. Exit 2: usage, baseline or apply
// error. Exit 130: a run was stopped by a signal (Ctrl-C); the tree is restored and later mutations are skipped.
import { spawnSync, execFileSync } from 'node:child_process';
import { existsSync, unlinkSync, readFileSync, openSync, closeSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { isMain } from './is-main.mjs';

const USAGE = 'usage: npm run mutate -- --fix <commit> --test "<command>" [--narrow <patch>] [--timeout <seconds>]';

/** Reads --name value pairs. */
export function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) throw new Error(`unexpected argument "${a}"`);
    const v = argv[i + 1];
    if (v === undefined || v.startsWith('--')) throw new Error(`${a} needs a value`);
    out[a.slice(2)] = v;
    i++;
  }
  for (const k of Object.keys(out)) if (!['fix', 'test', 'narrow', 'timeout'].includes(k)) throw new Error(`unknown option --${k}`);
  if (!out.test) throw new Error('--test is required');
  if (!out.fix && !out.narrow) throw new Error('give --fix, --narrow or both');
  return out;
}

/** True for a path that is a test or a document, not the fix's source. */
export const isTestOrDoc = (p) => /^docs\//.test(p) || /\.md$/.test(p) || /^checks\/fixtures\//.test(p) || /^checks\/browser\/[^/]*\.py$/.test(p)
  || /\.test\.[cm]?[jt]sx?$/.test(p) || /(^|\/)test_[^/]*\.py$/.test(p);

const git = (root, args, input) => execFileSync('git', args, { cwd: root, encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'pipe'] });

/** The first line of a test output that names a failure, else its last non-empty line; for the report row. */
export function failingLine(out) {
  const lines = String(out).split('\n').map((l) => l.trim()).filter(Boolean);
  const hit = lines.find((l) => /^not ok\b|AssertionError|\bFAIL(ED)?\b|✖|^Error\b|^error\b/.test(l)) || lines.at(-1) || '';
  return hit.replace(/\|/g, '/').slice(0, 160);
}

/** Runs the test command with its output in a temporary file; returns {code, timedOut, signal, ms, line}. */
function runTest(root, cmd, timeoutS) {
  const t0 = Date.now();
  const dir = mkdtempSync(join(tmpdir(), 'mutate-out-')), file = join(dir, 'out.txt'), fd = openSync(file, 'w');
  try {
    const r = spawnSync(cmd, { cwd: root, shell: true, stdio: ['ignore', fd, fd], timeout: timeoutS * 1000, killSignal: 'SIGKILL' });
    const timedOut = r.error?.code === 'ETIMEDOUT';
    closeSync(fd);
    return { code: r.status, timedOut, signal: timedOut ? null : r.signal || null, ms: Date.now() - t0, line: failingLine(readFileSync(file, 'utf8').slice(-200000)) };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

/** A run that a signal stopped (Ctrl-C), as opposed to a timeout or an exit code. A shell reports a child killed by
 *  SIGINT or SIGTERM as exit 130 or 143. */
const stoppedBy = (r) => r.signal || (r.code === 130 ? 'SIGINT' : r.code === 143 ? 'SIGTERM' : null);

/** Paths a patch touches (both sides of a rename). */
function patchPaths(root, patch) {
  return git(root, ['apply', '--numstat', '-z'], patch).split('\0').map((x) => x.split('\t').pop()).filter(Boolean);
}

const inHead = (root, p) => { try { git(root, ['cat-file', '-e', `HEAD:${p}`]); return true; } catch { return false; } };

/** Puts each path back as HEAD has it; removes a path HEAD does not have, unless it was on disk before. */
function restore(root, paths, before) {
  for (const p of paths) {
    if (inHead(root, p)) git(root, ['checkout', 'HEAD', '--', p]);
    else if (!before.has(p) && existsSync(join(root, p))) unlinkSync(join(root, p));
  }
}

/** One mutation: apply the patch (reversed when reverse), run the test, restore. */
function mutation(root, name, patch, reverse, cmd, timeoutS) {
  const paths = patchPaths(root, patch);
  const before = new Set(paths.filter((p) => !inHead(root, p) && existsSync(join(root, p))));
  if (before.size) return { name, paths, error: `untracked file(s) in the way: ${[...before].join(', ')}; move them first` };
  try {
    git(root, ['apply', ...(reverse ? ['-R'] : []), '--whitespace=nowarn'], patch);
  } catch (e) {
    restore(root, paths, before);
    return { name, paths, error: `the patch does not apply to HEAD: ${String(e.stderr || e.message).trim().split('\n')[0]}` };
  }
  try {
    const r = runTest(root, cmd, timeoutS);
    const stopped = stoppedBy(r);
    return { name, paths, ...r, stopped, killed: !stopped && (r.timedOut || r.code !== 0) };
  } finally {
    restore(root, paths, before);
  }
}

/** The Markdown block for the PR report. */
export function report({ fix, cmd, narrow, baseline, results }) {
  const head = `Mutation runs (\`npm run mutate\`, rules s. 9)${fix ? `, fix ${fix}` : ''}; test: \`${cmd}\`; baseline passed in ${Math.round(baseline.ms / 1000)} s.`;
  const rows = results.map((r) => {
    const change = r.name === 'Remove' ? `reverted ${r.paths.length} source file(s): ${r.paths.join(', ')}` : `applied ${narrow}: ${r.paths.join(', ')}`;
    if (r.error) return `| ${r.name} | ${change} | not run: ${r.error} | ERROR | |`;
    if (r.stopped) return `| ${r.name} | ${change} | stopped by ${r.stopped} | STOPPED | |`;
    const res = r.timedOut ? 'timed out' : r.code === 0 ? 'passed' : `failed (exit ${r.code})`;
    const verdict = r.killed ? 'killed' : r.name === 'Narrow' ? 'SURVIVED: the tests miss the class; add a test on a second case' : 'SURVIVED: no test sees the fix';
    return `| ${r.name} | ${change} | ${res} | ${verdict} | ${r.killed && !r.timedOut ? r.line : ''} |`;
  });
  return [head, '', '| Mutation | Change | Test result | Verdict | First failing line |', '|---|---|---|---|---|', ...rows].join('\n');
}

/** Runs the whole command in the repository at cwd; returns {code, text}. */
export function main(argv, cwd = process.cwd()) {
  let o;
  try { o = parseArgs(argv); } catch (e) { return { code: 2, text: `${e.message}\n${USAGE}` }; }
  const root = git(cwd, ['rev-parse', '--show-toplevel']).trim();
  const timeoutS = Number(o.timeout || 1800);
  if (git(root, ['status', '--porcelain', '--untracked-files=no']).trim()) return { code: 2, text: 'the working tree has changes: commit or stash them first' };

  let removePatch = null;
  if (o.fix) {
    let files;
    try { files = git(root, ['diff', '--name-only', `${o.fix}^`, o.fix]).split('\n').filter(Boolean); } catch (e) { return { code: 2, text: `cannot read commit ${o.fix}: ${String(e.stderr || e.message).trim()}` }; }
    const src = files.filter((p) => !isTestOrDoc(p));
    if (!src.length) return { code: 2, text: `commit ${o.fix} changes no source file (only tests or documents)` };
    removePatch = git(root, ['diff', '--binary', `${o.fix}^`, o.fix, '--', ...src]);
  }
  let narrowPatch = null;
  if (o.narrow) {
    const p = resolve(cwd, o.narrow);
    if (!existsSync(p)) return { code: 2, text: `no patch file ${o.narrow}` };
    narrowPatch = readFileSync(p, 'utf8');
  }

  const baseline = runTest(root, o.test, timeoutS);
  if (stoppedBy(baseline)) return { code: 130, text: `stopped by ${stoppedBy(baseline)} during the baseline; nothing was changed` };
  if (baseline.code !== 0) return { code: 2, text: `the test command fails before any mutation (${baseline.timedOut ? 'timed out' : `exit ${baseline.code}`}): fix that first. ${baseline.line}` };

  const results = [];
  for (const [name, patch, reverse] of [['Remove', removePatch, true], ['Narrow', narrowPatch, false]]) {
    if (!patch) continue;
    const r = mutation(root, name, patch, reverse, o.test, timeoutS);
    results.push(r);
    if (r.stopped) break;
  }
  const text = report({ fix: o.fix, cmd: o.test, narrow: o.narrow, baseline, results });
  const code = results.some((r) => r.stopped) ? 130 : results.some((r) => r.error) ? 2 : results.every((r) => r.killed) ? 0 : 1;
  return { code, text };
}

if (isMain(import.meta.url)) {
  // Ctrl-C reaches the test command too. Ignoring it here keeps this process alive until the mutated files are
  // restored; main() then sees the stopped run, skips the rest and returns 130.
  for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => {});
  const { code, text } = main(process.argv.slice(2));
  if (code === 130) console.error('stopped; the mutated files were restored');
  (code === 2 && !text.startsWith('Mutation') ? console.error : console.log)(text);
  process.exit(code);
}
