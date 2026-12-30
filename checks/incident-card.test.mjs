// The owner's card for an incident (docs/operations/incidents.md s. 8, NF-OPS37). The first test reads this repository;
// the others read a small made-up project in a temporary folder, so they hold whatever this project says.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { ROOT } from './config.mjs';
import { FILE, MOST_WORDS, formErrors, notes, readCard, wordsOf } from './incident-card.mjs';
import { blocks, page } from '../scripts/incident-card.mjs';

const RECOVERY = 'packages/hut/recovery.md';
const CONFIG = { app: { name: 'Shop', owner: 'Dana' }, packages: { platform: 'hut' }, cloudflare: { worker: 'shop-live' } };
const PLAN = `# Incidents

## 3. Who decides

| Step | Who decides | In plain words |
|---|---|---|
| Report | Anybody | Say it |
| Stop | Thread alone | Stop the shop |
| Go back | Thread alone | Put the old shop live |
| Restore | Owner's word | Restore the orders |
| Password | Only the owner | Change a password |

## 8. The owner's card

Not on the card.

### First

Write **"Incident:"** in the chat.

### No answer after 10 minutes

Go back yourself.

### Please do not

- delete anything
- hurry

### You will be asked

- how to restore

Nothing opens without you.

### If somebody may have your password

Change it first.

## 9. Who keeps this file

Nobody on the card.
`;
const PLATFORM = `# Hut

Last tried: 2027-01-05, on the copy

## 4. Something else

1. Not on the card

## 5. The owner's own steps

Text between.

1. Open **hut.example**.
2. Choose \`{{${'worker'}}}\`.

## 6. Afterwards

1. Not on the card either
`;
const FACTS = { app: 'Shop', repo: '', commit: 'a'.repeat(40), commitDate: '2027-01-06T10:00:00Z', changed: false };
const TMP = [];
test.after(() => TMP.forEach((d) => rmSync(d, { recursive: true, force: true })));
const folder = () => { const d = mkdtempSync(join(tmpdir(), 'card-')); TMP.push(d); return d; };

/** Reads the made-up project after replacements [old, new] in its two files; null in place of a file leaves it out. */
function project(plan = [], platform = [], config = CONFIG) {
  const root = folder();
  for (const [path, text, edits] of [[FILE, PLAN, plan], [RECOVERY, PLATFORM, platform]]) {
    if (!edits) continue;
    let out = text;
    for (const [a, b] of edits) { assert.ok(out.includes(a), `the test changes nothing: ${a}`); out = out.replaceAll(a, b); }
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), out);
  }
  return readCard(root, '', config);
}
const fails = (q, ...wanted) => { const all = formErrors(q); for (const w of wanted) assert.match(all.join('\n'), w); assert.equal(all.length, wanted.length, all.join('\n')); };

test('NF-OPS37: this project\'s card is complete, short and filled; what to look at is reported', (t) => {
  const q = readCard(ROOT);
  assert.deepEqual(formErrors(q), []);
  assert.ok(q.steps.length >= 3);
  for (const x of notes(q)) t.diagnostic(`report ${x}`);
});

/** The table of who decides, as the owner of the kit agreed to it. A change of a row here needs that owner's word. */
const AGREED = [
  'Report an incident | Anybody | Say in one line that something is wrong',
  'Switch to the safe state | Thread alone | Stop the part that does harm, or the whole app',
  'Go back to the previous version | Thread alone | Put the version from just before the last release live again, if that release touched no data and no setting',
  'Go back when the last release touched the database, what is saved, or a setting | Owner\'s word | Go back when the old version may no longer fit the data or the settings',
  'Go back to an older version | Owner\'s word | Go back further than one version',
  'Put a setting back | Owner\'s word | Put a setting back to its old value',
  'Block new releases after going back or closing the app | Thread alone | Stop new releases until the fault is corrected',
  'End that block without a correction | Owner\'s word | Allow releases again when nothing was corrected; the newest version then goes live',
  'Restore data, all or part | Owner\'s word | Restore data, all of it or a part',
  'Tell customers or an authority | Owner\'s word | Tell customers or an authority',
  'Open the app again | Owner\'s word | Open the app again',
  'Change a leaked password, key or member | Only the owner | Change a stolen password or key, or remove a person from an account',
];

test('NF-OPS37: in this project each step has the decider and the plain words that were agreed', () => {
  assert.deepEqual(readCard(ROOT).decisions.map((d) => `${d.step} | ${d.who} | ${d.words}`), AGREED);
  assert.equal(AGREED.filter((r) => / \| (Thread alone|Anybody) \| /.test(r)).length, 4, 'a report, the stop, one version back, and the block of releases');
});

test('NF-OPS37: the card takes its own section and the steps of the chosen platform, and nothing around them', () => {
  const q = project();
  assert.deepEqual(formErrors(q), []);
  assert.deepEqual(q.steps, ['Open **hut.example**.', 'Choose `shop-live`.']);
  assert.equal(q.parts.password, 'Change it first.');
  assert.doesNotMatch(JSON.stringify([q.parts, q.steps]), /on the card/);
  assert.deepEqual(q.decisions.map((d) => d.who), ['Anybody', 'Thread alone', 'Thread alone', "Owner's word", 'Only the owner']);
});

test('NF-OPS37: a missing file, section, heading, step or date is named', () => {
  fails(project(null), /incidents\.md is missing/);
  fails(project([], null), /packages\/hut\/recovery\.md is missing/);
  fails(project([], [], { ...CONFIG, packages: { platform: 'tent' } }), /packages\/tent\/recovery\.md is missing/);
  fails(project([["## 8. The owner's card", '## 8. Card']]), /no section "The owner's card"/);
  for (const name of ['First', 'No answer after 10 minutes', 'Please do not', 'You will be asked', 'If somebody may have your password']) {
    fails(project([[`### ${name}\n`, '### Other\n']]), new RegExp(`no text under "${name}"`));
  }
  fails(project([['Change it first.', '']]), /no text under "If somebody may have your password"/);
  fails(project([], [["## 5. The owner's own steps", '## 5. Steps']]), /no numbered steps/);
  fails(project([], [['Last tried: 2027-01-05, on the copy', '']]), /"Last tried:" is missing/);
});

test('NF-OPS37: the table of who decides keeps its words, and each of them has a step', () => {
  fails(project([['| Who decides |', '| Who |']]), /no table with the columns/);
  fails(project([["| Owner's word |", '| Perhaps |']]), /:10 "Restore" is decided by "Perhaps"/, /no step is decided by "Owner's word"/);
  fails(project([['| Stop the shop |', '| |']]), /:8 "Stop" has no plain words/);
});

test('NF-OPS37: a card that is unfilled, holds a link or is too long fails', () => {
  fails(project([], [], { ...CONFIG, cloudflare: {} }), /still holds \{\{worker\}\}/);
  fails(project([['Change it first.', 'Change it [first](x.md).']]), /holds a link/);
  const words = (n) => project([['Change it first.', 'word '.repeat(n)]]), rest = wordsOf(words(1)) - 1;
  assert.deepEqual(formErrors(words(MOST_WORDS - rest)), []);
  fails(words(MOST_WORDS - rest + 1), /351 words, more than 350/);
});

test('NF-OPS37: the page shows every part, and each decision under the one who takes it', () => {
  const html = page(FACTS, project()), flat = html.replace(/\s+/g, ' ');
  for (const x of ['wrong with Shop</h1>', '<strong>&quot;Incident:&quot;</strong> in the chat', 'Go back yourself.', '<li>Open <strong>hut.example</strong>.</li><li>Choose <code>shop-live</code>.</li>', '<li>delete anything</li><li>hurry</li>', '<li>how to restore</li></ul><p>Nothing opens without you.</p>', 'Change it first.', 'Last rehearsed: 2027-01-05, on the copy', 'as of 2027-01-06 (aaaaaaa).']) assert.ok(flat.includes(x), x);
  const under = (head) => flat.match(new RegExp(`<h3>${head}</h3><ul>(.*?)</ul>`))?.[1];
  assert.equal(under('Claude does this alone and tells you at once'), '<li>Stop the shop</li><li>Put the old shop live</li>');
  assert.equal(under('This waits for your word, each time'), '<li>Restore the orders</li>');
  assert.equal(under('Only you can do this'), '<li>Change a password</li>');
  assert.doesNotMatch(html, /<!--PART|undefined|Not tried yet|All pages/);
  assert.match(page({ ...FACTS, home: 'index.html' }, project()), /<a href="index\.html">All pages<\/a>/, 'behind the start page it leads back');
  const never = project([], [['2027-01-05, on the copy', 'never']]);
  assert.match(page({ ...FACTS, changed: true }, never), /Not tried yet[\s\S]*not saved yet/);
  assert.equal(notes(never).length, 1);
  assert.deepEqual(notes(project()), []);
});

test('NF-OPS37: the page holds no script, asks no address, and shows a text of the project as text', () => {
  const evil = '<img src=x onerror=alert(1)></h1><script>x</script> $& <!--PART:style-->';
  const q = project([['Change it first.', evil], ['Stop the shop', evil]], [['Open **hut.example**.', evil]]);
  const html = page({ ...FACTS, app: evil }, q);
  assert.doesNotMatch(html, /<script|<img|<link|<a\b|<iframe|@import|url\(/);
  assert.equal(html.split('&lt;img src=x onerror=alert(1)&gt;').length - 1, 4);
  assert.match(html, /default-src 'none'; style-src 'unsafe-inline'"/);
  assert.equal(blocks('- a\nb'), '<p>- a b</p>');
});

test('NF-OPS37: the command writes the card; a broken plan stops it and `npm run trace`', () => {
  const root = folder(), out = join(root, 'card.html'), skip = /(^|[/\\])(node_modules|\.git|dist)$/;
  cpSync(ROOT, join(root, 'kit'), { recursive: true, filter: (x) => !skip.test(x) });
  const run = (script, ...args) => spawnSync(process.execPath, [join(root, 'kit/scripts', script), ...args], { encoding: 'utf8' });
  assert.equal(run('incident-card.mjs', '--out', out).status, 0);
  assert.match(readFileSync(out, 'utf8'), /Something is wrong with/);
  assert.equal(run('trace.mjs').status, 0);
  rmSync(out);
  const file = join(root, 'kit', FILE);
  writeFileSync(file, readFileSync(file, 'utf8').replace('### Please do not', '### Avoid'));
  assert.equal(run('incident-card.mjs', '--out', out).status, 1);
  assert.ok(!existsSync(out), 'no page is written');
  const trace = run('trace.mjs');
  assert.equal(trace.status, 1);
  assert.match(trace.stderr, /FORM docs\/operations\/incidents\.md: the card has no text under "Please do not"/);
});
