// The questions of each role and their web page (role-questions.md s. 1, 3 and 5, NF-OPS32). The first test reads this
// repository; the others read a small made-up project in a temporary folder, so they hold whatever this project says.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { Script, createContext, runInContext } from 'node:vm';
import { ROOT } from './config.mjs';
import { allQuestions } from './questions.mjs';
import { FILE, formErrors, notes, readRoles } from './role-questions.mjs';
import { page } from '../scripts/role-questions.mjs';

const Q = (n) => `RQ-${n}`; // never written out: a title of this file that named one would count as its test
const row = (n, ...cells) => `| ${[Q(n), ...cells].join(' | ')} |`;
const HEAD = '| ID | Question | How they want to see it | Today | With approved designs | What answers it | What is missing, or why not |\n|---|---|---|---|---|---|---|\n';
const GOOD = [
  row(1, 'What did I pay?', 'A receipt', 'Yes', 'Yes', '`orders.total`', ''),
  row(2, 'Where is my order?', 'A timeline', 'Partly', 'Yes', '`orders.state`; F002 adds `steps.at`', ''),
  row(3, 'Did the letter arrive?', 'A tick', 'No', 'Partly', 'F003: `letters.sent_at`', 'The proof of the post'),
  row(4, 'Who looked at my address?', 'A list', 'No', 'No', '', 'No row is written'),
  row(5, 'Where did visitors come from?', 'A ranking', 'No', 'Left open', '', 'Decided on 2 January'),
  row(6, 'Which advice did the AI give?', 'Both sides', 'Does not apply', 'Does not apply', '', 'The shop has no AI'),
];
const FINANCE = row(500, 'Which tax do we owe?', 'An amount', 'Not asked yet', 'Not asked yet', '', '');
const GAP = `| **No trace** | ${Q(4)} | Nobody can say it | One row for each look | |`;
const WISH = `| **Know, or forget** | ${Q(4)}, ${Q(5)} | One wants it, one must prevent it | Totals only | |`;
const REGISTER = 'docs/requirements/feature-register.md', TESTS = 'checks/shop.test.mjs', SPEC = 'docs/specs/orders.md';
const PROJECT = {
  [REGISTER]: '| F | Title | Priority | Maturity |\n|---|---|---|---|\n| F002 | Steps | High | M3 |\n| F003 | Letters | High | M3 |\n| F004 | Tax | High | M2 |\n| F005 | Gifts | High | M4 |\n',
  [TESTS]: `test('F002-R1: ${Q(1)}, the receipt shows the total', () => {});\ntest.skip('F002-R2: ${Q(2)}, later', () => {});\n`,
  [SPEC]: `# Orders\n\n**Questions.** Answers: ${Q(2)}.\n`,
};
const TMP = [];
test.after(() => TMP.forEach((d) => rmSync(d, { recursive: true, force: true })));

/** Reads a made-up project whose first role asks the given rows. */
function project(rows = GOOD, { answered = 'Last answered: 2026-01-02', head = HEAD, spoken = 'Spoken to: two buyers, 1 January', finance = 'Spoken to: nobody yet', gaps = [GAP], wishes = [WISH], more = {} } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'roles-'));
  TMP.push(root);
  const table = (names, list) => `| ${names.join(' | ')} |\n|---|---|---|---|---|\n${list.join('\n')}\n`;
  const text = `# Roles\n\n${answered}\n\n| Answer | Use it when |\n|---|---|\n| Yes | {{${'OWNER'}}} can ask |\n
## Gaps\n\n${table(['Gap', 'Questions', 'Why it matters', 'Proposal', 'Decision'], gaps)}
## Wishes\n\n${table(['Wishes', 'Questions', 'The conflict', 'A way to hold both', 'Decision'], wishes)}
### Buyer\n\nSomebody who buys.\n\n${spoken}\n\n${head}${rows.join('\n')}\n\n### Finance\n\nPays for {{${'OWNER'}}}.\n\n${finance}\n\n${HEAD}${FINANCE}\n`;
  for (const [path, x] of Object.entries({ ...PROJECT, [FILE]: text, ...more })) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), x);
  }
  return readRoles(root, 'Dana');
}
/** The errors of one row that stands in for the first one. */
const one = (...cells) => formErrors(project([row(1, 'A?', 'A list', ...cells)], { gaps: [], wishes: [], more: { [SPEC]: '' } }));

test('NF-OPS32: this project\'s list keeps the form; what to look at is reported', (t) => {
  const q = readRoles(ROOT);
  assert.deepEqual(formErrors(q), []);
  const rows = readFileSync(join(ROOT, FILE), 'utf8').match(/^\| \**RQ-/gm).length;
  assert.equal(allQuestions(q).length, rows, 'every row of the file is read');
  for (const x of notes(q)) t.diagnostic(`report ${x}`);
});

test('NF-OPS32: a list in good form passes, and its parts are read', () => {
  const q = project();
  assert.deepEqual(formErrors(q), []);
  assert.deepEqual(q.topics.map((t) => [t.name, t.about, t.spoken, t.questions.length]), [
    ['Buyer', 'Somebody who buys.', 'two buyers, 1 January', 6],
    ['Finance', 'Pays for Dana.', 'nobody yet', 1],
  ]);
  assert.deepEqual([q.gaps.length, q.wishes.length, q.answered], [1, 1, '2026-01-02']);
});

test('NF-OPS32: "Yes" for today needs a test that runs and names the question in its title', () => {
  const yes = ['Yes', 'Yes', '`orders.total`', ''];
  assert.deepEqual(one(...yes), []);
  const tests = (text) => formErrors(project([GOOD[0]], { gaps: [], wishes: [], more: { [SPEC]: '', [TESTS]: text } }));
  const title = `'F002-R1: ${Q(1)}, the total'`;
  assert.deepEqual(tests(`test(${title}, () => {});\n`), []);
  assert.deepEqual(tests(`test('F002-R1 F002-R2: ${Q(9)} and ${Q(1)}', () => {});\n`), []);
  for (const options of ['{ skip: false }', '{ timeout: 5, todo: false }', '{ concurrency: 2 }']) assert.deepEqual(tests(`test(${title}, ${options}, () => {});\n`), [], options);
  assert.deepEqual(tests(`const all = 'checks/*.mjs';\ntest(${title}, () => {}); /* on */\n`), []);
  assert.deepEqual(tests(`test(${title}, () => {\n  call({ skip: true });\n});\n`), [], 'an option of a call inside the test');
  const suite = (text) => formErrors(project([GOOD[0]], { gaps: [], wishes: [], more: { [SPEC]: '', [TESTS]: '', 'checks/browser/shop.py': text } }));
  assert.deepEqual(suite(`ok(${title}, seen)\n`), []);
  assert.match(suite(`# ok(${title}, seen)\n`).join(), /no test that runs/);
  const off = ['{ skip: true }', '{ todo: true }', "{ skip: on ? false : 'off' }", '{ skip }', '{ timeout: 5, skip: "later" }', '{\n  todo: true,\n}'].map((x) => `test(${title}, ${x}, () => {});\n`);
  off.push(`/*\ntest(${title}, () => {});\n*/\n`, `/* off\n  test(${title}, () => {}); */\ntest('F002-R9: on', () => {});\n`);
  for (const text of ['', `// ${Q(1)}\ntest('F002-R1: the total', () => {});\n`, `test('F002-R1: ${Q(10)}, another', () => {});\n`, `test.skip(${title}, () => {});\n`, `test.todo(${title});\n`, ...off]) {
    assert.match(tests(text).join(), /:\d+ RQ-1 says Yes under "Today", but no test that runs/, text);
  }
});

test('NF-OPS32: a design counts only when its feature is at M3, approved and not built', () => {
  assert.deepEqual(one('No', 'Yes', 'F002: `steps.at`', ''), []);
  assert.deepEqual(one('Partly', 'Yes', '`a.b`; F003 adds `c.d`', ''), []);
  for (const by of ['F004: `tax.sum`', 'F005: `gifts.at`', 'F009: `a.b`', '`steps.at`']) assert.match(one('No', 'Yes', by, '').join(), /names no feature of the register at M3, approved/, by);
});

test('NF-OPS32: a row that breaks the form is named, with its line', () => {
  const cases = [
    [['Perhaps', 'Yes', '`a.b`', ''], /"Perhaps" under "Today", which is none of: Yes/],
    [['No', 'Perhaps', '', 'x'], /"Perhaps" under "With approved designs"/],
    [['Left open', 'Left open', '', 'x'], /belongs under "With approved designs"/],
    [['Not asked yet', 'No', '', 'x'], /"Not asked yet" in one of the two/],
    [['No', 'Does not apply', '', 'x'], /"Does not apply" in one of the two/],
    [['Not asked yet', 'Not asked yet', '`a.b`', ''], /did look/],
    [['Not asked yet', 'Not asked yet', '', 'x'], /did look/],
    [['Does not apply', 'Does not apply', '', ''], /gives no reason/],
    [['Yes', 'Partly', '`a.b`', 'x'], /answered worse with the approved designs \(Partly\) than today \(Yes\)/],
    [['Yes', 'Left open', '`a.b`', 'x'], /answered worse with the approved designs \(Left open\) than today \(Yes\)/],
    [['Yes', 'Yes', 'the orders', ''], /names no table and field/],
    [['Partly', 'Partly', '', 'half'], /names no table and field/],
    [['Partly', 'Partly', '`a.b`', ''], /what is missing/],
    [['No', 'No', '', ''], /what is missing/],
    [['No', 'Left open', '', ''], /is left open, and gives no reason/],
  ];
  for (const [cells, wanted] of cases) {
    const errors = one(...cells);
    assert.equal(errors.length, 1, `${cells}: ${errors}`);
    assert.match(errors[0], wanted);
    assert.match(errors[0], /^docs\/requirements\/role-questions\.md:\d+ RQ-1 /);
  }
  assert.match(one('Not asked yet', 'Not asked yet', '')[0], /has 6 cells, not 7/);
  assert.match(formErrors(project([...GOOD, GOOD[5]]))[0], /RQ-6 is given twice/);
  assert.match(formErrors(project([...GOOD, GOOD[5].replace(Q(6), 'RQ-07')]))[0], /not of the form RQ-<number>/);
  assert.match(formErrors(project([...GOOD, row(7, '', 'x', 'Not asked yet', 'Not asked yet', '', '')]))[0], /RQ-7 has no question/);
});

test('NF-OPS32: a role that the app does not have strikes its questions; an answer under it is an error', () => {
  const q = project(GOOD, { finance: 'No such role: the shop keeps no books' });
  assert.deepEqual(formErrors(q), []);
  assert.deepEqual([q.topics[1].questions[0].today, q.topics[1].questions[0].missing], ['Does not apply', 'the shop keeps no books']);
  assert.match(formErrors(project(GOOD, { spoken: 'No such role: none' }))[0], /"Buyer" does not exist, but one of its questions has an answer/);
  assert.match(formErrors(project(GOOD, { spoken: '' }))[0], /"Buyer" has no line "Spoken to:"/);
});

test('NF-OPS32: a missing table or date, an unknown question and a stale gap do not pass in silence', () => {
  const says = (options) => formErrors(project(GOOD, options)).join('\n');
  assert.match(says({ answered: '' }), /"Last answered:" is missing/);
  assert.match(says({ answered: 'Last answered: never' }), /says never/);
  assert.match(says({ head: HEAD.replace('What answers it', 'Source') }), /has other columns/);
  assert.match(says({ head: `#### Deeper\n\n${HEAD}` }), /stands under no heading of its own/);
  assert.match(says({ gaps: [GAP.replace(Q(4), Q(77))] }), /"\*\*No trace\*\*" names RQ-77, which is not in the list/);
  assert.match(says({ gaps: [GAP.replace(Q(4), Q(2))] }), /is no gap for RQ-2, which says "Yes"/);
  assert.match(says({ gaps: [GAP.replace(Q(4), 'all')] }), /names no question/);
  assert.match(says({ gaps: [GAP.replace('Nobody can say it', '')] }), /lacks "Why it matters"/);
  assert.match(says({ gaps: [GAP.replace(/ \| \|$/, ' |')] }), /has 4 cells, not 5/);
  assert.match(says({ wishes: [WISH.replace('Totals only', '')] }), /lacks "A way to hold both"/);
  assert.match(says({ wishes: [WISH.replace(Q(5), Q(78))] }), /names RQ-78/);
  assert.match(says({ more: { [SPEC]: `**Questions**\n\nAnswers: ${Q(79)}\n` } }), /docs\/specs\/orders\.md:3 names RQ-79, which is not in/);
  const empty = formErrors(readRoles(mkdtemp())).join('\n');
  for (const wanted of [/no question was found/, /no table with the columns Gap, /, /no table with the columns Wishes, /]) assert.match(empty, wanted);
});
const mkdtemp = () => {
  const root = mkdtempSync(join(tmpdir(), 'roles-'));
  TMP.push(root);
  return root;
};

test('NF-OPS32: what to look at: no gap for a "No", a specification without the line, a role nobody was asked', () => {
  assert.deepEqual(notes(project(GOOD, { gaps: [] })), [
    'RQ-4 has no answer and stands in no gap: Who looked at my address?',
    'no line "**Questions**" in: docs/specs/orders.md',
    'nobody of these roles was asked: Finance',
    '1 of 7 questions are not asked yet',
  ]);
  const line = { [SPEC]: '**Questions** (the list). Answers: none.\n' };
  assert.deepEqual(notes(project(GOOD, { more: line, finance: 'No such role: no books' })), []);
});

test('NF-OPS32: a row that breaks the form stops the page and `npm run trace`', () => {
  const root = mkdtemp(), out = join(root, 'page.html'), skip = /(^|[/\\])(node_modules|\.git|dist)$/;
  cpSync(ROOT, join(root, 'kit'), { recursive: true, filter: (x) => !skip.test(x) });
  const run = (script, ...args) => spawnSync(process.execPath, [join(root, 'kit/scripts', script), ...args], { encoding: 'utf8' });
  assert.equal(run('role-questions.mjs', '--out', out).status, 0);
  assert.ok(existsSync(out));
  assert.equal(run('trace.mjs').status, 0);
  rmSync(out);
  const file = join(root, 'kit', FILE);
  writeFileSync(file, readFileSync(file, 'utf8').replace(/^(\| RQ-1 \|[^|]*\|[^|]*\|).*$/m, '$1 Perhaps | No | | |'));
  assert.equal(run('role-questions.mjs', '--out', out).status, 1);
  assert.ok(!existsSync(out), 'no page is written');
  const trace = run('trace.mjs');
  assert.equal(trace.status, 1);
  assert.match(trace.stderr, /FORM docs\/requirements\/role-questions\.md:\d+ RQ-1 has "Perhaps"/);
});

/* ---------- the page ---------- */
const FACTS = { app: 'Shop', repo: 'https://github.com/o/r', commit: 'a'.repeat(40), commitDate: '2026-01-03T00:00:00Z', changed: false };

test('NF-OPS32: the page is one file, asks no other address, and no text of the project can end its script', () => {
  const evil = "</script><script>alert(1)</script> $& $' <!--PART:script-->";
  const html = page({ ...FACTS, app: evil }, project());
  assert.equal(JSON.parse(html.match(/id="data">([\s\S]*?)<\/script>/)[1]).app, evil);
  assert.equal(html.match(/<script/g).length, 2, 'the data and the code, nothing else');
  assert.doesNotMatch(html, /<!--PART:|<link|@import|<script[^>]*\ssrc=/);
  assert.match(html, /connect-src 'none'/);
  assert.doesNotThrow(() => new Script(html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'))));
});

/** Runs the page's code on a stand-in for the browser's document. Gives its parts and a way to press a button. */
function open(q, { facts = FACTS, copies = true } = {}) {
  const parts = new Map(), on = {}, copied = [];
  const element = () => ({ textContent: '', innerHTML: '', value: '', dataset: {}, setAttribute() {}, scrollIntoView() {}, select() {} });
  const find = (s) => parts.get(s) ?? parts.set(s, element()).get(s);
  const html = page(facts, q);
  find('#data').textContent = html.match(/id="data">([\s\S]*?)<\/script>/)[1];
  const document = { querySelector: find, querySelectorAll: () => [], addEventListener: (name, f) => (on[name] ??= []).push(f) };
  const clipboard = { writeText: async (text) => { if (!copies) throw new Error('refused'); copied.push(text); } };
  const code = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
  runInContext(code, createContext({ document, window: {}, navigator: { clipboard }, localStorage: { getItem: () => null, setItem() {} }, URL }));
  const send = (name, target) => Promise.all(on[name].map((f) => f({ target })));
  const press = (dataset, id = '') => send('click', { closest: () => ({ dataset, id }) });
  return { find, press, send, copied, all: () => [...parts.values()].map((x) => x.innerHTML).join('\n') };
}

test('NF-OPS32: the page holds every question, gap and wish, and counts for today or with the approved designs', async () => {
  const q = project(), at = open(q), list = at.find('#list').innerHTML;
  for (const x of allQuestions(q)) assert.ok(list.includes(`id="${x.id}"`) && list.includes(x.question), x.id);
  assert.match(list, /Today: Partly<\/span>.*With approved designs: Yes/);
  assert.equal(at.find('#title').textContent, 'Our data answers 1 of 6 questions');
  assert.equal(at.find('#lead').textContent, '1 in part, 3 not at all, 0 left open on purpose, 1 not asked yet.');
  await at.press({ time: 'later' });
  assert.equal(at.find('#title').textContent, 'Our data will answer 2 of 6 questions');
  assert.equal(at.find('#lead').textContent, '1 in part, 1 not at all, 1 left open on purpose, 1 not asked yet.');
  assert.match(at.find('#gaps').innerHTML, /No trace.*data-go="RQ-4">Who looked at my address\?.*One row for each look.*Not decided yet/);
  assert.match(at.find('#wishes').innerHTML, /Know, or forget.*data-go="RQ-4".*data-go="RQ-5".*Totals only/);
  assert.match(at.find('#spoken').innerHTML, /^1 role of 2 was asked in person\. Claude wrote/);
  assert.match(at.find('#people').innerHTML, /Buyer<\/dt><dd>two buyers, 1 January/);
  assert.match(open(readRoles(ROOT)).find('#list').innerHTML, /id="RQ-1"/);
});

test('NF-OPS32: the interview sheet holds the questions of the chosen role and no answer', async () => {
  const at = open(project());
  at.find('#topic').value = '0';
  await at.press({}, 'sheet');
  const [text] = at.copied;
  assert.match(text, /^What do you want to know from Shop\?/);
  assert.match(text, /Buyer\n\nRQ-1 {2}What did I pay\?\n {2}Shown as: A receipt\n/);
  assert.doesNotMatch(text, /Finance|Which tax|orders\.total|No row is written|Partly|two buyers/);
  assert.equal(at.find('#sheetsaid').textContent, 'Copied');
  at.find('#topic').value = '';
  await at.press({}, 'sheet');
  assert.match(at.copied[1], /Finance\n\nRQ-500/);
  const refused = open(project(), { copies: false });
  await refused.press({}, 'sheet');
  assert.match(refused.find('#sheetsaid').textContent, /^Not copied/);
  assert.match(refused.find('#sheettext').value, /What did I pay/, 'the text can be copied by hand');
  const none = open(project(GOOD, { finance: 'No such role: no books' }));
  await none.press({}, 'sheet');
  assert.doesNotMatch(none.copied[0], /Finance/, 'a role that does not exist is not asked');
});

test('NF-OPS32: a remark names both answers in the text to copy', async () => {
  const at = open(project());
  await at.press({ q: Q(2), view: 'Do this first' });
  assert.equal(at.find('#text').value, 'My remarks on the questions of each role of Shop, page of commit aaaaaaa:\n- RQ-2 (Today: Partly, With approved designs: Yes) Where is my order?\n  Do this first');
});

test('NF-OPS32: every text of the project is escaped', () => {
  const evil = `"'<evil>`, plant = (x, key) => {
    if (typeof x === 'string') return ['id', 'today', 'later'].includes(key) ? x : x + evil; // the form check refuses any other ID or answer
    if (Array.isArray(x)) return x.map((y) => plant(y));
    return x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, plant(v, k)])) : x;
  };
  const { topics, gaps, wishes, answered } = project();
  const html = open(plant({ topics, gaps, wishes, answered }), { facts: { ...FACTS, commit: evil, commitDate: evil } }).all();
  assert.ok(html.split('&#60;evil').length > 40, 'the planted text is on the page');
  assert.doesNotMatch(html, /<evil|'&#60;evil|"(?:'|&#39;)&#60;evil/, 'no bracket and no quote mark of a text is left as it is');
});
