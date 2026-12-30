#!/usr/bin/env node
// npm run failure-walk (docs/risk/failure-walk.md): the failures that each design names, the worst first, and the
// questions that nobody asked yet. It reads the repository, sends nothing and writes nothing.
//
//   npm run failure-walk              every feature with a sequence diagram
//   npm run failure-walk -- F012      one feature
//
// Exit code 1 when a row claims too much or a specified feature lacks an answer, 2 for an unknown option or feature.
import { isMain } from './is-main.mjs';
import { ROOT } from '../checks/config.mjs';
import { failures, formErrors, missing, readWalk, readsLeft, walked } from '../checks/failure-walk.mjs';

/** The report as lines of text, for one feature or for all. */
export function report(q, only = '') {
  const out = [];
  for (const f of walked(q).filter((x) => !only || x === only)) {
    const list = failures(q, f), open = missing(q, f);
    out.push(`${f}: ${list.length} failures named, ${open.length} steps with a question open`);
    for (const r of list) out.push(`  ${r.ap} (S ${r.s}, O ${r.o}, D ${r.d}) ${r.step}, ${r.words.join(', ')}: ${r.fails} -> ${r.effect} | noticed: ${r.notice} | ${r.risk}`);
    for (const x of open) out.push(`  not asked: ${x.step.name}: ${x.words.join(', ')}`);
    for (const x of readsLeft(q, f)) out.push(`  reads only, for the reader: is something decided on ${x.name}?`);
  }
  for (const f of q.older.filter((x) => !only || x === only)) out.push(`${f}: designed before this walk existed`);
  return out.length ? out : ['No design to walk.'];
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2), q = readWalk(ROOT), only = args[0] ?? '';
  if (args.length > 1 || (only && !walked(q).includes(only) && !q.older.includes(only))) {
    console.error(`Unknown option, or a feature without a sequence diagram: ${args.join(' ')}\nusage: npm run failure-walk [-- <feature>]`);
    process.exit(2);
  }
  console.log(report(q, only).join('\n'));
  const errors = formErrors(q);
  for (const e of errors) console.error(`FORM ${e}`);
  process.exitCode = errors.length ? 1 : 0;
}
