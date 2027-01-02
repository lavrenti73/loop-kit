#!/usr/bin/env node
// npm run joints (docs/verification/integration.md): the connections between the parts of each feature, in the order in
// which they are joined, and what no test has tried yet. It reads the repository, sends nothing and writes nothing.
//
//   npm run joints              every feature with a sequence diagram or a joint
//   npm run joints -- F012      one feature
//
// Exit code 1 when a connection has no row, a row says too little or a joint was added too early, 2 for an unknown
// option or feature.
import { isMain } from './is-main.mjs';
import { ROOT } from '../checks/config.mjs';
import { compared, formErrors, holds, importsLeft, joined, jointsOf, open, readJoints, unnamed, worst } from '../checks/joints.mjs';

/** The report as lines of text, for one feature or for all. */
export function report(q, only = '') {
  const out = [];
  for (const f of joined(q).filter((x) => !only || x === only)) {
    const list = jointsOf(q, f);
    out.push(`${f}: ${list.length} joints, ${list.filter((j) => holds(q, j)).length} hold`);
    list.forEach((j, i) => {
      const left = open(q, j), bad = worst(q, j), day = compared(j);
      out.push(`  ${i + 1}. ${j.id} ${j.ends.join(' -> ')} (${j.call}): ${left.length ? `no test yet for ${left.join(', ')}` : 'every word has a test'}${bad ? `; worst failure ${bad.ap}, severity ${bad.s}` : ''}; stand-in: ${j.standIn}${/^none\b/i.test(j.standIn) || day ? '' : ', not compared yet'}`);
    });
    for (const x of unnamed(q, f)) out.push(`  no joint names ${x.name}, from ${x.from} to ${x.to}`);
    for (const x of importsLeft(q, f)) out.push(`  for the reader: is ${x} a joint? One file imports the other`);
  }
  return out.length ? out : ['No joint to look at.'];
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2), q = readJoints(ROOT), only = args[0] ?? '';
  if (args.length > 1 || (only && !joined(q).includes(only))) {
    console.error(`Unknown option, or a feature without a joint: ${args.join(' ')}\nusage: npm run joints [-- <feature>]`);
    process.exit(2);
  }
  console.log(report(q, only).join('\n'));
  const errors = formErrors(q);
  for (const e of errors) console.error(`FORM ${e}`);
  process.exitCode = errors.length ? 1 : 0;
}
