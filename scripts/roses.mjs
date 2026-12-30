#!/usr/bin/env node
// npm run roses: writes "Door of roses", the clickable trace map of this project, as one HTML file
// (vv-method s. 12). It reads the repository and Git, sends nothing and changes no tracked file.
//
//   npm run roses                    writes dist/door-of-roses.html
//   npm run roses -- --out <file>    writes it somewhere else
//   npm run roses -- --notes         only lists what the map cannot place; writes nothing
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { isMain } from './is-main.mjs';
import { assemble, state } from './page.mjs';
import { ROOT } from '../checks/config.mjs';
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

/** The page as one HTML text. No text of the project can end the script it stands in. */
export const page = (data) => assemble(new URL('./roses/', import.meta.url), data, { library: library() });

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
