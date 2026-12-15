// `npm run check:jitter -- <file>` (rules s. 9, NF-OPS6): runs one Node test file 15 times, each run
// under the jitter preload checks/jitter.mjs. A test that asserts the order of async calls passes all 15 before
// review accepts it. Every run goes; the last line gives the runs passed and the failing run numbers.
//
// Usage: npm run check:jitter -- <test file> [--runs N]
//   --runs N  runs N times instead of 15 (for the tests of this script; the rule asks for 15).
// Exit code: 0 when every run passed, 1 when one failed, 2 for a usage error (nothing runs).
import { spawnSync } from 'node:child_process';
import { existsSync, realpathSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
export const PRELOAD = join(ROOT, 'checks', 'jitter.mjs');
export const RUNS = 15;

/** The command line: { file, runs } or { error }. */
export function parseCli(args, exists = existsSync) {
  const files = [];
  let runs = RUNS;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--runs') {
      const n = args[++i];
      if (!/^\d+$/.test(String(n)) || Number(n) < 1) return { error: '--runs needs a whole number of 1 or more.' };
      runs = Number(n);
    } else if (a.startsWith('--')) return { error: `Unknown option ${a}. Options: --runs N` };
    else files.push(a);
  }
  if (files.length !== 1) return { error: 'Give exactly one test file: npm run check:jitter -- <file>' };
  if (!exists(files[0])) return { error: `No file ${files[0]}.` };
  return { file: files[0], runs };
}

/** The arguments of one run: the preload, then the test file. */
export function nodeArgs(file) {
  return ['--disable-warning=ExperimentalWarning', '--import', pathToFileURL(PRELOAD).href, '--test', file];
}

/** Runs the file `runs` times. run(argv) returns { status, output }. Returns { failed: [run numbers], first }. */
export function jitter(file, runs, run) {
  const failed = [];
  let first = '';
  for (let i = 1; i <= runs; i++) {
    const r = run(nodeArgs(file));
    if (r.status !== 0) { failed.push(i); if (!first) first = r.output; }
  }
  return { failed, first };
}

/** The last line. */
export function summary(file, runs, failed) {
  return `Jitter: ${runs - failed.length} of ${runs} runs passed under checks/jitter.mjs (${file}).` +
    (failed.length ? ` Failed runs: ${failed.join(', ')}.` : '');
}

export function main(args, io) {
  const cli = parseCli(args);
  if (cli.error) { io.error(cli.error); return 2; }
  const { failed, first } = jitter(cli.file, cli.runs, io.run);
  if (failed.length) io.error(`First failing run, last lines:\n${first.trim().split('\n').slice(-30).join('\n')}`);
  io.log(summary(cli.file, cli.runs, failed));
  return failed.length ? 1 : 0;
}

const isMain = process.argv[1] && realpathSync(resolve(process.argv[1])) === realpathSync(fileURLToPath(import.meta.url));
if (isMain) {
  process.exit(main(process.argv.slice(2), {
    run: (argv) => {
      // NODE_TEST_CONTEXT is set when this script runs inside `node --test`; a child that inherits it reports to that
      // parent and exits 0 even when its tests fail, so it is removed.
      const env = { ...process.env };
      delete env.NODE_TEST_CONTEXT;
      const r = spawnSync(process.execPath, argv, { encoding: 'utf8', maxBuffer: 1 << 28, env });
      return { status: r.status ?? 1, output: `${r.stdout || ''}${r.stderr || ''}` };
    },
    log: (l) => console.log(l),
    error: (l) => console.error(l),
  }));
}
