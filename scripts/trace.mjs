#!/usr/bin/env node
// npm run trace (rules s. 13, vv-method s. 4 and 5).
//
//   npm run trace                 prints the trace matrix and the gate findings
//   npm run trace -- --write      writes docs/verification/trace-matrix.md (the daily count only, once a day in its
//                                 own docs commit on main: rules s. 2 and 14)
//   npm run trace -- --issues     also prints G6: each need and the `check` issues whose body starts "Validates:" with it
//                                 (reads issues through `gh api`; nothing is written)
//
// Exit code 1 when a gate fails, as `npm run check` would.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadModel, ROOT, idsIn, RE } from '../checks/trace/model.mjs';
import { legacy } from '../checks/trace/legacy.mjs';
import { matrix, runGates } from '../checks/trace/matrix.mjs';
import { ratchet } from '../checks/trace/gates.mjs';
import * as testing from '../checks/questions.mjs';
import * as roles from '../checks/role-questions.mjs';
import * as card from '../checks/incident-card.mjs';
import * as outside from '../checks/outside-reviews.mjs';
import * as risks from '../checks/risks.mjs';
import * as budget from '../checks/budget.mjs';
import * as phases from '../checks/phase-gates.mjs';
import * as quality from '../checks/quality-map.mjs';
import * as norms from '../checks/norms.mjs';
import * as walk from '../checks/failure-walk.mjs';
import * as joints from '../checks/joints.mjs';
import * as ecosystem from '../checks/ecosystem.mjs';
import * as figures from '../checks/figures.mjs';
import { FROZEN_SPECS, FROZEN_UNLABELLED, FROZEN_NOT_TRACED } from '../checks/trace/frozen.mjs';

const args = new Set(process.argv.slice(2));
const m = loadModel();
const lg = legacy();
const text = matrix(m, lg);

if (args.has('--write')) {
  writeFileSync(join(ROOT, 'docs/verification/trace-matrix.md'), text);
  console.log('Wrote docs/verification/trace-matrix.md');
} else {
  console.log(text);
}

const gates = runGates(m, lg);
let failed = 0;
for (const [g, { failures }] of Object.entries(gates)) {
  for (const x of failures) { failed++; console.error(`${g} FAIL ${x.file}:${x.line} ${x.msg}`); }
}
for (const x of ratchet(m, lg, { specs: FROZEN_SPECS, unlabelled: FROZEN_UNLABELLED, notTraced: FROZEN_NOT_TRACED })) { failed++; console.error(`RATCHET FAIL ${x.file}:${x.line} ${x.msg}`); }
for (const e of [...phases.formErrors(phases.readGates(ROOT)), ...walk.formErrors(walk.readWalk(ROOT)), ...joints.formErrors(joints.readJoints(ROOT))]) { failed++; console.error(`FORM ${e}`); }
for (const e of [...m.errors, ...testing.formErrors(testing.readQuestions(ROOT)), ...roles.formErrors(roles.readRoles(ROOT)), ...card.formErrors(card.readCard(ROOT)), ...outside.formErrors(outside.readReviews(ROOT)), ...risks.formErrors(risks.readRisks(ROOT)), ...budget.formErrors(budget.readBudget(ROOT)), ...ecosystem.formErrors(ecosystem.readEcosystem(ROOT)), ...quality.formErrors(quality.readMap(ROOT)), ...norms.formErrors(norms.readNorms(ROOT)), ...figures.formErrors(figures.readFigures(ROOT))]) { failed++; console.error(`FORM ${e}`); }

if (args.has('--issues')) {
  const remote = execFileSync('git', ['remote', 'get-url', 'origin'], { cwd: ROOT, encoding: 'utf8' });
  const repo = (remote.match(/github\.com[/:]([^/]+\/[^/.\s]+)/) || [])[1];
  const issues = [];
  for (let page = 1; page < 50; page++) {
    const got = JSON.parse(execFileSync('gh', ['api', `repos/${repo}/issues?labels=check&state=all&per_page=100&page=${page}`], { encoding: 'utf8' }));
    issues.push(...got.filter((i) => !i.pull_request));
    if (got.length < 100) break;
  }
  const by = new Map();
  for (const i of issues) {
    const first = String(i.body || '').trim().split('\n')[0];
    if (!/^Validates:/i.test(first)) continue;
    for (const id of idsIn(first).filter((x) => RE.need.test(x))) (by.get(id) || by.set(id, []).get(id)).push(`#${i.number} ${i.state}`);
  }
  console.log('\n## G6 needs to check issues (report)\n\n| Need | Issues |\n|---|---|');
  for (const n of m.needs.values()) console.log(`| ${n.id} | ${(by.get(n.id) || ['none']).join(', ')} |`);
}
process.exit(failed ? 1 : 0);
