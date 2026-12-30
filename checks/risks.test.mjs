// The risk register and its web page (risk-management.md s. 5.4 and 9, NF-OPS35). The first test reads this repository;
// the others read a small made-up register in a temporary folder, with the kit's own method file.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { Script, createContext, runInContext } from 'node:vm';
import { ROOT } from './config.mjs';
import { COLUMNS, FILE, METHOD, formErrors, notes, readRisks, worstFirst } from './risks.mjs';
import { BANDS, groups, page } from '../scripts/risks.mjs';

const NAMES = Object.keys(COLUMNS), KEYS = Object.values(COLUMNS);
const BASE = { id: 'RSK-1', cat: 'SEC', risk: 'Because of X, Y may happen', source: '[plan](../plan.md)', objectives: 'O2, O3', s: 9, o: 4, d: 4, ap: 'H', notice: 'An alarm', controls: 'A lock on `main`', treatment: 'Buy a key', by: '', interval: '1 month', triggers: 'A new door', last: '', next: '', state: 'Proposed' };
const PLAIN = '| RSK-1 | The door is open | Anyone can walk in | A lock | Buy a key now |';
const TMP = [];
test.after(() => TMP.forEach((d) => rmSync(d, { recursive: true, force: true })));
const folder = () => {
  const root = mkdtempSync(join(tmpdir(), 'risks-'));
  TMP.push(root);
  return root;
};

/** The method with the owner's placeholder back in: after `npm run init` the file holds a name, and these tests bring their own. */
const METHOD_TEXT = readFileSync(join(ROOT, METHOD), 'utf8').replace(/^(\| 9 \| ).*?('s data seen)/m, `$1{{${'OWNER'}}}$2`);

/** Reads a made-up register. Each row is BASE with the given cells. */
function register(rows = [{}], { plain = [PLAIN], names = NAMES, more = [], method = METHOD_TEXT } = {}) {
  const root = folder();
  const line = (r) => `| ${[...KEYS.map((k) => ({ ...BASE, ...r })[k]), ...more.map(([, text]) => text)].join(' | ')} |`;
  const head = [...names, ...more.map(([name]) => name)];
  const text = `# Risks of {{${'OWNER'}}}\n\n## In plain words\n\n| ID | In plain words | What it would mean | What protects us today | What is planned |\n|---|---|---|---|---|\n${plain.join('\n')}\n
## Register\n\n| ${head.join(' | ')} |\n|${'---|'.repeat(head.length)}\n${rows.map(line).join('\n')}\n
## Uncertainties\n\n| Risk | Passed | What we do not know |\n|---|---|---|\n| RSK-1 | F001 B3 | The weather |\n`;
  for (const [path, x] of [[FILE, text], [METHOD, method]]) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), x);
  }
  return readRisks(root, 'Dana');
}
const one = (cells) => formErrors(register([cells]));

test('NF-OPS35: this project\'s register keeps the form; what to look at is reported', (t) => {
  const q = readRisks(ROOT);
  assert.deepEqual(formErrors(q), []);
  const rows = readFileSync(join(ROOT, FILE), 'utf8').split('## Register')[1].split('\n## ')[0].match(/^\| \**RSK-/gm).length;
  assert.equal(q.risks.length, rows, 'every row of the register is read');
  for (const x of notes(q)) t.diagnostic(`report ${x}`);
});

test('NF-OPS35: a row is read with the words of the scales, and a column of the project is kept', () => {
  const q = register([{ last: '2027-01-02', next: '2027-02-02' }], { more: [['Budget', '40 USD']] }), [r] = q.risks;
  assert.deepEqual(formErrors(q), []);
  assert.deepEqual([r.title, r.means, r.category, r.harms, r.waits], ['The door is open', 'Anyone can walk in', 'Security and privacy', ['Safe data', 'Bounded cost'], true]);
  assert.match(r.effect, /^Dana's data seen by someone else.*; or: Over \$1,000$/);
  assert.equal(r.often, '5 to 10 % a year');
  assert.match(r.noticed, /^The weekly run catches it/);
  assert.deepEqual(r.more, [['Budget', '40 USD']]);
});

test('NF-OPS35: the priority follows the table of the method, over every rating', () => {
  const { policy } = readRisks(ROOT);
  // The three published examples that the method names, then the edges of its bands.
  const known = [[9, 4, 3, 'H'], [9, 2, 2, 'L'], [8, 3, 3, 'L'], [10, 1, 10, 'L'], [9, 3, 7, 'H'], [9, 3, 6, 'M'], [9, 5, 1, 'M'], [6, 8, 5, 'H'], [6, 8, 4, 'M'], [6, 7, 1, 'L'], [3, 10, 5, 'M'], [3, 7, 10, 'L'], [1, 10, 10, 'L']];
  for (const [s, o, d, ap] of known) assert.equal(policy.ap(s, o, d), ap, `S ${s}, O ${o}, D ${d}`);
  for (let s = 1; s <= 10; s++) for (let o = 1; o <= 10; o++) for (let d = 1; d <= 10; d++) assert.match(policy.ap(s, o, d), /^[HML]$/, `S ${s}, O ${o}, D ${d}`);
});

test('NF-OPS35: a row that breaks the form is named, with its line', () => {
  const cases = [
    [{ id: 'RSK-01' }, /RSK-01 is not of the form/],
    [{ s: 11 }, /no whole number from 1 to 10 for S$/],
    [{ o: 0, d: '' }, /for O, D$/],
    [{ o: '4.5' }, /for O$/],
    [{ ap: 'M' }, /priority "M", but the table of .* gives H for S 9, O 4, D 4/],
    [{ ap: '' }, /priority "", but the table/],
    [{ ap: 'C' }, /Critical \(C\) with severity 9; C needs 10/],
    [{ s: 10, ap: 'C', state: 'Accepted', by: 'Dana' }, /nobody accepts a C/],
    [{ state: 'Accepted' }, /"Accepted by" is empty/],
    [{ state: 'Open' }, /has the state "Open", which is none of: Proposed/],
    [{ next: 'in May' }, /"in May" under "Next review"/],
    [{ risk: '' }, /does not say what may happen/],
  ];
  for (const [cells, wanted] of cases) {
    const errors = one(cells).filter((x) => !/"In plain words" names/.test(x));
    assert.equal(errors.length, 1, `${JSON.stringify(cells)}: ${errors}`);
    assert.match(errors[0], wanted);
    assert.match(errors[0], /^docs\/risk\/risk-register\.md:\d+ /);
  }
  for (const good of [{ s: 10, ap: 'C', state: 'Treating' }, { state: 'Accepted', by: 'Dana, 2027-01-02: "yes"' }, { state: 'Closed 2027-01-02: sold' }, { s: '**9**', ap: '**H**' }]) assert.deepEqual(one(good), [], JSON.stringify(good));
  assert.match(formErrors(register([{}, {}])).join(), /RSK-1 is given twice, first in line \d+/);
  assert.match(one({ source: 'a | b' }).join(), /has 19 cells, not 18/);
});

test('NF-OPS35: a missing column, method table or plain line does not pass in silence', () => {
  assert.match(formErrors(register([{}], { names: NAMES.map((x) => (x === 'State' ? 'Status' : x)) }))[0], /lacks the columns State$/);
  assert.match(formErrors(readRisks(folder()))[0], /lacks the columns ID, Cat/);
  assert.match(formErrors(register([{}], { method: '# empty' })).join(), /gives none for S 9/);
  const words = (...plain) => formErrors(register([{}], { plain })).join();
  assert.match(words(PLAIN, PLAIN.replace('RSK-1', 'RSK-7')), /names RSK-7, which is not in the register/);
  assert.match(words(PLAIN, PLAIN), /names RSK-1 twice/);
  assert.match(words('| RSK-1 | The door is open | Anyone can walk in | | Buy a key |'), /empty cell for RSK-1/);
});

test('NF-OPS35: what to look at: a decision that waits, a late review, no plain words; a closed row is quiet', () => {
  const rows = [{}, { id: 'RSK-2', state: 'Treating', next: '2027-01-31' }, { id: 'RSK-3', state: 'Closed 2027-01-01: sold', next: '2026-01-01' }];
  assert.deepEqual(notes(register(rows), '2027-02-01'), [
    "1 wait for the owner's decision: RSK-1",
    'past the date of their review: RSK-2',
    'not in the table "In plain words", so the page shows the text of the register: RSK-2',
  ]);
  assert.equal(notes(register(rows), '2027-01-31').length, 2, 'the day itself is not late');
});

test('NF-OPS35: a plain line that is long, or names a file or an ID, is reported', () => {
  const hard = (cell) => notes(register([{}], { plain: [`| RSK-1 | ${cell} | It means | A lock | A key |`] }), '2027-02-01').some((x) => /more than 20 words in a cell, a file name or an ID: RSK-1/.test(x));
  assert.ok(!hard(Array(20).fill('word').join(' ')));
  for (const cell of [Array(21).fill('word').join(' '), 'See rules.md', 'As NF-PRE5 says', 'Run `npm`']) assert.ok(hard(cell), cell);
  assert.ok(!notes(readRisks(ROOT)).some((x) => /more than 20 words|not in the table/.test(x)), 'the lines of this register keep the rule');
});

test('NF-OPS35: the bands of the grid are those of the method', () => {
  const { policy } = readRisks(ROOT), lows = (list) => list.map(([n]) => n).sort((a, b) => a - b);
  // A band may join rows of the priority table, never split one: within a row all ratings have the same priorities.
  const same = (a, b, at) => [...Array(10).keys()].every((x) => [...Array(10).keys()].every((d) => at(a, x + 1, d + 1) === at(b, x + 1, d + 1)));
  const starts = (at) => [...Array(9).keys()].map((n) => n + 2).filter((n) => !same(n, n - 1, at));
  for (const n of lows(BANDS.bad).slice(1)) assert.ok(starts((s, o, d) => policy.ap(s, o, d)).includes(n), `severity ${n}`);
  assert.deepEqual(lows(BANDS.often).slice(1), starts((o, s, d) => policy.ap(s, o, d)));
  // The names of the bands repeat the words of the scale at their edges.
  const often = Object.fromEntries(BANDS.often);
  assert.match(policy.often.get(1), /^Prevented/);
  assert.match(policy.often.get(3), new RegExp(` to ${often[2].match(/\d+/)[0]} % a year$`));
  assert.ok(policy.often.get(4).startsWith(often[4].match(/\d+/)[0]) && policy.often.get(5).endsWith(often[4].replace(/^5/, '10')));
  assert.match(policy.often.get(6), new RegExp(`\\(${often[6].match(/\d+/)[0]} to `));
  assert.ok(often[8].startsWith(policy.often.get(8)));
});

test('NF-OPS35: a row that breaks the form stops the page and `npm run trace`', () => {
  const root = folder(), out = join(root, 'page.html'), skip = /(^|[/\\])(node_modules|\.git|dist)$/;
  cpSync(ROOT, join(root, 'kit'), { recursive: true, filter: (x) => !skip.test(x) });
  const run = (script, ...args) => spawnSync(process.execPath, [join(root, 'kit/scripts', script), ...args], { encoding: 'utf8' });
  assert.equal(run('risks.mjs', '--out', out).status, 0);
  assert.ok(existsSync(out));
  assert.equal(run('trace.mjs').status, 0);
  rmSync(out);
  const file = join(root, 'kit', FILE);
  writeFileSync(file, `${readFileSync(file, 'utf8').split('## Register')[0]}## Register\n\n| ${NAMES.join(' | ')} |\n|${'---|'.repeat(NAMES.length)}\n| ${KEYS.map((k) => ({ ...BASE, ap: 'L' })[k]).join(' | ')} |\n`);
  assert.equal(run('risks.mjs', '--out', out).status, 1);
  assert.ok(!existsSync(out), 'no page is written');
  const trace = run('trace.mjs');
  assert.equal(trace.status, 1);
  assert.match(trace.stderr, /FORM docs\/risk\/risk-register\.md:\d+ RSK-1 has the priority "L"/);
});

/* ---------- the page ---------- */
const FACTS = { app: 'Shop', repo: 'https://github.com/o/r', commit: 'a'.repeat(40), commitDate: '2026-01-03T00:00:00Z', changed: false };
const MIXED = [
  { id: 'RSK-1', s: 4, o: 6, d: 4, ap: 'M' }, { id: 'RSK-2' }, { id: 'RSK-3', s: 2, o: 2, ap: 'L' }, { id: 'RSK-4', s: 10, o: 1, ap: 'C' },
  { id: 'RSK-5', state: 'Treating' }, { id: 'RSK-6', state: 'Accepted', by: 'Dana' }, { id: 'RSK-7', state: 'Closed 2027-01-01: sold' }, { id: 'RSK-8', state: 'Treating', s: 10, o: 2, ap: 'C' },
  { id: 'RSK-9', state: 'Treating', s: 10 },
];

test('NF-OPS35: each risk stands in one group; those that wait for the owner come first, worst first', () => {
  const q = register(MIXED);
  assert.deepEqual(formErrors(q), []);
  assert.deepEqual(groups(q).map((g) => [g.name, g.questions.map((r) => r.id)]), [
    ['Critical: first of all', ['RSK-4']],
    ['Waiting for your decision', ['RSK-2', 'RSK-1']],
    ['Being treated', ['RSK-8', 'RSK-9', 'RSK-5']],
    ['Low, not accepted yet', ['RSK-3']],
    ['Accepted', ['RSK-6']],
    ['Closed', ['RSK-7']],
  ]);
  const real = readRisks(ROOT);
  assert.deepEqual(groups(real).flatMap((g) => g.questions.map((r) => r.id)).sort(), real.risks.map((r) => r.id).sort());
  assert.equal(worstFirst(real.risks)[0].ap, real.risks.some((r) => r.ap === 'C') ? 'C' : 'H');
});

test('NF-OPS35: the page is one file, asks no other address, and no text of the project can end its script', () => {
  const evil = "</script><script>alert(1)</script> $& $' <!--PART:script-->";
  const html = page({ ...FACTS, app: evil }, register());
  assert.equal(JSON.parse(html.match(/id="data">([\s\S]*?)<\/script>/)[1]).app, evil);
  assert.equal(html.match(/<script/g).length, 2, 'the data and the code, nothing else');
  assert.doesNotMatch(html, /<!--PART:|<link|@import|<script[^>]*\ssrc=/);
  assert.match(html, /connect-src 'none'/);
  assert.doesNotThrow(() => new Script(html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'))));
});

/** Runs the page's code on a stand-in for the browser's document. Gives its parts and a way to press a button. */
function open(q, facts = FACTS) {
  const parts = new Map(), on = {};
  const element = () => ({ textContent: '', innerHTML: '', value: '', dataset: {}, setAttribute() {}, scrollIntoView() {}, select() {}, insertAdjacentHTML(_, x) { this.innerHTML += x; } });
  const find = (s) => parts.get(s) ?? parts.set(s, element()).get(s);
  const html = page(facts, q);
  find('#data').textContent = html.match(/id="data">([\s\S]*?)<\/script>/)[1];
  const document = { querySelector: find, querySelectorAll: () => [], addEventListener: (name, f) => (on[name] ??= []).push(f) };
  const code = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
  runInContext(code, createContext({ document, window: {}, navigator: {}, localStorage: { getItem: () => null, setItem() {} }, URL }));
  const press = (dataset, id = '') => Promise.all(on.click.map((f) => f({ target: { closest: () => ({ dataset, id }) } })));
  return { find, press, all: () => [...parts.values()].map((x) => x.innerHTML).join('\n') };
}

test('NF-OPS35: the page holds every risk with its ratings in words, and the grid every open one', () => {
  const at = open(register(MIXED)), list = at.find('#list').innerHTML, grid = at.find('#map').innerHTML;
  assert.equal(at.find('#title').textContent, '3 risks wait for your decision');
  assert.equal(at.find('#lead').textContent, '1 of them is critical, and nobody may accept it. 1 is high. 8 risks are open in all.');
  for (const { id } of MIXED) assert.ok(list.includes(`id="${id}"`), id);
  assert.match(list, /The door is open<em>Anyone can walk in<\/em>/);
  const fact = (html, name) => html.match(new RegExp(`<dt>${name}</dt><dd>(.*?)</dd>`))?.[1];
  assert.deepEqual(['What protects us today', 'What is planned', 'For the threads: controls', 'For the threads: treatment'].map((x) => fact(open(register()).find('#list').innerHTML, x)), ['A lock', 'Buy a key now', 'A lock on <code>main</code>', 'Buy a key']);
  const dark = open(register([{}], { plain: [] })).find('#list').innerHTML;
  assert.deepEqual(['What protects us today', 'What is planned', 'For the threads: controls'].map((x) => fact(dark, x)), ['A lock on <code>main</code>', 'Buy a key', undefined], 'without a plain line the register speaks');
  assert.match(list, /<b>9 of 10\.<\/b> On this scale, 9 means: Dana&#39;s data seen/);
  assert.match(list, /href="https:\/\/github\.com\/o\/r\/blob\/a+\/docs\/plan\.md"/);
  assert.deepEqual([...grid.matchAll(/data-go="(RSK-\d)"/g)].map((x) => x[1]).sort(), ['RSK-1', 'RSK-2', 'RSK-3', 'RSK-4', 'RSK-5', 'RSK-6', 'RSK-8', 'RSK-9'], 'a closed risk is not on the grid');
  const cells = grid.split('<div>').slice(1); // 4 rows of 5: the first row is the worst
  assert.match(cells[2], /RSK-2/, 'S 9, O 4: first row, third column');
  assert.match(cells[13], /RSK-1/, 'S 4, O 6: third row, fourth column');
  assert.match(cells[16], /RSK-3/, 'S 2, O 2: last row, second column');
  assert.equal(open(register()).find('#lead').textContent, '1 of them is high: start there. 1 risk is open in all.');
  assert.equal(open(register([{ state: 'Treating' }])).find('#title').textContent, 'No risk waits for your decision');
});

test('NF-OPS35: only a risk that waits for the owner can be accepted, never a Critical one', async () => {
  const at = open(register(MIXED)), list = at.find('#list').innerHTML;
  const views = (id) => [...list.split(`id="${id}"`)[1].split('</details>')[0].matchAll(/data-view="([^"]+)"/g)].map((x) => x[1]);
  assert.ok(views('RSK-2').includes('I accept this risk') && views('RSK-1').includes('I accept this risk'));
  for (const id of ['RSK-3', 'RSK-4', 'RSK-5', 'RSK-6', 'RSK-7', 'RSK-8']) assert.ok(!views(id).includes('I accept this risk'), id);
  assert.ok(views('RSK-2').includes('Do what is planned'));
  const asks = (treatment, plan) => /data-view="(Do what is planned|I want more protection)"/.exec(open(register([{ treatment }], { plain: plan ? [PLAIN.replace('Buy a key now', plan)] : [] })).find('#list').innerHTML)[1];
  assert.equal(asks('Accepted with the fallback', 'Nothing more. Possible: a bell'), 'I want more protection', 'the plain plan decides');
  for (const plan of ['Nothing more', 'Nothing more, while you are the only member']) assert.equal(asks('Buy a key', plan), 'I want more protection', plan);
  assert.equal(asks('Accept, and buy a key', 'Buy a key'), 'Do what is planned', 'the plain plan decides');
  assert.equal(asks('Accept. Option: a bell'), 'I want more protection', 'without a plain line the register decides');
  assert.equal(asks('Detection built (R1)'), 'I want more protection');
  assert.equal(asks('Buy a key'), 'Do what is planned');
  await at.press({ q: 'RSK-2', view: 'I accept this risk' });
  assert.equal(at.find('#text').value, 'My remarks on the risks of Shop, page of commit aaaaaaa:\n- RSK-2 (High) Because of X, Y may happen\n  I accept this risk');
});

test('NF-OPS35: every text of the project is escaped', () => {
  const evil = `"'<evil>`, texts = Object.fromEntries(['risk', 'source', 'notice', 'controls', 'treatment', 'by', 'interval', 'triggers'].map((k) => [k, `${BASE[k]}${evil}`]));
  const q = register([{ ...texts, cat: evil }], { plain: [`| RSK-1 | A${evil} | B${evil} | C${evil} | D${evil} |`], more: [[`New${evil}`, evil]] });
  const html = open(q, { ...FACTS, app: evil, commit: evil, commitDate: evil }).all();
  assert.ok(html.split('&#60;evil').length > 12, 'the planted text is on the page');
  assert.doesNotMatch(html, /<evil|'&#60;evil|"(?:'|&#39;)&#60;evil/, 'no bracket and no quote mark of a text is left as it is');
});
