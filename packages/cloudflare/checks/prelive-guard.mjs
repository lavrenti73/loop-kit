#!/usr/bin/env node
// The prelive guard (packages/cloudflare/prelive.md, sections 3 and 5). Node's standard library only.
//
//   node packages/cloudflare/checks/prelive-guard.mjs [--production] [--build] [--allow prelive/allow-list.json] [--main-config <main's wrangler.jsonc>] [path/to/wrangler.jsonc]
//
// Without --production: fails unless wrangler.jsonc's `previews` block equals the allow list, field by field, and every
// binding of the top level has its `previews` counterpart (ASSETS and crons excepted: Previews get their own assets,
// and crons run on live only). The Workers Builds Preview command runs this file and the allow list as they are on
// `main`, so a branch cannot weaken the check of its own Preview.
// With --production: also fails when the top level holds APP_ENV, a database or bucket of the allow list, or a bucket
// outside the required jurisdiction. The production Deploy command runs it before `wrangler deploy`.
//
// With --production it also refuses while docs/operations/release-block.json exists: live went back to an earlier version,
// and a deploy would bring the fault back (docs/operations/incidents.md, step 2).
//
// Every run refuses the keys `build` and `unsafe`, and a file beside wrangler.jsonc that Wrangler reads in its place.
// Without --production it also refuses a top-level key outside PREVIEW_KEYS. In a build (--build, or on Workers Builds)
// it refuses the environment files too; on a computer they are normal (`wrangler dev`). With --main-config the Worker's
// name must be the one on main: a branch could otherwise send its Preview to another Worker, outside this one's Access.
//
// A change of the allow list is a change of prelive/allow-list.json on main, reviewed under A1.
import { existsSync, lstatSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The default allow list: prelive/allow-list.json next to this repository's checks/ folder. */
export const DEFAULT_ALLOW = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'prelive', 'allow-list.json');

/** Reads an allow list file: { previews: {...}, requireJurisdiction: "eu" | null }. */
export function loadAllow(file = DEFAULT_ALLOW) {
  const a = JSON.parse(readFileSync(file, 'utf8'));
  if (!a || typeof a.previews !== 'object') throw new Error(`${file} has no "previews" object`);
  return a;
}

/** The prelive resources an allow list names: database names and ids, bucket names. Live must name none of them. */
export function preliveResources(allow) {
  const pv = allow.previews || {};
  const dbs = (pv.d1_databases || []).flatMap((b) => [b.database_name, b.database_id]).filter(Boolean);
  const buckets = (pv.r2_buckets || []).map((b) => b.bucket_name).filter(Boolean);
  return { dbs, buckets };
}

/** JSON with comments and trailing commas (wrangler.jsonc) to a value. Strings are kept as they are. */
export function parseJsonc(text) {
  let out = '', i = 0;
  const s = String(text);
  // Skips whitespace and comments from j; returns the index of the next other character.
  const next = (j) => {
    for (;;) {
      while (j < s.length && /\s/.test(s[j])) j++;
      if (s[j] === '/' && s[j + 1] === '/') { while (j < s.length && s[j] !== '\n') j++; continue; }
      if (s[j] === '/' && s[j + 1] === '*') { const e = s.indexOf('*/', j + 2); j = e < 0 ? s.length : e + 2; continue; }
      return j;
    }
  };
  while (i < s.length) {
    const c = s[i];
    if (c === '"') {
      let j = i + 1;
      while (j < s.length && s[j] !== '"') j += s[j] === '\\' ? 2 : 1;
      out += s.slice(i, j + 1); i = j + 1;
    } else if (c === '/' && s[i + 1] === '/') { while (i < s.length && s[i] !== '\n') i++; }
    else if (c === '/' && s[i + 1] === '*') { const e = s.indexOf('*/', i + 2); i = e < 0 ? s.length : e + 2; }
    // A trailing comma, outside a string only: dropped when the next real character closes the block.
    else if (c === ',' && (s[next(i + 1)] === '}' || s[next(i + 1)] === ']')) i++;
    else { out += c; i++; }
  }
  return JSON.parse(out);
}

/** A canonical text of a value: object keys sorted, lists sorted by their items' text, so equal blocks compare equal. */
const canon = (v) => {
  if (Array.isArray(v)) return '[' + v.map(canon).sort().join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
  return JSON.stringify(v);
};

/** The top-level bindings that need a `previews` counterpart (PF1), as names of `previews` keys. */
const BINDING_KEYS = ['d1_databases', 'r2_buckets', 'durable_objects', 'ai', 'browser', 'vars', 'kv_namespaces', 'services', 'queues',
  'workflows', 'analytics_engine_datasets', 'vectorize', 'hyperdrive', 'images', 'send_email', 'dispatch_namespaces', 'mtls_certificates', 'version_metadata',
  'secrets_store_secrets', 'ratelimits', 'pipelines'];
/** Binding names of one config key: the names a Worker reads on env. */
function names(key, v) {
  if (v == null) return [];
  if (key === 'vars') return Object.keys(v);
  if (key === 'durable_objects') return (v.bindings || []).map((b) => b.name);
  if (key === 'queues') return (v.producers || []).map((b) => b.binding);
  if (Array.isArray(v)) return v.map((b) => b.binding || b.name);
  return [v.binding || v.name];
}

/** The top-level keys a Preview's configuration may hold: neutral keys and bindings. Every other key is refused. Some add
 * files to the upload without an import (rules, find_additional_modules, base_dir, site, text_blobs), others change how
 * the code is bundled (no_bundle, alias, define, tsconfig), and a new kind of binding is unknown here. An app that needs
 * one adds it here first, by a reviewed pull request, with a line in packages/cloudflare/prelive.md, section 13. */
export const PREVIEW_KEYS = ['$schema', 'name', 'main', 'compatibility_date', 'compatibility_flags', 'observability', 'limits', 'placement',
  'logpush', 'migrations', 'previews', 'env', 'workers_dev', 'preview_urls', 'routes', 'route', 'triggers', 'keep_vars', 'assets', 'dev',
  'minify', 'upload_source_maps', 'send_metrics', ...BINDING_KEYS];

/** Keys no configuration may hold, and why. */
const REFUSED_KEYS = { build: 'a custom build command runs before the bundle', unsafe: 'its bindings pass by every check of this guard' };
/** The refused keys a configuration sets, at the top level, in the previews block and in every environment. */
function refusedKeyErrors(cfg) {
  const c = cfg || {};
  const blocks = [['', c], ['previews.', c.previews], ...Object.entries(c.env || {}).map(([name, env]) => [`env.${name}.`, env])];
  return blocks.flatMap(([at, b]) => Object.entries(REFUSED_KEYS).filter(([k]) => b && typeof b === 'object' && k in b)
    .map(([k, why]) => `wrangler.jsonc sets ${at + k}: ${why}.`));
}

/** Wrangler uploads every file of the assets folder. It must be a folder below the build folder, never the folder itself:
 * that would publish .git and the installed packages. Links out of it are found by packages/cloudflare/scripts/build-inputs.mjs. */
function assetErrors(assets) {
  if (assets === undefined) return [];
  const d = assets && assets.directory;
  if (d === undefined && assets && typeof assets === 'object') return [];
  const parts = typeof d === 'string' ? d.split(/[\\/]+/).filter((x) => x && x !== '.') : [];
  if (!parts.length || /^([\\/]|[A-Za-z]:)/.test(d) || parts.includes('..') || parts.includes('.git')) return [`assets.directory is ${JSON.stringify(d)}, not a folder below the build folder.`];
  return [];
}

/** Files that Wrangler reads from the build folder besides wrangler.jsonc. wrangler.json is read before wrangler.jsonc, and
 * the deploy redirect replaces it. The environment files set Wrangler's own variables, such as the API address that
 * receives the deploy credential. The two example files are never read. */
const CONFIG_FILE = /^wrangler\.(json|toml)$/, ENV_FILE = /^\.(env|dev\.vars)(\..*)?$/, EXAMPLE = /^\.(env|dev\.vars)\.example$/;
const DEPLOY_REDIRECT = join('.wrangler', 'deploy', 'config.json');
export function buildFileErrors(dir, { build = false } = {}) {
  let list;
  try { list = readdirSync(dir); } catch { return [`the build folder ${dir} cannot be listed.`]; }
  const errors = list.filter((n) => CONFIG_FILE.test(n) || (build && ENV_FILE.test(n) && !EXAMPLE.test(n))).sort()
    .map((n) => `the build folder holds ${n}, which Wrangler reads for its own settings.`);
  if (existsSync(join(dir, DEPLOY_REDIRECT))) errors.push(`the build folder holds ${DEPLOY_REDIRECT}, which replaces the configuration.`);
  return errors;
}

/** The guard's findings for one configuration; an empty list passes. */
export function check(cfg, { production = false, allow = null } = {}) {
  const errors = [];
  allow = allow || loadAllow();
  const ALLOWED = allow.previews;
  const pv = cfg && cfg.previews;
  if (!pv || typeof pv !== 'object' || Array.isArray(pv)) errors.push('wrangler.jsonc has no `previews` block.');
  else {
    for (const k of Object.keys(pv)) {
      if (!(k in ALLOWED)) errors.push(`previews.${k} is not in the allow list.`);
      else if (canon(pv[k]) !== canon(ALLOWED[k])) errors.push(`previews.${k} differs from the allow list: ${JSON.stringify(pv[k])}`);
    }
    for (const k of Object.keys(ALLOWED)) if (!(k in pv)) errors.push(`previews.${k} is missing.`);
    // Every binding the top level declares needs its counterpart (R3): ASSETS stays top level, crons run on live only.
    const inPreviews = new Set(BINDING_KEYS.flatMap((k) => names(k, pv[k])));
    for (const k of BINDING_KEYS) for (const n of names(k, cfg[k])) if (n && !inPreviews.has(n)) errors.push(`top-level binding ${n} (${k}) has no previews counterpart.`);
  }
  errors.push(...refusedKeyErrors(cfg));
  if (!production) {
    for (const k of Object.keys(cfg || {})) if (!PREVIEW_KEYS.includes(k) && !(k in REFUSED_KEYS)) errors.push(`the top level sets ${k}, which no Preview may use: it could change what the build reads.`);
    errors.push(...assetErrors(cfg && cfg.assets));
  }
  if (production) {
    const top = { ...cfg }; delete top.previews;
    const text = JSON.stringify(top);
    const { dbs, buckets } = preliveResources(allow);
    if (top.vars && 'APP_ENV' in top.vars) errors.push('the top level sets APP_ENV: live would answer from the mock.');
    for (const d of dbs) if (text.includes('"' + d + '"')) errors.push(`the top level names the prelive database ${d}.`);
    for (const b of buckets) if (text.includes('"' + b + '"')) errors.push(`the top level names the prelive bucket ${b}.`);
    // Data residency: every live bucket binding names the required jurisdiction (null in the allow list turns this off).
    const j = allow.requireJurisdiction;
    if (j) for (const b of Array.isArray(top.r2_buckets) ? top.r2_buckets : []) {
      if (!b || b.jurisdiction !== j) errors.push(`the live bucket ${b && b.bucket_name} of ${b && b.binding} is outside the ${j} jurisdiction.`);
    }
  }
  return errors;
}

/** On Workers Builds (WORKERS_CI=1) --production passes only for a build of main. Outside it the branch is not known. */
export function productionBranchErrors(env = process.env) {
  if (env.WORKERS_CI !== '1' || env.WORKERS_CI_BRANCH === 'main') return [];
  return [`--production on Workers Builds needs branch main, not ${JSON.stringify(env.WORKERS_CI_BRANCH || null)}.`];
}

/** The file that blocks releases. `npm run release-block` writes it; the pull request of the correction removes it, or the owner's word. */
export const RELEASE_BLOCK = 'docs/operations/release-block.json';

/** Why no release may go live now; an empty list passes. The file blocks by being there, whatever it holds: a broken file,
 *  a folder or a link to nothing blocks too. Its content only explains the block. */
export function releaseBlockErrors(dirs) {
  return [...new Set(dirs.map((d) => resolve(d, RELEASE_BLOCK)))].flatMap((file) => {
    try { lstatSync(file); } catch (e) { return e.code === 'ENOENT' ? [] : [`releases count as blocked: ${file} cannot be looked at (${e.code}).`]; }
    let b = null;
    try { b = JSON.parse(readFileSync(file, 'utf8')); } catch { /* blocked all the same */ }
    const why = b && b.incident ? `Record ${JSON.stringify(b.incident)}, version now live ${JSON.stringify(b.version ?? null)}.` : 'The file does not say why; look for the open incident record.';
    return [`releases are blocked by ${RELEASE_BLOCK}. ${why} The pull request of the correction removes the file; without a correction, only the owner's word does (docs/operations/incidents.md, step 2).`];
  });
}

/** The same test as scripts/is-main.mjs, written out because this file also runs alone, from a copy (packages/cloudflare/prelive.md).
 *  Through a link, a comparison of the texts would skip the guard and exit 0. */
function isMain() {
  if (!process.argv[1]) return false;
  try { return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); } catch { return false; }
}

if (isMain()) {
  const args = process.argv.slice(2);
  const production = args.includes('--production');
  const ai = args.indexOf('--allow');
  const allowFile = ai >= 0 ? args[ai + 1] : DEFAULT_ALLOW;
  const mi = args.indexOf('--main-config');
  const file = args.find((a, i) => !a.startsWith('--') && !['--allow', '--main-config'].includes(args[i - 1])) || 'wrangler.jsonc';
  let errors;
  try {
    const cfg = parseJsonc(readFileSync(file, 'utf8'));
    errors = check(cfg, { production, allow: loadAllow(allowFile) });
    if (mi >= 0) {
      const { name } = parseJsonc(readFileSync(args[mi + 1], 'utf8'));
      if (cfg.name !== name) errors.push(`the Worker is named ${JSON.stringify(cfg.name)}, and ${JSON.stringify(name)} on main: a new name goes to main first.`);
    }
  }
  catch (e) { errors = [`${file} or ${allowFile} could not be read: ${(e && e.message) || e}`]; }
  errors.push(...buildFileErrors(dirname(resolve(file)), { build: args.includes('--build') || process.env.WORKERS_CI === '1' }));
  // Both the build folder and this repository: a configuration in a folder below must not pass by the block.
  if (production) errors.push(...productionBranchErrors(), ...releaseBlockErrors([dirname(resolve(file)), join(dirname(DEFAULT_ALLOW), '..')]));
  if (errors.length) {
    console.error(`prelive guard${production ? ' --production' : ''}: FAILED`);
    for (const e of errors) console.error('  - ' + e);
    process.exit(1);
  }
  console.log(`prelive guard${production ? ' --production' : ''}: passed (${file})`);
}
