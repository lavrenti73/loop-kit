// The phase gates (phase-gates.md, NF-OPS34). The first tests read this repository; the others read a small made-up
// project in a temporary folder and change one thing at a time, so they hold whatever this project says.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { ROOT } from './config.mjs';
import { tables } from './trace/model.mjs';
import { AIM, FILE, GATE_COLUMNS, OPEN_COLUMNS, QUALITIES, counts, formErrors, hints, openNorms, readGates, standing } from './phase-gates.mjs';
import { report } from '../scripts/phase-gates.mjs';

const REGISTER = 'docs/requirements/feature-register.md', RECORD = 'docs/decisions/2026-01-02-parcels.md', SPEC = 'docs/specs/parcels.md';
const RISKS = 'docs/risk/risk-register.md', DEFAULTS = 'docs/decisions/provisional-register.md', NORMS = 'docs/requirements/norms.md';
const head = (columns) => `| ${columns.join(' | ')} |\n|${columns.map(() => '---').join('|')}|\n`;
const PROJECT = {
  [FILE]: readFileSync(join(ROOT, FILE), 'utf8').replace(/^Passed before these gates:.*$/m, 'Passed before these gates: F001 E'),
  [REGISTER]: `${head(['F', 'Title', 'Priority', 'Maturity'])}| F001 | Old | High | M4 |\n| F002 | Parcels | High | M3 |\n| F003 | Idea | Low | M1 |\n`,
  [RECORD]: `# Parcels\n\n## Aim\n\n- Size: normal, because a wrong address can be corrected\n- Should change: a buyer sees where the parcel is\n- By: 1 March 2026\n- Not worth it if: fewer than 5 of 100 buyers open the page\n- Without it: about 20 calls a week\n- Cannot: say when the driver rings\n
## Needs\n\n${head(['ID', 'Need', 'Acceptance criterion', 'Not met if'])}| F002-N1 | A buyer sees where the parcel is | The page names the last depot | The page names another depot than the carrier |\n
## Qualities\n\n${head(['Characteristic', 'Need, NF row or reason'])}${QUALITIES.map((x) => `| ${x} | F002-N1 |\n`).join('')}
## Gates\n\n${head(GATE_COLUMNS)}| F002 A | 2026-01-02 | Review thread, model X | Aim | A1, A5 | none | none | none |\n`,
  [SPEC]: `# Parcels\n\n## Requirements\n\n${head(['ID', 'Requirement', 'Kind', 'Derived from', 'Allocated to', 'Verified by', 'Fails if'])}| F002-R1 | The page shows the last depot within 5 minutes | F | F002-N1 | C2.Worker | Test | The page shows an older depot after 5 minutes |\n
### Gates\n\n${head(GATE_COLUMNS)}| F002 B | 2026-01-03 | Architecture thread, model X | F002-N1 | B2 | B5 | B3: RSK-21 | none |\n| F002 C | 2026-01-04 | Review thread, model Y | F002-R1 | none | none | none | C8: the slice stores nothing |\n| F002 D | 2026-01-05 | Design reviewer, model Y | F002-S1 | D1 | none | none | none |\n
**Likely changes**: a second carrier, which touches C2.Worker\n
### F002-S1: a buyer looks\n\n\`\`\`mermaid\nsequenceDiagram\n  A->>W: http.get /parcel\n\`\`\`\n`,
  [RISKS]: `${head(['ID', 'Risk: cause, event, effect', 'AP', 'Accepted by', 'State'])}| RSK-21 | No test account at the carrier | M | Dana, 2026-01-03 | Accepted |\n
## Uncertainties that passed a gate\n\n${head(OPEN_COLUMNS)}| RSK-21 | F002 B3 | Whether the carrier gives a test account | The answer of the carrier | Live | |\n`,
  [DEFAULTS]: `${head(['ID', 'Question', 'State'])}| PRV-1 | Which language comes first? | Open |\n`,
  [NORMS]: `${head(['ID', 'Applies'])}| NORM-GDPR | Yes, 2026-01-01 |\n| NORM-CRA | No: not sold |\n`,
};
const TMP = [];
test.after(() => TMP.forEach((d) => rmSync(d, { recursive: true, force: true })));

/** Reads the made-up project after the given changes: [file, old text, new text]. Each old text must be there. */
function project(...changes) {
  const root = mkdtempSync(join(tmpdir(), 'gates-')), files = { ...PROJECT };
  TMP.push(root);
  for (const [file, from, to] of changes) {
    assert.ok(files[file].includes(from), `${file} holds "${from}"`);
    files[file] = files[file].replace(from, () => to);
  }
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return readGates(root, 'Dana');
}
/** The project after these changes has exactly the errors that match, in any order, each with its file and line. */
function fails(changes, ...patterns) {
  const got = formErrors(project(...changes)), shown = got.join('\n') || 'no error';
  for (const re of patterns) assert.ok(got.some((x) => re.test(x)), `expected ${re}, got:\n${shown}`);
  assert.equal(got.length, patterns.length, `expected ${patterns.length} errors, got:\n${shown}`);
  for (const x of got) assert.match(x, /^docs\/\S+\.md:\d+ /);
}
const passes = (...changes) => assert.deepEqual(formErrors(project(...changes)), []);
const A = '| F002 A | 2026-01-02 | Review thread, model X | Aim | A1, A5 | none | none | none |';
const B = '| F002 B | 2026-01-03 | Architecture thread, model X | F002-N1 | B2 | B5 | B3: RSK-21 | none |';
const C = '| F002 C | 2026-01-04 | Review thread, model Y | F002-R1 | none | none | none | C8: the slice stores nothing |';
const D = '| F002 D | 2026-01-05 | Design reviewer, model Y | F002-S1 | D1 | none | none | none |';
const JOINED = D.replace('F002 D', 'F002 E').replace('F002-S1 | D1', 'no joint | E1');
const OPEN = '| RSK-21 | F002 B3 | Whether the carrier gives a test account | The answer of the carrier | Live | |';
const RISK = '| M | Dana, 2026-01-03 | Accepted |';

test('NF-OPS34: this project\'s gates hold; what to look at is reported', (t) => {
  const q = readGates(ROOT);
  assert.deepEqual(formErrors(q), []);
  for (const x of report(q)) t.diagnostic(x);
});

test('NF-OPS34: the method, the templates and the program use the same columns, lines and criteria', () => {
  const text = (p) => readFileSync(join(ROOT, p), 'utf8');
  const rows = text(FILE).match(/^\| [A-E]\d+ \|/gm).length;
  assert.equal(readGates(ROOT).criteria.size, rows, 'every criterion of the file is read');
  const decision = text('docs/templates/decision.md'), spec = text('docs/templates/spec.md');
  for (const t of [decision, spec]) assert.ok(t.includes(head(GATE_COLUMNS)));
  assert.ok(text(RISKS).includes(head(OPEN_COLUMNS)));
  assert.match(spec, /^\*\*Likely changes\*\*: <.*>$/m);
  for (const name of AIM) assert.match(decision, new RegExp(`^- ${name}: <`, 'm'));
  assert.deepEqual(tables(decision).find((t) => t.heading === 'Qualities').rows.map((r) => r.cells[0]), QUALITIES);
});

test('NF-OPS34: a feature in good form passes, and its parts are read', () => {
  const q = project();
  assert.deepEqual(formErrors(q), []);
  assert.deepEqual(standing(q), [
    { feature: 'F002', passed: ['A', 'B', 'C', 'D'], next: 'E', open: [] },
    { ...standing(q)[1], feature: 'F003', passed: [], next: 'A' },
  ]);
  assert.match(report(q).join('\n'), /open uncertainty RSK-21 \(F002 B3\), settle before Live/);
});

test('NF-OPS34: no phase starts without the gate before it', () => {
  fails([[RECORD, A, '']], /F002 went on without gate A/, /"F002 B" passed without gate A/);
  fails([[SPEC, C, '']], /F002 went on without gate C/, /F002 went on without gate D/);
  fails([[SPEC, D, '']], /F002 went on without gate D/);
  fails([[REGISTER, 'High | M3', 'High | M4'], [RISKS, '| Live | |', '| Live | 2026-01-05: it did |']], /F002 went on without gate E/);
  fails([[SPEC, C, ''], [SPEC, D, ''], [SPEC, B, ''], [RISKS, OPEN, ''], [REGISTER, 'High | M3', 'High | M2']], /F002 went on without gate B/);
  passes([SPEC, C, ''], [SPEC, D, ''], [REGISTER, 'High | M3', 'High | M2']);
  fails([[REGISTER, 'Low | M1', 'Low | M2']], /F003 went on without gate A/);
  passes([REGISTER, 'Low | M1', 'Dropped 2026-01-05 | M2']);
  passes([REGISTER, 'High | M3', 'Dropped 2026-01-05 | M3'], [RECORD, A, ''], [SPEC, B, ''], [SPEC, C, ''], [SPEC, D, ''], [RISKS, OPEN, '']);
  passes([FILE, 'before these gates: F001 E', 'before these gates: F001 E, F003 E'], [REGISTER, 'Low | M1', 'Low | M3']);
});

test('NF-OPS34: gate A needs a filled aim and decided norms', () => {
  for (const name of AIM) {
    const line = PROJECT[RECORD].match(new RegExp(`^- ${name}: .*$`, 'm'))[0];
    fails([[RECORD, line, `- ${name}:`]], new RegExp(`gate A is passed, but F002: the section "Aim" has no text after "${name}:"`));
    fails([[RECORD, line, `- ${name}: <to fill>`]], new RegExp(`no text after "${name}:"`));
  }
  fails([[RECORD, 'Size: normal, because a wrong address can be corrected', 'Size: normal']], /"Size:" gives no reason/);
  fails([[RECORD, 'Size: normal', 'Size: medium']], /none of small, normal, sensitive/);
  // An open mark in "Aim" (issue 42, row 2), and one that is carried.
  for (const mark of ['TBD', 'to be decided']) fails([[RECORD, 'a buyer sees where', `${mark}, a buyer sees where`]], /the line "Should change:" of "Aim" says/);
  passes([RECORD, 'a buyer sees where', 'TBD (PRV-1), a buyer sees where']);
});

test('NF-OPS34: gate A belongs to the record of the feature itself', () => { // issue 42, row 1
  const F3 = A.replace('F002 A', 'F003 A'), IDEA = [REGISTER, 'Low | M1', 'Low | M2'];
  fails([IDEA, [RECORD, A, `${A}\n${F3}`]], /"F003 A" stands in a record that holds no need of F003/, ...Array(AIM.length).fill(/F003: the section "Aim" has no text/));
  const NEED = '| F002-N1 | A buyer sees where the parcel is |';
  assert.ok(!formErrors(project(IDEA, [RECORD, A, `${A}\n${F3}`], [RECORD, NEED, `| F003-N1 | A buyer sees it | x | y |\n${NEED}`])).some((x) => /holds no need/.test(x)));
});

test('NF-OPS34: a norm that nobody decided is reported, and stops no push', () => { // issue 42, rows 10 and 16
  for (const cell of ['To set', '', 'Perhaps']) {
    const q = project([NORMS, 'No: not sold', cell]);
    assert.deepEqual(formErrors(q), []);
    assert.deepEqual(openNorms(q, 'F002'), ['NORM-CRA']);
    assert.match(report(q, 'F002').join('\n'), /against criterion A6: nobody decided whether these norms apply: NORM-CRA/);
  }
  const carried = project([NORMS, 'No: not sold', 'To set'], [RECORD, A, A.replace('| none | none | none |', '| none | A6: RSK-21 | none |')], [RISKS, OPEN, `${OPEN}\n${OPEN.replace('F002 B3', 'F002 A6')}`]);
  assert.deepEqual([formErrors(carried), openNorms(carried, 'F002')], [[], []]);
});

test('NF-OPS34: gate B needs a falsifiable need, every quality, and no open mark', () => {
  fails([[RECORD, 'The page names another depot than the carrier', '']], /F002-N1 has nothing under "Not met if"/);
  fails([[RECORD, '| Safety | F002-N1 |', '| Safety | |']], /"Qualities" has nothing for Safety/);
  passes([RECORD, '| Safety | F002-N1 |', '| Safety | |'], [RECORD, 'Size: normal', 'Size: small']);
  for (const mark of ['TBD', 'to be decided', 'To be determined', '??']) fails([[RECORD, 'names the last depot', `names the last depot, ${mark}`]], /F002-N1 says .* names no accepted uncertainty/);
  passes([RECORD, 'names the last depot', 'names the last depot, or the city: to be decided, PRV-1']);
  fails([[RECORD, 'names the last depot', 'names the last depot, TBD, PRV-1'], [DEFAULTS, '| Open |', '| Settled 2026-01-04 |']], /F002-N1 says "TBD"/);
  fails([[RECORD, '| Safety | F002-N1 |', '| Safety | TBD |']], /the quality Safety says "TBD"/);
  // A settled uncertainty carries nothing; one of a later gate carries nothing at an earlier one.
  fails([[RECORD, 'names the last depot', 'names the last depot, TBD, RSK-21'], [RISKS, '| Live | |', '| Live | 2026-01-04: it did |']], /F002-N1 says "TBD"/);
  fails([[RECORD, 'names the last depot', 'names the last depot, TBD, RSK-21'], [SPEC, 'B3: RSK-21', 'none'], [SPEC, C, C.replace('| none | C8', '| C5: RSK-21 | C8')], [RISKS, 'F002 B3', 'F002 C5']], /F002-N1 says "TBD"/);
  passes([RECORD, 'names the last depot', 'names the last depot, or the city: to be decided, RSK-21']);
  fails([[RECORD, 'names the last depot', 'names the last depot, or the city: to be decided, PRV-9']], /F002-N1 says "to be decided"/);
  // An uncertainty of another feature carries nothing here.
  const other = formErrors(project([RECORD, 'names the last depot', 'names the last depot, TBD, RSK-21'], [SPEC, 'B3: RSK-21', 'none'], [RISKS, 'F002 B3', 'F003 B3']));
  assert.ok(other.some((x) => /F002-N1 says "TBD"/.test(x)));
  const none = formErrors(project([RECORD, '| F002-N1 | A buyer sees where the parcel is |', '| F003-N1 | A buyer sees where the parcel is |']));
  assert.ok(none.some((x) => /no decision record holds a need of this feature/.test(x)));
});

test('NF-OPS34: gate C needs a time behind each promise', () => {
  const R = 'shows the last depot within 5 minutes', F = 'shows an older depot after 5 minutes';
  fails([[SPEC, R, 'eventually shows the last depot'], [SPEC, F, 'shows an older depot']], /F002-R1 says "eventually" and gives no time/);
  passes([SPEC, R, 'eventually shows the last depot, after 2 hours at most']);
  // Only an uncertainty of C3 carries it, not one of B3 and not a default (issue 42, row 3).
  for (const id of ['RSK-21', 'PRV-1']) fails([[SPEC, R, `eventually shows the last depot (${id})`], [SPEC, F, 'shows an older depot']], /says "eventually" and gives no time/);
  passes([SPEC, R, 'eventually shows the last depot (RSK-21)'], [SPEC, F, 'shows an older depot'], [SPEC, C, C.replace('| none | C8', '| C3: RSK-21 | C8')], [RISKS, OPEN, `${OPEN}\n${OPEN.replace('F002 B3', 'F002 C3')}`]);
  // Words that an app uses for its own subject (issue 42, row 9).
  for (const text of ['shows each todo with its due date', 'lists each ticket that is still open', 'lists what the manager has not yet decided', 'puts the total in the end-of-day report', 'marks the parcel at some point of the route']) passes([SPEC, R, text], [SPEC, F, 'shows another one']);
  assert.match(hints(project([SPEC, R, 'lists each ticket that is still open'])).join(), /says "still open"/);
  fails([[SPEC, R, 'shows the last depot, TBD']], /F002-R1 says "TBD"/);
  fails([[SPEC, '| F002-R1 | The page', '| F002-R1 | Withdrawn 2026-01-05: the page']], /no specification holds a requirement of this feature/);
});

test('NF-OPS34: a gate row that breaks the form is named', () => {
  fails([[SPEC, C, C.replace(' | none | none | none', ' | none | none')]], /has 7 cells, not 8/);
  // One message for a row left from the template (issue 42, row 14).
  const left = readFileSync(join(ROOT, 'docs/templates/spec.md'), 'utf8').match(/^\| F0xx C \|.*$/m)[0];
  fails([[SPEC, C, `${C}\n${left}`]], /"F0xx C" is not of the form .* delete a row of the template/);
  fails([[SPEC, '2026-01-05', '2999-01-04']], /a day that has not come yet/);
  fails([[SPEC, 'model Y | F002-R1', 'model Y |']], /says nothing under "Read"/, /F002-R1 is not under "Read"/);
  fails([[SPEC, 'model X | F002-N1', 'model X | F002-N1 to N3']], /names F002-N2 under "Read"/, /names F002-N3 under "Read"/);
  fails([[SPEC, C, C.replace('F002 C', 'F002 C again')]], /is not of the form "F012 A"/);
  fails([[SPEC, C, C.replace('| none | C8', '| C8: RSK-21 | C8')], [RISKS, OPEN, `${OPEN}\n${OPEN.replace('F002 B3', 'F002 C8')}`]], /gives two results for C8/);
  fails([[SPEC, C, `${C}\n${C}`]], /"F002 C" is given twice/);
  for (const bad of ['4 January', '2026-02-30', '2026-13-01', '']) fails([[SPEC, '2026-01-04', bad]], /which is no date/);
  fails([[SPEC, '2026-01-04', '2026-01-01']], /passed on 2026-01-01, before gate B on 2026-01-03/);
  fails([[SPEC, 'Review thread, model Y', '']], /does not say who read it/);
  fails([[SPEC, '| B2 | B5 |', '| B9 | C1 |']], /has "B9" under "Sent back"/, /has "C1" under "False alarms"/);
  fails([[SPEC, 'C8: the slice stores nothing', 'C8']], /no reason why C8 does not apply/);
  fails([[SPEC, 'C8: the slice stores nothing', 'C2: hard to say']], /lets C2 through under "Does not apply"/);
  fails([[SPEC, C, ''], [RECORD, A, `${A}\n${C}`]], /belongs in docs\/specs\//, /F002 went on without gate D/);
  fails([[SPEC, 'Accepted as risk', 'Accepted']], /has other columns than/, /without gate B/, /without gate C/, /without gate D/, /does not accept it/);
});

test('NF-OPS34: an uncertainty passes only when it is rated, accepted by the right person, and named on both sides', () => {
  fails([[RISKS, OPEN, '']], /accepts B3 as RSK-21, but .* has no row/);
  fails([[SPEC, 'B3: RSK-21', 'none']], /says it passed F002 B3, but the row of that gate does not accept it/);
  fails([[SPEC, 'B3: RSK-21', 'B3: later']], /accepts B3 without one risk entry/, /does not accept it/);
  fails([[SPEC, 'B3: RSK-21', 'B4: RSK-21'], [RISKS, 'F002 B3', 'F002 B4']], /lets B4 through under "Accepted as risk"; this criterion always holds/);
  fails([[RISKS, RISK, '| M | | Accepted |']], /is accepted by nobody/);
  for (const ap of ['H', 'M']) fails([[RISKS, RISK, `| ${ap} | Review thread | Accepted |`]], /which only the owner accepts/);
  // The name of the owner stands first (issue 42, row 8).
  for (const by of ['Build thread, as Dana was away', 'Team, Dana', 'Danaher, 2026-01-03']) fails([[RISKS, RISK, `| M | ${by} | Accepted |`]], /which only the owner accepts/);
  const nobody = readGates(project().root, '');
  assert.match(formErrors(nobody).join(), /loop\.config\.json names no owner/);
  fails([[RISKS, OPEN, `${OPEN}\n| RSK-21 | F002 B3 | Whether |`]], /RSK-21 has 3 cells, not 6/);
  fails([[RISKS, OPEN, `${OPEN}\n${OPEN.replace('F002 B3', 'the needs')}`]], /has "the needs" under "Passed"/);
  passes([RISKS, RISK, '| L | Review thread | Accepted |']);
  fails([[RISKS, RISK, '| C | Dana | Treating |']], /is Critical/);
  fails([[RISKS, RISK, '| M | Dana | Proposed |']], /has the state "Proposed"/);
  fails([[RISKS, `| RSK-21 | No test account at the carrier ${RISK}`, '']], /has no row in the register above/);
  fails([[RISKS, 'The answer of the carrier', '']], /nothing under "The observation that settles it"/);
});

test('NF-OPS34: an uncertainty is settled before its point, or the work stops', () => {
  fails([[RISKS, '| Live |', '| Gate C |']], /still open, but F002 has reached "Gate C"/);
  passes([RISKS, '| Live | |', '| Gate C | 2026-01-04: the carrier gave one |']);
  fails([[RISKS, '| Live |', '| Build |']], /has reached "Build"/);
  fails([[REGISTER, 'High | M3', 'High | M4'], [SPEC, D, `${D}\n${JOINED}`]], /has reached "Live"/);
  fails([[RISKS, '| Live |', '| Gate D |']], /still open, but F002 has reached "Gate D"/);
  passes([REGISTER, 'High | M3', 'High | M2'], [RISKS, '| Live |', '| Build |']);
  passes([REGISTER, 'High | M3', 'Dropped 2026-01-05 | M3'], [RISKS, '| Live |', '| Gate C |']);
  fails([[RISKS, '| Live |', '| Gate B |']], /which it had already reached/);
  fails([[RISKS, '| Live |', '| Later |']], /is none of: Gate B, Gate C, Gate D, Build, Live/);
  fails([[RISKS, '| Live | |', '| Live | yes |']], /does not start with its date/);
  passes([RISKS, '| Live | |', '| Build | 2026-01-04: it did |'], [RISKS, RISK, '| M | Dana | Closed |']);
  fails([[RISKS, RISK, '| M | Dana | Closed |']], /has the state "Closed"/);
});

test('NF-OPS34: a wording hint fails nothing, and the counts add up', () => {
  const q = project([RECORD, 'A buyer sees where the parcel is |', 'A buyer sees quickly where the parcel is; the seller too |']);
  assert.deepEqual(formErrors(q), []);
  assert.match(hints(q).join('\n'), /F002-N1 says "quickly"[^]*F002-N1 has more than one sentence/);
  const of = (id) => counts(q).find((x) => x.id === id);
  assert.deepEqual(of('A1'), { id: 'A1', passed: 1, back: 1, alarms: 0, accepted: 0, not: 0 });
  assert.deepEqual(of('B3'), { id: 'B3', passed: 1, back: 0, alarms: 0, accepted: 1, not: 0 });
  assert.deepEqual([of('B5').alarms, of('C8').not], [1, 1]);
});

test('NF-OPS34: a missing criteria table does not pass in silence', () => {
  fails([[FILE, '| A1 | The aim', '| X1 | The aim'], [RECORD, 'A1, A5', 'A5'], [FILE, '| C2 | Falsifiable | Each "Fails if" names an observation that a check can make | Program: G8. Reader | Never |', '| C2 | Falsifiable | x | Reader | Perhaps |']], /C2 says none of "Yes", "Never"/);
  const none = formErrors(project([FILE, PROJECT[FILE], '# Empty\n\nPassed before these gates: F001 E\n']));
  for (const g of 'ABCDE') assert.ok(none.some((x) => x.includes(`no criteria of gate ${g} were found`)));
});

test('NF-OPS34: a missing gate stops `npm run trace`, and the report names it', () => {
  const root = mkdtempSync(join(tmpdir(), 'gates-')), skip = /(^|[/\\])(node_modules|\.git|dist)$/;
  TMP.push(root);
  cpSync(ROOT, root, { recursive: true, filter: (x) => !skip.test(x) });
  const run = (script, ...args) => spawnSync(process.execPath, [join(root, 'scripts', script), ...args], { encoding: 'utf8' });
  assert.equal(run('trace.mjs').status, 0);
  assert.equal(run('phase-gates.mjs').status, 0);
  const file = join(root, REGISTER);
  writeFileSync(file, `${readFileSync(file, 'utf8').trimEnd()}\n| F900 | New | High | M2 | | |\n`);
  for (const script of ['trace.mjs', 'phase-gates.mjs']) {
    const r = run(script);
    assert.equal(r.status, 1, script);
    assert.match(r.stderr, /FORM docs\/requirements\/feature-register\.md:\d+ F900 went on without gate A/);
  }
  assert.match(run('phase-gates.mjs', 'F900').stdout, /F900: no gate passed yet; next is gate A\n {2}against gate A: /);
});

test('NF-OPS34: a need or a requirement added after its gate is noticed', () => { // issue 42, row 6
  const N = PROJECT[RECORD].match(/^\| F002-N1 .*$/m)[0], R = PROJECT[SPEC].match(/^\| F002-R1 .*$/m)[0];
  fails([[RECORD, N, `${N}\n${N.replace('N1', 'N2')}`]], /F002-N2 is not under "Read" in the row of gate B/);
  fails([[SPEC, R, `${R}\n${R.replace('R1', 'R2')}`]], /F002-R2 is not under "Read" in the row of gate C/);
  passes([SPEC, R, `${R}\n${R.replace('R1', 'R2')}`], [SPEC, 'model Y | F002-R1', 'model Y | F002-R1 to R2']);
});

test('NF-OPS34: an older feature passes the gates that its maturity did not stand for', () => { // issue 42, row 5
  const line = (x) => [FILE, 'these gates: F001 E', `these gates: F001 E, ${x}`], at = (m) => [REGISTER, 'Low | M1', `Low | ${m}`];
  passes(line('F003 A'), at('M2'));
  fails([line('F003 A'), at('M3')], /F003 went on without gate B/, /F003 went on without gate C/, /F003 went on without gate D/);
  fails([line('F003 C'), at('M3')], /F003 went on without gate D.*the line "Passed before these gates:" of .* names an earlier one/); // issue 62, row 9
  passes([SPEC, D, ''], [FILE, 'these gates: F001 E', 'these gates: F001 E, F002 D']); // beside the rows of A to C
  passes(line('F003 D'), at('M3'));
  passes(line('F003 E'), at('M3'));
  passes(line('F003 E'), at('M4'));
  fails([line('F003 D'), at('M4')], /F003 went on without gate E/);
  fails([line('F003 D'), at('M2')], /with gate D, but stands at M2/);
  fails([line('F003 E'), at('M2')], /with gate E, but stands at M2/);
  fails([line('F003')], /"F003" on the line of older features/);
  fails([line('F003 A')], /F003 is on the line of older features with gate A, but stands at M1/);
  fails([line('F003 C'), at('M2')], /with gate C, but stands at M2/);
  assert.match(report(project(), 'F001').join(), /F001: passed before these gates existed/);
});

test('NF-OPS34: a maturity that cannot be read is named, and so is a register without its table', () => { // issue 42, row 7
  fails([[REGISTER, 'Low | M1', 'Low | Specified (M3)']], /F003 has a maturity that starts with none of M0 to M4/);
  assert.ok(formErrors(project([REGISTER, 'Maturity', 'Stage'])).some((x) => /no table with the columns F and Maturity/.test(x)));
});

test('NF-OPS34: a dropped criterion keeps older rows valid, and no later row may name it', () => { // issue 42, row 12
  const row = PROJECT[FILE].match(/^\| B5 .*$/m)[0], dropped = (day) => [FILE, row, row.replace(/\| Yes \|$/, `| Dropped ${day} |`)];
  passes(dropped('2026-01-05'));
  fails([dropped('2026-01-02')], /names B5 under "False alarms", which was dropped on 2026-01-02/);
});

test('NF-OPS34: before gate A the report reads the record that the register links', () => { // issue 42, row 15
  const link = [REGISTER, PROJECT[REGISTER], `${head(['F', 'Maturity', 'Decision record'])}| F001 | M4 | |\n| F002 | M3 | |\n| F003 | M1 | [x](../decisions/2026-01-02-parcels.md) |\n`];
  assert.deepEqual(standing(project(link)).find((x) => x.feature === 'F003').open, []);
  assert.equal(standing(project()).find((x) => x.feature === 'F003').open.length, AIM.length);
});

test('NF-OPS34: gate D reads every drawing, and needs the likely changes', () => {
  const LIKELY = '**Likely changes**: a second carrier, which touches C2.Worker';
  for (const empty of ['', '**Likely changes**:', '**Likely changes**: <the two likeliest changes>']) fails([[SPEC, LIKELY, empty]], /gate D is passed, but F002: the specification has no text after "Likely changes:"/);
  fails([[SPEC, LIKELY, `${LIKELY}, TBD`]], /the line "Likely changes:" says "TBD"/);
  const DRAWING = PROJECT[SPEC].slice(PROJECT[SPEC].indexOf('### F002-S1'));
  fails([[SPEC, DRAWING, `${DRAWING}\n${DRAWING.replace('S1', 'S2')}`]], /F002-S2 is not under "Read" in the row of gate D/);
  passes([SPEC, DRAWING, `${DRAWING}\n${DRAWING.replace('F002', 'F003')}`]); // another feature's drawing
  fails([[SPEC, 'F002-S1 | D1', 'F002-S1, S4 | D1']], /names F002-S4 under "Read", which no document defines/);
  passes([SPEC, DRAWING, ''], [SPEC, 'F002-S1 | D1', 'no drawing | D1']);
  for (const id of ['D7', 'D9', 'D10']) fails([[SPEC, D, D.replace(/none \|$/, `${id}: no time |`)]], new RegExp(`lets ${id} through`));
});

test('NF-OPS34: gate E reads every joint at M4, and its uncertainties are due on a date', () => {
  const JOINTS = '\n### Joints\n\n| Joint | From, to |\n|---|---|\n| F002-J1 | x |\n| F002-J2 | x |\n';
  const LIVE = [[REGISTER, 'High | M3', 'High | M4'], [RISKS, '| Live | |', '| Live | 2026-01-05: it did |']];
  const row = (read, risk = 'none') => [SPEC, D, `${D}\n${JOINED.replace('no joint', read).replace('| none | none |', `| ${risk} | none |`)}${JOINTS}`];
  const risk = (due, answer = '') => [RISKS, OPEN, `${OPEN}\n| RSK-21 | F002 E5 | Whether the mock is right | A call to the test system | ${due} | ${answer} |`];
  passes(row('F002-J1'));
  fails([...LIVE, row('F002-J1')], /F002-J2 is not under "Read" in the row of gate E/);
  passes(...LIVE, row('F002-J1 to J2'));
  passes(...LIVE, row('F002-J1 to J2'), [SPEC, '| F002-J2 | x |', '| F002-J2 | x |\n| F003-J1 | x |']);
  fails([row('F002-J1, J3')], /names F002-J3 under "Read", which no document defines/);
  fails([[SPEC, D, `${D}\n${JOINED.replace('2026-01-05', '2026-01-04')}`]], /before gate D on 2026-01-05/);
  const open = JOINED.replace('no joint | E1 | none | none', 'no joint | E1 | none | E5: RSK-21');
  const E5 = [SPEC, D, `${D}\n${open}`];
  passes(E5, risk('2999-01-01'));
  fails([E5, risk('2026-01-10')], /is still open, and its date 2026-01-10 has passed/);
  passes(E5, risk('2026-01-10', '2026-01-09: it agreed'));
  for (const due of ['Live', 'Gate D', 'soon']) fails([E5, risk(due)], /after gate E no point is left, so it takes a date/);
  for (const id of ['E2', 'E3', 'E4']) fails([[SPEC, D, `${D}\n${JOINED.replace(/none \|$/, `${id}: no time |`)}`]], new RegExp(`lets ${id} through`));
});
