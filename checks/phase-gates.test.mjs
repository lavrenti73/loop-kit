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
import { AIM, FILE, GATE_COLUMNS, OPEN_COLUMNS, QUALITIES, counts, formErrors, hints, readGates, standing } from './phase-gates.mjs';
import { report } from '../scripts/phase-gates.mjs';

const REGISTER = 'docs/requirements/feature-register.md', RECORD = 'docs/decisions/2026-01-02-parcels.md', SPEC = 'docs/specs/parcels.md';
const RISKS = 'docs/risk/risk-register.md', DEFAULTS = 'docs/decisions/provisional-register.md', NORMS = 'docs/requirements/norms.md';
const head = (columns) => `| ${columns.join(' | ')} |\n|${columns.map(() => '---').join('|')}|\n`;
const PROJECT = {
  [FILE]: readFileSync(join(ROOT, FILE), 'utf8').replace(/^Passed before these gates:.*$/m, 'Passed before these gates: F001'),
  [REGISTER]: `${head(['F', 'Title', 'Priority', 'Maturity'])}| F001 | Old | High | M4 |\n| F002 | Parcels | High | M3 |\n| F003 | Idea | Low | M1 |\n`,
  [RECORD]: `# Parcels\n\n## Aim\n\n- Size: normal, because a wrong address can be corrected\n- Should change: a buyer sees where the parcel is\n- By: 1 March 2026\n- Not worth it if: fewer than 5 of 100 buyers open the page\n- Without it: about 20 calls a week\n- Cannot: say when the driver rings\n
## Needs\n\n${head(['ID', 'Need', 'Acceptance criterion', 'Not met if'])}| F002-N1 | A buyer sees where the parcel is | The page names the last depot | The page names another depot than the carrier |\n
## Qualities\n\n${head(['Characteristic', 'Need, NF row or reason'])}${QUALITIES.map((x) => `| ${x} | F002-N1 |\n`).join('')}
## Gates\n\n${head(GATE_COLUMNS)}| F002 A | 2026-01-02 | Review thread, model X | A1, A5 | none | none | none |\n`,
  [SPEC]: `# Parcels\n\n## Requirements\n\n${head(['ID', 'Requirement', 'Kind', 'Derived from', 'Allocated to', 'Verified by', 'Fails if'])}| F002-R1 | The page shows the last depot within 5 minutes | F | F002-N1 | C2.Worker | Test | The page shows an older depot after 5 minutes |\n
### Gates\n\n${head(GATE_COLUMNS)}| F002 B | 2026-01-03 | Architecture thread, model X | B2 | B5 | B3: RSK-21 | none |\n| F002 C | 2026-01-04 | Review thread, model Y | none | none | none | C8: the slice stores nothing |\n`,
  [RISKS]: `${head(['ID', 'Risk: cause, event, effect', 'AP', 'Accepted by', 'State'])}| RSK-21 | No test account at the carrier | M | Dana, 2026-01-03 | Accepted |\n
## Uncertainties that passed a gate\n\n${head(OPEN_COLUMNS)}| RSK-21 | F002 B3 | Whether the carrier gives a test account | The answer of the carrier | Live | |\n`,
  [DEFAULTS]: `${head(['ID', 'Question'])}| PRV-1 | Which language comes first? |\n`,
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
const A = '| F002 A | 2026-01-02 | Review thread, model X | A1, A5 | none | none | none |';
const B = '| F002 B | 2026-01-03 | Architecture thread, model X | B2 | B5 | B3: RSK-21 | none |';
const C = '| F002 C | 2026-01-04 | Review thread, model Y | none | none | none | C8: the slice stores nothing |';
const OPEN = '| RSK-21 | F002 B3 | Whether the carrier gives a test account | The answer of the carrier | Live | |';
const RISK = '| M | Dana, 2026-01-03 | Accepted |';

test('NF-OPS34: this project\'s gates hold; what to look at is reported', (t) => {
  const q = readGates(ROOT);
  assert.deepEqual(formErrors(q), []);
  for (const x of report(q)) t.diagnostic(x);
});

test('NF-OPS34: the method, the templates and the program use the same columns, lines and criteria', () => {
  const text = (p) => readFileSync(join(ROOT, p), 'utf8');
  const rows = text(FILE).match(/^\| [ABC]\d+ \|/gm).length;
  assert.equal(readGates(ROOT).criteria.size, rows, 'every criterion of the file is read');
  const decision = text('docs/templates/decision.md'), spec = text('docs/templates/spec.md');
  for (const t of [decision, spec]) assert.ok(t.includes(head(GATE_COLUMNS)));
  assert.ok(text(RISKS).includes(head(OPEN_COLUMNS)));
  for (const name of AIM) assert.match(decision, new RegExp(`^- ${name}: <`, 'm'));
  assert.deepEqual(tables(decision).find((t) => t.heading === 'Qualities').rows.map((r) => r.cells[0]), QUALITIES);
});

test('NF-OPS34: a feature in good form passes, and its parts are read', () => {
  const q = project();
  assert.deepEqual(formErrors(q), []);
  assert.deepEqual(standing(q), [
    { feature: 'F002', passed: ['A', 'B', 'C'], next: '', open: [] },
    { ...standing(q)[1], feature: 'F003', passed: [], next: 'A' },
  ]);
  assert.match(report(q).join('\n'), /open uncertainty RSK-21 \(F002 B3\), settle before Live/);
});

test('NF-OPS34: no phase starts without the gate before it', () => {
  fails([[RECORD, A, '']], /F002 went on without gate A/, /"F002 B" passed without gate A/);
  fails([[SPEC, C, '']], /F002 went on without gate C/);
  fails([[SPEC, C, ''], [SPEC, B, ''], [RISKS, OPEN, ''], [REGISTER, 'High | M3', 'High | M2']], /F002 went on without gate B/);
  passes([SPEC, C, ''], [REGISTER, 'High | M3', 'High | M2']);
  fails([[REGISTER, 'Low | M1', 'Low | M2']], /F003 went on without gate A/);
  passes([REGISTER, 'Low | M1', 'Dropped 2026-01-05 | M2']);
  passes([REGISTER, 'High | M3', 'Dropped 2026-01-05 | M3'], [RECORD, A, ''], [SPEC, B, ''], [SPEC, C, ''], [RISKS, OPEN, '']);
  passes([FILE, 'before these gates: F001', 'before these gates: F001, F003'], [REGISTER, 'Low | M1', 'Low | M3']);
});

test('NF-OPS34: gate A needs a filled aim and decided norms', () => {
  for (const name of AIM) {
    const line = PROJECT[RECORD].match(new RegExp(`^- ${name}: .*$`, 'm'))[0];
    fails([[RECORD, line, `- ${name}:`]], new RegExp(`gate A is passed, but F002: the section "Aim" has no text after "${name}:"`));
    fails([[RECORD, line, `- ${name}: <to fill>`]], new RegExp(`no text after "${name}:"`));
  }
  fails([[RECORD, 'Size: normal, because a wrong address can be corrected', 'Size: normal']], /"Size:" gives no reason/);
  fails([[RECORD, 'Size: normal', 'Size: medium']], /none of small, normal, sensitive/);
  fails([[NORMS, 'No: not sold', 'To set']], /nobody decided whether these norms apply: NORM-CRA/);
  passes([NORMS, 'No: not sold', 'To set'], [RECORD, A, A.replace('| none | none | none |', '| none | A6: RSK-21 | none |')], [RISKS, OPEN, `${OPEN}\n${OPEN.replace('F002 B3', 'F002 A6')}`]);
});

test('NF-OPS34: gate B needs a falsifiable need, every quality, and no open mark', () => {
  fails([[RECORD, 'The page names another depot than the carrier', '']], /F002-N1 has nothing under "Not met if"/);
  fails([[RECORD, '| Safety | F002-N1 |', '| Safety | |']], /"Qualities" has nothing for Safety/);
  passes([RECORD, '| Safety | F002-N1 |', '| Safety | |'], [RECORD, 'Size: normal', 'Size: small']);
  for (const mark of ['TBD', 'to be decided', 'not yet decided', '??']) fails([[RECORD, 'names the last depot', `names the last depot, ${mark}`]], /F002-N1 says .* names no accepted uncertainty/);
  passes([RECORD, 'names the last depot', 'names the last depot, or the city: to be decided, PRV-1']);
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
  passes([SPEC, R, 'eventually shows the last depot (RSK-21)'], [SPEC, F, 'shows an older depot']);
  fails([[SPEC, R, 'shows the last depot, TBD']], /F002-R1 says "TBD"/);
  fails([[SPEC, '| F002-R1 | The page', '| F002-R1 | Withdrawn 2026-01-05: the page']], /no specification holds a requirement of this feature/);
});

test('NF-OPS34: a gate row that breaks the form is named', () => {
  fails([[SPEC, C, C.replace(' | none | none | none', ' | none | none')]], /has 6 cells, not 7/);
  fails([[SPEC, C, C.replace('F002 C', 'F002 C again')]], /is not of the form "F012 A"/);
  fails([[SPEC, C, C.replace('| none | C8', '| C8: RSK-21 | C8')], [RISKS, OPEN, `${OPEN}\n${OPEN.replace('F002 B3', 'F002 C8')}`]], /gives two results for C8/);
  fails([[SPEC, C, `${C}\n${C}`]], /"F002 C" is given twice/);
  for (const bad of ['4 January', '2026-02-30', '2026-13-01', '']) fails([[SPEC, '2026-01-04', bad]], /which is no date/);
  fails([[SPEC, '2026-01-04', '2026-01-01']], /passed on 2026-01-01, before gate B on 2026-01-03/);
  fails([[SPEC, 'Review thread, model Y', '']], /does not say who read it/);
  fails([[SPEC, '| B2 | B5 |', '| B9 | C1 |']], /has "B9" under "Sent back"/, /has "C1" under "False alarms"/);
  fails([[SPEC, 'C8: the slice stores nothing', 'C8']], /no reason why C8 does not apply/);
  fails([[SPEC, 'C8: the slice stores nothing', 'C2: hard to say']], /lets C2 through under "Does not apply"/);
  fails([[SPEC, C, ''], [RECORD, A, `${A}\n${C}`]], /belongs in docs\/specs\//);
  fails([[SPEC, 'Accepted as risk', 'Accepted']], /has other columns than/, /without gate B/, /without gate C/, /does not accept it/);
});

test('NF-OPS34: an uncertainty passes only when it is rated, accepted by the right person, and named on both sides', () => {
  fails([[RISKS, OPEN, '']], /accepts B3 as RSK-21, but .* has no row/);
  fails([[SPEC, 'B3: RSK-21', 'none']], /says it passed F002 B3, but the row of that gate does not accept it/);
  fails([[SPEC, 'B3: RSK-21', 'B3: later']], /accepts B3 without one risk entry/, /does not accept it/);
  fails([[SPEC, 'B3: RSK-21', 'B4: RSK-21'], [RISKS, 'F002 B3', 'F002 B4']], /lets B4 through under "Accepted as risk"; this criterion always holds/);
  fails([[RISKS, RISK, '| M | | Accepted |']], /is accepted by nobody/);
  for (const ap of ['H', 'M']) fails([[RISKS, RISK, `| ${ap} | Review thread | Accepted |`]], /which only the owner accepts/);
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
  fails([[REGISTER, 'High | M3', 'High | M4']], /has reached "Live"/);
  passes([REGISTER, 'High | M3', 'High | M2'], [RISKS, '| Live |', '| Build |']);
  passes([REGISTER, 'High | M3', 'Dropped 2026-01-05 | M3'], [RISKS, '| Live |', '| Gate C |']);
  fails([[RISKS, '| Live |', '| Gate B |']], /which it had already reached/);
  fails([[RISKS, '| Live |', '| Later |']], /is none of: Gate B, Gate C, Build, Live/);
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
  fails([[FILE, '| A1 | The aim', '| X1 | The aim'], [RECORD, 'A1, A5', 'A5'], [FILE, '| C2 | Falsifiable | Each "Fails if" names an observation that a check can make | Program: G8. Reader | Never |', '| C2 | Falsifiable | x | Reader | Perhaps |']], /C2 says neither "Yes" nor "Never"/);
  const none = formErrors(project([FILE, PROJECT[FILE], '# Empty\n\nPassed before these gates: F001\n']));
  for (const g of 'ABC') assert.ok(none.some((x) => x.includes(`no criteria of gate ${g} were found`)));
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
