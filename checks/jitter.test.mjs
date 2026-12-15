// Tests of the jitter preload and runner (rules s. 9): checks/jitter.mjs and scripts/jitter.mjs
// (`npm run check:jitter -- <file>`). Run by `npm run check` (`npm run check:tests`).
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PRELOAD, RUNS, jitter, nodeArgs, parseCli, summary } from '../scripts/jitter.mjs';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const SCRIPT = join(ROOT, 'scripts', 'jitter.mjs');
const FIX = join(ROOT, 'checks', 'fixtures', 'jitter');
const cli = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: ROOT, encoding: 'utf8' });

test('NF-OPS6 (J5): under the preload each digest is unchanged and delayed by at least 1 ms', () => {
  const code = `const t0 = performance.now(); let d;
    for (let i = 0; i < 60; i++) d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('abc'));
    console.log(JSON.stringify({ ms: performance.now() - t0, hex: Buffer.from(d).toString('hex') }));`;
  const r = spawnSync(process.execPath, ['--import', pathToFileURL(PRELOAD).href, '--input-type=module', '-e', code], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.equal(out.hex, 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.ok(out.ms >= 55, `60 digests took ${out.ms.toFixed(1)} ms; each should wait at least 1 ms`);
});

test('NF-OPS6 (J1): a passing file passes every run, each run under the preload', () => {
  const r = cli(join(FIX, 'wrapped.fixture.mjs'), '--runs', '3');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /Jitter: 3 of 3 runs passed under checks\/jitter\.mjs/);
});

test('NF-OPS6 (J2): a failing file fails the command, every run still goes, and the failure is shown', () => {
  const r = cli(join(FIX, 'fails.fixture.mjs'), '--runs', '2');
  assert.equal(r.status, 1);
  assert.match(r.stdout, /Jitter: 0 of 2 runs passed .* Failed runs: 1, 2\./);
  assert.match(r.stderr, /FIXTURE-FAILURE-MARK/);
});

test('NF-OPS6 (J2, J4): the runner runs the file exactly N times and names the failing runs', () => {
  const seen = [];
  const res = jitter('x.test.mjs', 7, (argv) => { seen.push(argv); return { status: seen.length % 3 ? 0 : 1, output: `run ${seen.length}` }; });
  assert.equal(seen.length, 7);
  assert.deepEqual(res, { failed: [3, 6], first: 'run 3' });
  assert.equal(summary('x.test.mjs', 7, res.failed), 'Jitter: 5 of 7 runs passed under checks/jitter.mjs (x.test.mjs). Failed runs: 3, 6.');
  assert.equal(summary('x.test.mjs', 15, []), 'Jitter: 15 of 15 runs passed under checks/jitter.mjs (x.test.mjs).');
});

test('NF-OPS6 (J1): each run loads the preload before the test file, and the default is 15 runs', () => {
  const a = nodeArgs('x.test.mjs');
  assert.deepEqual(a.slice(a.indexOf('--import'), a.indexOf('--import') + 2), ['--import', pathToFileURL(PRELOAD).href]);
  assert.deepEqual(a.slice(-2), ['--test', 'x.test.mjs']);
  assert.equal(RUNS, 15);
  assert.deepEqual(parseCli(['x.test.mjs'], () => true), { file: 'x.test.mjs', runs: 15 });
  assert.deepEqual(parseCli(['--runs', '4', 'x.test.mjs'], () => true), { file: 'x.test.mjs', runs: 4 });
});

test('NF-OPS6 (J3): a usage error runs nothing and exits 2', () => {
  const yes = () => true;
  assert.match(parseCli([], yes).error, /exactly one test file/);
  assert.match(parseCli(['a', 'b'], yes).error, /exactly one test file/);
  assert.match(parseCli(['a', '--fast'], yes).error, /Unknown option --fast/);
  assert.match(parseCli(['a', '--runs', '0'], yes).error, /--runs needs/);
  assert.match(parseCli(['a', '--runs'], yes).error, /--runs needs/);
  assert.match(parseCli(['a', '--runs', '2.5'], yes).error, /--runs needs/);
  assert.match(parseCli(['nope.test.mjs'], () => false).error, /No file nope\.test\.mjs/);
  const r = cli();
  assert.equal(r.status, 2);
  assert.doesNotMatch(r.stdout, /Jitter:/);
});

test('NF-OPS6: npm run check:jitter is the command, and it runs scripts/jitter.mjs', () => {
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  assert.equal(pkg.scripts['check:jitter'], 'node scripts/jitter.mjs');
  const r = spawnSync('npm', ['run', '--silent', 'check:jitter', '--', join(FIX, 'fails.fixture.mjs'), '--runs', '1'], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /Jitter: 0 of 1 runs passed/);
});
