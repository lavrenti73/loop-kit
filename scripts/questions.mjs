#!/usr/bin/env node
// npm run questions: writes the testing questions and the role of each method as one web page for a person
// (docs/verification/test-questions.md s. 4). It reads the repository and Git, sends nothing and changes no tracked file.
//
//   npm run questions                    writes dist/test-questions.html
//   npm run questions -- --out <file>    writes it somewhere else
//   npm run questions -- --notes         only lists what to look at, such as a harm under no question; writes nothing
//
// Exit code 1 when a row breaks the form: the page would then show something wrong, so none is written.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { isMain } from './is-main.mjs';
import { assemble, state } from './page.mjs';
import { CONFIG, ROOT } from '../checks/config.mjs';
import { FILES, allQuestions, formErrors, notes, readQuestions } from '../checks/questions.mjs';

/** The page as one HTML text. No text of the project can end the script it stands in. */
export function page(facts, q) {
  const { answered, topics, methods } = q;
  const data = { ...facts, files: FILES, answered, topics, methods };
  return assemble(new URL('./questions/', import.meta.url), data);
}

/** The options: {notes, out}. An unknown option or a missing file name is an error. */
function options(args) {
  const [first, file, ...rest] = args;
  if (!first) return { notes: false, out: join(ROOT, 'dist/test-questions.html') };
  if (first === '--notes' && !file) return { notes: true };
  if (first === '--out' && file && !rest.length) return { notes: false, out: resolve(file) };
  console.error('Usage: npm run questions [-- --notes | --out <file>]');
  return process.exit(2);
}

function main(args) {
  const { notes: only, out } = options(args);
  const q = readQuestions(ROOT, CONFIG.app?.owner);
  const errors = formErrors(q);
  for (const x of errors) console.error(`FORM ${x}`);
  for (const x of notes(q)) console.log(`note: ${x}`);
  if (errors.length) process.exit(1);
  if (only) return;
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, page(state(), q));
  console.log(`Wrote ${out}: ${allQuestions(q).length} questions in ${q.topics.length} topics, ${q.methods.length} methods`);
}

if (isMain(import.meta.url)) main(process.argv.slice(2));
