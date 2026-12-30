// The testing questions and their web page (test-questions.md s. 1 and 4, NF-OPS31). The first test reads this repository;
// the others read a small made-up project in a temporary folder, so they hold whatever this project's documents say.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { Script, createContext, runInContext } from 'node:vm';
import { ROOT } from './config.mjs';
import { FILES, allQuestions, formErrors, notes, readQuestions } from './questions.mjs';
import { page } from '../scripts/questions.mjs';

const HEAD = '| ID | Question | Answer | What we know | What is missing | Links |\n|---|---|---|---|---|---|\n';
const GOOD = [
  '| TQ-1 | Is the total right? | Proven | `orders.test.mjs`: worked out by hand | A bookkeeper | MN-M1, RSK-1 |',
  '| TQ-2 | Can one order be charged twice? | In part | A repeat is refused | Two at once | MN-M2 |',
  '| TQ-3 | Does the backup come back? | No proof | | One restore, with a clock | |',
  '| TQ-4 | Is a claim paid? | Not built | | | |',
  '| TQ-5 | Is the AI safe? | Does not apply | The app has none | | |',
  '| TQ-6 | Who acts at night? | Not asked yet | | | |',
];
const PROJECT = {
  [FILES.strategy]: '# Strategy\n\n| Step | Method | The question it answers | When | What it cannot tell | Held by | Detail |\n|---|---|---|---|---|---|---|\n| What we want | Requirements | What must it do? | First | Whether {{' + 'OWNER}} is right | Script: G1 | [vv](vv-method.md) s. 4 |\n| Does it work | Tests | Does it do that? | Each night | Whether we wrote it right | Rule | [rules](../rules.md) |\n',
  [FILES.recipes]: '# Recipes\n\n| Recipe | It passes when | It stops at once when | Tool | Who runs it |\n|---|---|---|---|---|\n| Load test (load testing) | It is fast | An answer is wrong | k6 | {{' + 'OWNER}} |\n',
  [FILES.harms]: '# Harms\n\n```\n| MN-X9 | An example, no row | | Not tried | | |\n```\n\n| ID | Must never happen | Proof today | Broken on purpose | What it does not show | Links |\n|---|---|---|---|---|---|\n| MN-M1 | A wrong total | `orders.test.mjs` | Noticed, B-01 | | |\n| MN-M2 | Charged twice | `pay.test.mjs` | Not tried | | |\n| MN-A1 | The export stops | **Empty** | Noticed, B-02 | | |\n| MN-D1 | A lost row | Dropped 2026-01-01, no such table | | | |\n',
  [FILES.risks]: '# Risks\n\n| ID | Risk |\n|---|---|\n| RSK-1 | A wrong total |\n',
};
const TMP = [];
test.after(() => TMP.forEach((d) => rmSync(d, { recursive: true, force: true })));

/** Reads a made-up project whose questions are the given rows. */
function project(rows = GOOD, { answered = 'Last answered: 2026-01-02', head = HEAD, more = {} } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'questions-'));
  TMP.push(root);
  const questions = `# Questions\n\n${answered}\n\n| Answer | Use it when |\n|---|---|\n| Proven | A check exists |\n\n### Money\n\nDoes it move once?\n\n${head}${rows.join('\n')}\n`;
  for (const [path, text] of Object.entries({ ...PROJECT, [FILES.questions]: questions, ...more })) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return readQuestions(root, 'Dana');
}

test('NF-OPS31: this project\'s questions keep the form; what to look at is reported', (t) => {
  const q = readQuestions(ROOT);
  assert.deepEqual(formErrors(q), []);
  const rows = readFileSync(join(ROOT, FILES.questions), 'utf8').match(/^\| \**TQ-/gm).length;
  assert.equal(allQuestions(q).length, rows, 'every row of the file is read');
  for (const x of notes(q)) t.diagnostic(`report ${x}`);
});

test('NF-OPS31: a question that the project adds, from TQ-500 on, is read like the others', () => {
  const q = project([...GOOD, '| TQ-500 | Our own? | Not asked yet | | | |']);
  assert.deepEqual(formErrors(q), []);
  assert.equal(allQuestions(q).length, 7);
});

test('NF-OPS31: a file in good form passes, and its parts are read', () => {
  const q = project();
  assert.deepEqual(formErrors(q), []);
  assert.deepEqual([q.topics[0].name, q.topics[0].about, q.answered], ['Money', 'Does it move once?', '2026-01-02']);
  assert.deepEqual(q.methods.map((m) => [m.step, m.method]), [['What we want', 'Requirements'], ['Does it work', 'Tests']]);
  assert.equal(q.methods[0].blind, 'Whether Dana is right');
  assert.deepEqual(q.recipes, [{ recipe: 'Load test (load testing)', passes: 'It is fast', stops: 'An answer is wrong', tool: 'k6', who: 'Dana' }]);
});

test('NF-OPS31: a row that breaks the form is named, with its line', () => {
  const cases = [
    ['| TQ-1 | A? | Yes | | | |', /none of: Proven/],
    ['| TQ-1 | A? | Proven | we are sure | | |', /names no test/],
    ['| TQ-1 | A? | Proven | | a person | |', /names no test/],
    ['| TQ-1 | A? | In part | half | | |', /"What is missing"/],
    ['| TQ-1 | A? | In part | | half | |', /"What we know"/],
    ['| TQ-1 | A? | No proof | nothing | | |', /which proof/],
    ['| TQ-1 | A? | Does not apply | | | |', /no reason/],
    ['| TQ-1 | A? | Not asked yet | a test | | |', /did look/],
    ['| TQ-1 | A? | Not asked yet | | a test | |', /did look/],
    ['| TQ-1 | | Not built | | | |', /no question/],
    ['| TQ-1 | A? | Not built | | |', /5 cells/],
    ['| TQ-01 | A? | Not built | | | |', /not of the form/],
    ['| TQ-1 | A? | Not built | | | MN-M7 |', /MN-M7, which is not in the list/],
    ['| TQ-1 | A? | Not built | | | RSK-2 |', /RSK-2, which is not in the risk/],
  ];
  for (const [row, wanted] of cases) {
    const errors = formErrors(project([row]));
    assert.equal(errors.length, 1, `${row}: ${errors}`);
    assert.match(errors[0], wanted);
    assert.match(errors[0], /^docs\/verification\/test-questions\.md:15 /);
  }
  assert.match(formErrors(project([GOOD[3], GOOD[3]]))[0], /given twice, first in line 15/);
});

test('NF-OPS31: "Proven" fails while a harm it names is open: not tried, not noticed, or without a proof', () => {
  const says = (id) => formErrors(project([`| TQ-1 | A? | Proven | \`a.test.mjs\` | | ${id} |`]));
  assert.deepEqual(says('MN-M1'), []);
  assert.deepEqual(says('MN-D1'), [], 'a dropped harm is not open');
  for (const id of ['MN-M2', 'MN-A1']) assert.match(says(id)[0], new RegExp(`the harm ${id} is still open`));
  const harms = PROJECT[FILES.harms].replace('Noticed, B-01', 'Not noticed, B-01');
  const list = (text) => formErrors(project(GOOD, { more: { [FILES.harms]: text } }));
  assert.match(list(harms)[0], /MN-M1 is still open/);
  const word = PROJECT[FILES.harms].replace('| A wrong total | `orders.test.mjs` | Noticed, B-01 |', '| Dropped calls are charged | **Empty** | Not tried |');
  assert.match(list(word)[0], /MN-M1 is still open/, 'the word in the text of a harm does not drop it');
  assert.match(list(`${PROJECT[FILES.harms]}| MN-M2 | Again | \`x\` | Noticed | | |\n`)[0], /must-never-happen\.md:1 MN-M2 is given twice/);
});

test('NF-OPS31: a missing table, method list or date does not pass in silence', () => {
  assert.match(formErrors(project([]))[0], /no question was found/);
  assert.match(formErrors(project(GOOD, { head: HEAD.replace('What is missing', 'Gap') }))[0], /has other columns/);
  assert.match(formErrors(project(GOOD, { head: `#### Deeper\n\n${HEAD}` }))[0], /stands under no heading of its own/);
  assert.match(formErrors(project(['| Q-9 | A? | Yes | | | |']))[0], /"Q-9" is not of the form/);
  assert.match(formErrors(project(GOOD, { more: { [FILES.strategy]: '# Empty\n' } }))[0], /testing-strategy\.md:1 no table/);
  assert.match(formErrors(project(GOOD, { more: { [FILES.recipes]: '# Empty\n' } }))[0], /test-recipes\.md:1 no table/);
  assert.match(formErrors(project(GOOD, { answered: '' }))[0], /"Last answered:" is missing/);
  assert.match(formErrors(project(GOOD, { answered: 'Last answered: never' }))[0], /says never/);
  assert.deepEqual(formErrors(project([GOOD[4], GOOD[5]], { answered: 'Last answered: never' })), [], 'the owner may strike a question first');
});

test('NF-OPS31: a harm under no question is reported; an example in a code block and a dropped harm are not', () => {
  assert.deepEqual(notes(project()), [
    'MN-A1 stands under no question: The export stops',
    '1 of 6 questions are not asked yet',
  ]);
});

test('NF-OPS31: a row that breaks the form stops the page and `npm run trace`', () => {
  const root = mkdtempSync(join(tmpdir(), 'questions-kit-')), out = join(root, 'page.html');
  TMP.push(root);
  const skip = /(^|[/\\])(node_modules|\.git|dist)$/;
  cpSync(ROOT, join(root, 'kit'), { recursive: true, filter: (x) => !skip.test(x) });
  const run = (script, ...args) => spawnSync(process.execPath, [join(root, 'kit/scripts', script), ...args], { encoding: 'utf8' });
  assert.equal(run('questions.mjs', '--out', out).status, 0);
  assert.ok(existsSync(out));
  assert.equal(run('trace.mjs').status, 0);
  rmSync(out);
  const file = join(root, 'kit', FILES.questions);
  writeFileSync(file, readFileSync(file, 'utf8').replace(/^(\| TQ-1 \|.*?\|).*$/m, '$1 Yes | | | |'));
  assert.equal(run('questions.mjs', '--out', out).status, 1);
  assert.ok(!existsSync(out), 'no page is written');
  const trace = run('trace.mjs');
  assert.equal(trace.status, 1);
  assert.match(trace.stderr, /FORM docs\/verification\/test-questions\.md:\d+ TQ-1 has the answer "Yes"/);
});

/* ---------- the page ---------- */
const FACTS = { app: 'Shop', repo: 'https://github.com/o/r', commit: 'a'.repeat(40), commitDate: '2026-01-03T00:00:00Z', changed: false };

test('NF-OPS31: the page is one file, asks no other address, and no text of the project can end its script', () => {
  const evil = "</script><script>alert(1)</script> $& $' <!--PART:script-->";
  const html = page({ ...FACTS, app: evil }, project());
  assert.equal(JSON.parse(html.match(/id="data">([\s\S]*?)<\/script>/)[1]).app, evil);
  assert.equal(html.match(/<script/g).length, 2, 'the data and the code, nothing else');
  assert.doesNotMatch(html, /<!--PART:|<link|@import|<script[^>]*\ssrc=/);
  assert.match(html, /connect-src 'none'/);
  const code = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
  assert.doesNotThrow(() => new Script(code));
});

/** Runs the page's code on a stand-in for the browser's document. Gives the parts of the page and its listeners. */
function open(q, { facts = FACTS, stored = null } = {}) {
  const parts = new Map(), on = {}, store = new Map(stored ? [[`test-questions:${facts.app}`, stored]] : []);
  const element = (text = '') => ({ textContent: text, innerHTML: '', value: '', dataset: {}, setAttribute() {}, scrollIntoView() {}, select() {} });
  const find = (s) => parts.get(s) ?? parts.set(s, element()).get(s);
  const html = page(facts, q);
  find('#data').textContent = html.match(/id="data">([\s\S]*?)<\/script>/)[1];
  const document = { querySelector: find, querySelectorAll: () => [], addEventListener: (name, f) => (on[name] = f) };
  const localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const code = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
  runInContext(code, createContext({ document, window: {}, localStorage, URL }));
  const press = (dataset, id = '') => on.click({ target: { closest: () => ({ dataset, id }) } });
  return { find, on, press, store, all: () => [...parts.values()].map((x) => x.innerHTML).join('\n') };
}

test('NF-OPS31: the page holds every question, method and recipe, and the head counts what applies', () => {
  const { find } = open(project()), list = find('#list').innerHTML;
  for (const x of allQuestions(project())) assert.ok(list.includes(`id="${x.id}"`) && list.includes(x.question), x.id);
  assert.equal(find('#title').textContent, '1 of 5 questions has a proof', 'the one that does not apply is not counted');
  assert.match(find('#lead').textContent, /^1 question proven in part, 1 without a proof, 1 about parts that are not built, 1 not asked yet\.$/);
  for (const m of project().methods) assert.ok(find('#steps').innerHTML.includes(m.asks), m.method);
  for (const r of project().recipes) for (const text of Object.values(r)) assert.ok(find('#recipe-list').innerHTML.includes(text), text);
  assert.match(open(project([GOOD[5]])).find('#title').textContent, /Nobody has looked yet/);
});

test('NF-OPS31: every text of the project and of the reader is escaped', () => {
  const evil = `"'<evil>`, plant = (x) => {
    if (typeof x === 'string') return x + evil;
    if (Array.isArray(x)) return x.map(plant);
    return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, typeof v === 'object' || !['answer', 'line', 'cells'].includes(k) ? plant(v) : v]));
  };
  const q = project(), { topics, methods, recipes, answered } = plant({ topics: q.topics, methods: q.methods, recipes: q.recipes, answered: q.answered });
  const stored = JSON.stringify({ q: { [`TQ-1${evil}`]: { note: evil } }, missing: evil });
  const html = open({ topics, methods, recipes, answered }, { facts: { ...FACTS, commit: evil, commitDate: evil }, stored }).all();
  assert.ok(html.split('&#60;evil').length > 40, 'the planted text is on the page');
  assert.doesNotMatch(html, /<evil|'&#60;evil|"(?:'|&#39;)&#60;evil/, 'no bracket and no quote mark of a text is left as it is');
});

test('NF-OPS31: a link goes to the file on GitHub or to https, never to a script', () => {
  const rows = ['| TQ-1 | A? | Proven | [near](vv-method.md#x) [up](../rules.md) [out](https://example.org/a?b=1&c=2) [bad](javascript:alert) | | |'];
  const html = open(project(rows)).find('#list').innerHTML;
  const at = `https://github.com/o/r/blob/${'a'.repeat(40)}/docs`;
  assert.ok(html.includes(`href="${at}/verification/vv-method.md#x"`));
  assert.ok(html.includes(`href="${at}/rules.md"`));
  assert.ok(html.includes('href="https://example.org/a?b=1&#38;c=2"'));
  assert.doesNotMatch(html, /href="javascript/);
  assert.ok(html.includes('</a> bad</dd>'), 'the text stays, without a link');
  assert.doesNotMatch(open(project(rows), { facts: { ...FACTS, repo: '' } }).find('#list').innerHTML, /href="(?!https:\/\/example)/);
});

test('NF-OPS31: a remark is kept in the browser, stands in the text to copy, and comes back after a reload', async () => {
  const at = open(project());
  assert.equal(at.find('#text').value, '');
  await at.press({ q: 'TQ-2', view: 'I doubt it' });
  at.on.input({ target: { id: 'note-TQ-2', dataset: { note: 'TQ-2' }, value: ' The bank said no ' } });
  at.on.input({ target: { id: 'missing', dataset: {}, value: 'Who pays the tax?' } });
  const text = 'My remarks on the testing questions of Shop, page of commit aaaaaaa:\n- TQ-2 (In part) Can one order be charged twice?\n  I doubt it: The bank said no\n- Missing question: Who pays the tax?';
  assert.equal(at.find('#text').value, text);
  const again = open(project(), { stored: at.store.get('test-questions:Shop') });
  assert.equal(again.find('#text').value, text);
  assert.equal(open(project(), { stored: '{broken' }).find('#text').value, '', 'a broken store does not stop the page');
  again.press({}, 'clear');
  assert.equal(again.find('#text').value, text, 'the first press only asks');
});
