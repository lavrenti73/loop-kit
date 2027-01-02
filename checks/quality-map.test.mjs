// The map of qualities and its page (quality-map.md, NF-OPS41). The first test reads this repository; the others read
// the example of the kit (templates/quality-map-example.md) as a made-up project and change one thing at a time.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { Script, createContext, runInContext } from 'node:vm';
import { CONFIG, ROOT } from './config.mjs';
import { QUALITIES, formErrors as gateErrors, readGates } from './phase-gates.mjs';
import { FILE, LINES, coverIds, formErrors as errorsOn, notes, readMap } from './quality-map.mjs';
import { allQuestions } from './questions.mjs';
import { page } from '../scripts/quality.mjs';

const EXAMPLE = readFileSync(join(ROOT, 'docs/templates/quality-map-example.md'), 'utf8');
const NFR = 'docs/requirements/nfr.md', NORMS = 'docs/requirements/norms.md', HARMS = 'docs/verification/must-never-happen.md', RECORD = 'docs/decisions/2026-01-02-lending.md';
const RISKS = 'docs/risk/risk-register.md', REGISTER = 'docs/requirements/feature-register.md', THREATS = 'docs/risk/threat-model.md', TESTS = 'checks/shed.test.mjs', SPEC = 'docs/specs/lending.md';
const rowsOf = EXAMPLE.match(/^\| NF-.*$/gm).map((r) => r.slice(2, -2).split(' | '));
const [threats, nfrs] = [true, false].map((sec) => rowsOf.filter(([id]) => /^NF-SEC/.test(id) === sec));
const PROJECT = {
  [FILE]: EXAMPLE.slice(EXAMPLE.indexOf('Last answered:'), EXAMPLE.indexOf('## The rows it names')),
  [NFR]: `| ID | Was | Requirement | Measure | Allocated to | Verified by |\n|---|---|---|---|---|---|\n${nfrs.map(([id, text, measure, by]) => `| ${id} | P1 | ${text} | ${measure} | C1.App | ${by} |\n`).join('')}`,
  [THREATS]: `## Threats\n\n| # | Boundary | Threat | Control in place | Verified by | State |\n|---|---|---|---|---|---|\n${threats.map(([id, text, measure, by]) => `| ${id.slice(6)} | B1 | ${text} | ${measure} | ${by} | Holds |\n`).join('')}`,
  [REGISTER]: '| F | Title | Priority | Maturity |\n|---|---|---|---|\n| F001 | Old | High | M4 |\n| F002 | Lending | High | M2 |\n',
  [NORMS]: '| ID | Norm, version | Kind | Applies | Qualities |\n|---|---|---|---|---|\n| NORM-GDPR | Data | Law | Yes, 2026-01-01 | QM-21, QM-42 |\n| NORM-WCAG | Access | Standard | Yes, 2026-01-01 | QM-14, QM-15 |\n| NORM-EAA | Shops | Law | No: sells nothing | QM-14, QM-15 |\n| NORM-NIS2 | Networks | Law | To set | QM-6, QM-20 |\n',
  [HARMS]: '| ID | Must never happen | Proof today | Broken on purpose | What it does not show | Links |\n|---|---|---|---|---|---|\n| MN-S1 | A broken ladder is lent | `shed.test.mjs` | Noticed, B-01 | | |\n',
  [RISKS]: '| ID | Risk: cause, event, effect | AP | Accepted by | State |\n|---|---|---|---|---|\n| RSK-21 | Nobody timed a first loan | L | Review thread | Accepted |\n\n## Uncertainties that passed a gate\n\n| Risk | Passed | What we do not know | The observation that settles it | Settle before | Answer |\n|---|---|---|---|---|---|\n',
  [RECORD]: '# Lending\n\n## Qualities\n\n| Characteristic | Need, NF row or reason |\n|---|---|\n| Performance efficiency | QM-4 |\n',
  [SPEC]: '# Lending\n\n## Requirements\n\n| ID | Requirement | Kind | Derived from | Allocated to | Verified by | Fails if |\n|---|---|---|---|---|---|---|\n| F002-R1 | One loan per tool | F | F002-N1 | C1.App | Test | A second loan is stored |\n',
  'docs/verification/phase-gates.md': readFileSync(join(ROOT, 'docs/verification/phase-gates.md'), 'utf8').replace(/^Passed before these gates:.*$/m, 'Passed before these gates: F001 E'),
  'docs/standards/architecture.md': readFileSync(join(ROOT, 'docs/standards/architecture.md'), 'utf8'),
  [TESTS]: `${rowsOf.filter(([, , , by]) => by === 'Test').map(([id]) => `test('${id}: holds', () => {});`).join('\n')}\n`,
};
const TMP = [], TODAY = '2026-02-01', formErrors = (q, today = TODAY) => errorsOn(q, today);
test.after(() => TMP.forEach((d) => rmSync(d, { recursive: true, force: true })));

/** Reads the made-up project after the given changes: [file, old text, new text]. Each old text must be there. */
function project(...changes) {
  const root = mkdtempSync(join(tmpdir(), 'quality-')), files = { ...PROJECT };
  TMP.push(root);
  for (const [file, from, to] of changes) {
    assert.ok(files[file].includes(from), `${file} holds "${from}"`);
    files[file] = files[file].replace(from, () => to);
  }
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return Object.assign(readMap(root, 'Mira'), { root });
}
/** The project after these changes has exactly the errors that match, in any order, each with its file and line. */
function fails(changes, ...patterns) {
  const got = formErrors(project(...changes)), shown = got.join('\n') || 'no error';
  for (const re of patterns) assert.ok(got.some((x) => re.test(x)), `expected ${re}, got:\n${shown}`);
  assert.equal(got.length, patterns.length, `expected ${patterns.length} errors, got:\n${shown}`);
  for (const x of got) assert.match(x, /^docs\/\S+\.md:\d+ /);
}
const passes = (...changes) => assert.deepEqual(formErrors(project(...changes)), []);
const line = (id) => PROJECT[FILE].match(new RegExp(`^\\| ${id} \\|.*$`, 'm'))[0];
/** Gives a line other last cells: answer, cover or reason, event or point. */
const answer = (id, ...cells) => [FILE, line(id), `${line(id).split(' | ').slice(0, 3).join(' | ')} | ${cells.join(' | ')} |`];
const table = '|---|---|---|---|---|---|\n', uncertainty = (cells) => [RISKS, `Answer |\n${table}`, `Answer |\n${table}| ${cells} |\n`];
const at = (stage) => [REGISTER, 'Lending | High | M2', `Lending | High | ${stage}`];

test('NF-OPS41: this project\'s map keeps the form, and every row of the file is read', (t) => {
  const q = readMap(ROOT);
  assert.deepEqual(formErrors(q), []);
  assert.equal(allQuestions(q).length, readFileSync(join(ROOT, FILE), 'utf8').match(/^\| QM-/gm).length);
  for (const x of notes(q)) t.diagnostic(`report ${x}`);
});

test('NF-OPS41: the map has the 40 parts of the nine qualities, and four lines more', () => {
  assert.equal(LINES.length, 44);
  assert.deepEqual(QUALITIES.map((x) => LINES.filter(([t]) => t === x).length), [3, 3, 2, 8, 4, 6, 5, 4, 5]);
});

test('NF-OPS41: the example of the kit is in good form, and each answer has its state', () => {
  const q = project(), states = Object.groupBy(allQuestions(q), (x) => x.state);
  assert.deepEqual(formErrors(q), []);
  assert.equal(allQuestions(q).length, 44);
  assert.deepEqual(Object.keys(states).sort(), ['Needed, by a rule', 'Needed, no test', 'Needed, tested', 'Not needed', 'Open']);
  const by = (id) => allQuestions(q).find((x) => x.id === id).state;
  assert.equal(by('QM-2'), 'Needed, tested');
  assert.equal(by('QM-3'), 'Needed, no test', 'an inspection is no running test');
  assert.equal(by('QM-27'), 'Needed, by a rule', 'a reader checks a rule of the standards');
  const both = project(answer('QM-2', 'Needed', 'NF-FUN2, NF-FUN3, STD-A3', ''));
  assert.equal(allQuestions(both).find((x) => x.id === 'QM-2').state, 'Needed, no test', 'one row without a test is enough');
  const mixed = project(answer('QM-2', 'Needed', 'NF-FUN2, STD-A3', ''));
  assert.equal(allQuestions(mixed).find((x) => x.id === 'QM-2').state, 'Needed, by a rule', 'the part of the rule is not tested');
  assert.deepEqual(coverIds('F012-R3 and NF-SEC4, STD-A16, APP-1; not RSK-1'), ['F012-R3', 'NF-SEC4', 'STD-A16', 'APP-1']);
});

test('NF-OPS41: a missing, renamed or moved line is named', () => {
  fails([[FILE, `${line('QM-20')}\n`, '']], /QM-20 \(Recoverability\) is missing/);
  fails([[FILE, '| QM-20 | Recoverability |', '| QM-20 | Backup |']], /QM-20 is "Backup", but this number belongs to Recoverability/);
  fails([[FILE, `${line('QM-20')}\n`, ''], [FILE, line('QM-21'), `${line('QM-20')}\n${line('QM-21')}`]], /QM-20 does not stand under "Reliability"/);
  fails([[FILE, line('QM-20'), `${line('QM-20')}\n${line('QM-20')}`]], /QM-20 is given twice/);
  fails([[FILE, 'Last answered: 2026-01-10', '']], /"Last answered:" is missing/);
  fails([[FILE, 'Last answered: 2026-01-10', 'Last answered: never']], /says never/);
  const only = (kept) => { // every line not asked, but one
    const q = project([FILE, 'Last answered: 2026-01-10', 'Last answered: never']);
    for (const x of allQuestions(q)) if (x.answer !== 'Not asked yet' && x.id !== kept) Object.assign(x, { answer: 'Not asked yet', why: '', when: '', covers: [] });
    return formErrors(q);
  };
  assert.deepEqual(only(''), []);
  for (const id of ['QM-2', 'QM-6', 'QM-10']) assert.match(only(id).join(), /says never/, id);
  fails([[FILE, '### Beyond the model', '### Noise\n\n| ID | Quality | Answer |\n|---|---|---|\n| QM-501 | Quiet | Open |\n\n### Beyond the model']], /has other columns/);
  const own = (id) => [FILE, line('QM-44'), `${line('QM-44')}\n| ${id} | Quiet | Does it stay silent at night? | Not asked yet | | |`];
  passes(own('QM-500'));
  fails([own('QM-45')], /a line of the project starts at QM-500/);
  fails([[FILE, line('QM-44'), `${line('QM-44')}\n| QM-500 | | Silent? | Not asked yet | | |`]], /QM-500 has no name/);
});

test('NF-OPS41: a needed line names a row that exists and has a measure', () => {
  fails([answer('QM-2', 'Yes', 'NF-FUN1', '')], /has the answer "Yes", which is none of: Needed/);
  fails([answer('QM-2', 'Needed', '', '')], /names no requirement/);
  fails([answer('QM-2', 'Needed', 'It is always right', '')], /names no requirement/);
  fails([answer('QM-2', 'Needed', 'NF-FUN9', '')], /names NF-FUN9, which no document defines/);
  fails([answer('QM-2', 'Needed', 'STD-A999', '')], /names STD-A999, which no document defines/);
  fails([answer('QM-2', 'Needed', 'F002-R2', '')], /names F002-R2, which no document defines/);
  fails([[NFR, '| Two requests for one tool and one day, sent at the same moment, are both accepted |', '| |']], /names NF-FUN2, which has no measure/);
  fails([[THREATS, '| Another member gets the address |', '| |']], /names NF-SEC21, which has no measure/);
  passes(answer('QM-2', 'Needed', 'NF-FUN1', 'A second shed opens'));
  passes(answer('QM-2', 'Needed', '`NF-FUN1`, NF-FUN2 and STD-A3.', ''));
  for (const ids of ['STD-A1, STD-A16', 'STD-A16, STD-A1', 'STD-A1, STD-A1']) passes(answer('QM-2', 'Needed', ids, ''));
  fails([answer('QM-2', 'Needed', 'Not covered by NF-FUN1 yet', '')], /says more than IDs in the cell of its cover/);
  fails([[NFR, 'Two requests for one tool and one day, sent at the same moment, are both accepted', 'TBD']], /names NF-FUN2, which has no measure/);
  for (const state of ['Open until the check is there', 'Not applicable until the app calls a model']) fails([[THREATS, 'Test | Holds', `Test | ${state}`]], /names NF-SEC21, whose state is "/);
  const wish = answer('QM-2', 'Needed', 'F002-R1', '');
  passes(wish);
  fails([wish, [SPEC, '| One loan per tool |', '| Withdrawn 2026-01-03: one loan per tool |']], /names F002-R1, which no document defines/);
  fails([wish, [SPEC, 'A second loan is stored', '']], /names F002-R1, which has no measure/);
});

test('NF-OPS41: a line that is not needed gives its reason and its event; one not asked is empty', () => {
  fails([answer('QM-6', 'Not needed', '', 'A second neighbourhood joins')], /gives no reason/);
  fails([answer('QM-6', 'Not needed', 'no', 'A second neighbourhood joins')], /gives no reason/);
  for (const event of ['', '-', 'Never', 'n/a', 'None', 'TBD', 'Not applicable', 'No event']) fails([answer('QM-6', 'Not needed', 'Only ten people come', event)], /names no event/);
  passes(answer('QM-6', 'Not asked yet', '', ''));
  fails([answer('QM-6', 'Not asked yet', 'Ten people', '')], /somebody did look/);
  fails([answer('QM-6', 'Not asked yet', '', 'Live')], /somebody did look/);
});

test('NF-OPS41: a line not asked yet fails when the first feature is at M3, and older features do not count', () => {
  passes(answer('QM-6', 'Not asked yet', '', ''), at('M2'));
  fails([answer('QM-6', 'Not asked yet', '', ''), at('M3')], /QM-6 is not asked yet, but a feature is specified already/);
  passes(at('M3'));
});

test('NF-OPS41: an open line says what is undecided, and is settled before its point or accepted as a risk', () => {
  fails([answer('QM-10', 'Open', '', 'Live')], /does not say what is undecided/);
  for (const when of ['', 'Later', '2026-05-01', 'toString']) fails([answer('QM-10', 'Open', 'Nobody has said how long', when)], /which is none of: Build, Live/);
  const build = answer('QM-10', 'Open', 'Nobody has said how long', 'Build'), known = answer('QM-10', 'Open', 'Nobody has said how long: RSK-21', 'Build');
  passes(build, at('M2'));
  fails([build, at('M3')], /QM-10 is still open, but a feature has reached "Build"/);
  fails([known, at('M3')], /QM-10 is still open/);
  const row = (due, reply = '') => uncertainty(`RSK-21 | QM-10 | How long a first loan takes | Three new members, timed | ${due} | ${reply}`);
  passes(known, at('M3'), row('Live'));
  passes(known, at('M3'), row('2026-05-01'));
  const text = answer('QM-10', 'Open', 'Nobody has said how long', 'Live');
  passes(text, at('M3'));
  fails([text, at('M4')], /QM-10 is still open, but a feature has reached "Live"/, /QM-20 is still open/);
  fails([build, at('M3'), row('Live')], /QM-10 is still open/, /RSK-21 has no answer, but no open line QM-10 .* names it/);
  fails([known, at('M3'), row('Build')], /the uncertainty RSK-21 is still open, but a feature has reached "Build"/);
  fails([known, at('M3'), row('Live', '2026-02-01: four minutes')], /QM-10 is still open/);
  passes(row('Live', '2026-02-01: four minutes'));
  fails([known, at('M3'), row('2026-01-31')], /was to be settled before 2026-01-31/);
  passes(known, at('M3'), row('2026-02-01'));
  passes(at('M3'), row('2026-01-31', '2026-01-30: four minutes'));
  fails([known, answer('QM-20', 'Open', 'Nobody has said how much: RSK-21', 'Live'), row('2026-05-01'), uncertainty('RSK-21 | QM-20 | How much | A restore, timed | 2026-05-01 | ')], /carries more than one line/, /carries more than one line/);
  passes(known, at('M3'), row('Live'), uncertainty('RSK-21 | QM-20 | How much | A restore, timed | 2026-01-31 | 2026-01-30: one day'));
  assert.doesNotThrow(() => formErrors(project(known, uncertainty('RSK-21 (see below | QM-10 | How long | Three members | Live | '))));
  passes(uncertainty('RSK-21 | F002 B3 | How long a first loan takes | Three new members, timed | Live | '));
  fails([answer('QM-10', 'Not needed', 'Members learn from a neighbour', 'A second shed opens'), row('Live')], /no open line QM-10/);
});

test('NF-OPS41: once a feature is live, only the owner accepts an open line', () => {
  const live = [answer('QM-20', 'Not needed', 'Loans can be asked again', 'A second shed opens'), answer('QM-10', 'Open', 'Nobody has said how long: RSK-21', 'Live'), uncertainty('RSK-21 | QM-10 | How long a first loan takes | Three members, timed | 2026-05-01 | ')];
  const by = (who) => [RISKS, '| Review thread |', `| ${who} |`];
  passes(...live, at('M3'));
  fails([...live, at('M4')], /RSK-21 is open although a feature has reached "Live", so only the owner can accept it/);
  fails([...live, at('M4'), by('Review thread, as Mira was away')], /only the owner can accept it/);
  passes(...live, at('M4'), by('Mira, 2026-01-30'));
  const { root } = project(...live, at('M4'), by('Mira, 2026-01-30')), configured = (owner) => formErrors(readMap(root, '', { ...CONFIG, app: { ...CONFIG.app, owner } }));
  assert.deepEqual(configured('Mira'), [], '`npm run trace` names no owner, so the configuration does');
  assert.match(configured('Noor').join(), /only the owner can accept it/);
});

test('NF-OPS41: the check of the phase gates takes a line of the map as an uncertainty, with a point of its own', () => {
  const gate = (due, passed = 'QM-10') => gateErrors(readGates(project(uncertainty(`RSK-21 | ${passed} | How long a first loan takes | Three members, timed | ${due} | `)).root, 'Mira')).filter((x) => /RSK-21/.test(x));
  for (const due of ['Build', 'Live', '2026-05-01']) assert.deepEqual(gate(due), []);
  for (const due of ['Gate B', 'Gate C', 'Gate D', 'Later', '2026-02-31']) assert.match(gate(due).join(), /RSK-21/, due);
  assert.match(gate('Live', 'QM-0').join(), /under "Passed"/);
  assert.match(gate('Live', 'the needs').join(), /under "Passed"/);
});

test('NF-OPS41: an answer that a norm or a harm contradicts fails', () => {
  const no = (id) => answer(id, 'Not needed', 'We see no use for it', 'A second shed opens');
  const safety = [36, 37, 38, 39, 40].map((n) => no(`QM-${n}`));
  fails(safety, /QM-36 to QM-40 all say "Not needed", but MN-S1 is a harm to a person/);
  passes(...safety.slice(0, 4), answer('QM-40', 'Needed', 'NF-SAFE1', ''));
  passes(...safety, [HARMS, '`shed.test.mjs`', 'Dropped 2026-01-01, no ladders']);
  passes(...safety, [HARMS, 'MN-S1', 'MN-M1']);
  fails([no('QM-14')], /QM-14 says "Not needed", but NORM-WCAG applies/);
  fails([no('QM-14'), [NORMS, 'Access | Standard | Yes', 'Access | Standard | No'], [NORMS, 'No: sells nothing', 'Yes, 2026-01-01']], /but NORM-EAA applies/);
  fails([no('QM-15')], /QM-15 says "Not needed", but NORM-WCAG applies/);
  fails([no('QM-21')], /QM-21 says "Not needed", but NORM-GDPR applies/);
  fails([no('QM-42')], /QM-42 says "Not needed", but NORM-GDPR applies/);
  passes(no('QM-14'), no('QM-15'), no('QM-21'), no('QM-42'), [NORMS, 'Data | Law | Yes', 'Data | Law | No'], [NORMS, 'Access | Standard | Yes', 'Access | Standard | No']);
});

test('NF-OPS41: a decision record names only lines that exist', () => {
  fails([[RECORD, 'QM-4', 'QM-77']], /2026-01-02-lending\.md:1 the table "Qualities" names QM-77/);
});

test('NF-OPS41: the notes list open lines with their dates and lines without a test; they fail nothing', () => {
  const change = [answer('QM-10', 'Open', 'Nobody has said: RSK-21', 'Live'), uncertainty('RSK-21 | QM-10 | How long | Three members | 2026-05-01 | '), answer('QM-6', 'Not asked yet', '', '')];
  const q = project(...change), said = notes(q).join('\n');
  assert.deepEqual(formErrors(q), []);
  assert.match(said, /QM-10 Learnability is open, settle before 2026-05-01/);
  assert.match(said, /QM-3 Functional appropriateness is needed, and no running test shows all of it: NF-FUN3/);
  assert.match(said, /1 of 44 lines are not asked yet/);
});

test('NF-OPS41: a line that breaks the form stops the page and `npm run trace`', () => {
  const root = mkdtempSync(join(tmpdir(), 'quality-kit-')), out = join(root, 'page.html');
  TMP.push(root);
  const skip = /(^|[/\\])(node_modules|\.git|dist)$/;
  cpSync(ROOT, join(root, 'kit'), { recursive: true, filter: (x) => !skip.test(x) });
  const run = (script, ...args) => spawnSync(process.execPath, [join(root, 'kit/scripts', script), ...args], { encoding: 'utf8' });
  assert.equal(run('quality.mjs', '--out', out).status, 0);
  assert.ok(existsSync(out));
  assert.equal(run('trace.mjs').status, 0);
  rmSync(out);
  const file = join(root, 'kit', FILE);
  writeFileSync(file, readFileSync(file, 'utf8').replace(/^(\| QM-1 \|.*?\|.*?\|).*$/m, '$1 Yes | | |'));
  assert.equal(run('quality.mjs', '--out', out).status, 1);
  assert.ok(!existsSync(out), 'no page is written');
  const trace = run('trace.mjs');
  assert.equal(trace.status, 1);
  assert.match(trace.stderr, /FORM docs\/requirements\/quality-map\.md:\d+ QM-1 has the answer "Yes"/);
});

/* ---------- the page ---------- */
const FACTS = { app: 'Tool shed', repo: 'https://github.com/o/r', commit: 'a'.repeat(40), commitDate: '2026-01-10T00:00:00Z', changed: false };

test('NF-OPS41: the page is one file, asks no other address, and no text of the project can end its script', () => {
  const evil = "</script><script>alert(1)</script> $& $' <!--PART:script-->";
  const html = page({ ...FACTS, app: evil }, project());
  assert.equal(JSON.parse(html.match(/id="data">([\s\S]*?)<\/script>/)[1]).app, evil);
  assert.equal(html.match(/<script/g).length, 2, 'the data and the code, nothing else');
  assert.doesNotMatch(html, /<!--PART:|<link|@import|<script[^>]*\ssrc=/);
  assert.match(html, /connect-src 'none'/);
  assert.doesNotThrow(() => new Script(html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'))));
});

/** Runs the page's code on a stand-in for the browser's document. */
function open(q, facts = FACTS) {
  const parts = new Map(), on = {};
  const element = () => ({ textContent: '', innerHTML: '', value: '', dataset: {}, setAttribute() {}, scrollIntoView() {}, select() {}, insertAdjacentHTML() {} });
  const find = (s) => parts.get(s) ?? parts.set(s, element()).get(s), html = page(facts, q);
  find('#data').textContent = html.match(/id="data">([\s\S]*?)<\/script>/)[1];
  const document = { querySelector: find, querySelectorAll: () => [], addEventListener: (name, f) => (on[name] = f) };
  const code = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
  runInContext(code, createContext({ document, window: {}, localStorage: { getItem: () => null, setItem() {} }, URL }));
  return { find, press: (dataset) => on.click({ target: { closest: () => ({ dataset, id: '' }) } }), all: () => [...parts.values()].map((x) => x.innerHTML).join('\n') };
}

test('NF-OPS41: the page holds every line in the chart and in the list, with its answer in words', () => {
  const q = project(), { find } = open(q), chart = find('#map').innerHTML, list = find('#list').innerHTML;
  for (const x of allQuestions(q)) {
    assert.match(chart, new RegExp(`data-go="${x.id}">[^<]+<small>${x.state}</small>`), x.id);
    assert.ok(list.includes(`id="${x.id}"`), x.id);
  }
  const count = (state) => allQuestions(q).filter((x) => x.state === state).length;
  assert.equal(find('#title').textContent, `${count('Open')} qualities without an answer, of 44`);
  const [tested, ruled, bare] = ['tested', 'by a rule', 'no test'].map((x) => count(`Needed, ${x}`));
  assert.ok(find('#lead').textContent.startsWith(`${tested + ruled + bare} needed: ${tested} shown by tests, ${ruled} held by a rule, ${bare} without a test. ${count('Not needed')} not needed`));
  assert.match(open(project(answer('QM-10', 'Not asked yet', '', ''))).find('#title').textContent, /^2 qualities without/);
  assert.match(open(readMap(ROOT)).find('#title').textContent, /Nobody has looked yet/);
});

test('NF-OPS41: a line shows the requirement behind it, its measure, and who shows it', () => {
  const list = open(project()).find('#list').innerHTML, part = (id) => list.slice(list.indexOf(`id="${id}"`), list.indexOf(`id="QM-${Number(id.slice(3)) + 1}"`));
  assert.match(part('QM-2'), /One tool is never promised to two people[\s\S]*are both accepted[\s\S]*A test that runs/);
  assert.match(part('QM-3'), /Inspection: count the steps/);
  assert.match(part('QM-6'), /Why not[\s\S]*30 households[\s\S]*Look again when[\s\S]*A second neighbourhood/);
  assert.match(part('QM-10'), /Undecided[\s\S]*Settle before[\s\S]*Live/);
});

test('NF-OPS41: every text of the project is escaped on the page', () => {
  const evil = `"'<evil>`, keep = ['answer', 'state', 'line', 'cells', 'rule'];
  const plant = (x) => (typeof x === 'string' ? x + evil : Array.isArray(x) ? x.map(plant) : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, keep.includes(k) || v === undefined ? v : plant(v)])));
  const q = project(), covers = new Map([...q.covers].map(([id, c]) => [id + evil, { ...plant(c) }]));
  const norms = new Map([...q.norms].map(([id, n]) => [id, { ...n, id: id + evil, title: n.title + evil, kind: n.kind + evil }]));
  const html = open({ answered: q.answered + evil, topics: plant(q.topics), covers, tested: new Set(), norms }, { ...FACTS, commit: evil, commitDate: evil }).all();
  assert.ok(html.split('&#60;evil').length > 200, 'the planted text is on the page');
  assert.doesNotMatch(html, /<evil|'&#60;evil|"(?:'|&#39;)&#60;evil/, 'no bracket and no quote mark of a text is left as it is');
});

test('NF-OPS46: the page of the qualities names the laws and norms first, and says that they are requirements', () => {
  const { find } = open(project()), must = find('#must').innerHTML, chart = find('#map').innerHTML;
  assert.match(must, /These are requirements, not a quality\./);
  assert.match(must, /<li><b>GDPR<\/b> Data<small>Law\. Asks for: Confidentiality, Privacy<\/small><\/li>/);
  assert.doesNotMatch(must, /<li><b>(EAA|NIS2)/, 'one that does not apply, or is not decided, is not in the list');
  assert.match(must, /<b>Not decided yet \(1\):<\/b> NIS2\./);
  assert.match(chart, /data-go="QM-21">Confidentiality<small>[^<]+<\/small><small>Required by GDPR<\/small>/);
  assert.match(chart, /data-go="QM-14">Inclusivity<small>[^<]+<\/small><small>Required by WCAG<\/small>/);
  assert.match(chart, /data-go="QM-6">Capacity<small>[^<]+<\/small><\/button>/, 'nothing is required by a norm that nobody decided');
  assert.match(open(readMap(ROOT)).find('#must').innerHTML, /None is marked as applying so far[\s\S]*Not decided yet \(10\)/);
});

test('NF-OPS46: beside the other page each norm is a link to its line; alone, the page has no dead link', () => {
  const beside = open(project(), { ...FACTS, home: 'index.html' }), list = beside.find('#list').innerHTML;
  assert.match(beside.find('#must').innerHTML, /<a href="norms\.html#NORM-GDPR">GDPR<\/a>[\s\S]*<a href="norms\.html">/);
  assert.match(list, /<dt>Required by<\/dt><dd><a href="norms\.html#NORM-WCAG">WCAG<\/a>/);
  assert.match(list, /<dt>Required too, if it applies<\/dt><dd><a href="norms\.html#NORM-NIS2">NIS2<\/a>/);
  assert.doesNotMatch(open(project()).all(), /norms\.html/);
});
