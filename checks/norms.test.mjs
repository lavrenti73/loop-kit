// The laws and norms and their page (norms.md s. 3, NF-OPS46). The first test reads this repository; the others read a
// made-up project and change one thing at a time.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { Script, createContext, runInContext } from 'node:vm';
import { ROOT } from './config.mjs';
import { FILE, MAPS, STATES, formErrors, notes, readNorms } from './norms.mjs';
import { groups, page } from '../scripts/norms.mjs';

const EXAMPLE = readFileSync(join(ROOT, 'docs/templates/quality-map-example.md'), 'utf8');
const GDPR = `${MAPS}/NORM-GDPR.md`, WCAG = `${MAPS}/NORM-WCAG.md`, clauses = '| Clause | What it asks of this app | Existing cover | State | Deadline |\n|---|---|---|---|---|\n';
const PROJECT = {
  [FILE]: `## 3. Register

| ID | Norm, version | Kind | Applies | Level or scope | Why (confirmed) | Re-assess when | Last review | Next review | Qualities |
|---|---|---|---|---|---|---|---|---|---|
| NORM-GDPR | GDPR, 2016/679 | Law | Yes, 2026-01-01 | Art. 5 and 30 | Names and addresses are stored | A second shed | 2026-01-01 | 2026-04-01 | QM-21, QM-42 |
| NORM-WCAG | WCAG 2.2 | Standard | Yes, 2026-01-01 | Level AA | One member is blind | A new page | 2026-01-01 | 2026-04-01 | QM-14 |
| NORM-AIACT | AI Act | Law | Yes, 2026-01-01 | Art. 50 | A text is written by a model | Another model | 2026-01-01 | 2026-04-01 | None |
| NORM-EAA | Accessibility Act | Law | No: sells nothing | | No money goes through the app | A fee is asked | 2026-01-01 | 2026-04-01 | QM-14 |
| NORM-CRA | Cyber Resilience Act | Law | To set | | Applies to products on the market | The app is offered to others | | | QM-26 |
`,
  [GDPR]: `${clauses}| Art. 5 | Only needed data | NF-PRIV1 | Covered | |\n| Art. 30 | A record of processing | | Gap: nobody wrote it | 2026-03-01 |\n| Art. 8 | Consent of children | | Not applicable: adults only | |\n`,
  [WCAG]: `${clauses}| 1.4.3 | Enough contrast | rules s. 13 | Covered | |\n`,
  'docs/requirements/quality-map.md': EXAMPLE.slice(EXAMPLE.indexOf('Last answered:'), EXAMPLE.indexOf('## The rows it names')),
  'docs/requirements/nfr.md': '| ID | Was | Requirement | Measure | Allocated to | Verified by |\n|---|---|---|---|---|---|\n| NF-PRIV1 | NORM-GDPR Art. 5 | Data goes after 30 days | A name is found on day 31 | C1.App | Test |\n| NF-LOG1 | NORM-AIACT | Each text names its model | A text without a name | C1.App | Test |\n',
  'docs/risk/threat-model.md': '## Threats\n\n| # | Boundary | Threat | Control in place | Verified by | State |\n|---|---|---|---|---|---|\n| 1 | B1 | A stranger reads the data | A token | Test | Open until the app checks the token |\n',
  'docs/verification/phase-gates.md': readFileSync(join(ROOT, 'docs/verification/phase-gates.md'), 'utf8'),
};
const TMP = [], TODAY = '2026-02-01';
test.after(() => TMP.forEach((d) => rmSync(d, { recursive: true, force: true })));

/** Reads the made-up project after the given changes: [file, old text, new text]. Each old text must be there. */
function project(...changes) {
  const root = mkdtempSync(join(tmpdir(), 'norms-')), files = { ...PROJECT };
  TMP.push(root);
  for (const [file, from, to] of changes) {
    assert.ok((files[file] ??= '').includes(from), `${file} holds "${from}"`);
    files[file] = files[file].replace(from, () => to);
  }
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return readNorms(root, 'Mira');
}
/** The project after these changes has exactly the errors that match, in this order, each with its file and line. */
function fails(changes, ...patterns) {
  const got = formErrors(project(...changes));
  assert.equal(got.length, patterns.length, `expected ${patterns.length} errors, got:\n${got.join('\n')}`);
  got.forEach((x, i) => assert.match(x, patterns[i]));
  for (const x of got) assert.match(x, /^docs\/\S+\.md:\d+ /);
}
const passes = (...changes) => assert.deepEqual(formErrors(project(...changes)), []);
const stateOf = (id, ...changes) => project(...changes).norms.find((n) => n.id === id).state;

test('NF-OPS46: this project\'s register and clause maps keep the form, and no row is left out', (t) => {
  const q = readNorms(ROOT);
  assert.deepEqual(formErrors(q), []);
  assert.equal(q.norms.length, readFileSync(join(ROOT, FILE), 'utf8').match(/^\| NORM-/gm).length);
  for (const x of notes(q)) t.diagnostic(`report ${x}`);
});

test('NF-OPS46: each norm has one state, and every norm is in one group', () => {
  const q = project();
  assert.deepEqual(formErrors(q), []);
  assert.deepEqual(q.norms.map((n) => n.state), [STATES[1], STATES[3], STATES[2], STATES[4], STATES[0]]);
  assert.deepEqual(groups(q, TODAY).map((g) => g.questions.map((n) => n.id)), [['NORM-CRA'], ['NORM-GDPR'], ['NORM-AIACT'], ['NORM-WCAG'], ['NORM-EAA']]);
  assert.deepEqual(q.norms.map((n) => n.rows), [['NF-PRIV1'], [], ['NF-LOG1'], [], []]);
  assert.equal(stateOf('NORM-GDPR', [GDPR, 'Gap: nobody wrote it', 'Covered'], [GDPR, 'processing | |', 'processing | rules s. 1 |']), STATES[3]);
  assert.equal(stateOf('NORM-WCAG', [WCAG, 'Covered', 'Not applicable: no colours']), STATES[3], 'its clauses were worked out');
  assert.equal(stateOf('NORM-GDPR', [FILE, 'Yes, 2026-01-01 | Art. 5', 'No | Art. 5']), STATES[4], 'gaps of a norm that does not apply are none');
});

test('NF-OPS46: a row that the page would miss or show wrongly fails', () => {
  fails([[FILE, '| NORM-CRA |', '| NORM-ISO-27001 |']], /"NORM-ISO-27001" is no ID of a norm/);
  fails([[FILE, '| NORM-CRA |', '| NORM-EAA |']], /NORM-EAA is given twice/);
  fails([[FILE, '| To set |', '| Maybe |']], /NORM-CRA has "Maybe" under "Applies"; it says Yes, No or To set/);
  for (const text of ['No decision yet', 'None', 'Yes or no']) fails([[FILE, '| To set |', `| ${text} |`]], new RegExp(`NORM-CRA has "${text}" under "Applies"`));
  for (const text of ['No, 2026-01-01', 'No 2026-01-01', 'No (sells nothing)', 'To set, asked on 2026-01-01']) passes([FILE, '| To set |', `| ${text} |`]);
  fails([[FILE, '| To set |', '| |']], /NORM-CRA has "" under "Applies"/);
  fails([[FILE, 'One member is blind', '']], /NORM-WCAG says "Yes, 2026-01-01", and gives no reason/);
  fails([[FILE, 'No money goes through the app', 'no']], /NORM-EAA says "No: sells nothing", and gives no reason/);
  passes([FILE, 'Applies to products on the market', '']);
  fails([[FILE, 'QM-26', 'QM-99']], /NORM-CRA names QM-99, which is not in the map of qualities/);
  fails([[FILE, '| Qualities |', '| Notes |']], /the register has no column "Qualities"/, /NORM-GDPR applies, and names no quality/, /NORM-WCAG applies, and/, /NORM-AIACT applies, and/);
  for (const [name, other] of [['Why (confirmed)', 'Reason'], ['Next review', 'Next'], ['Re-assess when', 'Again']]) assert.match(formErrors(project([FILE, `| ${name} |`, `| ${other} |`]))[0], new RegExp(`has no column "${name.slice(0, 3)}`));
  fails([[FILE, 'None |', '|']], /NORM-AIACT applies, and names no quality/);
  for (const text of ['QM-21 to QM-42', 'QM-21, QM42', 'QM-21?']) fails([[FILE, 'QM-21, QM-42', text]], /NORM-GDPR has ".*" under "Qualities"; it holds the IDs/);
  const second = '\n\n| ID | Name | Apply |\n|---|---|---|\n| NORM-HIPAA | Health | Yes |\n';
  fails([[FILE, '| QM-26 |\n', `| QM-26 |\n${second}`]], /has no column .*"Applies"/);
  fails([[`${MAPS}/gdpr.md`, '', PROJECT[GDPR]]], /norms\/gdpr\.md:1 belongs to no norm/);
  fails([[GDPR, '| Clause |', '| Clauses |']], /NORM-GDPR\.md:1 the clause map has no column "Clause"/);
  fails([[WCAG, clauses, '']], /NORM-WCAG\.md:1 holds no clause that can be read/);
  fails([[FILE, PROJECT[FILE], '# Nothing'], [GDPR, clauses, ''], [WCAG, clauses, '']], /there is no register/, /NORM-GDPR\.md:1 belongs to no norm/, /NORM-GDPR\.md:1 holds no clause/, /NORM-WCAG\.md:1 belongs to no norm/, /NORM-WCAG\.md:1 holds no clause/);
  fails([[`${MAPS}/NORM-OLD.md`, '', clauses]], /norms\/NORM-OLD\.md:1 belongs to no norm/, /holds no clause/);
});

test('NF-OPS46: a clause that claims more than the documents show fails', () => {
  fails([[GDPR, 'Gap: nobody', 'Perhaps: nobody']], /NORM-GDPR\.md:4 NORM-GDPR Art\. 30 has the state "Perhaps: nobody wrote it"/);
  fails([[GDPR, '| NF-PRIV1 |', '| |']], /NORM-GDPR Art\. 5 is covered, and names no requirement/);
  fails([[GDPR, '| NF-PRIV1 |', '| We are careful |']], /NORM-GDPR Art\. 5 is covered, and names no requirement/);
  for (const text of ['Covered partly, the rest is missing', 'Covered, but not all']) fails([[GDPR, '| Covered |', `| ${text} |`]], /Art\. 5 has the state "Covered/);
  fails([[GDPR, '| NF-PRIV1 |', '| NF-SEC1 |']], /Art\. 5 names NF-SEC1, whose state is "Open until/);
  fails([['docs/requirements/nfr.md', 'A name is found on day 31', '']], /Art\. 5 names NF-PRIV1, which has no measure/);
  fails([[GDPR, '2026-03-01', 'soon']], /Art\. 30 has "soon" under "Deadline", which is no day/);
  fails([[GDPR, '| NF-PRIV1 |', '| NF-PRIV9 |']], /NORM-GDPR Art\. 5 names NF-PRIV9, which no document defines/);
});

test('NF-OPS46: the notes name what waits, what is late and what nobody worked out; they fail nothing', () => {
  const said = (today, ...changes) => notes(project(...changes), today).join('\n');
  assert.equal(said(TODAY), ['1 of 5 laws and norms are not decided yet: NORM-CRA', 'NORM-GDPR Art. 30 is a gap, to close by 2026-03-01', `NORM-AIACT applies, and no clause is worked out in ${MAPS}/NORM-AIACT.md`].join('\n'));
  assert.match(said('2026-03-01'), /to close by 2026-03-01/, 'the day itself is not late');
  assert.match(said('2026-03-02'), /Art\. 30 is a gap, late since 2026-03-01/);
  assert.match(said(TODAY, [GDPR, '2026-03-01', '']), /Art\. 30 is a gap without a deadline/);
  assert.doesNotMatch(said('2026-04-01'), /looked at again/);
  assert.equal(said('2026-04-02').match(/was to be looked at again by 2026-04-01/g).length, 4, 'one that does not apply is looked at again too');
  assert.match(said(TODAY, [FILE, '| 2026-04-01 | QM-21', '| | QM-21']), /NORM-GDPR has no date under "Next review"/);
  for (const level of ['', 'Candidate: Level AA']) assert.match(said(TODAY, [FILE, 'Level AA', level]), /NORM-WCAG applies, and nobody has chosen its level/);
});

test('NF-OPS46: a row that breaks the form stops the page and `npm run trace`', () => {
  const root = mkdtempSync(join(tmpdir(), 'norms-kit-')), out = join(root, 'page.html');
  TMP.push(root);
  cpSync(ROOT, join(root, 'kit'), { recursive: true, filter: (x) => !/(^|[/\\])(node_modules|\.git|dist)$/.test(x) });
  const run = (script, ...args) => spawnSync(process.execPath, [join(root, 'kit/scripts', script), ...args], { encoding: 'utf8' });
  assert.equal(run('norms.mjs', '--out', out).status, 0);
  rmSync(out);
  const file = join(root, 'kit', FILE);
  writeFileSync(file, readFileSync(file, 'utf8').replace(/^(\| NORM-\w+ \|.*?\|.*?\|)[^|]*\|/m, '$1 Perhaps |'));
  assert.equal(run('norms.mjs', '--out', out).status, 1);
  assert.ok(!existsSync(out), 'no page is written');
  const trace = run('trace.mjs');
  assert.equal(trace.status, 1);
  assert.match(trace.stderr, /FORM docs\/requirements\/norms\.md:\d+ NORM-\w+ has "Perhaps" under "Applies"/);
});

/* ---------- the page ---------- */
const FACTS = { app: 'Tool shed', repo: 'https://github.com/o/r', commit: 'a'.repeat(40), commitDate: '2026-01-10T00:00:00Z', changed: false };

/** Runs the page's code on a stand-in for the browser's document. */
function open(q, { facts = FACTS, today = TODAY, hash = '' } = {}) {
  const parts = new Map(), html = page(facts, q, today);
  const element = () => ({ textContent: '', innerHTML: '', value: '', dataset: {}, setAttribute() {}, scrollIntoView() {}, select() {}, insertAdjacentHTML() {} });
  const find = (s) => parts.get(s) ?? parts.set(s, element()).get(s);
  find('#data').textContent = html.match(/id="data">([\s\S]*?)<\/script>/)[1];
  const document = { querySelector: find, querySelectorAll: () => [], addEventListener() {} };
  runInContext(html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>')), createContext({ document, window: { location: { hash } }, localStorage: { getItem: () => null, setItem() {} }, URL }));
  const list = () => find('#list').innerHTML;
  return { find, parts, line: (id) => list().slice(list().indexOf(`<details id="${id}"`)).split('</details>')[0], all: () => [...parts.values()].map((x) => x.innerHTML).join('\n') };
}

test('NF-OPS46: the page is one file, asks no other address, and no text of the project can end its script', () => {
  const evil = "</script><script>alert(1)</script> $& $' <!--PART:script-->";
  const html = page({ ...FACTS, app: evil }, project());
  assert.equal(JSON.parse(html.match(/id="data">([\s\S]*?)<\/script>/)[1]).app, evil);
  assert.equal(html.match(/<script/g).length, 2, 'the data and the code, nothing else');
  assert.doesNotMatch(html, /<!--PART:|<link|@import|<script[^>]*\ssrc=/);
  assert.match(html, /connect-src 'none'/);
  assert.match(html, /Laws and norms are requirements, not a quality\./);
  assert.match(html, /not legal advice/);
  assert.doesNotThrow(() => new Script(html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'))));
});

test('NF-OPS46: the head counts what waits, what applies and what is missing', () => {
  const at = open(project());
  assert.equal(at.find('#title').textContent, '1 law or norm waits for your decision');
  assert.equal(at.find('#lead').textContent, 'The app must meet each one that applies. 3 apply, 1 does not, 1 not decided yet. 1 clause has nothing that covers it.');
  assert.match(open(project(), { today: '2026-03-02' }).find('#lead').textContent, /covers it, 1 of them late\.$/);
  assert.equal(open(project([FILE, '| To set |', '| No |'])).find('#title').textContent, '3 laws and norms apply to this app');
  for (const id of ['GDPR', 'WCAG', 'AIACT', 'EAA', 'CRA']) assert.ok(at.find('#map').innerHTML.includes(`data-go="NORM-${id}">${id}<small>`), id);
});

test('NF-OPS46: a line says whether the norm applies and why, what is covered, what is missing, and when to look again', () => {
  const at = open(project()), text = at.line('NORM-GDPR');
  const order = ['Yes, 2026-01-01', 'Names and addresses are stored', 'Art. 5 and 30', 'Missing: Art. 30', 'To close by 2026-03-01', 'Nobody wrote it', 'Covered: Art. 5', 'Covered by NF-PRIV1', 'Does not concern us: Art. 8', 'Consent of children. Adults only', 'Confidentiality (needed, ', 'A second shed', '2026-04-01'];
  order.reduce((from, x) => {
    const i = text.indexOf(x, from);
    assert.ok(i >= 0, `"${x}" in its place`);
    return i;
  }, 0);
  assert.match(open(project(), { today: '2026-03-02' }).line('NORM-GDPR'), /Late since 2026-03-01/);
  assert.match(at.line('NORM-AIACT'), /NF-LOG1[\s\S]*Nobody has listed yet/);
  assert.match(at.line('NORM-CRA'), /Not decided yet[\s\S]*What Claude reads[\s\S]*It does not apply/);
  const refused = open(project([FILE, '| Yes, 2026-01-01 | Art. 5', '| No | Art. 5']));
  assert.doesNotMatch(refused.line('NORM-GDPR'), /Missing|Covered by|1 missing/, 'what does not apply has no gap');
  assert.match(at.line('NORM-EAA'), /No: sells nothing[\s\S]*No money goes through/);
});

test('NF-OPS46: beside the other page a quality is a link; an address with a norm opens its line', () => {
  const home = { ...FACTS, home: 'index.html' };
  assert.match(open(project(), { facts: home }).line('NORM-GDPR'), /<a href="quality\.html#QM-21">Confidentiality<\/a>/);
  assert.doesNotMatch(open(project()).all(), /quality\.html/, 'alone, the page has no dead link');
  assert.equal(open(project(), { hash: '#NORM-WCAG' }).parts.get('#NORM-WCAG').open, true);
  assert.ok(!open(project(), { hash: '#NORM-NONE' }).parts.has('#NORM-NONE'));
});

test('NF-OPS46: every text of the project is escaped on the page', () => {
  const evil = `"'<evil>`, keep = ['state', 'applies', 'line', 'file', 'late'];
  const plant = (x) => (typeof x === 'string' ? x + evil : Array.isArray(x) ? x.map(plant) : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, keep.includes(k) || v === undefined ? v : plant(v)])));
  const html = open({ norms: project().norms.map(plant) }, { facts: { ...FACTS, home: 'index.html', commit: evil, commitDate: evil } }).all();
  assert.ok(html.split('&#60;evil').length > 60, 'the planted text is on the page');
  assert.doesNotMatch(html, /<evil|'&#60;evil|"(?:'|&#39;)&#60;evil/, 'no bracket and no quote mark of a text is left as it is');
});
