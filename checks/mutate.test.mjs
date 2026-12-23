// NF-OPS3: `npm run mutate` runs the two mutation runs of a fix (rules s. 9). Each test builds a small git repository
// in a temporary folder: a function with a bug, its fix commit with a test, and a narrow patch. No network, no paid call.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { main, parseArgs, isTestOrDoc } from '../scripts/mutate.mjs';

const BUGGY = 'export const clamp = (x) => x;\n';
const FIXED = 'export const clamp = (x) => (x < 0 ? 0 : x > 10 ? 10 : x);\n';
// Narrow: the fix only for the reported input -5.
const NARROW = 'export const clamp = (x) => (x === -5 ? 0 : x);\n';

function repo({ secondCase = true } = {}) {
  const d = mkdtempSync(join(tmpdir(), 'mutate-'));
  const git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', ...a], { cwd: d, encoding: 'utf8' });
  git('init', '-q');
  mkdirSync(join(d, 'src')); mkdirSync(join(d, 'checks'));
  writeFileSync(join(d, 'src/clamp.mjs'), BUGGY);
  writeFileSync(join(d, 'checks/clamp.test.mjs'), "import assert from 'node:assert/strict';\nimport { clamp } from '../src/clamp.mjs';\nassert.equal(clamp(3), 3);\n");
  git('add', '.'); git('commit', '-q', '-m', 'base');
  writeFileSync(join(d, 'src/clamp.mjs'), FIXED);
  const cases = secondCase ? 'assert.equal(clamp(-5), 0);\nassert.equal(clamp(-1), 0);\nassert.equal(clamp(12), 10);\n' : 'assert.equal(clamp(-5), 0);\n';
  writeFileSync(join(d, 'checks/clamp.test.mjs'), "import assert from 'node:assert/strict';\nimport { clamp } from '../src/clamp.mjs';\nassert.equal(clamp(3), 3);\n" + cases);
  git('add', '.'); git('commit', '-q', '-m', 'fix');
  const fix = git('rev-parse', '--short', 'HEAD').trim();
  writeFileSync(join(d, 'src/clamp.mjs'), NARROW);
  writeFileSync(join(d, 'narrow.patch'), git('diff', '--', 'src/clamp.mjs'));
  git('checkout', '--', 'src/clamp.mjs');
  return { d, fix, git };
}
const TEST = 'node checks/clamp.test.mjs';
const clean = (r) => {
  assert.equal(readFileSync(join(r.d, 'src/clamp.mjs'), 'utf8'), FIXED, 'the fixed source is restored');
  assert.equal(r.git('status', '--porcelain', '--untracked-files=no').trim(), '');
};

test('NF-OPS3 both mutations killed: exit 0, two "killed" rows, the tree restored', () => {
  const r = repo();
  try {
    const out = main(['--fix', r.fix, '--test', TEST, '--narrow', 'narrow.patch'], r.d);
    assert.equal(out.code, 0, out.text);
    assert.match(out.text, /\| Remove \| reverted 1 source file\(s\): src\/clamp\.mjs \| failed \(exit 1\) \| killed \|/);
    assert.match(out.text, /\| Narrow \| applied narrow\.patch: src\/clamp\.mjs \| failed \(exit 1\) \| killed \|/);
    clean(r);
  } finally { rmSync(r.d, { recursive: true, force: true }); }
});

test('NF-OPS3 a narrow mutation that survives fails the run: tests only cover the reported case', () => {
  const r = repo({ secondCase: false });
  try {
    const out = main(['--fix', r.fix, '--test', TEST, '--narrow', 'narrow.patch'], r.d);
    assert.equal(out.code, 1, out.text);
    assert.match(out.text, /\| Remove \|.*\| killed \|/);
    assert.match(out.text, /\| Narrow \|.*\| passed \| SURVIVED: the tests miss the class/);
    clean(r);
  } finally { rmSync(r.d, { recursive: true, force: true }); }
});

test('NF-OPS3 a remove mutation that survives fails the run: no test sees the fix', () => {
  const r = repo();
  try {
    const out = main(['--fix', r.fix, '--test', 'node -e "0"'], r.d);
    assert.equal(out.code, 1, out.text);
    assert.match(out.text, /\| Remove \|.*\| passed \| SURVIVED: no test sees the fix \|/);
    clean(r);
  } finally { rmSync(r.d, { recursive: true, force: true }); }
});

test('NF-OPS3 refuses a dirty tree, a failing baseline and a fix with no source change, and changes nothing', () => {
  const r = repo();
  try {
    writeFileSync(join(r.d, 'src/clamp.mjs'), FIXED + '// local edit\n');
    assert.equal(main(['--fix', r.fix, '--test', TEST], r.d).code, 2);
    assert.match(readFileSync(join(r.d, 'src/clamp.mjs'), 'utf8'), /local edit/);
    r.git('checkout', '--', 'src/clamp.mjs');
    const base = main(['--fix', r.fix, '--test', 'node -e "process.exit(3)"'], r.d);
    assert.equal(base.code, 2); assert.match(base.text, /fails before any mutation/);
    writeFileSync(join(r.d, 'checks/extra.test.mjs'), '// only a test\n');
    r.git('add', 'checks/extra.test.mjs');
    r.git('commit', '-q', '-m', 'tests only');
    const head = r.git('rev-parse', 'HEAD').trim();
    const only = main(['--fix', head, '--test', TEST], r.d);
    assert.equal(only.code, 2); assert.match(only.text, /changes no source file/);
    clean(r);
  } finally { rmSync(r.d, { recursive: true, force: true }); }
});

test('NF-OPS3 a patch that does not apply is an error, and the tree is restored', () => {
  const r = repo();
  try {
    writeFileSync(join(r.d, 'bad.patch'), '--- a/src/clamp.mjs\n+++ b/src/clamp.mjs\n@@ -1 +1 @@\n-no such line\n+x\n');
    const out = main(['--test', TEST, '--narrow', 'bad.patch'], r.d);
    assert.equal(out.code, 2, out.text);
    assert.match(out.text, /\| Narrow \|.*not run: the patch does not apply/);
    clean(r);
    assert.ok(!existsSync(join(r.d, 'src/clamp.mjs.rej')));
  } finally { rmSync(r.d, { recursive: true, force: true }); }
});

test('NF-OPS3 options and the source filter', () => {
  assert.throws(() => parseArgs(['--fix', 'abc']), /--test is required/);
  assert.throws(() => parseArgs(['--test', 'x']), /give --fix, --narrow or both/);
  assert.throws(() => parseArgs(['--test', 'x', '--fix', 'a', '--bogus', '1']), /unknown option/);
  assert.deepEqual(parseArgs(['--fix', 'a', '--test', 'npm test']), { fix: 'a', test: 'npm test' });
  for (const p of ['checks/a.test.mjs', 'docs/rules.md', 'src/a.test.js', 'checks/browser/test_home_page.py']) assert.ok(isTestOrDoc(p), p);
  for (const p of ['src/api.js', 'web/src/App.tsx', 'migrations/0033_x.sql', 'scripts/trace.mjs']) assert.ok(!isTestOrDoc(p), p);
});

const rm = (r) => rmSync(r.d, { recursive: true, force: true });

test('NF-OPS3 an untracked file at a path the patch adds is never deleted', () => {
  const r = repo();
  try {
    writeFileSync(join(r.d, 'notes.txt'), 'mine\n');
    writeFileSync(join(r.d, 'add.patch'), '--- /dev/null\n+++ b/notes.txt\n@@ -0,0 +1 @@\n+patched\n');
    const out = main(['--test', TEST, '--narrow', 'add.patch'], r.d);
    assert.equal(out.code, 2, out.text);
    assert.equal(readFileSync(join(r.d, 'notes.txt'), 'utf8'), 'mine\n');
  } finally { rm(r); }
});

test('NF-OPS3 Remove of a fix that deleted a file leaves an untracked file of that name in place', () => {
  const r = repo();
  try {
    writeFileSync(join(r.d, 'src/gone.mjs'), 'export const gone = 1;\n');
    r.git('add', 'src/gone.mjs'); r.git('commit', '-q', '-m', 'gone');
    r.git('rm', '-q', 'src/gone.mjs');
    writeFileSync(join(r.d, 'src/clamp.mjs'), FIXED + '// touched\n');
    r.git('add', '.'); r.git('commit', '-q', '-m', 'delete gone');
    const fix = r.git('rev-parse', 'HEAD').trim();
    writeFileSync(join(r.d, 'src/gone.mjs'), 'my draft\n');
    const out = main(['--fix', fix, '--test', TEST], r.d);
    assert.equal(out.code, 2, out.text);
    assert.match(out.text, /untracked file\(s\) in the way: src\/gone\.mjs/);
    assert.equal(readFileSync(join(r.d, 'src/gone.mjs'), 'utf8'), 'my draft\n');
  } finally { rm(r); }
});

test('NF-OPS3 output over 1 MB neither fails the baseline nor counts as killed', () => {
  const r = repo();
  try {
    const big = `node -e "process.stdout.write('x'.repeat(2e6)); process.stderr.write('y'.repeat(2e6))" && ${TEST}`;
    const out = main(['--fix', r.fix, '--test', big], r.d);
    assert.equal(out.code, 0, out.text);
    const quiet = `node -e "const s=require('fs').readFileSync('src/clamp.mjs','utf8'); if (!s.includes('x > 10')) process.stdout.write('x'.repeat(2e6))"`;
    const out2 = main(['--fix', r.fix, '--test', quiet], r.d);
    assert.equal(out2.code, 1, out2.text);
    assert.match(out2.text, /\| Remove \|.*\| passed \|.*SURVIVED/);
  } finally { rm(r); }
});

test('NF-OPS3 a run stopped by a signal ends the tool with 130, says stopped, skips the next mutation and restores the tree', () => {
  const r = repo();
  try {
    const cmd = `node -e "const s=require('fs').readFileSync('src/clamp.mjs','utf8'); if (!s.includes('x > 10')) process.kill(process.pid,'SIGINT')"`;
    const out = main(['--fix', r.fix, '--test', cmd, '--narrow', 'narrow.patch'], r.d);
    assert.equal(out.code, 130, out.text);
    assert.match(out.text, /\| Remove \|.*stopped by SIGINT \| STOPPED \|/);
    assert.doesNotMatch(out.text, /\| Narrow \|/);
    assert.doesNotMatch(out.text, /killed/);
    clean(r);
  } finally { rm(r); }
});

test('NF-OPS3 source files under checks/ that are not tests count as the fix', () => {
  for (const p of ['packages/cloudflare/checks/prelive-guard.mjs', 'checks/trace/gates.mjs', 'checks/browser/run.mjs', 'checks/browser/map.mjs']) assert.ok(!isTestOrDoc(p), p);
  for (const p of ['checks/fixtures/a.json', 'checks/browser/page_check_d3.py', 'checks/browser/setup_d3.py', 'README.md']) assert.ok(isTestOrDoc(p), p);
});

test('NF-OPS3 each row shows the first failing line of the test output, so a reader sees which test failed', () => {
  const r = repo();
  try {
    const out = main(['--fix', r.fix, '--test', TEST], r.d);
    assert.equal(out.code, 0, out.text);
    assert.match(out.text, /\| Remove \|.*\| failed \(exit 1\) \| killed \| .*AssertionError/);
  } finally { rm(r); }
});

test('NF-OPS3 a fix that deleted a file: Remove brings it back for the run, and the run removes it again', () => {
  const r = repo();
  try {
    writeFileSync(join(r.d, 'src/old.mjs'), 'export const old = 1;\n');
    r.git('add', 'src/old.mjs'); r.git('commit', '-q', '-m', 'old');
    r.git('rm', '-q', 'src/old.mjs');
    writeFileSync(join(r.d, 'checks/old.test.mjs'), "import { existsSync } from 'node:fs';\nif (existsSync('src/old.mjs')) process.exit(1);\n");
    r.git('add', '.'); r.git('commit', '-q', '-m', 'drop old');
    const fix = r.git('rev-parse', 'HEAD').trim();
    const out = main(['--fix', fix, '--test', 'node checks/old.test.mjs'], r.d);
    assert.equal(out.code, 0, out.text);
    assert.ok(!existsSync(join(r.d, 'src/old.mjs')), 'the file the fix deleted is gone again');
  } finally { rm(r); }
});

test('NF-OPS3 a mutation that makes the command hang past --timeout counts as killed and says timed out', () => {
  const r = repo();
  try {
    const cmd = `node -e "const s=require('fs').readFileSync('src/clamp.mjs','utf8'); if (!s.includes('x > 10')) setTimeout(()=>{}, 60000)"`;
    const out = main(['--fix', r.fix, '--test', cmd, '--timeout', '2'], r.d);
    assert.equal(out.code, 0, out.text);
    assert.match(out.text, /\| Remove \|.*\| timed out \| killed \|/);
    clean(r);
  } finally { rm(r); }
});

test('NF-OPS3 a run whose shell is stopped by SIGINT (a real Ctrl-C) is STOPPED with exit 130', () => {
  const r = repo();
  try {
    const cmd = `if ! grep -q 'x > 10' src/clamp.mjs; then kill -INT $$; fi`;
    const out = main(['--fix', r.fix, '--test', cmd, '--narrow', 'narrow.patch'], r.d);
    assert.equal(out.code, 130, out.text);
    assert.match(out.text, /\| Remove \|.*stopped by SIGINT \| STOPPED \|/);
    clean(r);
  } finally { rm(r); }
});
