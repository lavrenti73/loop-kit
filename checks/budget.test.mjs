// The budget and its web page (docs/operations/budget.md, NF-OPS37). The first test reads this repository; the others
// read a small made-up budget in a temporary folder.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { Script, createContext, runInContext } from 'node:vm';
import { ROOT } from './config.mjs';
import { COST, FILE, LIMIT, PAYMENT, TOOLS, formErrors, notes, readBudget, waiting } from './budget.mjs';
import { groups, page } from '../scripts/budget.mjs';

const BASE = { id: 'COST-1', name: 'The cloud', gives: 'The app runs', tools: 'TOOL-1', paid: 'Each month', planned: '5', most: '20', stop: 'A cap in the account', basis: 'List price: [seller](https://x.example/p)', read: '2027-01-02', state: 'Approved', decided: '2027-01-03' };
const MONTH = { id: 'LIM-1', on: 'Each month', amount: '25', covers: 'All that repeats', decided: '2027-01-03' };
const ONCE = { id: 'LIM-2', on: 'One time', amount: 'Not set', covers: 'All that is bought once', decided: '' };
const PAY = { month: '2027-01', cost: 'COST-1', amount: '5.00', how: 'Billed', where: 'Bill of January' };
const TMP = [];
test.after(() => TMP.forEach((d) => rmSync(d, { recursive: true, force: true })));
const folder = () => {
  const root = mkdtempSync(join(tmpdir(), 'budget-'));
  TMP.push(root);
  return root;
};
const table = (columns, rows) => `| ${Object.keys(columns).join(' | ')} |\n|${'---|'.repeat(Object.keys(columns).length)}\n${rows.map((r) => `| ${Object.values(columns).map((k) => r[k]).join(' | ')} |\n`).join('')}`;
const write = (root, path, text) => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
};

/** Reads a made-up budget. Each cost is BASE with the given cells, each payment PAY; `tools` are [id, state]. */
function budget(costs = [{}], { paid = [], limits = [MONTH, ONCE], tools, currency = 'Currency: USD', change = (x) => x } = {}) {
  const root = folder();
  write(root, FILE, change(`# Budget of {{${'OWNER'}}}\n\n${currency}\n\n${table(LIMIT, limits)}\n${table(COST, costs.map((c) => ({ ...BASE, ...c })))}\n${table(PAYMENT, paid.map((p) => ({ ...PAY, ...p })))}`));
  if (tools) write(root, TOOLS, `| ID | Tool | State |\n|---|---|---|\n${tools.map(([id, state]) => `| ${id} | Name of ${id} | ${state} |\n`).join('')}\n| Supplier | If it closes |\n|---|---|\n| X | Y |\n`);
  return readBudget(root, 'Dana');
}
const only = (errors, wanted, what) => {
  assert.equal(errors.length, 1, `${what}: ${errors.join('\n')}`);
  assert.match(errors[0], wanted);
  assert.match(errors[0], /^docs\/operations\/budget\.md:\d+ /);
};

test('NF-OPS37: this project\'s budget keeps the form; what to look at is reported', (t) => {
  const q = readBudget(ROOT), text = readFileSync(join(ROOT, FILE), 'utf8');
  assert.deepEqual(formErrors(q), []);
  assert.equal(q.costs.length, text.match(/^\| \**COST-/gm).length, 'every cost is read');
  assert.equal(q.limits.length, 2);
  for (const x of notes(q)) t.diagnostic(`report ${x}`);
});

test('NF-OPS37: the plan adds up: a year counts as a twelfth, what is bought once apart, what ended not at all', () => {
  const q = budget([
    { planned: '5.10' }, { id: 'COST-2', planned: '0.20' }, { id: 'COST-3', paid: 'Each year', planned: '120', most: '240' },
    { id: 'COST-4', paid: 'One time', planned: '300', most: '300' }, { id: 'COST-5', state: 'Ended', planned: '999', most: 'No cap' },
  ]);
  assert.deepEqual(formErrors(q), []);
  assert.deepEqual(q.plans['Each month'], { count: 3, sum: 1530, unknown: 0, most: 6000 });
  assert.deepEqual(q.plans['One time'], { count: 1, sum: 30000, unknown: 0, most: 30000 });
  const open = budget([{}, { id: 'COST-2', planned: 'Not known', most: 'No cap', state: 'Proposed', decided: '' }]).plans['Each month'];
  assert.deepEqual(open, { count: 2, sum: 500, unknown: 1, most: null }, 'an unknown price is counted, and no cap means no highest sum');
});

test('NF-OPS37: the bill counts before the ledger, and a yearly payment lasts twelve months', () => {
  const q = budget([{ most: 'No cap' }, { id: 'COST-2', paid: 'Each year', planned: '120', most: '120' }, { id: 'COST-3', paid: 'One time', planned: '50', most: '50' }], {
    paid: [
      { month: '2027-12', amount: '4' }, { month: '2028-01', amount: '3' }, { month: '2027-01', amount: '9.50', how: 'Measured' }, { month: '2027-01', amount: '5' },
      { month: '2027-01', cost: 'COST-2', amount: '120' }, { month: '2027-01', cost: 'COST-3', amount: '20' }, { month: '2027-12', cost: 'COST-3', amount: '20' },
    ],
  });
  assert.deepEqual(formErrors(q), []);
  assert.deepEqual(q.months, [{ month: '2028-01', cents: 300 }, { month: '2027-12', cents: 1400 }, { month: '2027-01', cents: 1500 }]);
  assert.deepEqual(q.costs[0].months.at(-1), { month: '2027-01', billed: 500, measured: 950, cents: 500 });
  assert.deepEqual(q.limits.map((l) => l.took), [300, 4000]);
});

test('NF-OPS37: what waits for the owner: a limit not set or passed, a cost proposed or dearer than planned', () => {
  const ids = (...x) => waiting(budget(...x)).map((w) => `${w.id} ${w.why ?? ''}`.trim());
  const set = (amount) => ({ limits: [{ ...MONTH, amount }, ONCE] });
  assert.deepEqual(ids(), []);
  assert.deepEqual(ids([{ state: 'Proposed', decided: '' }]), ['COST-1']);
  assert.deepEqual(ids([{}], { limits: [{ ...MONTH, amount: 'Not set', decided: '' }, ONCE] }), ['LIM-1 unset']);
  assert.deepEqual(ids([{}], set('4.99')), ['LIM-1 plan']);
  assert.deepEqual(ids([{}], set('5')), [], 'at the limit is not above it');
  assert.deepEqual(ids([{ paid: 'One time' }]), ['LIM-2 unset'], 'no limit is needed for what nobody pays');
  assert.deepEqual(ids([{}], { paid: [{ amount: '6' }] }), ['COST-1']);
  assert.deepEqual(ids([{}], { paid: [{ amount: '26' }] }), ['LIM-1 paid', 'COST-1']);
  assert.deepEqual(ids([{}], { paid: [{ amount: '6' }, { month: '2027-02', amount: '5' }] }), [], 'the newest month counts');
  assert.deepEqual(ids([{ paid: 'One time' }], { paid: [{ amount: '3' }, { month: '2027-02', amount: '3' }], limits: [MONTH, { ...ONCE, amount: '100', decided: '2027-01-03' }] }), ['COST-1'], 'parts of one purchase add up');
  assert.deepEqual(ids([{ state: 'Free', planned: '0', most: '0' }], { paid: [{ amount: '1' }] }), ['COST-1'], 'free by plan, but paid');
  assert.deepEqual(ids([{ state: 'Ended' }], { paid: [{ amount: '9' }] }), []);
});

test('NF-OPS37: a row that breaks the form is named, with its line', () => {
  const cases = [
    [{ id: 'COST-01' }, /COST-01 is not of the form/], [{ name: '' }, /nothing under "Cost"/], [{ gives: '' }, /nothing under "What we get/], [{ stop: '' }, /nothing under "What stops it"/],
    [{ paid: 'Weekly' }, /is paid "Weekly"/], [{ planned: 'about 5' }, /planned with "about 5"/], [{ planned: '$5' }, /planned with/], [{ planned: '5.123' }, /planned with/],
    [{ planned: 'Not known' }, /approved, but its amount is not known/], [{ most: '' }, /has "" under "At most"/], [{ most: '4' }, /planned above its own "At most"/],
    [{ basis: 'I think' }, /does not start with List price/], [{ read: 'May' }, /was read on "May"/], [{ read: '2027-13-01' }, /was read on/],
    [{ state: 'Open' }, /state "Open", which is none of: Proposed/], [{ state: 'Free' }, /free, but its planned amount is not 0/], [{ decided: 'yes' }, /no day under "Decided"/], [{ tools: '' }, /names no tool/],
  ];
  for (const [cells, wanted] of cases) only(formErrors(budget([cells])), wanted, JSON.stringify(cells));
  assert.match(formErrors(budget([{ name: 'a | b' }])).join(), /COST-1 has too many or too few cells/);
  only(formErrors(budget([{}, {}])), /COST-1 is given twice, first in line \d+/, 'twice');
  const pays = [
    [{ month: '2027-13' }, /month that is not of the form/], [{ cost: 'COST-9' }, /names a cost that has no row/], [{ amount: 'about 5' }, /amount "about 5"/],
    [{ how: 'Guessed' }, /is known as "Guessed"/], [{ where: '' }, /does not say where/],
  ];
  for (const [cells, wanted] of pays) only(formErrors(budget([{}], { paid: [cells] })), wanted, JSON.stringify(cells));
  only(formErrors(budget([{}], { paid: [{}, {}] })), /is given twice/, 'a month twice');
  assert.deepEqual(formErrors(budget([{}], { paid: [{}, { how: 'Measured' }] })), [], 'bill and ledger may stand side by side');
});

test('NF-OPS37: a limit without a day, a missing limit, table, column or currency does not pass in silence', () => {
  const limits = (...x) => formErrors(budget([{}], { limits: x }));
  only(limits({ ...MONTH, decided: '' }, ONCE), /LIM-1 has an amount that somebody decided, but no day/, 'day');
  only(limits({ ...MONTH, amount: 'some' }, ONCE), /amount "some"/, 'amount');
  only(limits({ ...MONTH, id: 'L-1' }, ONCE), /not of the form LIM-/, 'form');
  only(limits(MONTH), /has no limit on "One time"/, 'missing');
  assert.match(limits(MONTH, { ...ONCE, on: 'Each week' }).join(), /limits "Each week", which is none of/);
  assert.match(limits(MONTH, ONCE, { ...ONCE, id: 'LIM-3' }).join(), /LIM-3 is given twice/);
  only(formErrors(budget([{}], { currency: '' })), /no line "Currency: "/, 'currency');
  assert.match(formErrors(budget([{}], { change: (x) => x.replace('At most', 'Highest') })).join(), /table of the costs lacks the columns At most$/);
  assert.equal(formErrors(readBudget(folder())).length, 3, 'an empty project lacks all three tables');
});

test('NF-OPS37: each tool in use has a cost, also a free one; a project without a list of tools is not asked', () => {
  const tools = [['TOOL-1', 'In use'], ['TOOL-2', 'On trial'], ['TOOL-3', 'Planned'], ['TOOL-4', 'Ended']];
  only(formErrors(budget([{}], { tools })), /has no cost that names TOOL-2 \(Name of TOOL-2\)/, 'missing');
  assert.deepEqual(formErrors(budget([{ tools: 'TOOL-1, TOOL-2' }], { tools })), []);
  only(formErrors(budget([{ tools: 'TOOL-1, TOOL-2, TOOL-9' }], { tools })), /names TOOL-9, which is not in docs\/architecture\/ecosystem\.md/, 'unknown');
  assert.match(formErrors(budget([{ tools: 'TOOL-1' }, { id: 'COST-2', tools: 'TOOL-2', state: 'Ended' }], { tools })).join(), /names TOOL-2/, 'an ended cost covers nothing');
  assert.deepEqual(formErrors(budget([{ tools: 'none' }])), []);
  assert.deepEqual(budget([{ tools: 'TOOL-1, TOOL-2' }], { tools }).costs[0].uses, ['Name of TOOL-1', 'Name of TOOL-2']);
});

test('NF-OPS37: what to look at: old prices, months without a payment, spending without a stop', () => {
  const q = budget([{ most: 'No cap' }, { id: 'COST-2', basis: 'Contract: signed', state: 'Proposed', decided: '' }, { id: 'COST-3', state: 'Ended', most: 'No cap' }], { paid: [{ month: '2027-06' }] });
  assert.deepEqual(notes(q, '2027-07-01'), ["1 wait for the owner's decision: COST-2", 'nothing stops the spending: COST-1'], '180 days are not yet old');
  assert.deepEqual(notes(q, '2027-08-05'), ["1 wait for the owner's decision: COST-2", 'list price read more than 180 days ago: COST-1', 'no amount paid in 2027-07: COST-1', 'nothing stops the spending: COST-1']);
  assert.match(notes(budget(), '2027-01-31').join(), /no amount paid in 2026-12/, 'the month before January is December');
});

test('NF-OPS37: a row that breaks the form stops the page and `npm run trace`', () => {
  const root = folder(), out = join(root, 'page.html'), skip = /(^|[/\\])(node_modules|\.git|dist)$/;
  cpSync(ROOT, join(root, 'kit'), { recursive: true, filter: (x) => !skip.test(x) });
  const run = (script, ...args) => spawnSync(process.execPath, [join(root, 'kit/scripts', script), ...args], { encoding: 'utf8' });
  assert.equal(run('budget.mjs', '--out', out).status, 0);
  assert.ok(existsSync(out));
  rmSync(out);
  const file = join(root, 'kit', FILE);
  writeFileSync(file, readFileSync(file, 'utf8').replace(/^\| COST-2 \|/m, '| COST-1 |'));
  assert.equal(run('budget.mjs', '--out', out).status, 1);
  assert.ok(!existsSync(out), 'no page is written');
  const trace = run('trace.mjs');
  assert.equal(trace.status, 1);
  assert.match(trace.stderr, /FORM docs\/operations\/budget\.md:\d+ COST-1 is given twice/);
});

/* ---------- the page ---------- */
const FACTS = { app: 'Shop', repo: 'https://github.com/o/r', commit: 'a'.repeat(40), commitDate: '2026-01-03T00:00:00Z', changed: false };
const MIXED = [
  {}, { id: 'COST-2', name: 'The helper', planned: 'Not known', most: 'Not known', state: 'Proposed', decided: '' }, { id: 'COST-3', name: 'The domain', paid: 'Each year', planned: '12', most: '12' },
  { id: 'COST-4', name: 'The code', planned: '0', most: '0', state: 'Free' }, { id: 'COST-5', name: 'The old host', state: 'Ended' }, { id: 'COST-6', name: 'The phone', paid: 'One time', planned: '300', most: 'No cap', state: 'Proposed', decided: '' },
  { id: 'COST-7', name: 'The mail', planned: '2', most: '9' },
];
const PAID = { paid: [{ amount: '5' }, { how: 'Measured', amount: '4.50' }, { cost: 'COST-7', amount: '3' }] };

test('NF-OPS37: each limit and each cost stands in one group, and those that wait for the owner come first', () => {
  const q = budget(MIXED, PAID);
  assert.deepEqual(formErrors(q), []);
  assert.deepEqual(groups(q).map((g) => [g.name, g.questions.map((x) => x.id)]), [
    ['Your limits', ['LIM-1', 'LIM-2']], ['Costs that wait for you', ['COST-2', 'COST-6', 'COST-7']], ['Approved', ['COST-3', 'COST-1']], ['Free by plan', ['COST-4']], ['Ended', ['COST-5']],
  ]);
  const real = readBudget(ROOT);
  assert.equal(groups(real).flatMap((g) => g.questions).length, real.costs.length + real.limits.length);
});

test('NF-OPS37: the page is one file, asks no other address, and no text of the project can end its script', () => {
  const evil = "</script><script>alert(1)</script> $& $' <!--PART:script-->";
  const html = page({ ...FACTS, app: evil }, budget());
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

test('NF-OPS37: the page says the plan, the limit and what waits, and draws both against one scale', () => {
  const at = open(budget(MIXED, PAID)), list = at.find('#list').innerHTML, map = at.find('#map').innerHTML;
  assert.equal(at.find('#title').textContent, 'The plan is at least $8 a month');
  assert.equal(open(budget()).find('#title').textContent, 'The plan is $5 a month');
  assert.equal(at.find('#lead').textContent, '1 price is missing in that sum. Your limit is $25. One-time costs: $300 in all. 4 points wait for your decision.');
  for (const { id = 'COST-1' } of MIXED) assert.ok(list.includes(`id="${id}"`), id);
  assert.deepEqual([...map.matchAll(/data-go="(COST-\d)"/g)].map((x) => x[1]), ['COST-2', 'COST-7', 'COST-3', 'COST-1'], 'only what is paid again and again');
  assert.match(map, /The domain<\/span>.*?<span>\$1<\/span>/, 'a yearly amount as a month');
  assert.match(map, /All together<\/span><span class="bar"><i class="full" style="width:32\.0%"><\/i><b style="left:100\.0%">/);
  assert.match(map, /At least \$8/);
  assert.match(map, /1 more cost is free by plan/);
  assert.match(map, /January 2027<\/span>.*?\$8<\/span>/);
  assert.match(list, /January 2027: \$5 by the bill, \$4\.50 by the app&#39;s own count/);
  assert.match(list, /\$3 was paid, more than planned/);
  assert.match(list, /Any amount: nothing stops it by itself/);
  assert.match(list, /\$12 a year, so \$1 a month/);
  const bare = open(budget([{ planned: 'Not known', most: 'Not known', state: 'Proposed', decided: '' }], { limits: [{ ...MONTH, amount: 'Not set', decided: '' }, ONCE] }));
  assert.equal(bare.find('#title').textContent, 'No price is known yet');
  assert.equal(bare.find('#lead').textContent, 'You have set no limit yet. 2 points wait for your decision.');
  assert.match(bare.find('#map').innerHTML, /No payment is written down yet/);
  assert.equal(open(budget()).find('#lead').textContent, 'Your limit is $25. Nothing waits for your decision.');
});

test('NF-OPS37: only an amount that is known and waits can be approved', async () => {
  const at = open(budget(MIXED, PAID)), list = at.find('#list').innerHTML;
  const views = (id) => [...list.split(`id="${id}"`)[1].split('</details>')[0].matchAll(/data-view="([^"]+)"/g)].map((x) => x[1]);
  for (const id of ['COST-6', 'COST-7']) assert.ok(views(id).includes('I approve this amount'), id);
  for (const id of ['LIM-1', 'COST-1', 'COST-2', 'COST-4', 'COST-5']) assert.ok(!views(id).includes('I approve this amount'), id);
  await at.press({ q: 'COST-6', view: 'I approve this amount' });
  assert.equal(at.find('#text').value, 'My decisions on the budget of Shop, page of commit aaaaaaa:\n- COST-6 ($300 once) The phone\n  I approve this amount');
});

test('NF-OPS37: every text of the project is escaped', () => {
  const evil = `"'<evil>`, texts = Object.fromEntries(['name', 'gives', 'stop', 'basis', 'read', 'decided', 'paid', 'state'].map((k) => [k, `${BASE[k]}${evil}`]));
  const q = budget([{ ...texts, state: 'Approved' }], { paid: [{ where: evil }], limits: [{ ...MONTH, covers: evil, decided: evil }, ONCE], tools: [['TOOL-1', 'In use']] });
  const html = open(q, { ...FACTS, app: evil, commit: evil, commitDate: evil }).all();
  assert.ok(html.split('&#60;evil').length > 8, 'the planted text is on the page');
  assert.doesNotMatch(html, /<evil|'&#60;evil|"(?:'|&#39;)&#60;evil/, 'no bracket and no quote mark of a text is left as it is');
});
