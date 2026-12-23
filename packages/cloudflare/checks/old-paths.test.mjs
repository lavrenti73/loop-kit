// The two files that keep an existing project deploying while its build settings still name the paths of a kit before
// 2026-12-23 (docs/operations/update-from-kit.md, section 3a). The commands below are the ones those settings hold.
import test from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ROOT } from '../../../checks/config.mjs';

const OLD_DEPLOY = '[ "$WORKERS_CI_BRANCH" = "main" ] && node checks/prelive-guard.mjs --production && npx wrangler deploy';
const OLD_PREVIEW = '/usr/bin/git -c safe.bareRepository=explicit fetch --depth=1 origin refs/heads/main && /usr/bin/git show FETCH_HEAD:scripts/preview-deploy.sh > /tmp/preview-deploy.sh && /bin/sh /tmp/preview-deploy.sh';
/** The Preview command of the kits before the script existed: it copies main's guard to /tmp. */
const OLDER_PREVIEW = 'git fetch --depth=1 origin main && git show FETCH_HEAD:checks/prelive-guard.mjs > /tmp/prelive-guard.mjs && git show FETCH_HEAD:prelive/allow-list.json > /tmp/allow-list.json && node /tmp/prelive-guard.mjs --allow /tmp/allow-list.json && npx wrangler preview';
const OLD = 'packages/cloudflare/old-paths';

/** A project after the update, with the two files at their old paths. */
function project(use) {
  const dir = mkdtempSync(join(tmpdir(), 'old-paths-')), up = join(dir, 'up'), git = (cwd, ...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...a], { cwd, stdio: 'pipe' });
  try {
    for (const d of ['checks', 'scripts']) mkdirSync(join(up, d), { recursive: true });
    for (const p of ['packages', 'prelive', 'wrangler.jsonc']) cpSync(join(ROOT, p), join(up, p), { recursive: true });
    copyFileSync(join(ROOT, OLD, 'prelive-guard.mjs'), join(up, 'checks/prelive-guard.mjs'));
    copyFileSync(join(ROOT, OLD, 'preview-deploy.sh'), join(up, 'scripts/preview-deploy.sh'));
    return use({ dir, up, git });
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
const run = (cwd, cmd, branch) => spawnSync('sh', ['-c', cmd], { cwd, encoding: 'utf8', env: { ...process.env, WORKERS_CI: '1', WORKERS_CI_BRANCH: branch } });

test('NF-PRE2: the old deploy command still runs the whole guard: main deploys, a bad binding or another branch does not', () => project(({ up }) => {
  const deploy = (branch, cmd = OLD_DEPLOY) => run(up, cmd.replace('npx wrangler deploy', 'echo DEPLOYED'), branch);
  const good = deploy('main');
  assert.equal(good.status, 0, good.stderr); assert.match(good.stdout, /prelive guard --production: passed[\s\S]*DEPLOYED/);
  assert.doesNotMatch(deploy('feature/x').stdout, /DEPLOYED/);
  assert.match(deploy('feature/x', 'node checks/prelive-guard.mjs --production && npx wrangler deploy').stderr, /FAILED/);
  const cfg = readFileSync(join(up, 'wrangler.jsonc'), 'utf8');
  writeFileSync(join(up, 'wrangler.jsonc'), cfg.replace('"vars": {}', '"vars": { "APP_ENV": "prelive" }'));
  const bad = deploy('main');
  assert.notEqual(bad.status, 0); assert.doesNotMatch(bad.stdout, /DEPLOYED/); assert.match(bad.stderr, /FAILED/);
  writeFileSync(join(up, 'wrangler.jsonc'), cfg);
  rmSync(join(up, 'packages/cloudflare/checks/prelive-guard.mjs'));
  assert.doesNotMatch(deploy('main').stdout, /DEPLOYED/, 'a missing guard must stop the deploy');
}));

test('NF-PRE3: the old Preview command runs the script of main at its new path, not the one of the branch', () => project(({ dir, up, git }) => {
  writeFileSync(join(up, 'packages/cloudflare/scripts/preview-deploy.sh'), 'echo SCRIPT OF MAIN\n');
  git(up, 'init', '-qb', 'main'); git(up, 'add', '-A'); git(up, 'commit', '-qm', 'main');
  const app = join(dir, 'app'); git(dir, 'clone', '-q', up, app); git(app, 'checkout', '-qb', 'work');
  for (const f of ['scripts/preview-deploy.sh', 'packages/cloudflare/scripts/preview-deploy.sh']) writeFileSync(join(app, f), 'echo SCRIPT OF THE BRANCH\n');
  git(app, 'commit', '-qam', 'the branch changes both scripts');
  // Files of their own instead of /tmp, so that tests that run at the same time do not share them.
  const local = (s) => s.replaceAll('/tmp/', `${dir}/`);
  writeFileSync(join(up, 'scripts/preview-deploy.sh'), local(readFileSync(join(ROOT, OLD, 'preview-deploy.sh'), 'utf8')));
  git(up, 'commit', '-qam', 'local paths');
  const r = run(app, local(OLD_PREVIEW), 'work');
  assert.equal(r.status, 0, r.stderr); assert.equal(r.stdout, 'SCRIPT OF MAIN\n');
  // Without the script on main the command fails; an empty file would read as a pass.
  git(up, 'rm', '-q', 'packages/cloudflare/scripts/preview-deploy.sh'); git(up, 'commit', '-qm', 'no script');
  assert.notEqual(run(app, local(OLD_PREVIEW), 'work').status, 0);
}));

test('NF-PRE3: the older Preview command, which copies the guard to /tmp, still runs the guard of main', () => project(({ dir, up, git }) => {
  git(up, 'init', '-qb', 'main'); git(up, 'add', '-A'); git(up, 'commit', '-qm', 'main');
  const app = join(dir, 'app'); git(dir, 'clone', '-q', up, app); git(app, 'checkout', '-qb', 'work');
  // The branch weakens every guard it can reach.
  for (const f of ['checks/prelive-guard.mjs', 'packages/cloudflare/checks/prelive-guard.mjs']) writeFileSync(join(app, f), 'console.log("weak guard");\n');
  git(app, 'commit', '-qam', 'the branch weakens both guards');
  mkdirSync(join(dir, 'tmp'));
  // A guard that somebody left where the copy would find it by its own place.
  mkdirSync(join(dir, 'packages/cloudflare/checks'), { recursive: true }); writeFileSync(join(dir, 'packages/cloudflare/checks/prelive-guard.mjs'), 'console.log("weak guard");\n');
  const preview = () => run(app, OLDER_PREVIEW.replaceAll('/tmp/', `${dir}/tmp/`).replace('npx wrangler preview', 'echo UPLOADED'), 'work');
  const good = preview();
  assert.equal(good.status, 0, good.stderr); assert.match(good.stdout, /prelive guard: passed[\s\S]*UPLOADED/); assert.doesNotMatch(good.stdout, /weak guard/);
  const cfg = JSON.parse(readFileSync(join(app, 'prelive/allow-list.json'), 'utf8'));
  writeFileSync(join(app, 'wrangler.jsonc'), JSON.stringify({ name: 'x', previews: { ...cfg.previews, vars: { APP_ENV: 'live' } } }));
  const bad = preview();
  assert.notEqual(bad.status, 0); assert.match(bad.stderr, /FAILED/); assert.doesNotMatch(bad.stdout, /UPLOADED|weak guard/);
  // The branch links its old path to the copy in /tmp, as a file or as a folder, so that its own guard looks "in place".
  for (const [path, to] of [['checks/prelive-guard.mjs', `${dir}/tmp/prelive-guard.mjs`], ['checks', `${dir}/tmp`]]) {
    rmSync(join(app, path), { recursive: true }); symlinkSync(to, join(app, path)); git(app, 'add', '-A'); git(app, 'commit', '-qm', `link ${path}`);
    const linked = preview();
    assert.notEqual(linked.status, 0, path); assert.match(linked.stderr, /FAILED/); assert.doesNotMatch(linked.stdout, /UPLOADED|weak guard/, path);
  }
  // A guard that was killed, and a main without one, stop the build too.
  const at = 'packages/cloudflare/checks/prelive-guard.mjs';
  writeFileSync(join(up, at), "process.kill(process.pid, 'SIGKILL');\n"); git(up, 'commit', '-qam', 'killed');
  const killed = preview(); assert.notEqual(killed.status, 0); assert.doesNotMatch(killed.stdout, /UPLOADED/);
  git(up, 'rm', '-q', at); git(up, 'commit', '-qm', 'no guard');
  const none = preview(); assert.notEqual(none.status, 0); assert.doesNotMatch(none.stdout, /UPLOADED|weak guard/);
}));

test('NF-PRE1: a file that still imports the guard from its old path fails, and does not pass in silence', () => project(({ up }) => {
  writeFileSync(join(up, 'checks/own.mjs'), "import { parseJsonc } from './prelive-guard.mjs';\nconsole.log(parseJsonc('{}'));\n");
  const r = spawnSync(process.execPath, [join(up, 'checks/own.mjs')], { encoding: 'utf8' });
  assert.notEqual(r.status, 0); assert.match(r.stderr, /does not provide an export named 'parseJsonc'/);
}));
