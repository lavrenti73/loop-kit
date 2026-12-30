// The types of outside review and their web page (docs/reviews/external/README.md s. 2 and 7, NF-OPS33). The first test
// reads this repository; the others read a small made-up project in a temporary folder, so they hold whatever this project says.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createContext, runInContext } from 'node:vm';
import { ROOT } from './config.mjs';
import { DIR, HEAD, formErrors, notes, readReviews } from './outside-reviews.mjs';
import { page } from '../scripts/outside-reviews.mjs';

/** The made-up project: its types, with letter, closed tickets and what the line needs. */
const KINDS = { code: ['C', 'Every row', 'Nothing'], security: ['S', '`A13`', 'Nothing'], compliance: ['L', '`A12`', '`Norm: <id>.`'], calculation: ['N', '`A1`', '`Calculation: <name>. Rates: <path>.`'] };
const TYPES = Object.keys(KINDS);
const README = `# Reviews

> Read docs/reviews/external/README.md and do the <type> review of commit <full commit id>. Return the file.

| Type | Letter | Its file | Closed tickets with | It judges |
|---|---|---|---|---|
${TYPES.map((t) => `| ${t} | ${KINDS[t][0]} | [${t}.md](${t}.md) | ${KINDS[t][1]} | One thing |`).join('\n')}
`;
const file = (t) => `# The ${t} review

| About this type | |
|---|---|
| The question | Is the ${t} right? |
| When | Before a ${t} day |
| Before it starts | Nothing more |
| Add to the line | ${KINDS[t][2]} |
| You get back | One ${t} file |
| What it cannot show | The end of ${t} |

| Other | Table |
|---|---|
| When | Never |
`;
const FACTS = { app: 'Shop', repo: 'https://github.com/a/b', commit: 'a'.repeat(40), commitDate: '2026-01-02T00:00:00Z', changed: false };
const TMP = [];
test.after(() => TMP.forEach((d) => rmSync(d, { recursive: true, force: true })));

/** Reads the made-up project, without any review done. `edit`: file name -> new text, or a function of the old one. */
function project(edit = {}, progress = {}) {
  const root = mkdtempSync(join(tmpdir(), 'outside-')), dir = join(root, DIR);
  TMP.push(root);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'README.md'), README);
  for (const t of TYPES) writeFileSync(join(dir, `${t}.md`), file(t));
  for (const [f, x] of Object.entries(edit)) {
    const old = typeof x === 'function' ? readFileSync(join(dir, f), 'utf8') : '', text = typeof x === 'function' ? x(old) : x;
    assert.notEqual(text, old, `the test changes nothing in ${f}`);
    if (text === null) rmSync(join(dir, f)); else writeFileSync(join(dir, f), text);
  }
  const put = (path, text) => { mkdirSync(dirname(join(root, path)), { recursive: true }); writeFileSync(join(root, path), text); };
  put('docs/requirements/norms.md', '| ID | Norm, version | Applies |\n|---|---|---|\n| NORM-ONE | Law one | Yes |\n| NORM-TWO | Law two | To set |\n');
  for (const [f, text] of Object.entries(progress)) put(`docs/operations/progress/${f}`, text);
  return readReviews(root);
}
const errors = (edit) => formErrors(project(edit)).join('\n');
const row = (name, value) => (s) => s.replace(new RegExp(`^\\| ${name} \\|.*\\n`, 'm'), value === null ? '' : `| ${name} | ${value} |\n`);

test('NF-OPS33: each type of this repository has its file with a full head, and each returned review names a type', () => {
  assert.deepEqual(formErrors(readReviews(ROOT)), []);
  assert.deepEqual(formErrors(project()), []);
});

test('NF-OPS33: a type without a file, a file without a type, and a review of no type are named', () => {
  assert.match(errors({ 'security.md': () => null }), /README\.md:\d+ the type "security" has no file/);
  assert.match(errors({ 'design.md': '# New' }), /design\.md:1 is no type of the table/);
  assert.match(errors({ '2026-01-02-desing-maker.md': '# Review' }), /2026-01-02-desing-maker\.md:1 names the type "desing"/);
  assert.equal(errors({ '2026-01-02-compliance-gdpr-maker.md': '# Review' }), '');
  const q = project({ '2026-01-02-calculation-fee-maker.md': '#', '2026-01-02-calculation-fee-maker-grid.mjs.txt': 'x', '2026-01-02-calculation-fee-maker-cases.json': '[]' });
  assert.deepEqual([formErrors(q), q.done.map((d) => d.name)], [[], ['2026-01-02-calculation-fee-maker.md']], 'the files beside a report are no review of their own');
});

test('NF-OPS33: a head without a row, with an empty row or with an unclear subject is named', () => {
  for (const name of Object.keys(HEAD)) {
    assert.match(errors({ 'code.md': row(name, null) }), /code\.md:1 the table "About this type" does not have the rows/, name);
    assert.ok(errors({ 'code.md': row(name, '') }).includes(`code.md:1 the row "${name}" is empty`), name);
  }
  assert.match(errors({ 'code.md': row('Add to the line', 'the norm') }), /neither "Nothing" nor a subject/);
  assert.match(errors({ 'code.md': (s) => s.replace('| About this type |', '| Of this type |') }), /does not have the rows/);
});

test('NF-OPS33: the table of types gives each one its own letter, its link and its closed tickets; the start line names type and commit', () => {
  const readme = (from, to) => errors({ 'README.md': (s) => s.replace(from, to) });
  assert.match(readme('| security | S |', '| security | C |'), /"security" and "code" have the same letter C/);
  assert.match(readme('| security | S |', '| security | Se |'), /not one capital letter/);
  assert.match(readme('| security | S |', '| code | S |'), /the type "code" is given twice/);
  assert.match(readme('[security.md](security.md) |', '[security.md](code.md) |'), /does not link its file security\.md/);
  assert.match(readme('| `A13` |', '| |'), /"security" does not say which closed tickets/);
  assert.match(readme('| Type | Letter |', '| Kind | Letter |'), /no table with the columns/);
  assert.match(readme('do the <type> review', 'do the review'), /does not name <type>/);
  assert.match(readme('of commit <full commit id>', 'of main'), /does not name <type>/);
});

test('NF-OPS33: a type that breaks the form stops the command before it writes a page, and fails the trace', () => {
  const root = mkdtempSync(join(tmpdir(), 'outside-kit-')), out = join(root, 'page.html');
  TMP.push(root);
  const skip = /(^|[/\\])(node_modules|\.git|dist)$/;
  cpSync(ROOT, root, { recursive: true, filter: (x) => !skip.test(x) });
  const run = (script, ...args) => spawnSync(process.execPath, [join(root, 'scripts', script), ...args], { encoding: 'utf8' });
  const good = run('outside-reviews.mjs', '--out', out);
  assert.equal(good.status, 0, good.stderr);
  assert.match(good.stdout, /Wrote .*: \d+ types, \d+ reviews done/);
  assert.equal(run('trace.mjs').status, 0);
  rmSync(out);
  writeFileSync(join(root, DIR, 'no-such-type.md'), '# New');
  assert.equal(run('outside-reviews.mjs', '--out', out).status, 1);
  assert.ok(!existsSync(out), 'no page is written');
  const trace = run('trace.mjs');
  assert.equal(trace.status, 1);
  assert.match(trace.stderr, /FORM docs\/reviews\/external\/no-such-type\.md:1 is no type/);
});

/** Runs the page's code on a stand-in for the browser's document. */
function open(q, { facts = FACTS, copies = true } = {}) {
  const parts = new Map(), on = {}, copied = [];
  const find = (s) => parts.get(s) ?? parts.set(s, { textContent: '', innerHTML: '', value: '' }).get(s);
  const html = page(facts, q);
  find('#data').textContent = html.match(/id="data">([\s\S]*?)<\/script>/)[1];
  const document = { querySelector: find, addEventListener: (name, f) => { on[name] = f; } };
  const clipboard = { writeText: async (text) => { if (!copies) throw new Error('refused'); copied.push(text); } };
  runInContext(html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>')), createContext({ document, window: {}, navigator: { clipboard }, URL }));
  const at = (name) => q.types.findIndex((t) => t.name === name);
  return {
    find, copied, all: () => [...parts].filter(([k]) => k !== '#data').map(([, x]) => x.innerHTML).join('\n'),
    words: (name) => find(`#words-${at(name)}`).textContent,
    said: (name) => find(`#said-${at(name)}`).textContent,
    choose: (name, value) => { find(`#subject-${at(name)}`).value = value; on.input({ target: { dataset: { subject: String(at(name)) } } }); },
    copy: (name) => on.click({ target: { closest: () => ({ dataset: { copy: String(at(name)) } }) } }),
  };
}

test('NF-OPS33: the page shows each type with its head, the reviews done and the tickets that wait', () => {
  const none = open(project()), list = none.find('#list').innerHTML;
  for (const t of TYPES) assert.ok(list.includes(`id="type-${t}"`), t);
  assert.equal(list.match(/Never done/g).length, TYPES.length);
  assert.match(list, /Is the security right\?[\s\S]*Before a security day[\s\S]*One security file[\s\S]*The end of security/);
  assert.doesNotMatch(list, /Nothing more/, 'a type that needs nothing shows no row for it');
  assert.match(none.find('#state').textContent, /^None of the 4 kinds/);
  assert.match(none.find('#waiting').textContent, /holds no closed ticket/);
  assert.match(none.find('#line').innerHTML, /do the &#60;type&#62; review/);

  const old = '2026-01-02-security-maker.md', last = '2026-03-04-security-maker.md';
  const q = project({ [old]: '#', [last]: '#' }, {
    'findings.csv': `finding,review,file,reviewer_rating,issue\n1,security,${DIR}/${old},low,5\n2,security,${last},low,6\n3,security,${last},high,7\n`,
    'closed-tickets.csv': 'issue,group\n5,1\n6,1\n',
  });
  const some = open(q);
  assert.match(some.find('#list').innerHTML, /Last done 2026-03-04, 2 findings/);
  assert.match(some.find('#list').innerHTML, /blob\/a{40}\/docs\/reviews\/external\/2026-03-04-security-maker\.md">2026-03-04<\/a>, 2 findings<br>.*2026-01-02<\/a>, 1 finding</);
  assert.equal(some.find('#state').textContent, '1 of 4 kinds of review was done at least once.');
  assert.match(some.find('#waiting').textContent, /^2 closed tickets wait/);
  assert.deepEqual(notes(q), ['security: last done on 2026-03-04', 'never done: code, compliance, calculation', '2 closed tickets wait for a second look, by the last list']);
});

test('NF-OPS33: the words to copy name the type and its subject, and there are none while the subject is missing', async () => {
  const at = open(project());
  await at.copy('security');
  assert.deepEqual(at.copied, ['Prepare the outside review: security.']);
  assert.equal(at.said('security'), 'Copied');
  for (const [type, word] of [['compliance', 'norm'], ['calculation', 'calculation']]) {
    assert.equal(at.words(type), `First name the ${word}.`);
    await at.copy(type);
    assert.equal(at.said(type), 'Nothing to copy yet');
  }
  assert.equal(at.copied.length, 1);
  assert.match(at.find('#list').innerHTML, /<option value="NORM-ONE">Law one<\/option><option value="NORM-TWO">Law two \(not yet decided that it applies\)/);
  at.choose('compliance', 'NORM-ONE');
  assert.equal(at.said('compliance'), '', 'the old answer goes away');
  await at.copy('compliance');
  at.choose('calculation', '  delivery fee ');
  await at.copy('calculation');
  assert.deepEqual(at.copied.slice(1), ['Prepare the outside review: compliance. Norm: NORM-ONE.', 'Prepare the outside review: calculation. Calculation: delivery fee.']);
  const refused = open(project(), { copies: false });
  await refused.copy('code');
  assert.match(refused.said('code'), /^Not copied/);
});

test('NF-OPS33: every text of the project is escaped', () => {
  const evil = `"'<evil>`, plant = (x, key) => {
    if (typeof x === 'string') return ['add', 'date'].includes(key) ? x : x + evil;
    if (Array.isArray(x)) return x.map((y) => plant(y));
    return x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, plant(v, k)])) : x;
  };
  const q = project({ '2026-01-02-code-maker.md': '#' });
  const html = open(plant(q), { facts: { ...FACTS, commit: evil, commitDate: evil } }).all();
  assert.ok(html.split('&#60;evil').length > 25, 'the planted text is on the page');
  assert.doesNotMatch(html, /<evil|'&#60;evil|"(?:'|&#39;)&#60;evil/, 'no bracket and no quote mark of a text is left as it is');
  const whole = page(FACTS, { ...q, line: '</script><script>x' });
  assert.equal(whole.match(/<\/script>/g).length, 2, 'no text ends the script it stands in');
});
