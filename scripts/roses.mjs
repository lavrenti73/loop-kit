#!/usr/bin/env node
// npm run roses: writes "Door of roses", the clickable trace map of this project, as one HTML file
// (vv-method s. 12). It reads the repository and Git, sends nothing and changes no tracked file.
//
//   npm run roses                    writes dist/door-of-roses.html
//   npm run roses -- --out <file>    writes it somewhere else
//   npm run roses -- --notes         only lists what the map cannot place; writes nothing
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { isMain } from './is-main.mjs';
import { APP, CONFIG, ROOT } from '../checks/config.mjs';
import { loadModel } from '../checks/trace/model.mjs';
import { traceMap } from '../checks/trace/map.mjs';

/** Mermaid, the library that draws the pictures, with its licence and notices. The page carries it, so a drawing
 *  needs no other address. `<` is written as \x3c where HTML could read a tag or a comment. */
export function library() {
  const file = createRequire(import.meta.url).resolve('@mermaid-js/tiny');
  const text = (name) => readFileSync(join(dirname(file), '..', name), 'utf8');
  const code = readFileSync(file, 'utf8').replace(/<(?=!--|\/?script)/gi, '\\x3c');
  return `/*\n${text('LICENSE')}\n${text('THIRD_PARTY_NOTICES')}*/\n${code}`;
}

const part = (name) => readFileSync(new URL(`./roses/${name}`, import.meta.url), 'utf8');

/** The address of the repository on GitHub, from Git's remote or the configuration; '' if none. */
export function repoUrl(remote, github) {
  const path = remote.match(/github\.com[/:]([^/\s]+\/[^/\s]+?)(?:\.git)?\/?\s*$/)?.[1];
  const known = github?.owner && github.repo ? `${github.owner}/${github.repo}` : '';
  return path || known ? `https://github.com/${path || known}` : '';
}

/** The page as one HTML text. No text of the project can end the script it stands in. */
export function page(data) {
  const parts = {
    style: part('page.css'),
    library: library(),
    script: part('page.js'),
    data: JSON.stringify(data).replace(/</g, '\\u003c'),
  };
  return part('page.html').replace(/<!--PART:(\w+)-->/g, (_, name) => parts[name]);
}

function git(...args) {
  try {
    return execFileSync('git', args, {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return ''; // no Git, no commit or no remote: the page then has no links to the source
  }
}

function state() {
  const commit = git('rev-parse', 'HEAD');
  const repo = commit ? repoUrl(git('remote', 'get-url', 'origin'), CONFIG.github) : '';
  return {
    app: APP,
    repo,
    commit,
    commitDate: git('show', '-s', '--format=%cI', 'HEAD'),
    changed: git('status', '--porcelain') !== '',
  };
}

/** The options: {notes, out}. An unknown option or a missing file name is an error. */
function options(args) {
  const [first, file, ...rest] = args;
  if (!first) return { notes: false, out: join(ROOT, 'dist/door-of-roses.html') };
  if (first === '--notes' && !file) return { notes: true };
  if (first === '--out' && file && !rest.length) return { notes: false, out: resolve(file) };
  console.error('Usage: npm run roses [-- --notes | --out <file>]');
  return process.exit(2);
}

function main(args) {
  const { notes, out } = options(args);
  const map = traceMap(loadModel());
  for (const x of map.notes) console.log(`note: ${x}`);
  if (notes) return console.log(`${map.notes.length} notes`);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, page({ ...state(), ...map }));
  const { nodes, links, views } = map;
  console.log(`Wrote ${out}: ${nodes.length} items, ${links.length} links, ${views.length} drawings`);
}

if (isMain(import.meta.url)) main(process.argv.slice(2));
