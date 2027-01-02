// Fills the template's placeholders from loop.config.json. Run once after copying the template, and again after the
// Cloudflare resources exist (to fill the database ids). Each run replaces only the placeholders whose value is known
// and lists the rest, so it can run any number of times.
//   node scripts/init.mjs                 fill from loop.config.json
//   node scripts/init.mjs --set app.name="Field Notes" --set app.slug=fieldnotes
//   node scripts/init.mjs --dry-run       list what would change
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './is-main.mjs';
import { choiceFindings } from '../checks/packages.mjs';

const TEXT = new Set(['.md', '.mjs', '.js', '.json', '.jsonc', '.yml', '.yaml', '.sql', '.toml', '.txt', '']);
const SKIP = new Set(['node_modules', '.git', '.wrangler', 'fixtures']);
/** Stored records keep their bytes (docs/records/README.md). */
const RECORDS = new Set(['docs/records/pages', 'docs/records/documents']);
/** Files that hold placeholders on purpose: this script, its own test, and the tests of the start-up check and of the packages. Filling them would break the tests. */
const KEEP = new Set(['scripts/init.mjs', 'checks/init.test.mjs', 'checks/packages.test.mjs', 'packages/cloudflare/checks/startup.test.mjs']);

/** Placeholder name -> value, read from the configuration. An empty value means "not known yet". */
export function values(c) {
  const cf = c.cloudflare || {}, app = c.app || {}, gh = c.github || {};
  return {
    APP: app.name, OWNER: app.owner, TZ_LABEL: app.timeZoneLabel, slug: app.slug,
    GITHUB_REPO: gh.owner && gh.repo ? `${gh.owner}/${gh.repo}` : '',
    WORKERS_SUBDOMAIN: cf.workersSubdomain, worker: cf.worker,
    liveDatabase: cf.liveDatabase, liveDatabaseId: cf.liveDatabaseId, liveBucket: cf.liveBucket,
    preliveDatabase: cf.preliveDatabase, preliveDatabaseId: cf.preliveDatabaseId, preliveBucket: cf.preliveBucket,
    BUILD_MODEL: c.models?.build, REVIEW_MODEL: c.models?.review,
  };
}

/** Replaces each {{NAME}} whose value is known. Returns the new text and the names left. */
export function fill(text, vals) {
  const left = new Set();
  const out = text.replace(/\{\{([A-Za-z_]+)\}\}/g, (m, name) => {
    const v = vals[name];
    if (v === undefined || v === null || v === '') { left.add(name); return m; }
    return String(v);
  });
  return { out, left: [...left] };
}

/** Sets a dotted key in an object: set(c, 'app.name', 'X'). */
export function set(obj, key, value) {
  const parts = key.split('.');
  let o = obj;
  for (const p of parts.slice(0, -1)) o = o[p] ??= {};
  o[parts.at(-1)] = value;
}

function* files(dir, root) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = join(dir, name), rel = relative(root, p).split('\\').join('/');
    if (RECORDS.has(rel)) continue;
    if (statSync(p).isDirectory()) yield* files(p, root);
    else if (TEXT.has(extname(name)) && !KEEP.has(rel)) yield p;
  }
}

/** Runs the fill over a tree. Returns { changed: [paths], left: {name: [paths]} }. */
export function run(root, config, { dryRun = false } = {}) {
  const vals = values(config), changed = [], left = {};
  for (const p of files(root, root)) {
    const rel = relative(root, p);
    if (rel === 'loop.config.json') continue;
    const text = readFileSync(p, 'utf8');
    const r = fill(text, vals);
    if (r.out !== text) { changed.push(rel); if (!dryRun) writeFileSync(p, r.out); }
    for (const n of r.left) (left[n] ??= []).push(rel);
  }
  // package.json's name is plain JSON, not a placeholder, so npm can install before init.
  const pkgPath = join(root, 'package.json');
  try {
    const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
    if (vals.slug && pkg.name !== vals.slug) {
      pkg.name = vals.slug;
      if (!dryRun) writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');
      if (!changed.includes('package.json')) changed.push('package.json');
    }
  } catch { /* no package.json: nothing to name */ }
  return { changed, left };
}

if (isMain(import.meta.url)) {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const cfgPath = join(root, 'loop.config.json');
  const config = JSON.parse(readFileSync(cfgPath, 'utf8'));
  const args = process.argv.slice(2), dryRun = args.includes('--dry-run');
  let edited = false;
  for (let i = 0; i < args.length; i++) {
    if (args[i] !== '--set') continue;
    const [k, ...v] = args[++i].split('=');
    set(config, k, v.join('='));
    edited = true;
  }
  // Before anything is written. A project on its way from an older kit has no entry "packages" yet; npm run check asks for it.
  const wrong = choiceFindings(root, config, { required: false });
  if (wrong.length) { for (const w of wrong) console.error(w); process.exit(2); }
  if (edited && !dryRun) writeFileSync(cfgPath, JSON.stringify(config, null, 2) + '\n');
  const { changed, left } = run(root, config, { dryRun });
  console.log(`${dryRun ? 'Would change' : 'Changed'} ${changed.length} files.`);
  const names = Object.keys(left);
  if (!names.length) console.log('No placeholder left.');
  else {
    console.log('Placeholders still open (fill loop.config.json, then run again):');
    for (const n of names) console.log(`  {{${n}}}: ${left[n].length} files, e.g. ${left[n].slice(0, 3).join(', ')}`);
  }
}
