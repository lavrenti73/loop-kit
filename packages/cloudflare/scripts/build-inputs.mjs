// Which files a build may read: files of the checkout, nothing else on the machine (packages/cloudflare/prelive.md, section 5).
// A Preview bundles code that nobody has reviewed, in a build that holds a deploy credential. A bundler takes any file
// that an import names, as text too. packages/cloudflare/scripts/preview-deploy.sh runs main's copy of this file before the real bundle:
//
//   node build-inputs.mjs links <checkout>              fails on a symbolic link that leads out of the checkout or nowhere
//   node build-inputs.mjs inputs <checkout> <metafile> [<wrangler's folder>]
//                                                       fails on an input of the bundle outside the checkout, and on a file
//                                                       that Wrangler uploads as a module of its own (.txt, .html, .sql,
//                                                       .bin, .wasm): the list of inputs does not name where it came from
//
// A page build of the app (scripts/build-page.mjs) calls `assertInside` with the files it read.
// Exit 0: every file is inside. Exit 1: a finding. Exit 2: usage or a list that cannot be read. Node's standard library only.
import { existsSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The real path of a file; its plain path when it does not exist, such as the environment file of an ended process. */
const real = (p) => { try { return realpathSync(p); } catch { return resolve(p); } };

/** The paths that lie in none of the folders, links followed. A relative path starts at `cwd`. A folder's own .git counts as
 * outside: its settings can hold the credential of the clone. */
export function outside(folders, paths, cwd) {
  const tops = folders.map((d) => real(d) + sep);
  const inside = (file) => tops.some((top) => file.startsWith(top) && !/^\.git(\/|$)/.test(file.slice(top.length)));
  return paths.filter((p) => !inside(real(resolve(cwd, p))));
}

/** Stops a page build that read a file outside the repository. Its packages may stand elsewhere: a worktree can link its
 * node_modules. In a Preview no link leads out, because `links` has run before. */
export function assertInside(root, paths) {
  const out = outside([root, join(root, 'node_modules')], paths, root);
  if (out.length) throw new Error(`the page reads a file outside the repository: ${out.join(', ')}`);
}

/** The symbolic links under `root` that lead out of it, or nowhere yet: such a link can name the environment file of a
 * process that starts later. .git is left out: nothing is built from it. */
export function linksOut(root) {
  const found = [];
  const look = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isSymbolicLink()) { if (!existsSync(p) || outside([root], [p], root).length) found.push(relative(root, p)); }
      else if (e.isDirectory() && !(dir === root && e.name === '.git')) look(p);
    }
  };
  look(root);
  return found;
}

/** The findings of esbuild's metafile, whose paths are relative to the folder the bundler ran in. `tools` is the folder of
 * main's wrangler: it adds files of its own to a bundle, such as the Node.js compatibility layer. */
export function inputErrors(root, meta, cwd, tools = root) {
  const inputs = Object.keys(meta.inputs ?? {});
  if (!inputs.length) return ['the list of inputs is empty.'];
  const errors = outside([root, tools], inputs, cwd).map((p) => `the bundle reads ${p}, outside the checkout.`);
  for (const [p, i] of Object.entries(meta.inputs)) {
    for (const m of i.imports ?? []) if (m.external && /^\.\/[0-9a-f]{40}-/.test(m.path)) errors.push(`${p} imports ${m.path.slice(43)} as a module of its own; a Preview takes only code and JSON.`);
  }
  return errors;
}

// The same test as scripts/is-main.mjs, written out because this file also runs alone, from a copy.
if (process.argv[1] && real(fileURLToPath(import.meta.url)) === real(process.argv[1])) {
  const [mode, root, file, tools] = process.argv.slice(2);
  let errors;
  try {
    if (mode === 'links' && root) errors = linksOut(resolve(root)).map((p) => `${p} is a symbolic link that leads out of the checkout or nowhere.`);
    else if (mode === 'inputs' && root && file) errors = inputErrors(resolve(root), JSON.parse(readFileSync(file, 'utf8')), process.cwd(), tools);
    else throw new Error('usage: node build-inputs.mjs links <checkout> | inputs <checkout> <metafile> [<tools>]');
  } catch (e) { console.error(`build inputs: ${e.message}`); process.exit(2); }
  for (const e of errors) console.error(`build inputs: ${e}`);
  if (errors.length) process.exit(1);
  console.log(`build inputs (${mode}): inside the checkout`);
}
