// Tests of the prelive pattern (docs/specs/prelive.md): the guard, the Preview command that runs main's guard, and the
// API-read checks of a deployed Preview (bindings, Access, build settings). Nothing here reaches the network.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, copyFileSync, mkdirSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { check, parseJsonc, loadAllow, productionBranchErrors } from './prelive-guard.mjs';
import { check as checkBindings, checkAccess, checkPreviewSettings, INSTALL, PREVIEW_DEPLOY, PRODUCTION_DEPLOY } from './prelive-bindings.mjs';

const ROOT = new URL('../', import.meta.url);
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
  copyFileSync(new URL('checks/prelive-guard.mjs', ROOT), join(dir, 'g.mjs'));
  copyFileSync(new URL('prelive/allow-list.json', ROOT), join(dir, 'a.json'));
  copyFileSync(new URL('wrangler.jsonc', ROOT), join(dir, 'wrangler.jsonc'));
  assert.match(execFileSync('node', [join(dir, 'g.mjs'), '--production', '--allow', 'a.json'], { cwd: dir, encoding: 'utf8' }), /passed/);
  const bad = clone(CFG); bad.previews.services = [{ binding: 'X', service: 'live-worker' }];
  writeFileSync(join(dir, 'bad.jsonc'), '// a comment\n' + JSON.stringify(bad).replace(/}$/, ',}'));
  const r = spawnSync('node', [join(dir, 'g.mjs'), '--allow', 'a.json', 'bad.jsonc'], { cwd: dir, encoding: 'utf8' });
  assert.equal(r.status, 1); assert.match(r.stderr, /previews\.services/);
});

test('NF-PRE3: the Preview command runs main\'s guard and allow list in a single-branch clone, and fails closed when main has none', () => {
  const cmd = PREVIEW_DEPLOY.replaceAll('/tmp/prelive-guard.mjs', '"$T/g.mjs"').replaceAll('/tmp/allow-list.json', '"$T/a.json"').replace('npx wrangler preview', 'echo PREVIEW-DEPLOYED');
  const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' } });
  const run = (withGuardOnMain, branchCfg, branchAllow = null) => {
    const base = mkdtempSync(join(tmpdir(), 'pv-')), up = join(base, 'up');
    mkdirSync(join(up, 'checks'), { recursive: true }); mkdirSync(join(up, 'prelive'), { recursive: true });
    git(up, 'init', '-q', '-b', 'main');
    writeFileSync(join(up, 'wrangler.jsonc'), JSON.stringify(CFG));
    if (withGuardOnMain) {
      copyFileSync(new URL('checks/prelive-guard.mjs', ROOT), join(up, 'checks/prelive-guard.mjs'));
      copyFileSync(new URL('prelive/allow-list.json', ROOT), join(up, 'prelive/allow-list.json'));
    } else writeFileSync(join(up, 'checks/other.txt'), 'x');
    git(up, 'add', '.'); git(up, 'commit', '-q', '-m', 'main');
    git(up, 'checkout', '-q', '-b', 'feature');
    // The branch ships a guard that lets everything through, and may widen the allow list: main's must be the ones that run.
    writeFileSync(join(up, 'checks/prelive-guard.mjs'), 'console.log("weak guard");\n');
    if (branchAllow) writeFileSync(join(up, 'prelive/allow-list.json'), JSON.stringify(branchAllow));
    writeFileSync(join(up, 'wrangler.jsonc'), JSON.stringify(branchCfg));
    git(up, 'add', '.'); git(up, 'commit', '-q', '-m', 'feature');
    execFileSync('git', ['clone', '-q', '--single-branch', '--branch', 'feature', up, join(base, 'work')]);
    return spawnSync('sh', ['-c', cmd], { cwd: join(base, 'work'), encoding: 'utf8', env: { ...process.env, T: base } });
  };
  const ok = run(true, CFG);
  assert.equal(ok.status, 0, ok.stderr); assert.match(ok.stdout, /PREVIEW-DEPLOYED/);
  const bad = clone(CFG); bad.previews.services = [{ binding: 'X', service: 'live-worker' }];
  const r1 = run(true, bad);
  assert.notEqual(r1.status, 0); assert.doesNotMatch(r1.stdout, /PREVIEW-DEPLOYED/); assert.match(r1.stderr, /previews\.services/);
  const wide = clone(ALLOW); wide.previews.services = bad.previews.services;
  const r2 = run(true, bad, wide);
  assert.notEqual(r2.status, 0, 'a branch that widens its own allow list still fails'); assert.doesNotMatch(r2.stdout, /PREVIEW-DEPLOYED/);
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
  builds: () => ({ success: true, result: { previews_base_config: { build_command: INSTALL, deploy_command: PREVIEW_DEPLOY, root_directory: '/', path_includes: ['*'], path_excludes: [] } } }),
  previews: () => [{ preview_id: 'p1', branch: 'feature', settings: { build_command: INSTALL, deploy_command: PREVIEW_DEPLOY, root_directory: '/', path_includes: ['*'], path_excludes: [] } }]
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

test('NF-PRE3: every existing Preview builds with the base settings, and the base runs main\'s guard', () => {
  assert.deepEqual(checkPreviewSettings(fx.builds(), fx.previews()), []);
  const old = fx.previews(); old[0].settings = { ...old[0].settings, deploy_command: 'npx wrangler preview' };
  assert.ok(checkPreviewSettings(fx.builds(), old).some((e) => /Preview feature: deploy_command/.test(e)));
  const b = fx.builds(); b.result.previews_base_config.deploy_command = 'node checks/prelive-guard.mjs && npx wrangler preview';
  assert.ok(checkPreviewSettings(b, fx.previews()).some((e) => /not main's guard/.test(e)));
  for (const cmd of ['npm ci', 'npm ci --ignore-scripts', INSTALL + ' && npm ci', INSTALL + '=false', undefined]) {
    const c = fx.builds(); c.result.previews_base_config.build_command = cmd;
    assert.ok(checkPreviewSettings(c, fx.previews()).some((e) => /build command is/.test(e)), String(cmd));
  }
  const page = fx.builds(), pv = fx.previews();
  page.result.previews_base_config.build_command = pv[0].settings.build_command = INSTALL + ' && npm run build';
  assert.deepEqual(checkPreviewSettings(page, pv), []);
  assert.ok(checkPreviewSettings(fx.builds(), []).some((e) => /no Preview settings/.test(e)));
});

test('NF-PRE3: a build whose automatic install was left on fails before it installs anything more', () => {
  const sh = (skip) => { const env = { ...process.env }; delete env.SKIP_DEPENDENCY_INSTALL; if (skip) env.SKIP_DEPENDENCY_INSTALL = skip; return spawnSync('sh', ['-c', INSTALL.replace('npm ci', 'echo INSTALLED')], { encoding: 'utf8', env }); };
  assert.match(sh('1').stdout, /INSTALLED --ignore-scripts/);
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
  const guard = sh('node checks/prelive-guard.mjs --production && npx wrangler deploy', 'feature/x');
  assert.equal(guard.status, 1); assert.match(guard.stderr, /needs branch main, not "feature\/x"/);
  assert.equal(productionBranchErrors({ WORKERS_CI: '1', WORKERS_CI_BRANCH: 'main2' }).length, 1);
  assert.deepEqual(productionBranchErrors({}), [], 'on a computer the branch is not known');
  assert.match(productionBranchErrors({ WORKERS_CI: '1' })[0], /not null/);
});

test('NF-PRE2: SETUP.md and the prelive specification name the production and install commands of the code', () => {
  for (const f of ['SETUP.md', 'docs/specs/prelive.md']) for (const c of [PRODUCTION_DEPLOY, INSTALL]) assert.ok(readFileSync(new URL(f, ROOT), 'utf8').includes(`\`${c}\``), `${f}: ${c}`);
});
