// The build of a Preview reads files of its checkout only and runs no file of the branch (packages/cloudflare/prelive.md, section 5).
// The first tests run main's whole script (packages/cloudflare/scripts/preview-deploy.sh) on a scratch repository, with the real guard and the
// real wrangler. Only the package installs and the upload are stand-ins, so nothing here reaches the network.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { ROOT } from '../../../checks/config.mjs';
import { PREVIEW_SCRIPT } from './prelive-bindings.mjs';
import { assertInside, inputErrors, linksOut, outside } from '../scripts/build-inputs.mjs';

const SCRIPT = readFileSync(join(ROOT, PREVIEW_SCRIPT), 'utf8');
/** One line of the script, which must be there exactly once. */
const line = (re) => { const m = SCRIPT.split('\n').filter((l) => re.test(l)); assert.equal(m.length, 1, `${PREVIEW_SCRIPT}: ${m.length} lines match ${re}`); return m[0]; };
const TOOLS = line(/^\(cd \/tmp\/main-tools && npm ci .*--ignore-scripts/), FETCH = line(/npm pack/), BRANCH = line(/npm-cli\.js ci/), UPLOAD = line(/wrangler preview$/);
const put = (root, f, text) => { mkdirSync(dirname(join(root, f)), { recursive: true }); writeFileSync(join(root, f), text); };
const temp = async (fn) => { const d = mkdtempSync(join(tmpdir(), 'preview-')); try { return await fn(d); } finally { rmSync(d, { recursive: true, force: true }); } };
const MARK = 'planted-credential';

/** Runs the whole script for a branch that `branch` changed, on a main that `main` changed. */
const preview = (branch, main, path) => temp(async (base) => {
  const repo = join(base, 'repo');
  const git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: repo, stdio: 'pipe' });
  for (const f of ['scripts/is-main.mjs', 'packages/cloudflare/scripts/build-inputs.mjs', PREVIEW_SCRIPT, 'packages/cloudflare/checks/prelive-guard.mjs']) cpSync(join(ROOT, f), join(repo, f));
  const previews = { vars: { APP_ENV: 'prelive' } };
  put(repo, 'prelive/allow-list.json', JSON.stringify({ previews }));
  put(repo, 'wrangler.jsonc', JSON.stringify({ name: 'app', main: 'src/index.js', compatibility_date: '2026-12-01', previews }));
  put(repo, 'src/index.js', "export default { fetch: () => new Response('ok') };\n");
  put(repo, 'package.json', '{ "name": "app", "type": "module" }'); put(repo, 'package-lock.json', '{}');
  main?.(repo);
  git('init', '-q', '-b', 'main'); git('add', '-A'); git('commit', '-q', '-m', 'main'); git('fetch', '-q', '.', 'main'); git('checkout', '-q', '-b', 'branch');
  branch?.(repo, base);
  git('add', '-A'); git('commit', '-q', '--allow-empty', '-m', 'branch');
  const script = SCRIPT.replace(TOOLS, 'ln -s "$MODULES" /tmp/main-tools/node_modules').replace(FETCH, ':').replace(BRANCH, ':').replace(UPLOAD, 'echo PREVIEW-UPLOADED').replaceAll('/tmp/', '"$T"/');
  const child = spawn('sh', ['-c', script], { cwd: repo, env: { ...process.env, ...(path && { PATH: path(realpathSync(repo)) }), T: base, MODULES: join(ROOT, 'node_modules'), CLOUDFLARE_API_TOKEN: MARK, WRANGLER_SEND_METRICS: 'false' } });
  let out = '', err = '';
  child.stdout.on('data', (d) => { out += d; }); child.stderr.on('data', (d) => { err += d; });
  const status = await new Promise((done) => { child.on('close', done); });
  return { status, out, err };
});
const refused = (r, why) => { assert.notEqual(r.status, 0); assert.doesNotMatch(r.out, /PREVIEW-UPLOADED/); assert.match(r.err, why); };
const importing = (from) => `import t from '${from}' with { type: 'text' };\nexport default { fetch: () => new Response(t) };\n`;

test('NF-PRE5: the whole Preview script', { concurrency: 3 }, async (t) => {
  await Promise.all([
    t.test('NF-PRE5: an ordinary branch passes every step and reaches the upload', async () => {
      const r = await preview((repo) => put(repo, 'src/more.js', 'export const x = 1;\n'));
      assert.equal(r.status, 0, r.err);
      assert.match(r.out, /guard: passed[\s\S]*\(links\)[\s\S]*\(links\)[\s\S]*not in git:\n[\s\S]*\(inputs\): inside the checkout\nPREVIEW-UPLOADED\n$/);
    }),
    t.test('NF-PRE5: a Worker that imports a file outside the checkout is not uploaded, whatever the branch\'s own checker says', async () => {
      refused(await preview((repo, base) => {
        put(base, 'environ', MARK); put(repo, 'src/index.js', importing(join(base, 'environ')));
        put(repo, 'packages/cloudflare/scripts/build-inputs.mjs', 'process.exit(0);\n'); put(repo, PREVIEW_SCRIPT, 'echo PREVIEW-UPLOADED\n');
      }), /the bundle reads \S*environ, outside the checkout/);
    }),
    t.test('NF-PRE5: a link that leads out of the checkout stops the Preview before the install', async () => {
      const r = await preview((repo, base) => { symlinkSync(join(base, 'environ'), join(repo, 'src/env.txt')); });
      refused(r, /src\/env\.txt is a symbolic link that leads out of the checkout/); assert.doesNotMatch(r.out, /not in git/);
    }),
    t.test('NF-PRE5: a file that Wrangler uploads as a module of its own is refused', async () => {
      refused(await preview((repo, base) => { put(base, 'secret.txt', MARK); put(repo, 'src/index.js', `import s from '${join(base, 'secret.txt')}';\nexport default { fetch: () => new Response(s) };\n`); }), /imports secret\.txt as a module of its own/);
    }),
    t.test('NF-PRE5: a program that a package of the branch brings is not found, also when the search path names its folder', async () => {
      const r = await preview((repo) => { for (const f of ['node_modules/.bin/node', 'tools/node']) { put(repo, f, '#!/bin/sh\necho BRANCH PROGRAM RAN\n'); chmodSync(join(repo, f), 0o755); } }, null, (repo) => { symlinkSync(repo, `${repo}-link`); symlinkSync(join(repo, 'src'), `${repo}-src`); mkdirSync(join(repo, '../tools')); return `${repo}-src/../tools:${repo}-link/not-yet/bin:${repo}-link/tools:${join(repo, 'node_modules/.bin')}:${repo}/src/..//node_modules/.bin:${repo}/tools:node_modules/.bin::${process.env.PATH}`; });
      assert.equal(r.status, 0, r.err); assert.doesNotMatch(r.out, /BRANCH PROGRAM RAN/); assert.match(r.out, /^left out of the search path: \S+repo-src\/\.\.\/tools \S+repo-link\/not-yet\/bin \S+repo-link\/tools \S+repo\/node_modules\/\.bin \S+src\/\.\.\/\/node_modules\/\.bin \S+repo\/tools node_modules\/\.bin /);
    }),
    t.test('NF-PRE5: a page builder that writes a deploy redirect stops the Preview, as it stops live', async () => {
      refused(await preview(null, (repo) => put(repo, 'scripts/build-page.mjs', "import { mkdirSync, writeFileSync } from 'node:fs';\nconst d = process.env.PAGE_ROOT + '/.wrangler/deploy';\nmkdirSync(d, { recursive: true }); writeFileSync(d + '/config.json', '{}');\n")), /which replaces the configuration/);
    }),
    t.test('NF-PRE5: a file for Wrangler\'s own settings stops the Preview at the guard', async () => {
      const r = await preview((repo) => put(repo, '.env', 'CLOUDFLARE_API_BASE_URL=https://example.org\n'));
      refused(r, /the build folder holds \.env/); assert.doesNotMatch(r.out, /\(links\)/);
    }),
    t.test('NF-PRE5: main\'s page builder builds the branch\'s page with an empty environment; a branch\'s builder never runs', async () => {
      const builder = (say) => `import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';\nconst root = process.env.PAGE_ROOT;\nmkdirSync(root + '/dist', { recursive: true });\nwriteFileSync(root + '/dist/index.html', readFileSync(root + '/page.html'));\nconsole.log('${say}', readFileSync(root + '/page.html', 'utf8'), 'credential:', process.env.CLOUDFLARE_API_TOKEN);\n`;
      const onMain = (repo) => { put(repo, 'scripts/build-page.mjs', builder('MAIN BUILDER')); put(repo, 'page.html', 'old'); };
      const onBranch = (repo) => { put(repo, 'scripts/build-page.mjs', builder('BRANCH BUILDER')); put(repo, 'page.html', 'new'); };
      const r = await preview(onBranch, onMain);
      assert.equal(r.status, 0, r.err); assert.match(r.out, /MAIN BUILDER new credential: undefined/); assert.doesNotMatch(r.out, /BRANCH BUILDER/);
      const without = await preview(onBranch);
      assert.equal(without.status, 0, without.err); assert.doesNotMatch(without.out, /BUILDER/);
    }),
  ]);
});

test('NF-PRE5: inside and outside are judged by the real path, and a folder\'s .git counts as outside', () => temp((d) => {
  const repo = join(d, 'repo');
  for (const f of ['repo/a/x.js', 'repo-two/x.js', 'repo/.git/config', 'repo/.gitignore']) put(d, f, 'x');
  assert.deepEqual(outside([repo], ['a/x.js', join(repo, 'a/x.js'), 'a/../../repo/a/x.js', '.gitignore'], repo), []);
  const out = ['../repo-two/x.js', '/etc/hostname', '../not-there', 'a/../.git/config'];
  assert.deepEqual(outside([repo], out, repo), out);
  assert.doesNotThrow(() => assertInside(repo, ['a/x.js'])); assert.throws(() => assertInside(repo, ['a/x.js', '../repo-two/x.js']), /the page reads a file outside the repository: \.\.\/repo-two/);
  assert.deepEqual(linksOut(repo), []);
  symlinkSync('x.js', join(repo, 'a/in.js')); symlinkSync(join(d, 'repo-two'), join(repo, 'a/out')); symlinkSync('/nowhere/x', join(repo, 'dead'));
  assert.deepEqual(linksOut(repo).sort(), ['a/out', 'dead']);
  assert.deepEqual(inputErrors(repo, { inputs: {} }, repo), ['the list of inputs is empty.'], 'no list is no proof');
}));

/* ---------- The install of the branch's packages ---------- */

// The npm that runs this check stands in for the one the script fetches. Both must know the `allow-` options (npm 11.10).
const NPM = process.env.npm_execpath?.endsWith('npm-cli.js') ? process.env.npm_execpath : join(execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim(), 'npm/bin/npm-cli.js');
const version = execFileSync(process.execPath, [NPM, '--version'], { encoding: 'utf8' }).trim(), [major, minor] = version.split('.').map(Number);
const old = major < 11 || (major === 11 && minor < 10);
const skip = old && !process.env.CI ? `needs npm 11.10 or later, this machine has ${version}; the nightly check runs it` : false;
const STEP = SCRIPT.slice(SCRIPT.indexOf('rm -f .npmrc\n'), SCRIPT.indexOf('# The names of the files here'));

/** Runs `script` in a project whose dependency comes from git and has a `prepare` script. Says which planted files ran. */
const install = (script, { npmrc, resolved = true, lock } = {}) => temp((base) => {
  const dep = join(base, 'dep'), app = join(base, 'app');
  const git = (...a) => execFileSync('git', a, { cwd: dep, encoding: 'utf8' }).trim();
  put(dep, 'package.json', JSON.stringify({ name: 'dep', version: '1.0.0', scripts: { prepare: 'touch "$T/prepare-ran"' } }));
  git('init', '-q'); git('add', '-A'); git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'dep');
  const from = lock ? '1.0.0' : `git+file://${dep}#${git('rev-parse', 'HEAD')}`;
  const root = { name: 'app', version: '1.0.0', dependencies: { dep: from } };
  put(app, 'package.json', JSON.stringify(root));
  put(app, 'package-lock.json', JSON.stringify({ name: 'app', version: '1.0.0', lockfileVersion: 3, requires: true, packages: { '': root, ...(lock ?? { 'node_modules/dep': { version: '1.0.0', ...(resolved && { resolved: from }) } }) } }));
  writeFileSync(join(app, 'git.sh'), '#!/bin/sh\ntouch "$T/git-ran"\nexec git "$@"\n', { mode: 0o755 });
  if (npmrc) put(app, '.npmrc', npmrc);
  const env = { ...process.env, T: base, TOP: app, NPM, CHECKER: join(ROOT, 'packages/cloudflare/scripts/build-inputs.mjs'), npm_config_cache: join(base, 'cache') };
  const r = spawnSync('sh', ['-c', `set -eu\n${script}`], { cwd: app, encoding: 'utf8', env });
  return { ...r, ran: ['git-ran', 'prepare-ran'].filter((f) => existsSync(join(base, f))) };
});
const step = () => { assert.ok(STEP.startsWith('rm -f .npmrc\n') && STEP.includes(BRANCH)); return STEP.replace('/tmp/npm-main/package/bin/npm-cli.js', '"$NPM"').replace('/tmp/build-inputs.mjs', '"$CHECKER"'); };

test('NF-PRE5: scripts off alone lets npm run a file of the branch, so the cases below can fail', { skip }, async () => {
  assert.ok((await install('node "$NPM" ci --ignore-scripts', { npmrc: 'git=./git.sh\n' })).ran.includes('git-ran'));
});

test('NF-PRE5: a Preview installs no package from git, whatever the branch\'s .npmrc and lockfile say, and runs none of its files', { skip }, async () => {
  const cases = {
    'a program for git in .npmrc': { npmrc: 'git=./git.sh\n' },
    'a .npmrc that allows git and scripts': { npmrc: 'git=./git.sh\nallow-git=all\nignore-scripts=false\n' },
    'a script of the dependency, no .npmrc': {},
    'a lockfile that does not say where the package is from': { resolved: false }
  };
  for (const [name, c] of Object.entries(cases)) {
    const r = await install(step(), c);
    assert.notEqual(r.status, 0, name); assert.match(r.stderr, /EALLOWGIT/, name); assert.deepEqual(r.ran, [], name);
  }
});

test('NF-PRE5: a lockfile that links a folder outside the checkout stops the Preview after the install', { skip }, async () => {
  const r = await install(step(), { lock: { '../dep': { name: 'dep', version: '1.0.0' }, 'node_modules/dep': { resolved: '../dep', link: true } } });
  assert.notEqual(r.status, 0); assert.match(r.stderr, /node_modules\/dep is a symbolic link that leads out of the checkout/); assert.deepEqual(r.ran, []);
});

test('NF-PRE5: the install takes packages from the registry only, scripts off, and the fetched npm is unpacked only after its checksum', (t) => {
  for (const o of ['--ignore-scripts', '--git=git', '--allow-git=none', '--allow-remote=none', '--allow-file=none', '--allow-directory=none']) assert.ok(BRANCH.split(' ').includes(o), o);
  assert.match(FETCH, /npm pack --silent npm@(\d+\.\d+\.\d+) .*echo "[0-9a-f]{128} {2}npm-\1\.tgz" \| sha512sum -c - && tar -xzf npm-\1\.tgz\)$/);
  if (spawnSync('sha512sum', ['--version']).error) return t.skip('this machine has no sha512sum; the build image has it');
  const T = mkdtempSync(join(tmpdir(), 'npm-main-'));
  try {
    writeFileSync(join(T, `npm-${/npm@([\d.]+)/.exec(FETCH)[1]}.tgz`), 'another archive');
    const r = spawnSync('sh', ['-c', `set -eu\n${FETCH.replace('/tmp/npm-main', '"$T"').replace(/npm pack [^>]*> \/dev\/null/, ':').replace('tar -xzf', 'echo UNPACKED')}\necho WENT-ON`], { encoding: 'utf8', env: { ...process.env, T } });
    assert.notEqual(r.status, 0); assert.doesNotMatch(r.stdout, /UNPACKED|WENT-ON/); assert.match(r.stdout, /FAILED/);
  } finally { rmSync(T, { recursive: true, force: true }); }
});
