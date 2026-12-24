// The bindings a Preview really has, read from the Cloudflare API, against the allow list (packages/cloudflare/prelive.md).
// The guard (packages/cloudflare/checks/prelive-guard.mjs) reads only wrangler.jsonc; Workers Builds merges the Previews Base
// configuration into every new Preview, so a dashboard edit there would pass the guard. This check reads:
//   worker.json      GET /accounts/{a}/workers/workers/{worker id}           (previews_base_config)
//   deployment.json  GET .../workers/{id}/previews/{preview id}/deployments/{deployment id}   (env)
//   live.json        GET /accounts/{a}/workers/scripts/{worker}/settings      (bindings of live)
//   apps.json        GET /accounts/{a}/access/apps                             (Access apps; optional)
//   builds.json      GET /accounts/{a}/builds/workers/{id}                     (previews_base_config; optional)
//   previews.json    a list of GET /accounts/{a}/builds/workers/{id}/previews/{preview id} results (with builds.json)
// Used in A17 step P1 and P2 and in the weekly run (R11, R13). It calls nothing itself.
import { readFileSync } from 'node:fs';
import { loadAllow } from './prelive-guard.mjs';
import { CONFIG } from '../../../checks/config.mjs';
import { isMain } from '../../../scripts/is-main.mjs';

/** The Previews Base holds exactly these (packages/cloudflare/prelive.md, owner's steps). An Access AUD tag is an app id, not a
 * credential: it rides in every Access token, so plain text is accepted too. */
export const BASE = { ACCESS_AUD: ['secret_text', 'plain_text'], ACCESS_TEAM_DOMAIN: ['plain_text'] };
const ok = (allowed, t) => [].concat(allowed).includes(t);

/** Binding type names of the Cloudflare API, per key of a wrangler `previews` block. */
const TYPE = { d1_databases: 'd1', r2_buckets: 'r2_bucket', kv_namespaces: 'kv_namespace', ai: 'ai', browser: 'browser',
  services: 'service', vectorize: 'vectorize', hyperdrive: 'hyperdrive', analytics_engine_datasets: 'analytics_engine' };

/** Every name a Preview may carry, with its binding type: the base, the allow list, and the assets. */
export function previewEnv(allow = loadAllow()) {
  const pv = allow.previews || {}, out = { ...BASE, ASSETS: 'assets' };
  for (const [k, v] of Object.entries(pv)) {
    if (k === 'vars') for (const n of Object.keys(v)) out[n] = 'plain_text';
    else if (k === 'durable_objects') for (const b of v.bindings || []) out[b.name] = 'durable_object_namespace';
    else if (k === 'queues') for (const b of v.producers || []) out[b.binding] = 'queue';
    else for (const b of [].concat(v)) out[b.binding || b.name] = TYPE[k] || k;
  }
  return out;
}

const body = (j) => (j && typeof j === 'object' && 'result' in j && 'success' in j ? j.result : j);

/** Errors found, as sentences; an empty list means the Preview is bound as the allow list says. */
export function check(workerJson, deploymentJson, liveJson, allow = loadAllow()) {
  const errors = [];
  const PREVIEW_ENV = previewEnv(allow);
  const worker = body(workerJson) || {}, dep = body(deploymentJson) || {}, live = body(liveJson) || {};
  const base = (worker.previews_base_config && worker.previews_base_config.env) || {};
  const env = dep.env || {};

  for (const [k, v] of Object.entries(base)) {
    if (!ok(BASE[k], v && v.type)) errors.push(`Previews Base holds ${k} (${v && v.type}); only ${Object.keys(BASE).join(' and ')} belong there.`);
  }
  for (const k of Object.keys(BASE)) if (!(k in base)) errors.push(`Previews Base lacks ${k}.`);

  for (const [k, v] of Object.entries(env)) {
    const t = v && v.type;
    if (!(k in PREVIEW_ENV)) errors.push(`the Preview has ${k} (${t}), which is not in the allow list.`);
    else if (!ok(PREVIEW_ENV[k], t)) errors.push(`the Preview's ${k} is of type ${t}, not ${[].concat(PREVIEW_ENV[k]).join(' or ')}.`);
  }
  for (const k of Object.keys(PREVIEW_ENV)) if (!(k in env)) errors.push(`the Preview lacks ${k}.`);

  const pv = allow.previews || {};
  for (const d of pv.d1_databases || []) {
    const got = env[d.binding];
    if (got && (got.database_id || got.id) !== d.database_id) errors.push(`the Preview's ${d.binding} is ${got.database_id || got.id}, not the prelive database ${d.database_id}.`);
  }
  for (const r of pv.r2_buckets || []) {
    const got = env[r.binding];
    if (got && got.bucket_name !== r.bucket_name) errors.push(`the Preview's ${r.binding} is ${got.bucket_name}, not ${r.bucket_name}.`);
    // The same name may exist outside the jurisdiction, so the jurisdiction is compared as well.
    if (got && (got.jurisdiction || null) !== (r.jurisdiction || null)) errors.push(`the Preview's ${r.binding} has jurisdiction ${got.jurisdiction || 'none'}, not ${r.jurisdiction || 'none'}.`);
  }
  for (const [k, want] of Object.entries(pv.vars || {})) {
    if (env[k] && env[k].text !== want) errors.push(`the Preview's ${k} is ${JSON.stringify(env[k].text)}, not ${JSON.stringify(want)}.`);
  }

  // Live's ids must not appear in the Preview (own Durable Objects, own database, own bucket).
  const liveIds = new Set();
  for (const b of live.bindings || []) for (const f of ['namespace_id', 'id', 'database_id', 'bucket_name']) if (b[f]) liveIds.add(b[f]);
  if (!liveIds.size) errors.push('no live bindings were given, so live ids could not be compared.');
  for (const [k, v] of Object.entries(env)) {
    for (const f of ['namespace_id', 'id', 'database_id', 'bucket_name']) {
      if (v && v[f] && liveIds.has(v[f])) errors.push(`the Preview's ${k} uses live's ${f} ${v[f]}.`);
    }
  }
  return errors;
}

/** A host glob of Access ('*' matches any run of characters inside one label) as a test. */
const hostGlob = (g) => new RegExp('^' + String(g).split('/')[0].replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^.]*') + '$', 'i');

/**
 * P1 as an API read. Access is attached to the Worker itself, not to host names. One app has the destination `worker`:
 * it covers live on every host, and version addresses. One has `preview_worker`: it covers the Previews. Both admit only
 * the owner's emails (those of the Worker app); the Preview app also admits one service token; none bypasses or admits
 * everyone. An app on a host name goes before both, and a wildcard such as `*-<worker>` also matches version addresses
 * of live, so an app on a workers.dev name of this Worker fails. A custom domain is not read: this file does not know it.
 */
export function checkAccess(workerJson, deploymentJson, appsJson) {
  const errors = [];
  const worker = body(workerJson) || {}, dep = body(deploymentJson) || {};
  const apps = [].concat(body(appsJson) || []);
  const url = (dep.urls || [])[0] || '';
  const m = /^https:\/\/([^.]+\.([^.]+)\.workers\.dev)/.exec(url);
  if (!m) return [`the deployment has no workers.dev URL to derive the subdomain from (${url || 'none'}).`];
  const name = worker.name || CONFIG.cloudflare?.worker || 'myapp', own = `${name}.${m[2]}.workers.dev`;
  const dests = (a) => (a.destinations && a.destinations.length ? a.destinations : (a.domain ? [{ type: 'public', uri: a.domain }] : []));
  const attached = (a, type) => dests(a).some((d) => d.type === type && d.worker_id === worker.id);
  // Can this host match <worker> or <anything>-<worker> on workers.dev: live, a Preview, a version address? A wildcard can
  // when the text after its last * fits the end of that name. Another Worker named <x>-<worker> fails too: the same host
  // could be a Preview of a branch <x>.
  const matchesWorker = (uri) => {
    const host = uri.split('/')[0].toLowerCase(), end = `-${name}`.toLowerCase();
    if ([m[1], own].some((h) => hostGlob(host).test(h))) return true;
    const [label, ...zone] = host.split('.'), tail = label.slice(label.lastIndexOf('*') + 1);
    if (!hostGlob(zone.join('.')).test(`${m[2]}.workers.dev`)) return false;
    return tail.endsWith(end) || (label.includes('*') && end.endsWith(tail));
  };
  const byHost = (a) => dests(a).filter((d) => d.uri && matchesWorker(d.uri));
  const workerApp = apps.find((a) => attached(a, 'worker'));
  if (!workerApp) errors.push('no Access app protects the Worker itself (destination type worker).');
  const owner = new Set();
  for (const p of (workerApp && workerApp.policies) || []) for (const r of p.include || []) if (r.email) owner.add(r.email.email);
  const covering = apps.filter((a) => attached(a, 'worker') || attached(a, 'preview_worker') || byHost(a).length);
  if (!apps.some((a) => attached(a, 'preview_worker'))) errors.push("no Access app covers the Worker's Previews (destination type preview_worker).");
  const tokens = new Set();
  for (const a of covering) {
    for (const p of a.policies || []) {
      if (p.decision === 'allow') {
        for (const r of [].concat(p.include || [], p.require || [])) {
          if (!r.email) errors.push(`${a.name}: policy ${p.name} admits by ${Object.keys(r)[0]}, not by the owner's email.`);
          else if (!owner.has(r.email.email)) errors.push(`${a.name}: policy ${p.name} admits an email the Worker app does not.`);
        }
      } else if (p.decision === 'non_identity') {
        for (const r of p.include || []) {
          if (!r.service_token) errors.push(`${a.name}: service policy ${p.name} admits by ${Object.keys(r)[0]}, not by a service token.`);
          else tokens.add(r.service_token.token_id);
        }
      } else if (p.decision !== 'deny') errors.push(`${a.name}: policy ${p.name} has decision ${p.decision}.`);
      for (const r of p.include || []) if (r.everyone) errors.push(`${a.name}: policy ${p.name} includes everyone.`);
    }
    for (const d of byHost(a)) errors.push(`${a.name}: ${d.uri} covers the Worker by host name. It goes before the apps on the Worker, and a wildcard also matches version addresses of live. Attach it to the Worker (worker or preview_worker).`);
  }
  if (tokens.size > 1) errors.push(`more than one service token is admitted to the Preview hosts (${tokens.size}).`);
  if (apps.some((a) => attached(a, 'worker') && (a.policies || []).some((p) => p.decision === 'non_identity'))) errors.push('the Worker app admits a service token, so it would open live too.');
  return errors;
}

/** Workers Builds installs packages by itself, with their install scripts, unless this build variable is 1. The build
 * commands below start with a test of it, so a build without it fails. */
const NO_AUTO_INSTALL = '[ "$SKIP_DEPENDENCY_INSTALL" = "1" ]';
const skips = (settings) => ((settings.environment_variables || {}).SKIP_DEPENDENCY_INSTALL || {}).value === '1';
/** The build command of live, alone or followed by the page's build: packages install without their install scripts. */
export const INSTALL = `${NO_AUTO_INSTALL} && npm ci --ignore-scripts`;
/** The build command of every Preview installs and builds nothing. PREVIEW_SCRIPT does both, after the guard, so that main's
 * file alone says how a branch is installed. */
export const PREVIEW_BUILD = NO_AUTO_INSTALL;
/** The Preview command runs `main`'s copy of this script: guard, install, page, bundle check, upload (packages/cloudflare/prelive.md,
 * section 5). `refs/heads/main` in full: a tag named main would win over the branch. The option keeps git from taking a
 * folder of the checkout for a repository, with settings of its own. Programs are named in full, because the search path
 * may name a folder of the checkout; the build image has git from apt (Cloudflare docs, "Build image"). The steps live in a file because the Workers Builds API limits the length of a command. */
export const PREVIEW_SCRIPT = 'packages/cloudflare/scripts/preview-deploy.sh';
export const PREVIEW_DEPLOY = `/usr/bin/git -c safe.bareRepository=explicit fetch --depth=1 origin refs/heads/main && /usr/bin/git show FETCH_HEAD:${PREVIEW_SCRIPT} > /tmp/preview-deploy.sh && /bin/sh /tmp/preview-deploy.sh`;
/** The production Deploy command. A build started through the API runs it on any branch it is given. The branch test is
 * in the Cloudflare setting, not in code of the branch, so such a build stops before anything deploys. */
export const PRODUCTION_DEPLOY = '[ "$WORKERS_CI_BRANCH" = "main" ] && node packages/cloudflare/checks/prelive-guard.mjs --production && npx wrangler deploy';
const SETTING_KEYS = ['build_command', 'deploy_command', 'root_directory', 'path_includes', 'path_excludes', 'build_caching_enabled'];

/**
 * Every Preview keeps its own build settings, copied when it was made, so a change of the base does not reach
 * Previews that exist. Each Preview's settings must equal previews_base_config, and the base must run main's guard.
 */
export function checkPreviewSettings(buildsJson, previewsJson) {
  const errors = [];
  const cfg = (body(buildsJson) || {}).previews_base_config;
  if (!cfg) return ['the build configuration has no previews_base_config.'];
  if (cfg.deploy_command !== PREVIEW_DEPLOY) errors.push(`previews_base_config deploy command is ${JSON.stringify(cfg.deploy_command)}, not main's guard.`);
  if (cfg.build_command !== PREVIEW_BUILD) errors.push(`previews_base_config build command is ${JSON.stringify(cfg.build_command)}, not ${PREVIEW_BUILD}: a Preview installs in ${PREVIEW_SCRIPT} only.`);
  if (![undefined, null, '', '/'].includes(cfg.root_directory)) errors.push(`previews_base_config root directory is ${JSON.stringify(cfg.root_directory)}, not "/": ${PREVIEW_SCRIPT} runs at the top of the repository.`);
  if (cfg.build_caching_enabled !== false) errors.push('previews_base_config uses the build cache, which main and all branches share.');
  if (!skips(cfg)) errors.push('previews_base_config lacks the build variable SKIP_DEPENDENCY_INSTALL=1.');
  const list = [].concat(body(previewsJson) || []).map(body);
  if (!list.length) errors.push('no Preview settings were given.');
  for (const p of list) {
    const st = p.settings || {};
    if (!skips(st)) errors.push(`Preview ${p.branch || p.preview_id} lacks the build variable SKIP_DEPENDENCY_INSTALL=1.`);
    for (const k of SETTING_KEYS) {
      if (JSON.stringify(st[k]) !== JSON.stringify(cfg[k])) errors.push(`Preview ${p.branch || p.preview_id}: ${k} is ${JSON.stringify(st[k])}, not the base's.`);
    }
  }
  return errors;
}

if (isMain(import.meta.url)) {
  const [w, d, l, a, bj, pj] = process.argv.slice(2);
  if (!w || !d || !l || (bj && !pj)) {
    console.error('Usage: node packages/cloudflare/checks/prelive-bindings.mjs <worker.json> <deployment.json> <live-settings.json> [<apps.json> [<builds.json> <previews.json>]]');
    process.exit(2);
  }
  let errors;
  try {
    const [wj, dj, lj] = [w, d, l].map((f) => JSON.parse(readFileSync(f, 'utf8')));
    errors = check(wj, dj, lj);
    if (a) errors.push(...checkAccess(wj, dj, JSON.parse(readFileSync(a, 'utf8'))));
    if (bj) errors.push(...checkPreviewSettings(...[bj, pj].map((f) => JSON.parse(readFileSync(f, 'utf8')))));
  }
  catch (e) { errors = [`could not read the files: ${(e && e.message) || e}`]; }
  if (errors.length) {
    console.error('prelive bindings: FAILED');
    for (const e of errors) console.error('  - ' + e);
    process.exit(1);
  }
  console.log('prelive bindings: passed');
}
