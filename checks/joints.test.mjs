// The joints between two parts (integration.md, NF-OPS45). The first tests read this repository; the others read a small
// made-up project in a temporary folder and change one thing at a time, so they hold whatever this project says.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { ROOT } from './config.mjs';
import { COLUMNS as WALK_COLUMNS, WORDS } from './failure-walk.mjs';
import { COLUMNS, FILE, JOINED, formErrors, importsLeft, joined, readJoints, unnamed, wordsOf } from './joints.mjs';
import { GATE_COLUMNS } from './phase-gates.mjs';
import { g4 } from './trace/gates.mjs';
import { report } from '../scripts/joints.mjs';

const GATES = 'docs/verification/phase-gates.md', FEATURES = 'docs/requirements/feature-register.md', RECORD = 'docs/decisions/2026-01-02-cakes.md', SPEC = 'docs/specs/cakes.md';
const PARTS = 'docs/architecture/components.md', CALLS = 'docs/architecture/diagrams/DG-12-process.md', TESTS = 'checks/cakes.test.mjs';
const head = (columns) => `| ${columns.join(' | ')} |\n|${columns.map(() => '---').join('|')}|\n`;
const real = (path) => readFileSync(join(ROOT, path), 'utf8');
const EXAMPLE = real(FILE).match(/^\| F012-J\d .*$/gm), [PAY, STORE, RULE] = EXAMPLE;
const E = '| F012 E | 2026-01-25 | Review thread, model Y | F012-J1 to J3 | none | none | none | none |';
const WALK = `| F012-S1 d1.insert orders | wrong | x | y | z | 4 | 5 | 6 | L | none | none |`;
// The labels are put together here, so that the trace of this repository does not read them as its own.
const label = (text, how = 'test') => `${how}('F012-${text}: x', () => {});\n`;
const LABELS = [...[JOINED, ...WORDS].map((w) => label(`J1 ${w}`)), label('J2 F012-R1 joined, none'), label('J2 twice'), label('J2 wrong, too many'), label('J3 joined, none, wrong')];
const PROJECT = {
  [GATES]: real(GATES).replace(/^Passed before these gates:.*$/m, 'Passed before these gates: F001 E, F002 D'),
  [FEATURES]: `${head(['F', 'Title', 'Priority', 'Maturity'])}| F001 | Old | High | M4 |\n| F002 | Older | High | M3 |\n| F012 | Cakes | High | M4 |\n`,
  [RECORD]: `# Cakes\n\n## Aim\n\n- Size: normal, because x\n\n## Needs\n\n${head(['ID', 'Need'])}| F012-N1 | A buyer pays once |\n`,
  [SPEC]: `# Cakes\n\n${head(['ID', 'Requirement', 'Kind', 'Derived from', 'Allocated to', 'Verified by', 'Fails if'])}| F012-R1 | Duty | F | F012-N1 | C2.Worker, C3.src/order.js | Test | It is not |\n
### Gates\n\n${head(GATE_COLUMNS)}| F012 D | 2026-01-10 | Review thread, model Y | F012-S1 | none | none | none | none |\n${E}\n
### F012-S1: a buyer orders\n\n\`\`\`mermaid\nsequenceDiagram\n  participant A as C1.Access\n  participant W as C2.Worker\n  participant D as C2.D1\n  participant P as C1.Payments\n  A->>W: access.login\n  W->>W: d1.update a note to itself\n  W->>P: fetch.post /charges with the number\n  P-->>W: fetch.post the answer\n  W->>D: d1.insert orders\n  W->>D: d1.insert lines\n\`\`\`\n
### Joints\n\n${head(COLUMNS)}${EXAMPLE.join('\n')}\n
### Failure walk\n\n${head(WALK_COLUMNS)}${WALK}\n`,
  [PARTS]: `${head(['ID', 'Duty', 'Anchor'])}${['C1.Access', 'C1.Payments', 'C2.Worker', 'C2.D1'].map((x) => `| ${x} | x | none |\n`).join('')}\n${head(['ID', 'Container', 'Duty', 'Anchor'])}${['order', 'price', 'time'].map((x) => `| C3.src/${x}.js | C2.Worker | x | file:src/${x}.js |\n`).join('')}`,
  [CALLS]: `${head(['Unit', 'Container'])}| requests | C2.Worker |\n\n${head(['No.', 'From, to'])}| K-2 | x |\n| K-3 | x |\n`,
  [TESTS]: LABELS.join(''),
  'src/order.js': "import { sum } from './price.js';\nimport x from 'outside';\n", 'src/price.js': '', 'src/time.js': '',
};
const TMP = [];
test.after(() => TMP.forEach((d) => rmSync(d, { recursive: true, force: true })));

/** Reads the made-up project after the given changes: [file, old text, new text]. Each old text must be there. */
function project(...changes) {
  const root = mkdtempSync(join(tmpdir(), 'joints-')), files = { ...PROJECT };
  TMP.push(root);
  for (const [file, from, to] of changes) {
    assert.ok(files[file].includes(from), `${file} holds "${from}"`);
    files[file] = files[file].replace(from, () => to);
  }
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return readJoints(root, 'Dana');
}
/** The project after these changes has exactly the errors that match, in any order, each with its file and line. */
function fails(changes, ...patterns) {
  const got = formErrors(project(...changes)), shown = got.join('\n') || 'no error';
  for (const re of patterns) assert.ok(got.some((x) => re.test(x)), `expected ${re}, got:\n${shown}`);
  assert.equal(got.length, patterns.length, `expected ${patterns.length} errors, got:\n${shown}`);
  for (const x of got) assert.match(x, /^\S+\.m(d|js):\d+ /);
}
const passes = (...changes) => assert.deepEqual(formErrors(project(...changes)), []);
const change = (row, from, to) => { assert.ok(row.includes(from), from); return [SPEC, row, row.replace(from, () => to)]; };
const without = (text) => [TESTS, label(text), ''];
const M3 = [FEATURES, 'Cakes | High | M4', 'Cakes | High | M3'], M2 = [FEATURES, 'Cakes | High | M4', 'Cakes | High | M2'];
const noE = [SPEC, `${E}\n`, ''], noD = [SPEC, '| F012 D |', '| F099 D |'];

test('NF-OPS45: this project\'s joints hold; what is open is reported', (t) => {
  const q = readJoints(ROOT);
  assert.deepEqual(formErrors(q), []);
  for (const x of report(q)) t.diagnostic(x);
});

test('NF-OPS45: the method, the template and the program use the same columns and words, and the example holds', () => {
  for (const p of [FILE, 'docs/templates/spec.md']) assert.ok(real(p).includes(head(COLUMNS)), p);
  assert.deepEqual([...real(FILE).matchAll(/^\| (joined|none|twice|late|wrong|too many) \|/gm)].map((m) => m[1]), [JOINED, ...WORDS]);
  assert.equal(EXAMPLE.length, 3);
  passes();
  const left = real('docs/templates/spec.md').match(/^\| F0xx-J1 .*$/m)[0];
  assert.match(project([SPEC, RULE, `${RULE}\n${left}`]).model.errors.join(), /"F0xx-J1" is not a joint ID .* delete the rows of the template/);
  assert.match(project([SPEC, RULE, `${RULE}\n${RULE}`]).model.errors.join(), /F012-J3 is given twice/);
});

test('NF-OPS45: the words of a label stand between the IDs and the colon', () => {
  const of = (text) => wordsOf(`F012-${text}`, text.match(/(F012-)?[JR]\d/g));
  assert.deepEqual(of('J1 joined, too many: 3 at once, late'), ['joined', 'too many']);
  assert.deepEqual(of('J1 F012-R2 none late: x'), ['none', 'late']);
  assert.deepEqual(of('J1: joined: x'), []);
  fails([[TESTS, label('J1 twice'), label('J1 twice') + label('J1')]], /names a joint and no word; between the IDs/);
  fails([[TESTS, label('J1 twice'), label('J1 twice') + label('J1 F012-J2 twice')]], /names more than one joint/); // issue 62, row 4
  fails([[TESTS, label('J1 twice'), label('J1 twice') + label('J1 twise, early')]], /names a joint and "twise early"/);
});

test('NF-OPS45: from M3 on, each message between two parts has its joint', () => {
  const GONE = change(STORE, 'F012-S1 d1.insert', 'F012-S1 d1.insert orders');
  fails([GONE], /no joint of F012 names the message "F012-S1 d1.insert lines" from C2.Worker to C2.D1/);
  fails([GONE, M3, noE, noD], /no joint of F012 names/);
  fails([GONE, M2, noE], /no joint of F012 names/); // gate D is passed already
  passes(GONE, M2, noE, noD);
  assert.deepEqual(unnamed(project(GONE), 'F012').map((x) => x.text), ['d1.insert lines']);
  // A feature designed before gate D has no joints at M3. At M4 it needs them, unless it passed gate E before too.
  const OLD = (gate) => [GATES, 'F002 D', `F002 D, F012 ${gate}`];
  passes(GONE, M3, noE, noD, OLD('D'));
  fails([GONE, noE, noD, OLD('D')], /no joint of F012 names/);
  passes(GONE, noE, noD, OLD('E'));
  const DROPPED = [FEATURES, 'Cakes | High | M4', 'Cakes | Dropped 2026-02-01 | M4'];
  passes(GONE, DROPPED);
  assert.deepEqual([joined(project()), joined(project(DROPPED))], [['F012'], []]);
  // A read is a joint too, and a key that nobody knows; the steps of our own work are none.
  for (const key of ['d1.select', 'queue.send']) fails([[SPEC, 'A->>W: access.login', `W->>D: ${key} prices`]], new RegExp(`names the message "F012-S1 ${key} prices"`));
  for (const key of ['git.push', 'builds.status', 'http.200']) passes([SPEC, 'A->>W: access.login', `A->>W: ${key} x`]);
});

test('NF-OPS45: a joint names two parts, a call and messages that exist', () => {
  fails([change(RULE, 'C3.src/order.js, C3.src/price.js', 'C3.src/order.js')], /J3 names not exactly two parts/);
  fails([change(RULE, 'C3.src/price.js', 'C3.src/cake.js')], /names C3.src\/cake.js, which is not in the component catalogue/, /in different containers/);
  fails([change(RULE, 'C3.src/price.js', 'C2.D1')], /says "inside", but its two parts are in different containers/);
  for (const bad of ['K-9', '', 'requests', 'inside the app']) fails([change(PAY, 'K-3', bad)], /under "Call", which is neither "inside" nor a call of Table K/);
  fails([change(STORE, 'F012-S1 d1.insert', '-')], /J2 names no message/, /"F012-S1 d1.insert orders"/, /"F012-S1 d1.insert lines"/);
  fails([change(STORE, 'F012-S1 d1.insert', 'F012-S1 d1.insert; F012-S1 d1.delete')], /names "F012-S1 d1.delete", but no message of this feature starts so/);
  fails([change(STORE, 'F012-S1 d1.insert', 'F012-S1 d1.insert; F012-S1 fetch.post')], /names "F012-S1 fetch.post", which goes from C2.Worker to C1.Payments/);
  fails([change(STORE, 'F012-S1 d1.insert', 'F012-S1 d1.insert; F012-S9 d1.insert')], /names "F012-S9 d1.insert", but no message/);
  const other = PROJECT[SPEC].match(/### F012-S1[^]*?```\n(?=\n### Joints)/)[0].replace('F012-S1', 'F013-S1');
  fails([[SPEC, other.replace('F013', 'F012'), `${other.replace('F013', 'F012')}\n${other}`], change(STORE, 'F012-S1 d1.insert', 'F012-S1 d1.insert; F013-S1 d1.insert')], /names "F013-S1 d1.insert", but no message of this feature/);
  fails([change(PAY, 'C2.Worker, C1.Payments', 'C2.D1, C1.Payments')], /which goes from C2.Worker to C1.Payments/, /no joint of F012 names/);
  // The caller stands first, and a module stands for its container.
  fails([change(PAY, 'C2.Worker, C1.Payments', 'C1.Payments, C2.Worker')], /which goes from C2.Worker to C1.Payments/, /no joint of F012 names/);
  passes(change(PAY, 'C2.Worker, C1.Payments', 'C3.src/order.js, C1.Payments'));
  passes([SPEC, 'participant W as C2.Worker', 'participant W as C3.src/order.js']);
  fails([[SPEC, 'At most |', 'Limit |']], /the table "Joints" has other columns/);
  fails([[SPEC, 'At most |', 'Limit |'], [SPEC, '### Joints', '### Connections']], /the table "Joints" has other columns/);
  fails([[SPEC, RULE, `${RULE}\n| F012-J4 | x |`]], /J4 has 2 cells, not 9/, /gate E needs a running test of F012-J4/);
});

test('NF-OPS45: each answer is given, and a word is left out only with a reason', () => {
  const cells = PAY.split(' | ');
  for (const [i, name] of [[4, 'What passes'], [5, 'At most'], [6, '"Nothing" means'], [8, 'Left out']]) for (const empty of ['-', '<to fill>', 'TBD']) {
    const row = cells.map((x, n) => (n === i ? `${empty}${i === 8 ? ' |' : ''}` : x)).join(' | ');
    fails([[SPEC, PAY, row]], new RegExp(`J1 has nothing under "${name}"`));
  }
  const left = (text) => change(RULE, 'twice, late, too many: it only calculates', text);
  for (const w of ['none', 'joined']) fails([left(`twice, late, too many, ${w}: x`)], new RegExp(`leaves out "${w}"; every joint needs that test`));
  fails([left('twice, late, too many, early: x')], /leaves out "early", which is none of twice, late, wrong, too many/);
  for (const why of ['', ': ', ': <reason>']) fails([left(`twice${why}; late, too many: x`)], /leaves out "twice" and gives no reason/);
  passes(left('Twice, late, Too many: it only calculates'));
  // What the failure walk describes is tried. "Cannot" in the walk leaves the word free.
  fails([change(STORE, 'late: the two', 'late, wrong: the two')], /J2 leaves out "wrong", but the failure walk says how it happens \(line \d+\)/);
  passes(change(STORE, 'late: the two', 'late, wrong: the two'), [SPEC, WALK, WALK.replace('| x |', '| Cannot: x |')]);
});

test('NF-OPS45: a joint holds only with a running test for each word', () => {
  for (const w of [JOINED, ...WORDS]) fails([without(`J1 ${w}`)], new RegExp(`F012-J3 was added before F012-J1 holds: no test tries F012-J1 ${w}$`));
  fails([without('J3 joined, none, wrong')], /gate E needs a running test of F012-J3 for: joined, none, wrong$/);
  fails([[TESTS, label('J1 twice'), label('J1 twice', 'test.skip')]], /no test tries F012-J1 twice/);
  passes([TESTS, label('J1 twice'), label('J1 twice', 'it')]);
  fails([change(RULE, 'twice, late, too many', 'twice, late')], /running test of F012-J3 for: too many$/);
});

test('NF-OPS45: the next joint waits until the one above it holds', () => {
  const only = (n) => [TESTS, LABELS.slice(n).join(''), ''];
  passes(M3, noE, only(0));   // nothing joined yet
  passes(M3, noE, only(6));                                  // the first one holds
  passes(M3, noE, only(3));                                  // the first one is under way
  fails([M3, noE, without('J1 late')], /^docs\/specs\/cakes\.md:\d+ F012-J3 was added before F012-J1 holds: no test tries F012-J1 late$/);
  fails([M3, noE, without('J1 late'), without('J2 twice')], /J1 late$/, /J2 twice$/);
  // The order is that of the rows, not of the numbers.
  passes(M3, noE, only(6), [SPEC, `${PAY}\n${STORE}\n${RULE}`, `${PAY}\n${RULE}\n${STORE}`]);
  fails([M3, noE, only(6), [SPEC, `${PAY}\n${STORE}\n${RULE}`, `${RULE}\n${PAY}\n${STORE}`]], /F012-J1 was added before F012-J3 holds/);
});

test('NF-OPS45: gate E needs every word of the joints it read, and a comparison of each stand-in', () => {
  const last = without('J3 joined, none, wrong');
  fails([M3, last], /gate E needs a running test of F012-J3/);
  passes(M3, last, [SPEC, 'F012-J1 to J3', 'F012-J1 to J2']);
  fails([noE, last], /gate E needs a running test of F012-J3/);
  const never = change(PAY, ', compared 2026-01-20', '');
  fails([never], /the stand-in of F012-J1 was not compared with the real part/);
  passes(never, M3, noE);
  // Only an accepted E5 lets it through, and only the joint that names the same risk (issue 62, rows 1 to 3).
  const row = (risk, not = 'none') => [SPEC, E, E.replace('none | none | none | none |', `none | none | ${risk} | ${not} |`)];
  passes(change(PAY, 'compared 2026-01-20', 'RSK-21'), row('E5: RSK-21'));
  for (const bad of [row('E5: RSK-22'), row('E1: RSK-21'), row('none', 'E5: RSK-21')]) fails([change(PAY, 'compared 2026-01-20', 'RSK-21'), bad], /was not compared/);
  fails([never, row('E5: RSK-21')], /was not compared/);
  fails([change(PAY, 'compared 2026-01-20', 'compared 2026-02-30')], /without a date of the form/);
  fails([change(PAY, 'compared 2026-01-20', 'compared soon')], /without a date of the form/, /was not compared/);
  fails([change(PAY, 'compared 2026-01-20', 'compared 2999-01-20')], /a day that has not come yet/);
  // No cell of the row lets a missing word through: "Left out" gives the reason, per joint and word.
  for (const cells of [row('E3: RSK-21'), row('none', 'E3: it only reads')]) fails([cells, without('J1 late')], /no test tries F012-J1 late/);
});

test('NF-OPS45: a label may name a joint that a specification defines, and no other', () => {
  const g4errors = (q) => g4(q.model).filter((x) => /label names/.test(x.text ?? x.message ?? JSON.stringify(x)));
  assert.deepEqual(g4errors(project()), []);
  assert.match(JSON.stringify(g4errors(project([TESTS, label('J1 twice'), label('J1 twice') + label('J9 twice')]))), /label names F012-J9, which no document defines/);
});

test('NF-OPS45: in a small feature, a joint inside the app needs one test', () => {
  const small = [RECORD, 'Size: normal', 'Size: small'];
  passes(small, [TESTS, label('J3 joined, none, wrong'), label('J3 joined')], without('J2 twice'));
  fails([small, without('J1 twice')], /no test tries F012-J1 twice/);
  fails([small, [TESTS, label('J3 joined, none, wrong'), '']], /J3 for: joined$/);
});

test('NF-OPS45: the report names the order, the worst failure and what a reader looks at', () => {
  const text = report(project(without('J2 twice'), noE, change(RULE, 'C3.src/price.js', 'C3.src/time.js'))).join('\n');
  assert.match(text, /^F012: 3 joints, 2 hold\n {2}1\. F012-J1 C2\.Worker -> C1\.Payments \(K-3\): every word has a test; stand-in: A mock/);
  assert.match(text, /2\. F012-J2 .*: no test yet for twice; worst failure L, severity 4; stand-in: none$/m);
  assert.match(text, /for the reader: is C3\.src\/order\.js -> C3\.src\/price\.js a joint\?/);
  const imports = (...changes) => importsLeft(project(change(RULE, 'C3.src/price.js', 'C3.src/time.js'), ...changes), 'F012');
  assert.deepEqual([importsLeft(project(), 'F012'), imports()], [[], ['C3.src/order.js -> C3.src/price.js']]);
  assert.deepEqual(imports([SPEC, 'F012-R1 | Duty', 'F012-R1 | Withdrawn 2026-01-05: duty']), []);
  assert.deepEqual(imports([SPEC, 'C2.Worker, C3.src/order.js | Test', 'C2.Worker | Test']), []);
  assert.doesNotMatch(report(project([SPEC, WALK, WALK.replace('| x |', '| Cannot: x |')])).join('\n'), /worst failure/);
  assert.match(report(project(change(PAY, ', compared 2026-01-20', ''))).join('\n'), /stand-in: A mock of the provider, not compared yet/);
  assert.deepEqual(report(project(), 'F099'), ['No joint to look at.']);
});

test('NF-OPS45: the two commands stop at an error, and say how they are used', () => {
  const root = mkdtempSync(join(tmpdir(), 'joints-kit-')), skip = /[\\/](?:node_modules|\.git|dist|coverage)(?:[\\/]|$)/;
  TMP.push(root);
  cpSync(ROOT, root, { recursive: true, filter: (x) => !skip.test(x) });
  const run = (script, ...args) => spawnSync(process.execPath, [join(root, script), ...args], { cwd: root, encoding: 'utf8' });
  assert.equal(run('scripts/joints.mjs').status, 0);
  assert.match(run('scripts/joints.mjs', 'F998').stderr, /usage: npm run joints/);
  writeFileSync(join(root, SPEC), `# Cakes\n\n### Joints\n\n${head(COLUMNS)}${PAY.replace('K-3', 'K-99')}\n`);
  const own = run('scripts/joints.mjs'), trace = run('scripts/trace.mjs');
  for (const r of [own, trace]) assert.match(r.stderr, /FORM docs\/specs\/cakes\.md:\d+ the joint F012-J1 has "K-99" under "Call"/);
  assert.deepEqual([own.status, trace.status], [1, 1]);
});
