// The failure walk (failure-walk.md, NF-OPS40). The first tests read this repository; the others read a small made-up
// project in a temporary folder and change one thing at a time, so they hold whatever this project says.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { ROOT } from './config.mjs';
import { FILE as REGISTER, METHOD } from './risks.mjs';
import { COLUMNS, FILE, WORDS, failures, formErrors, missing, readWalk, readsLeft, walked } from './failure-walk.mjs';
import { report } from '../scripts/failure-walk.mjs';

const FEATURES = 'docs/requirements/feature-register.md', RECORD = 'docs/decisions/2026-01-02-cakes.md', SPEC = 'docs/specs/cakes.md', NFR = 'docs/requirements/nfr.md';
const head = (columns) => `| ${columns.join(' | ')} |\n|${columns.map(() => '---').join('|')}|\n`;
const real = (path) => readFileSync(join(ROOT, path), 'utf8');
const EXAMPLE = real(FILE).match(/^\| F012-S1 .*$/gm);
const ORDER = '| F012-S1 d1.insert orders; F012-S1 d1.insert lines | none, late, wrong, too many | The batch is refused | The buyer sees an error and orders again | The buyer sees it at once | 4 | 5 | 6 | L | none | none |';
const NEVER = '| F012-S1 d1.insert orders; F012-S1 d1.insert lines | twice | Cannot: the number of the order is unique | - | - | - | - | - | - | - | - |';
const DRAWING = `### F012-S1: a buyer orders

Verified by: Test

\`\`\`mermaid
sequenceDiagram
  participant W as C2.Worker
  participant D as C2.D1
  participant P as C1.Payments
  W->>D: d1.select prices
  W->>W: d1.update a note to itself
  W->>P: fetch.post /charges with the number of the order
  P-->>W: fetch.post the answer
  W->>D: d1.insert orders
  opt a cake with a text
    W->>D: d1.insert lines
  end
\`\`\`
`;
const PROJECT = {
  [FILE]: real(FILE).replace(/^Designed before this walk:.*$/m, 'Designed before this walk: F001'),
  [METHOD]: real(METHOD),
  [FEATURES]: `${head(['F', 'Title', 'Priority', 'Maturity'])}| F001 | Old | High | M4 |\n| F012 | Cakes | High | M3 |\n`,
  [RECORD]: `# Cakes\n\n## Aim\n\n- Size: sensitive, because it takes money\n\n## Needs\n\n${head(['ID', 'Need', 'Acceptance criterion', 'Not met if'])}| F012-N1 | A buyer pays once | One charge | Two charges |\n`,
  [NFR]: `${head(['ID', 'Requirement', 'Allocated to', 'Verified by'])}| NF-OPS1 | An alarm | C2.Worker | Test |\n`,
  [SPEC]: `# Cakes\n\n${head(['ID', 'Requirement', 'Kind', 'Derived from', 'Allocated to', 'Verified by', 'Fails if'])}${[3, 5].map((n) => `| F012-R${n} | Duty ${n} | F | F012-N1 | C2.Worker | Test | It is not |\n`).join('')}
${DRAWING}
### Failure walk\n\n${head(COLUMNS)}${[...EXAMPLE, ORDER, NEVER].join('\n')}\n`,
  'docs/risk/threat-model.md': `${head(['#', 'B', 'Threat', 'Verified by'])}| 7 | B1 | Somebody guesses a number | Test |\n`,
  'docs/operations/run-process.md': `${head(['Step', 'Does'])}| R5 | Counts failed jobs |\n| R-RSK | Reads the risks |\n`,
  [REGISTER]: `${head(['ID', 'Source', 'S', 'O', 'D', 'AP', 'State'])}${[902, 903, 904, 905].map((n) => `| RSK-${n} | [cakes](../specs/cakes.md), F012-S1 | 8 | 8 | 8 | H | Treating |\n`).join('')}| RSK-1 | F012-S1 | 4 | 4 | 4 | L | Closed 2026-01-01 |\n| RSK-2 | F012a, F0121, XF012 | 4 | 4 | 4 | L | Accepted |\n`,
};
const TMP = [];
test.after(() => TMP.forEach((d) => rmSync(d, { recursive: true, force: true })));

/** Reads the made-up project after the given changes: [file, old text, new text]. Each old text must be there. */
function project(...changes) {
  const root = mkdtempSync(join(tmpdir(), 'walk-')), files = { ...PROJECT };
  TMP.push(root);
  for (const [file, from, to] of changes) {
    assert.ok(files[file].includes(from), `${file} holds "${from}"`);
    files[file] = files[file].replace(from, () => to);
  }
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return readWalk(root, 'Dana');
}
/** The project after these changes has exactly the errors that match, in any order, each with its file and line. */
function fails(changes, ...patterns) {
  const got = formErrors(project(...changes)), shown = got.join('\n') || 'no error';
  for (const re of patterns) assert.ok(got.some((x) => re.test(x)), `expected ${re}, got:\n${shown}`);
  assert.equal(got.length, patterns.length, `expected ${patterns.length} errors, got:\n${shown}`);
  for (const x of got) assert.match(x, /^docs\/\S+\.md:\d+ /);
}
const passes = (...changes) => assert.deepEqual(formErrors(project(...changes)), []);
const row = (word) => EXAMPLE.find((x) => x.includes(`| ${word} |`));
const change = (word, from, to) => { assert.ok(row(word).includes(from), from); return [SPEC, row(word), row(word).replace(from, to)]; };
const M2 = [FEATURES, 'High | M3', 'High | M2'];

test('NF-OPS40: this project\'s designs were walked; what is open is reported', (t) => {
  const q = readWalk(ROOT);
  assert.deepEqual(formErrors(q), []);
  for (const x of report(q)) t.diagnostic(x);
});

test('NF-OPS40: the method, the template and the program use the same columns and words, and the example holds', () => {
  assert.ok(real('docs/templates/spec.md').includes(head(COLUMNS)));
  assert.ok(real(FILE).includes(head(COLUMNS)));
  assert.deepEqual(EXAMPLE.map((x) => x.split(' | ')[1]), WORDS);
  assert.deepEqual([...real(FILE).split('## 5.')[0].matchAll(/^\| (none|twice|late|wrong|too many) \|/gm)].map((m) => m[1]), WORDS);
  passes();
});

test('NF-OPS40: the worst failure stands first, and the open questions and the reads are reported', () => {
  const q = project([SPEC, `${row('late')}\n`, '']), text = report(q).join('\n');
  assert.deepEqual(walked(q), ['F012']);
  assert.deepEqual(failures(q, 'F012').map((r) => [r.ap, r.s, r.words[0]]), [['C', 10, 'twice'], ['M', 5, 'none'], ['L', 9, 'wrong'], ['L', 4, 'none'], ['L', 4, 'too many']]);
  assert.deepEqual(missing(q, 'F012').map((x) => [x.step.text, x.words]), [['fetch.post /charges with the number of the order', ['late']]]);
  assert.deepEqual(readsLeft(q, 'F012').map((x) => x.text), ['d1.select prices']);
  assert.match(text, /F012: 5 failures named, 1 steps with a question open\n {2}C \(S 10, O 5, D 8\) F012-S1 fetch\.post \/charges, twice: .*RSK-903/);
  assert.match(text, /not asked: F012-S1 fetch\.post .*: late\n {2}reads only, for the reader: is something decided on F012-S1 d1\.select prices\?/);
  assert.deepEqual(readsLeft(project([SPEC, NEVER, `${NEVER}\n${row('wrong').replace('fetch.post /charges', 'd1.select prices')}`]), 'F012'), []);
  const equal = project([SPEC, NEVER, `${NEVER}\n${row('too many').replace('| 3 | 3 | L', '| 3 | 4 | L')}\n${row('too many').replace('| 3 | 3 | L', '| 4 | 4 | L')}`]);
  assert.deepEqual(failures(equal, 'F012').slice(-4).map((r) => [r.s, r.o, r.d]), [[4, 5, 6], [4, 4, 4], [4, 3, 4], [4, 3, 3]]);
  assert.match(text, /F001: designed before this walk existed/);
  assert.deepEqual(report(q, 'F001'), ['F001: designed before this walk existed']);
});

test('NF-OPS40: from M3 on, each step that changes something was asked all five words', () => {
  for (const w of WORDS) fails([[SPEC, `${row(w)}\n`, '']], new RegExp(`nobody asked how "F012-S1 fetch.post /charges with .*" fails: ${w}$`));
  // A step inside an "opt" counts too; the answer, the read and the message to itself do not.
  fails([[SPEC, ORDER, ORDER.replace('; F012-S1 d1.insert lines', '')], [SPEC, NEVER, NEVER.replace('; F012-S1 d1.insert lines', '')]], /"F012-S1 d1.insert lines" fails: none, twice, late, wrong, too many/);
  const GONE = [SPEC, `${row('late')}\n`, ''];
  passes(GONE, M2);
  fails([GONE, [FEATURES, 'High | M3', 'High | M4']], /fails: late/);
  // Only a design that was approved already can stand on the line (issue 51, row 7).
  for (const m of ['M1', 'M2']) fails([[FILE, 'this walk: F001', 'this walk: F001, F012'], [FEATURES, 'High | M3', `High | ${m}`]], new RegExp(`F012 is on the line "Designed before this walk:", but stands at ${m}`));
  const DROPPED = [FEATURES, 'High | M3', 'Dropped 2026-01-05 | M3'];
  passes(GONE, DROPPED);
  assert.deepEqual(walked(project(DROPPED)), []);
  passes(DROPPED, [FILE, 'this walk: F001', 'this walk: F001, F012']);
  passes(GONE, [FILE, 'this walk: F001', 'this walk: F001, F012']);
  fails([[FILE, 'this walk: F001', 'this walk: F001, F099']], /"F099" on the line .* is no feature of the register/);
});

test('NF-OPS40: a step of a kind that the list does not know is asked; a step of our own work is not', () => {
  const op = (key) => [SPEC, 'W->>D: d1.select prices', `W->>D: ${key} something`];
  for (const key of ['queue.send', 'http.delete', 'r2.put', 'r2.delete', 'do.enqueue', 'claude.text.write', 'ai.run', 'd1.update', 'd1.delete', 'd1.exec']) fails([op(key)], new RegExp(`nobody asked how "F012-S1 ${key} something" fails: ${WORDS.join(', ')}`));
  for (const key of ['http.get', 'http.200', 'r2.get', 'r2.head', 'r2.list', 'fetch.get', 'access.login', 'git.push', 'github.merge', 'builds.status', 'build', 'guard', 'wrangler.deploy', 'mock.claude']) passes(op(key));
});

test('NF-OPS40: a small feature walks only the steps that leave the app', () => {
  const small = [RECORD, 'Size: sensitive', 'Size: small'];
  passes(small, [SPEC, `${ORDER}\n${NEVER}\n`, '']);
  fails([small, [SPEC, `${row('none')}\n`, '']], /fetch.post .* fails: none/);
  // The last two are keys that the program does not know (issue 51, row 8).
  for (const key of ['claude.text.write', 'ai.run', 'browser.open', 'mail.send', 'queue.send']) fails([small, [SPEC, 'd1.select prices', `${key} x`]], /fails: none, twice/);
  for (const key of ['r2.put', 'd1.update', 'http.post', 'do.enqueue']) passes(small, [SPEC, 'd1.select prices', `${key} x`]);
  // Without a size, everything is asked.
  fails([[RECORD, '- Size: sensitive, because it takes money', ''], [SPEC, 'd1.select prices', 'r2.put a picture']], /r2.put a picture/);
});

test('NF-OPS40: a row names a step that the drawing holds', () => {
  fails([change('late', '/charges', '/charge'), M2], /names "F012-S1 fetch.post \/charge", but no message of that diagram starts so/);
  fails([change('late', 'F012-S1', 'F012-S2'), M2], /names "F012-S2 fetch.post \/charges", but no message/);
  fails([change('late', 'F012-S1 fetch.post /charges', 'F012-S1'), M2], /names "F012-S1", but no message/);
  fails([change('late', 'F012-S1 fetch.post /charges', 'the payment'), M2], /names no step of the form/);
  passes(change('late', '/charges', '/charges with the number'));
  // One good step does not cover a bad one beside it.
  fails([[SPEC, NEVER, NEVER.replace('; F012-S1 d1.insert lines', '; F012-X1 d1.insert lines')], M2], /names no step of the form/);
  // A name fits one message (issue 51, row 5), and a code mark does not hide it (row 9).
  fails([[SPEC, 'F012-S1 d1.insert orders; F012-S1 d1.insert lines | none', 'F012-S1 d1.insert | none'], M2], /names "F012-S1 d1.insert", which fits 2 messages: d1.insert orders; d1.insert lines\./);
  passes([SPEC, 'W->>D: d1.insert lines', 'W->>D: d1.insert orders'], [SPEC, ORDER, ORDER.replace('; F012-S1 d1.insert lines', '')], [SPEC, NEVER, NEVER.replace('; F012-S1 d1.insert lines', '')]);
  passes([SPEC, 'W->>D: d1.insert orders', 'W->>D: d1.insert `orders`']);
  passes([SPEC, 'W->>D: d1.insert orders', 'W->>D: d1.insert `orders`'], [SPEC, ORDER, ORDER.replace('d1.insert orders', 'd1.insert `orders`')]);
  const left = real('docs/templates/spec.md').match(/^\| F0xx-S1 <start.*$/gm);
  assert.equal(left.length, 2);
  for (const x of left) fails([[SPEC, NEVER, `${NEVER}\n${x}`]], /delete the rows of the template/);
});

test('NF-OPS40: each answer is given, with words of the list', () => {
  const [, , cause, effect, notice] = row('twice').split(' | ');
  for (const [text, name] of [[cause, 'How it fails'], [effect, 'What happens then'], [notice, 'How we would notice']]) for (const empty of ['', '-', '<to fill>', 'TBD', '??']) {
    fails([[SPEC, row('twice'), row('twice').replace(` ${text} |`, ` ${empty} |`)]], new RegExp(`"F012-S1 fetch.post /charges \\| twice" has nothing under "${name}"`));
  }
  fails([[SPEC, ORDER, ORDER.replace('too many |', 'too many, early |')]], /has "early" under "Words"/);
  fails([[SPEC, NEVER, `${NEVER}\n${row('twice').replace('| twice |', '| |')}`]], /names none of the words/);
  passes([SPEC, ORDER, ORDER.replace('none, late', 'None, late')]);
  fails([[SPEC, NEVER, `${NEVER}\n| F012-S1 fetch.post /charges | twice | x |`]], /has 3 cells, not 11/);
  fails([[SPEC, 'How it fails |', 'Cause |'], M2], /has other columns than Step, Words/);
});

test('NF-OPS40: "Cannot" has a reason, never stands for "none", and contradicts no other row', () => {
  fails([[SPEC, 'Cannot: the number of the order is unique', 'Cannot']], /gives no reason/);
  fails([[SPEC, 'Cannot: the number of the order is unique', 'Cannot: <reason>']], /gives no reason/);
  fails([[SPEC, NEVER, NEVER.replace('| twice |', '| none, twice |')], [SPEC, ORDER, ORDER.replace('none, late', 'late')]], /cannot fail to happen; every step can/);
  fails([[SPEC, NEVER, NEVER.replace('| twice |', '| twice, late |')]], /says "Cannot" for "late", but another row says how it happens/);
  // A word that only starts like it is a cause.
  assert.equal(failures(project(change('late', 'The charge works', 'Cannotworks')), 'F012').length, 6);
});

test('NF-OPS40: the priority follows from the ratings, by the table of the method', () => {
  const q = project();
  assert.deepEqual([[9, 4, 3], [9, 2, 2], [8, 3, 3], [5, 7, 3], [1, 10, 10], [10, 1, 10], [4, 8, 7], [3, 7, 10], [7, 4, 1]].map((x) => q.ap(...x)), ['H', 'L', 'L', 'M', 'L', 'L', 'H', 'L', 'M']);
  assert.deepEqual([[0, 5, 5], [11, 5, 5], [5, 5, NaN]].map((x) => q.ap(...x)), ['', '', '']);
  fails([change('none', '| M |', '| L |')], /has the priority "L", but .* gives M for S 5, O 7, D 3/);
  fails([change('twice', '| 10 | 5 | 8 |', '| 9 | 5 | 8 |')], /is Critical with severity 9; C needs 10/);
  passes(change('twice', '| C |', '| H |'));
  for (const bad of ['', '0', '11', '5.5', 'high']) fails([change('none', '| 5 | 7 | 3 |', `| ${bad} | 7 | 3 |`)], /has no whole number from 1 to 10 under S$/);
  fails([change('none', '| 5 | 7 | 3 |', '| 5 | x | y |')], /under O, D$/);
  assert.ok(formErrors(project([METHOD, '| S | O | D 7 to 10 |', '| S | Often | D 7 to 10 |'])).some((x) => /the Action Priority table of s. 5.4 was not found/.test(x)));
});

test('NF-OPS40: a low O or D names a requirement in force', () => {
  fails([change('none', '| F012-R5 | RSK-902', '| none | RSK-902')], /claims D 3, and names no requirement/);
  fails([change('wrong', '| F012-R3 | RSK-905', '| | RSK-905')], /claims O 2 and D 2, and names no requirement/);
  passes(change('none', '| 5 | 7 | 3 | M | F012-R5', '| 5 | 7 | 6 | M | none'));
  passes(change('too many', '| 4 | 3 | 3 | L | F012-R5', '| 4 | 3 | 6 | L | none'));
  fails([change('too many', '| 4 | 3 | 3 | L | F012-R5', '| 4 | 2 | 6 | L | none')], /claims O 2, and/);
  fails([change('none', '| F012-R5 | RSK-902', '| F012-R9 | RSK-902')], /names F012-R9 under "Held by", which is no requirement in force/, /claims D 3/);
  fails([[SPEC, '| F012-R3 | Duty', '| F012-R3 | Withdrawn 2026-01-05: duty']], /names F012-R3 under "Held by"/, /claims O 2 and D 2/);
  passes(change('none', '| F012-R5 | RSK-902', '| NF-OPS1 | RSK-902'));
  passes(change('none', '| F012-R5 | RSK-902', '| NF-SEC7 | RSK-902'));
  // D 4 or 5 says who looks (issue 51, row 2).
  const d = (n, notice) => change('too many', 'An alarm within a day, F012-R5 | 4 | 3 | 3 | L | F012-R5', `${notice} | 4 | 3 | ${n} | L | none`);
  for (const n of [4, 5]) for (const who of ['Somebody looks', 'Weekly run R99', 'The test of F012-R5']) fails([d(n, who)], new RegExp(`claims D ${n}, and names no step of the weekly run`));
  for (const who of ['Weekly run R5', 'R-RSK reads it', 'The monthly `check` issue']) passes(d(5, who));
  passes(d(6, 'Somebody looks'));
  fails([change('too many', '| 4 | 3 | 3 | L | F012-R5', '| 4 | 3 | 5 | L | F012-R9')], /names F012-R9/, /claims D 5/);
  passes(change('too many', '| 4 | 3 | 3 | L |', '| 4 | 3 | 5 | L |'));
  // One known name does not cover an unknown one beside it.
  fails([change('none', '| F012-R5 | RSK-902', '| F012-R5, NF-OPS2 | RSK-902')], /names NF-OPS2/);
});

test('NF-OPS40: a severe or important failure has its row in the risk register', () => {
  for (const [w, id] of [['none', 902], ['twice', 903], ['wrong', 905]]) fails([change(w, `RSK-${id}`, 'none')], /and needs a row in docs\/risk\/risk-register.md/);
  const less = (s) => [SPEC, row('wrong'), row('wrong').replace('| 9 | 2 | 2 | L | F012-R3 | RSK-905', `| ${s} | 2 | 2 | L | F012-R3 | none`)];
  passes(less(7));
  for (const s of [8, 9]) fails([less(s)], new RegExp(`priority L and severity ${s}, and needs a row`)); // issue 51, row 1
  // The row is open and about this feature (issue 51, row 6).
  fails([change('twice', 'RSK-903', 'RSK-1')], /names RSK-1, which is closed/);
  fails([change('twice', 'RSK-903', 'RSK-2')], /names RSK-2, whose "Source" does not name F012/);
  fails([[REGISTER, '| RSK-903 |', '| RSK-909 |']], /has "RSK-903" under "Risk", which is neither a row/);
  for (const bad of ['', 'later']) fails([change('too many', '| F012-R5 | none |', `| F012-R5 | ${bad} |`)], /under "Risk", which is neither/);
});

test('NF-OPS40: the two commands stop at an error, and say how they are used', () => {
  const root = mkdtempSync(join(tmpdir(), 'walk-kit-'));
  TMP.push(root);
  const skip = /[\\/](?:node_modules|\.git|dist|coverage)(?:[\\/]|$)/;
  cpSync(ROOT, root, { recursive: true, filter: (x) => !skip.test(x) });
  const run = (script, ...args) => spawnSync(process.execPath, [join(root, script), ...args], { cwd: root, encoding: 'utf8' });
  assert.equal(run('scripts/failure-walk.mjs').status, 0);
  assert.match(run('scripts/failure-walk.mjs', 'F998').stderr, /usage: npm run failure-walk/);
  writeFileSync(join(root, SPEC), PROJECT[SPEC].replace(NEVER, NEVER.replace('twice', 'early')));
  const own = run('scripts/failure-walk.mjs'), trace = run('scripts/trace.mjs');
  for (const r of [own, trace]) assert.match(r.stderr, /FORM docs\/specs\/cakes\.md:\d+ the failure .* has "early" under "Words"/);
  assert.deepEqual([own.status, trace.status], [1, 1]);
});
