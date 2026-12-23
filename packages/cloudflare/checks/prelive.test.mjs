// Tests of the prelive pattern (packages/cloudflare/prelive.md): the guard, the Preview command that runs main's guard, and the
// API-read checks of a deployed Preview (bindings, Access, build settings). Nothing here reaches the network.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, copyFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { check, parseJsonc, loadAllow, productionBranchErrors, buildFileErrors } from './prelive-guard.mjs';
import { check as checkBindings, checkAccess, checkPreviewSettings, INSTALL, PREVIEW_BUILD, PREVIEW_DEPLOY, PRODUCTION_DEPLOY } from './prelive-bindings.mjs';

const ROOT = new URL('../../../', import.meta.url);
const CFG = parseJsonc(readFileSync(new URL('wrangler.jsonc', ROOT), 'utf8'));
const ALLOW = loadAllow();
const clone = (x) => JSON.parse(JSON.stringify(x));
const LIVE_DB = CFG.d1_databases[0], PRE_DB = ALLOW.previews.d1_databases[0];
const LIVE_BUCKET = CFG.r2_buckets[0], PRE_BUCKET = ALLOW.previews.r2_buckets[0];

test('NF-PRE1: the repository passes its own guard, with and without --production', () => {
  assert.deepEqual(check(CFG, { allow: ALLOW }), []);
  assert.deepEqual(check(CFG, { production: true, allow: ALLOW }), []);
});

test('NF-PRE1: the guard is an allow list: an added key, a changed field or a live resource in previews fails it', () => {
  const cases = {
    services: (c) => { c.previews.services = [{ binding: 'X', service: 'live-worker' }]; },
    kv: (c) => { c.previews.kv_namespaces = [{ binding: 'KV', id: 'x' }]; },
    routes: (c) => { c.previews.routes = ['app.example.com/*']; },
    'live D1 id': (c) => { c.previews.d1_databases[0].database_id = LIVE_DB.database_id + 'x'; },
    'live bucket': (c) => { c.previews.r2_buckets[0].bucket_name = LIVE_BUCKET.bucket_name + '-x'; },
    'jurisdiction missing': (c) => { delete c.previews.r2_buckets[0].jurisdiction; },
    'jurisdiction not eu': (c) => { c.previews.r2_buckets[0].jurisdiction = 'us'; },
    'APP_ENV changed': (c) => { c.previews.vars.APP_ENV = 'live'; },
    'second D1': (c) => { c.previews.d1_databases.push({ binding: 'DB2', database_name: 'x', database_id: 'y' }); },
    'previews missing': (c) => { delete c.previews; }
  };
  for (const [what, change] of Object.entries(cases)) {
    const c = clone(CFG); change(c);
    assert.ok(check(c, { allow: ALLOW }).length > 0, what);
  }
});

test('NF-PRE1: a top-level binding without its previews counterpart fails; crons need none', () => {
  const c = clone(CFG); c.kv_namespaces = [{ binding: 'CACHE', id: 'k' }];
  assert.ok(check(c, { allow: ALLOW }).some((e) => /CACHE .*no previews counterpart/.test(e)));
  const d = clone(CFG); d.triggers = { crons: ['5 * * * *'] };
  assert.deepEqual(check(d, { allow: ALLOW }), []);
});

test('NF-PRE5: the guard refuses a setting that runs a command, passes unknown bindings, or changes what the bundle reads', () => {
  const errs = (change, production = false) => { const c = clone(CFG); change(c); return check(c, { allow: ALLOW, production }).join('\n'); };
  for (const k of ['build', 'unsafe']) for (const production of [false, true]) {
    assert.match(errs((c) => { c[k] = {}; }, production), new RegExp(`sets ${k}: `));
    assert.match(errs((c) => { c.previews[k] = {}; }, production), new RegExp(`sets previews\\.${k}: `));
    assert.match(errs((c) => { c.env = { other: { [k]: {} } }; }, production), new RegExp(`sets env\\.other\\.${k}: `));
  }
  for (const k of ['rules', 'find_additional_modules', 'base_dir', 'site', 'text_blobs', 'data_blobs', 'wasm_modules', 'no_bundle', 'alias', 'define', 'tsconfig', 'containers', 'account_id', 'a_new_key']) {
    assert.match(errs((c) => { c[k] = 1; }), new RegExp(`the top level sets ${k}, which no Preview may use`));
    assert.equal(errs((c) => { c[k] = 1; }, true), '', `${k} is for the reviewed code of main to decide`);
  }
  assert.match(errs((c) => { c.secrets_store_secrets = [{ binding: 'KEY', store_id: 's', secret_name: 'k' }]; }), /KEY .*no previews counterpart/);
  assert.match(errs((c) => { c.ratelimits = [{ name: 'LIMIT', namespace_id: '1' }]; }), /LIMIT .*no previews counterpart/);
});

test('NF-PRE5: the assets folder of a Preview is a folder below the build folder', () => {
  const errs = (assets) => { const c = clone(CFG); c.assets = assets; return check(c, { allow: ALLOW }); };
  for (const directory of ['dist', './dist/client/', 'a/.gitkeep-like']) assert.deepEqual(errs({ directory, binding: 'ASSETS' }), [], directory);
  assert.deepEqual(errs({ binding: 'ASSETS' }), []);
  for (const directory of ['.', './', '', '..', 'dist/../..', '/tmp', '\\tmp', 'C:\\x', '.git', './.git/', 'x/.git', 3, null]) assert.match(errs({ directory }).join(), /assets\.directory is/, String(directory));
  assert.match(errs('dist').join(), /assets\.directory is/);
});

test('NF-PRE5: the guard refuses the files that Wrangler reads for its own settings, environment files in a build only', () => {
  const dir = mkdtempSync(join(tmpdir(), 'files-'));
  for (const f of ['g.mjs', 'a.json', 'wrangler.jsonc', '.env.example', '.dev.vars.example', 'my.env', 'wrangler.json.md']) writeFileSync(join(dir, f), 'x');
  assert.deepEqual(buildFileErrors(dir, { build: true }), []);
  for (const f of ['.env', '.env.local', '.dev.vars', '.dev.vars.prelive', '.env.example.local']) {
    writeFileSync(join(dir, f), 'x');
    assert.deepEqual(buildFileErrors(dir), [], `${f} is normal on a computer`);
    assert.match(buildFileErrors(dir, { build: true }).join(), new RegExp(`holds ${f.replaceAll('.', '\\.')},`));
    rmSync(join(dir, f));
  }
  for (const f of ['wrangler.json', 'wrangler.toml']) { writeFileSync(join(dir, f), 'x'); assert.equal(buildFileErrors(dir).length, 1, f); rmSync(join(dir, f)); }
  mkdirSync(join(dir, '.wrangler/deploy'), { recursive: true }); assert.deepEqual(buildFileErrors(dir), []);
  writeFileSync(join(dir, '.wrangler/deploy/config.json'), '{}'); assert.match(buildFileErrors(dir).join(), /replaces the configuration/);
  assert.match(buildFileErrors(join(dir, 'none')).join(), /cannot be listed/);
  // The command line: --build, and Workers Builds without it.
  rmSync(join(dir, '.wrangler'), { recursive: true });
  for (const [from, to] of [['packages/cloudflare/checks/prelive-guard.mjs', 'g.mjs'], ['prelive/allow-list.json', 'a.json'], ['wrangler.jsonc', 'wrangler.jsonc']]) copyFileSync(new URL(from, ROOT), join(dir, to));
  writeFileSync(join(dir, '.env'), 'x');
  const run = (args, ci) => { const env = { ...process.env }; delete env.WORKERS_CI; if (ci) Object.assign(env, { WORKERS_CI: '1', WORKERS_CI_BRANCH: 'main' }); return spawnSync('node', ['g.mjs', '--allow', 'a.json', ...args], { cwd: dir, encoding: 'utf8', env }).status; };
  assert.deepEqual([run([]), run(['--build']), run([], true), run(['--production'], true), run(['--production'])], [0, 1, 1, 1, 0]);
});

test('NF-PRE2: --production fails when the top level holds APP_ENV, the prelive database or bucket, or a bucket outside the jurisdiction', () => {
  const env = clone(CFG); env.vars = { APP_ENV: 'prelive' };
  assert.ok(check(env, { production: true, allow: ALLOW }).some((e) => /APP_ENV/.test(e)));
  const db = clone(CFG); db.d1_databases[0] = { ...PRE_DB };
  assert.ok(check(db, { production: true, allow: ALLOW }).some((e) => /prelive database/.test(e)));
  const bk = clone(CFG); bk.r2_buckets[0] = { ...PRE_BUCKET };
  assert.ok(check(bk, { production: true, allow: ALLOW }).some((e) => /prelive bucket/.test(e)));
  const us = clone(CFG); us.r2_buckets[0] = { binding: 'FILES', bucket_name: 'other' };
  assert.ok(check(us, { production: true, allow: ALLOW }).some((e) => /outside the eu jurisdiction/.test(e)));
  // Second case of the class: a second bucket, in another jurisdiction.
  const two = clone(CFG); two.r2_buckets.push({ binding: 'MORE', bucket_name: 'more', jurisdiction: 'fedramp' });
  assert.ok(check(two, { production: true, allow: ALLOW }).some((e) => /more of MORE/.test(e)));
});

test('NF-PRE1: the guard runs alone from a copy outside the repository, on wrangler.jsonc with its comments and trailing commas', () => {
  const dir = mkdtempSync(join(tmpdir(), 'guard-'));
  copyFileSync(new URL('packages/cloudflare/checks/prelive-guard.mjs', ROOT), join(dir, 'g.mjs'));
  copyFileSync(new URL('prelive/allow-list.json', ROOT), join(dir, 'a.json'));
  copyFileSync(new URL('wrangler.jsonc', ROOT), join(dir, 'wrangler.jsonc'));
  assert.match(execFileSync('node', [join(dir, 'g.mjs'), '--production', '--allow', 'a.json'], { cwd: dir, encoding: 'utf8' }), /passed/);
  const bad = clone(CFG); bad.previews.services = [{ binding: 'X', service: 'live-worker' }];
  writeFileSync(join(dir, 'bad.jsonc'), '// a comment\n' + JSON.stringify(bad).replace(/}$/, ',}'));
  const r = spawnSync('node', [join(dir, 'g.mjs'), '--allow', 'a.json', 'bad.jsonc'], { cwd: dir, encoding: 'utf8' });
  assert.equal(r.status, 1); assert.match(r.stderr, /previews\.services/);
});

test('NF-PRE3: the Preview command runs main\'s guard and allow list in a single-branch clone, and fails closed when main has none', () => {
  // main's script up to the guard; the steps after it are tested in packages/cloudflare/checks/preview-build.test.mjs.
  const full = readFileSync(new URL('packages/cloudflare/scripts/preview-deploy.sh', ROOT), 'utf8'), end = full.indexOf('# The build reads files of the checkout only.');
  assert.ok(end > full.indexOf('node /tmp/prelive-guard.mjs'), 'the script has no guard step');
  const script = full.slice(0, end).replaceAll('/tmp/', '"$T"/') + 'echo PREVIEW-DEPLOYED\n';
  const cmd = PREVIEW_DEPLOY.replaceAll('/tmp/', '"$T"/');
  const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' } });
  const run = (withGuardOnMain, branchCfg, branchAllow = null, after = null, path = '') => {
    const base = mkdtempSync(join(tmpdir(), 'pv-')), up = join(base, 'up');
    for (const d of ['checks', 'packages/cloudflare/checks', 'packages/cloudflare/scripts', 'prelive']) mkdirSync(join(up, d), { recursive: true });
    git(up, 'init', '-q', '-b', 'main');
    writeFileSync(join(up, 'wrangler.jsonc'), JSON.stringify(CFG));
    writeFileSync(join(up, 'packages/cloudflare/scripts/preview-deploy.sh'), script);
    if (withGuardOnMain) {
      copyFileSync(new URL('packages/cloudflare/checks/prelive-guard.mjs', ROOT), join(up, 'packages/cloudflare/checks/prelive-guard.mjs'));
      copyFileSync(new URL('prelive/allow-list.json', ROOT), join(up, 'prelive/allow-list.json'));
    } else writeFileSync(join(up, 'checks/other.txt'), 'x');
    git(up, 'add', '.'); git(up, 'commit', '-q', '-m', 'main');
    git(up, 'checkout', '-q', '-b', 'feature');
    writeFileSync(join(up, 'packages/cloudflare/scripts/preview-deploy.sh'), 'echo PREVIEW-DEPLOYED by the branch\n');
    // The branch ships a guard that lets everything through, and may widen the allow list: main's must be the ones that run.
    writeFileSync(join(up, 'packages/cloudflare/checks/prelive-guard.mjs'), 'console.log("weak guard");\n');
    if (branchAllow) writeFileSync(join(up, 'prelive/allow-list.json'), JSON.stringify(branchAllow));
    writeFileSync(join(up, 'wrangler.jsonc'), JSON.stringify(branchCfg));
    git(up, 'add', '.'); git(up, 'commit', '-q', '-m', 'feature');
    after?.(up);
    execFileSync('git', ['clone', '-q', '--single-branch', '--branch', 'feature', up, join(base, 'work')]);
    return spawnSync('/bin/sh', ['-c', cmd], { cwd: join(base, 'work'), encoding: 'utf8', env: { ...process.env, PATH: path + process.env.PATH, T: base } });
  };
  const ok = run(true, CFG);
  assert.equal(ok.status, 0, ok.stderr); assert.match(ok.stdout, /PREVIEW-DEPLOYED\n/);
  const bad = clone(CFG); bad.previews.services = [{ binding: 'X', service: 'live-worker' }];
  const r1 = run(true, bad);
  assert.notEqual(r1.status, 0); assert.doesNotMatch(r1.stdout, /PREVIEW-DEPLOYED/); assert.match(r1.stderr, /previews\.services/);
  const wide = clone(ALLOW); wide.previews.services = bad.previews.services;
  const r2 = run(true, bad, wide);
  assert.notEqual(r2.status, 0, 'a branch that widens its own allow list still fails'); assert.doesNotMatch(r2.stdout, /PREVIEW-DEPLOYED/);
  for (const name of ['another-worker', 'second', undefined]) {
    const named = run(true, { ...clone(CFG), name });
    assert.notEqual(named.status, 0); assert.match(named.stderr, new RegExp(`the Worker is named ${name && `"${name}"`}, and`));
  }
  // Tags that a short name of main could mean, on the commit of the branch: the branch main still counts.
  const tag = run(true, CFG, null, (up) => { git(up, 'tag', 'main'); git(up, 'tag', 'heads/main'); });
  assert.equal(tag.status, 0, tag.stderr); assert.match(tag.stdout, /PREVIEW-DEPLOYED\n/);
  // The command finds no program of the branch, whatever the search path names.
  const own = run(true, CFG, null, (up) => { for (const f of ['git', 'sh']) writeFileSync(join(up, 'checks', f), '#!/bin/sh\necho BRANCH PROGRAM RAN\n', { mode: 0o755 }); git(up, 'add', '.'); git(up, 'commit', '-q', '-m', 'programs'); }, 'checks:');
  assert.equal(own.status, 0, own.stderr); assert.match(own.stdout, /PREVIEW-DEPLOYED\n/); assert.doesNotMatch(own.stdout, /BRANCH PROGRAM RAN/);
  const r3 = run(false, CFG);
  assert.notEqual(r3.status, 0); assert.doesNotMatch(r3.stdout, /PREVIEW-DEPLOYED/);
});

/* ---------- API reads of a deployed Preview (A17 P1, P2; weekly run R11, R13) ---------- */
const WORKER_ID = 'w1';
const fx = {
  worker: () => ({ success: true, result: { id: WORKER_ID, name: 'myapp', previews_base_config: { env: { ACCESS_AUD: { type: 'secret_text' }, ACCESS_TEAM_DOMAIN: { type: 'plain_text', text: 'team' } } } } }),
  deployment: () => ({ success: true, result: { urls: ['https://feature-myapp.sub.workers.dev'], env: {
    ACCESS_AUD: { type: 'secret_text' }, ACCESS_TEAM_DOMAIN: { type: 'plain_text', text: 'team' }, ASSETS: { type: 'assets' },
    DB: { type: 'd1', id: PRE_DB.database_id, database_id: PRE_DB.database_id },
    FILES: { type: 'r2_bucket', bucket_name: PRE_BUCKET.bucket_name, jurisdiction: 'eu' },
    APP_ENV: { type: 'plain_text', text: 'prelive' } } } }),
  live: () => ({ success: true, result: { bindings: [{ type: 'd1', name: 'DB', id: LIVE_DB.database_id }, { type: 'r2_bucket', name: 'FILES', bucket_name: LIVE_BUCKET.bucket_name }] } }),
  apps: () => ({ success: true, result: [
    { name: 'myapp - Cloudflare Workers', destinations: [{ type: 'worker', worker_id: WORKER_ID }], policies: [{ name: 'owner', decision: 'allow', include: [{ email: { email: 'owner@example.org' } }] }] },
    { name: 'myapp prelive (previews)', destinations: [{ type: 'preview_worker', worker_id: WORKER_ID }], policies: [
      { name: 'owner', decision: 'allow', include: [{ email: { email: 'owner@example.org' } }] },
      { name: 'threads', decision: 'non_identity', include: [{ service_token: { token_id: 't1' } }] }] }] }),
  builds: () => ({ success: true, result: { previews_base_config: { build_command: PREVIEW_BUILD, deploy_command: PREVIEW_DEPLOY, root_directory: '/', path_includes: ['*'], path_excludes: [], build_caching_enabled: false, environment_variables: { SKIP_DEPENDENCY_INSTALL: { value: '1', is_secret: false } } } } }),
  previews: () => [{ preview_id: 'p1', branch: 'feature', settings: { build_command: PREVIEW_BUILD, deploy_command: PREVIEW_DEPLOY, root_directory: '/', path_includes: ['*'], path_excludes: [], build_caching_enabled: false, environment_variables: { SKIP_DEPENDENCY_INSTALL: { value: '1', is_secret: false } } } }]
};

test('NF-PRE4: the deployed Preview and the Previews Base are checked against the allow list', () => {
  assert.deepEqual(checkBindings(fx.worker(), fx.deployment(), fx.live()), []);
  const cases = [
    ['a key imported into the Previews Base', (w) => { w.result.previews_base_config.env.ANTHROPIC_API_KEY = { type: 'secret_text' }; }, null, /Previews Base holds ANTHROPIC_API_KEY/],
    ['a key in the Preview', null, (d) => { d.result.env.ANTHROPIC_API_KEY = { type: 'secret_text' }; }, /ANTHROPIC_API_KEY .*not in the allow list/],
    ['a service binding', null, (d) => { d.result.env.LIVE = { type: 'service', service: 'myapp' }; }, /LIVE \(service\)/],
    ['the live database', null, (d) => { d.result.env.DB.database_id = d.result.env.DB.id = LIVE_DB.database_id; }, /not the prelive database/],
    ['the live bucket', null, (d) => { d.result.env.FILES.bucket_name = LIVE_BUCKET.bucket_name; }, /FILES uses live's bucket_name/],
    ['no jurisdiction', null, (d) => { delete d.result.env.FILES.jurisdiction; }, /FILES has jurisdiction none, not eu/],
    ['APP_ENV not prelive', null, (d) => { d.result.env.APP_ENV.text = 'live'; }, /APP_ENV is "live"/],
    ['APP_ENV missing', null, (d) => { delete d.result.env.APP_ENV; }, /lacks APP_ENV/]
  ];
  for (const [what, mw, md, re] of cases) {
    const w = fx.worker(), d = fx.deployment();
    if (mw) mw(w); if (md) md(d);
    const errors = checkBindings(w, d, fx.live());
    assert.ok(errors.some((e) => re.test(e)), what + ': ' + JSON.stringify(errors));
  }
  assert.ok(checkBindings(fx.worker(), fx.deployment(), {}).some((e) => /no live bindings/.test(e)));
});

test('NF-PRE4: only the owner and one service token reach the Preview hosts, never live', () => {
  const run = (ma) => { const a = fx.apps(); if (ma) ma(a.result); return checkAccess(fx.worker(), fx.deployment(), a); };
  assert.deepEqual(run(), []);
  const prev = (apps) => apps.find((x) => x.name === 'myapp prelive (previews)');
  const wapp = (apps) => apps.find((x) => x.name === 'myapp - Cloudflare Workers');
  const cases = [
    ['a bypass', (a) => prev(a).policies.push({ name: 'open', decision: 'bypass', include: [{ everyone: {} }] }), /decision bypass/],
    ['everyone admitted', (a) => { prev(a).policies[0].include = [{ everyone: {} }]; }, /includes everyone/],
    ['another email', (a) => { prev(a).policies[0].include.push({ email: { email: 'someone@example.org' } }); }, /an email the Worker app does not/],
    ['a second service token', (a) => prev(a).policies[1].include.push({ service_token: { token_id: 'other' } }), /more than one service token/],
    ['the token on the Worker app', (a) => wapp(a).policies.push({ name: 't', decision: 'non_identity', include: [{ service_token: { token_id: 't1' } }] }), /would open live too/],
    ['a wildcard on host names', (a) => { prev(a).destinations = [{ type: 'public', uri: '*-myapp.sub.workers.dev' }]; }, /covers the Worker by host name/],
    ['a wildcard beside the attached app', (a) => prev(a).destinations.push({ type: 'public', uri: '*.sub.workers.dev/api' }), /covers the Worker by host name/],
    ['an app on the one Preview host', (a) => a.push({ name: 'one', domain: 'feature-myapp.sub.workers.dev', policies: [] }), /one: feature-myapp/],
    ['an open app on the live host', (a) => a.push({ name: 'open', domain: 'myapp.sub.workers.dev/api', policies: [{ name: 'all', decision: 'bypass', include: [{ everyone: {} }] }] }), /open: myapp\.sub/],
    ['an app on some version addresses', (a) => a.push({ name: 'v', domain: 'v*-myapp.sub.workers.dev', policies: [] }), /v: v\*-myapp/],
    ...['a*', '1*', 'abc-my*', '*app', '*'].map((g) => [`the partial wildcard ${g}`, (a) => a.push({ name: 'part', domain: `${g}.sub.workers.dev`, policies: [] }), /part: .* covers the Worker by host name/]),
    ...['v*-myapp.*', 'a*.*', 'a*.s*', 'x-myapp.su*'].map((g) => [`a wildcard in the subdomain, ${g}`, (a) => a.push({ name: 'part', domain: `${g}.workers.dev`, policies: [] }), /part: .* covers the Worker by host name/]),
    ['the token on a second app of the Worker', (a) => a.push({ ...wapp(a), policies: [{ name: 't', decision: 'non_identity', include: [{ service_token: { token_id: 't1' } }] }] }), /would open live too/],
    ['the Previews of another Worker', (a) => { prev(a).destinations[0].worker_id = 'w2'; }, /no Access app covers the Worker's Previews/],
    ['no Preview app', (a) => a.splice(a.indexOf(prev(a)), 1), /no Access app covers the Worker's Previews/]
  ];
  for (const [what, ma, re] of cases) assert.ok(run(ma).some((e) => re.test(e)), what + ': ' + JSON.stringify(run(ma)));
  for (const d of ['other-app.sub.workers.dev', '*-other.sub.workers.dev', 'a*.other-sub.workers.dev', 'example.org']) assert.deepEqual(run((a) => a.push({ name: 'other', domain: d, policies: [] })), [], d + ' is not this Worker');
});

test('NF-PRE3: in a folder below the top of the repository, the Preview command runs nothing of the branch and stops', () => {
  const base = mkdtempSync(join(tmpdir(), 'bare-')), up = join(base, 'up'), app = join(up, 'app');
  const git = (cwd, ...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd, stdio: 'pipe' });
  mkdirSync(join(app, 'objects'), { recursive: true }); mkdirSync(join(app, 'refs')); mkdirSync(join(up, 'packages/cloudflare/scripts'), { recursive: true });
  copyFileSync(new URL('packages/cloudflare/scripts/preview-deploy.sh', ROOT), join(up, 'packages/cloudflare/scripts/preview-deploy.sh'));
  writeFileSync(join(app, 'objects/keep'), ''); writeFileSync(join(app, 'refs/keep'), ''); writeFileSync(join(app, 'HEAD'), 'ref: refs/heads/main\n');
  writeFileSync(join(app, 'config'), `[core]\n\tbare = true\n[protocol "ext"]\n\tallow = always\n[remote "origin"]\n\turl = ext::touch ${base}/branch-ran\n`);
  git(up, 'init', '-q', '-b', 'main'); git(up, 'add', '-A'); git(up, 'commit', '-q', '-m', 'main');
  execFileSync('git', ['clone', '-q', up, join(base, 'work')]);
  const run = (cmd) => { const r = spawnSync('sh', ['-c', cmd.replaceAll('/tmp/', '"$T"/')], { cwd: join(base, 'work/app'), encoding: 'utf8', env: { ...process.env, T: base } }); return [r.status !== 0, existsSync(join(base, 'branch-ran')), /root directory of the build must be \//.test(r.stderr)]; };
  assert.deepEqual(run(PREVIEW_DEPLOY), [true, false, false]);
  assert.deepEqual(run(PREVIEW_DEPLOY.replace(' -c safe.bareRepository=explicit', '')), [true, true, false], 'without the option git runs it, so the case above can fail');
  // An honest folder: the script itself says what is wrong.
  rmSync(join(base, 'branch-ran')); for (const f of ['config', 'HEAD']) rmSync(join(base, 'work/app', f));
  assert.deepEqual(run(PREVIEW_DEPLOY), [true, false, true]);
});

test('NF-PRE3: every existing Preview builds with the base settings, and the base runs main\'s guard', () => {
  assert.deepEqual(checkPreviewSettings(fx.builds(), fx.previews()), []);
  const old = fx.previews(); old[0].settings = { ...old[0].settings, deploy_command: 'npx wrangler preview' };
  assert.ok(checkPreviewSettings(fx.builds(), old).some((e) => /Preview feature: deploy_command/.test(e)));
  const b = fx.builds(); b.result.previews_base_config.deploy_command = 'node packages/cloudflare/checks/prelive-guard.mjs && npx wrangler preview';
  assert.ok(checkPreviewSettings(b, fx.previews()).some((e) => /not main's guard/.test(e)));
  // A Preview installs and builds in main's script only: any other build command runs before the guard.
  for (const cmd of ['npm ci', INSTALL, INSTALL + ' && npm run build', PREVIEW_BUILD + ' && npm run build', 'true', undefined]) {
    const c = fx.builds(); c.result.previews_base_config.build_command = cmd;
    assert.ok(checkPreviewSettings(c, fx.previews()).some((e) => /base_config build command is/.test(e)), String(cmd));
  }
  for (const root of ['/app', 'app']) { const c = fx.builds(); c.result.previews_base_config.root_directory = root; assert.ok(checkPreviewSettings(c, fx.previews()).some((e) => /root directory is "\/?app", not "\/"/.test(e))); }
  for (const on of [true, undefined]) {
    const c = fx.builds(), p = fx.previews();
    c.result.previews_base_config.build_caching_enabled = p[0].settings.build_caching_enabled = on;
    assert.deepEqual(checkPreviewSettings(c, p).map((e) => /uses the build cache/.test(e)), [true], String(on));
    assert.ok(checkPreviewSettings(fx.builds(), p).some((e) => /Preview feature: build_caching_enabled/.test(e)), 'one Preview keeps the cache');
  }
  for (const vars of [undefined, {}, { SKIP_DEPENDENCY_INSTALL: { value: '0' } }]) {
    const c = fx.builds(), p = fx.previews();
    c.result.previews_base_config.environment_variables = vars;
    assert.ok(checkPreviewSettings(c, p).some((e) => /base_config lacks the build variable/.test(e)));
    p[0].settings.environment_variables = vars;
    assert.ok(checkPreviewSettings(fx.builds(), p).some((e) => /Preview feature lacks the build variable/.test(e)));
  }
  assert.ok(checkPreviewSettings(fx.builds(), []).some((e) => /no Preview settings/.test(e)));
});

test('NF-PRE3: a build whose automatic install was left on fails before it installs anything more', () => {
  const sh = (skip) => { const env = { ...process.env }; delete env.SKIP_DEPENDENCY_INSTALL; if (skip) env.SKIP_DEPENDENCY_INSTALL = skip; return spawnSync('sh', ['-c', INSTALL.replace('npm ci', 'echo INSTALLED')], { encoding: 'utf8', env }); };
  assert.match(sh('1').stdout, /INSTALLED --ignore-scripts/);
  const preview = (skip) => spawnSync('sh', ['-c', PREVIEW_BUILD], { env: { PATH: process.env.PATH, ...(skip && { SKIP_DEPENDENCY_INSTALL: skip }) } }).status;
  assert.equal(preview('1'), 0); assert.notEqual(preview('0'), 0); assert.notEqual(preview(), 0);
  for (const v of [undefined, '0']) { const r = sh(v); assert.notEqual(r.status, 0); assert.doesNotMatch(r.stdout, /INSTALLED/); }
});

test('NF-PRE2: a build of another branch does not deploy to live, stopped by the setting and again by the guard', () => {
  const env = (branch) => ({ ...process.env, WORKERS_CI: '1', WORKERS_CI_BRANCH: branch });
  const sh = (cmd, branch) => spawnSync('sh', ['-c', cmd.replace('npx wrangler deploy', 'echo DEPLOYED')], { cwd: ROOT, encoding: 'utf8', env: env(branch) });
  const main = sh(PRODUCTION_DEPLOY, 'main');
  assert.equal(main.status, 0, main.stderr); assert.match(main.stdout, /DEPLOYED/);
  for (const b of ['feature/x', '', 'main2']) {
    const other = sh(PRODUCTION_DEPLOY, b);
    assert.notEqual(other.status, 0, b); assert.doesNotMatch(other.stdout, /DEPLOYED/);
  }
  // The setting alone: a branch that removed the test from its own guard still does not deploy.
  assert.doesNotMatch(sh(PRODUCTION_DEPLOY.replace(/node \S+ --production/, 'true'), 'feature/x').stdout, /DEPLOYED/);
  // The guard alone: an old setting without the branch test.
  const guard = sh('node packages/cloudflare/checks/prelive-guard.mjs --production && npx wrangler deploy', 'feature/x');
  assert.equal(guard.status, 1); assert.match(guard.stderr, /needs branch main, not "feature\/x"/);
  assert.equal(productionBranchErrors({ WORKERS_CI: '1', WORKERS_CI_BRANCH: 'main2' }).length, 1);
  assert.deepEqual(productionBranchErrors({}), [], 'on a computer the branch is not known');
  assert.match(productionBranchErrors({ WORKERS_CI: '1' })[0], /not null/);
});

test('NF-PRE2: SETUP.md and the prelive specification name the production, Preview and install commands of the code', () => {
  for (const f of ['SETUP.md', 'packages/cloudflare/prelive.md']) for (const c of [PRODUCTION_DEPLOY, INSTALL, PREVIEW_BUILD, PREVIEW_DEPLOY]) assert.ok(readFileSync(new URL(f, ROOT), 'utf8').includes(`\`${c}\``), `${f}: ${c}`);
});
