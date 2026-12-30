#!/usr/bin/env node
// npm run phase-gates (docs/verification/phase-gates.md): where each feature stands between business needs and
// architecture, and what the program sees against its next gate. It reads the repository, sends nothing and writes nothing.
//
//   npm run phase-gates                 every feature
//   npm run phase-gates -- F012         one feature
//   npm run phase-gates -- --counts     what each criterion found so far, for the monthly Method round
//
// Exit code 1 when a passed gate claims more than the documents show, 2 for an unknown option or feature.
import { isMain } from './is-main.mjs';
import { ROOT } from '../checks/config.mjs';
import { counts, formErrors, hints, readGates, standing } from '../checks/phase-gates.mjs';

/** The report as lines of text, for one feature or for all. */
export function report(q, only = '') {
  const mine = (text) => !only || new RegExp(`\\b${only}(?![0-9a-z])`).test(text), out = [];
  for (const { feature, passed, next, open } of standing(q).filter((x) => !only || x.feature === only)) {
    out.push(`${feature}: ${passed.length ? `passed ${passed.join(', ')}` : 'no gate passed yet'}${next ? `; next is gate ${next}` : ''}`);
    for (const x of open) out.push(`  against gate ${next}: ${x.file}:${x.line} ${x.text}`);
    if (next && !open.length) out.push('  the program sees nothing against it; the other criteria need a reader');
  }
  for (const u of q.open.filter((x) => !x.answer && mine(x.passed))) out.push(`open uncertainty ${u.risk} (${u.passed}), settle before ${u.due}: ${u.unknown}`);
  for (const x of hints(q).filter(mine)) out.push(`wording: ${x}`);
  return out.length ? out : ['No feature stands before a gate.'];
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2), q = readGates(ROOT), only = args[0] ?? '';
  if (args.length > 1 || (only && only !== '--counts' && !standing(q).some((x) => x.feature === only))) {
    console.error(`Unknown option or feature: ${args.join(' ')}\nusage: npm run phase-gates [-- <feature> | --counts]`);
    process.exit(2);
  }
  if (only === '--counts') {
    console.log('| Criterion | Features | Sent back | False alarms | Accepted as risk | Does not apply |\n|---|---|---|---|---|---|');
    for (const c of counts(q)) console.log(`| ${c.id} | ${c.passed} | ${c.back} | ${c.alarms} | ${c.accepted} | ${c.not} |`);
  } else console.log(report(q, only).join('\n'));
  const errors = formErrors(q);
  for (const e of errors) console.error(`FORM ${e}`);
  process.exitCode = errors.length ? 1 : 0;
}
