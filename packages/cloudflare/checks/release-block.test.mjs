// The file that stops releases after going back (docs/operations/incidents.md, step 2; NF-PRE6). Each test runs the real
// commands on a copy of the few files they read. Nothing here reaches the network.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RELEASE_BLOCK, releaseBlockErrors } from './prelive-guard.mjs';
import { PREVIEW_DEPLOY, PRODUCTION_DEPLOY } from './prelive-bindings.mjs';
import { FILE, parse } from '../../../scripts/release-block.mjs';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const VERSION = '11111111-2222-4333-8444-555555555555';

/** A copy of what the deploy command reads, without a block, whatever this project has. */
function project(t) {
  const dir = mkdtempSync(join(tmpdir(), 'block-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const f of ['packages/cloudflare/checks/prelive-guard.mjs', 'scripts/is-main.mjs', 'scripts/release-block.mjs', 'prelive/allow-list.json', 'wrangler.jsonc']) {
    mkdirSync(dirname(join(dir, f)), { recursive: true }); cpSync(join(ROOT, f), join(dir, f));
  }
  mkdirSync(join(dir, 'docs/operations'), { recursive: true });
  const node = (args, cwd = dir) => spawnSync(process.execPath, args, { cwd, encoding: 'utf8' });
  return {
    dir, file: join(dir, FILE), node,
    /** The build of live as Workers Builds runs it; the deploy itself only says that it ran. */
    deploy: () => spawnSync('sh', ['-c', PRODUCTION_DEPLOY.replace('npx wrangler deploy', 'echo DEPLOYED')], { cwd: dir, encoding: 'utf8', env: { ...process.env, WORKERS_CI: '1', WORKERS_CI_BRANCH: 'main' } }),
    block: (...args) => node([join(dir, 'scripts/release-block.mjs'), ...args]),
  };
}

test('NF-PRE6: after going back, the build of main does not go live until the file is gone', (t) => {
  const p = project(t);
  assert.match(p.deploy().stdout, /DEPLOYED/);
  assert.equal(p.block('--incident', '12', '--version', VERSION).status, 0);
  const r = p.deploy();
  assert.notEqual(r.status, 0); assert.doesNotMatch(r.stdout, /DEPLOYED/);
  assert.ok(r.stderr.includes('"#12"') && r.stderr.includes(VERSION) && r.stderr.includes(FILE), r.stderr);
  assert.match(r.stderr, /without a correction, only the owner's word/);
  rmSync(p.file); // what the pull request of the correction does, or a commit on the owner's word
  assert.match(p.deploy().stdout, /DEPLOYED/);
});

test('NF-PRE6: this checkout holds no block; while it does, this test says why the check is red', () => {
  assert.deepEqual(releaseBlockErrors([ROOT]), []);
});

test('NF-PRE6: the file blocks by being there: empty, broken, a folder, a link to nothing', (t) => {
  const p = project(t);
  const ways = {
    empty: () => writeFileSync(p.file, ''), broken: () => writeFileSync(p.file, '{ "incident": '), null: () => writeFileSync(p.file, 'null'), false: () => writeFileSync(p.file, 'false'),
    folder: () => mkdirSync(p.file), link: () => symlinkSync('/no/such/file', p.file),
  };
  for (const [what, make] of Object.entries(ways)) {
    make();
    const r = p.deploy();
    assert.doesNotMatch(r.stdout, /DEPLOYED/, what); assert.match(r.stderr, /does not say why/, what);
    assert.equal(p.block().status, 1, what);
    assert.equal(p.block('--incident', '12', '--version', VERSION).status, 1, `${what}: a block is never written over`);
    rmSync(p.file, { recursive: true });
  }
  // A path that cannot be looked at counts as blocked.
  rmSync(join(p.dir, 'docs/operations'), { recursive: true }); writeFileSync(join(p.dir, 'docs/operations'), '');
  assert.match(p.deploy().stderr, /count as blocked/);
});

test('NF-PRE6: a configuration in a folder below does not pass by the block', (t) => {
  const p = project(t);
  mkdirSync(join(p.dir, 'app')); cpSync(join(p.dir, 'wrangler.jsonc'), join(p.dir, 'app/wrangler.jsonc'));
  const guard = () => p.node([join(p.dir, 'packages/cloudflare/checks/prelive-guard.mjs'), '--production'], join(p.dir, 'app')).status;
  assert.equal(guard(), 0);
  writeFileSync(p.file, '{}');
  assert.equal(guard(), 1);
});

test('NF-PRE6: the block does not stop the Preview of the correction', (t) => {
  const p = project(t);
  writeFileSync(p.file, '{}');
  assert.equal(p.node([join(p.dir, 'packages/cloudflare/checks/prelive-guard.mjs')]).status, 0);
  assert.doesNotMatch(PREVIEW_DEPLOY, /--production/);
  assert.doesNotMatch(readFileSync(join(ROOT, 'packages/cloudflare/scripts/preview-deploy.sh'), 'utf8'), /--production/);
});

test('NF-PRE6: the command and the guard name one file; a wrong call writes nothing', (t) => {
  assert.equal(FILE, RELEASE_BLOCK);
  const p = project(t);
  for (const args of [['--incident', '12'], ['--version', VERSION], ['--incident', 'x', '--version', VERSION], ['--incident', '12', '--version', 'a b'], ['--incident', '12', '--version'], ['--off'], ['--incident', '1', '--incident', '2']]) assert.equal(p.block(...args).status, 2, args.join(' '));
  assert.equal(p.block().status, 0, 'nothing was written');
  assert.deepEqual(parse(['--incident', '#12', '--version', VERSION]), { incident: '#12', version: VERSION });
});
