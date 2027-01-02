// Each script runs, or says why not, whatever path leads to it. A script that does nothing exits 0, and that reads as a
// pass: of the deploy guard, of the claim gate, of the report gate (scripts/is-main.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdtempSync, mkdirSync, cpSync, symlinkSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { isMain } from '../scripts/is-main.mjs';
import { ROOT } from './config.mjs';

/** Each script that tests import too: a call that changes nothing, and its exit code. */
const SCRIPTS = {
  'packages/cloudflare/checks/prelive-bindings.mjs': [[], 2],
  'packages/cloudflare/checks/prelive-guard.mjs': [['no-such-file.jsonc'], 1],
  'packages/cloudflare/scripts/build-inputs.mjs': [[], 2],
  'packages/cloudflare/scripts/rehearsal.mjs': [['--no-such-option'], 2],
  'scripts/budget.mjs': [['--no-such-option'], 2],
  'scripts/claim.mjs': [['--no-such-option'], 2],
  'scripts/closed-tickets.mjs': [['--no-such-option'], 2],
  'scripts/incident-card.mjs': [['--no-such-option'], 2],
  'scripts/init.mjs': [['--dry-run'], 0],
  'scripts/ecosystem.mjs': [['--no-such-option'], 2],
  'scripts/figures.mjs': [['--no-such-option'], 2],
  'scripts/count-figures.mjs': [['--no-such-option'], 2],
  'scripts/jitter.mjs': [['--no-such-option'], 2],
  'scripts/mutate.mjs': [['--no-such-option'], 2],
  'scripts/new-advisories.mjs': [[], 2],
  'scripts/outside-reviews.mjs': [['--no-such-option'], 2],
  'scripts/phase-gates.mjs': [['--no-such-option'], 2],
  'scripts/failure-walk.mjs': [['--no-such-option'], 2],
  'scripts/joints.mjs': [['--no-such-option'], 2],
  'scripts/pr-gates.mjs': [['--no-such-option'], 2],
  'scripts/quality.mjs': [['--no-such-option'], 2],
  'scripts/norms.mjs': [['--no-such-option'], 2],
  'scripts/reconcile.mjs': [['run'], 0],
  'scripts/release-block.mjs': [['--no-such-option'], 2],
  'scripts/pages.mjs': [['--no-such-option'], 2],
  'scripts/questions.mjs': [['--no-such-option'], 2],
  'scripts/risks.mjs': [['--no-such-option'], 2],
  'scripts/role-questions.mjs': [['--no-such-option'], 2],
  'scripts/roses.mjs': [['--no-such-option'], 2],
  'scripts/watch-issue.mjs': [[], 2],
};

test('NF-OPS3 NF-OPS4 NF-OPS6 NF-OPS7 NF-OPS12 NF-OPS14 NF-OPS15 NF-OPS20 NF-PRE1 NF-PRE2 NF-PRE5: each script runs from a folder with a space and through a link', () => {
  const dir = mkdtempSync(join(tmpdir(), 'is-main-')), odd = join(dir, 'sp ace');
  try {
    mkdirSync(odd);
    for (const d of ['scripts', 'checks', 'packages']) cpSync(join(ROOT, d), join(odd, d), { recursive: true });
    // Team mode off, so that the claim and reconcile commands stop before they read anything.
    const config = JSON.parse(readFileSync(join(ROOT, 'loop.config.json'), 'utf8'));
    writeFileSync(join(odd, 'loop.config.json'), JSON.stringify({ ...config, team: { ...config.team, enabled: false } }));
    symlinkSync(odd, join(dir, 'link'));
    for (const [script, [args, code]] of Object.entries(SCRIPTS)) for (const at of [odd, join(dir, 'link')]) {
      const r = spawnSync(process.execPath, [join(at, script), ...args], { cwd: dir, encoding: 'utf8' });
      assert.equal(r.status, code, `${at}/${script}: ${r.stderr}`);
      assert.notEqual(r.stdout + r.stderr, '', `${at}/${script} does nothing and says nothing`);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('NF-OPS3 NF-OPS7: the list above holds every script that asks whether it was started', () => {
  const dirs = ['checks', 'scripts', ...readdirSync(join(ROOT, 'packages')).flatMap((p) => ['checks', 'scripts'].map((d) => `packages/${p}/${d}`)).filter((d) => existsSync(join(ROOT, d)))];
  const found = dirs.flatMap((d) => readdirSync(join(ROOT, d)).filter((f) => f.endsWith('.mjs') && !f.endsWith('.test.mjs')).map((f) => `${d}/${f}`))
    .filter((f) => f !== 'scripts/is-main.mjs' && /process\.argv\[1\]|\bisMain\(/.test(readFileSync(join(ROOT, f), 'utf8')));
  assert.deepEqual(found.sort(), Object.keys(SCRIPTS).sort());
});

test('NF-OPS3 NF-OPS20: a first argument that is no file, or none, or another file means that the module was imported', () => {
  const self = join(ROOT, 'scripts/is-main.mjs'), url = pathToFileURL(self).href;
  assert.equal(isMain(url, self), true);
  for (const other of ['checks/new-adv*.test.mjs', undefined, '', join(ROOT, 'scripts/mutate.mjs')]) assert.equal(isMain(url, other), false, String(other));
  // The real case: one process for all test files, whose first argument is the pattern. The guard has its own copy.
  for (const f of Object.keys(SCRIPTS)) {
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', `process.argv[1] = 'checks/*.none'; await import(${JSON.stringify(pathToFileURL(join(ROOT, f)).href)}); console.log('loaded');`], { encoding: 'utf8' });
    assert.equal(r.stdout, 'loaded\n', `${f}: ${r.stderr}`);
  }
});
