// The tools and suppliers and their web page (docs/architecture/ecosystem.md, NF-OPS38). The first test reads this
// repository; the others read a small made-up project in a temporary folder, so they hold whatever this project says.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createContext, runInContext } from 'node:vm';
import { ROOT } from './config.mjs';
import { FILE, NEWS, SUPPLIER, TOOL, formErrors, notes, readEcosystem } from './ecosystem.mjs';
import { page } from '../scripts/ecosystem.mjs';

const table = (columns, rows) => [Object.keys(columns), Object.keys(columns).map(() => '---'), ...rows].map((r) => `| ${r.join(' | ')} |`).join('\n');
const tool = (id, name, supplier, state, live, found, { credentials = 'None', risks = 'None', read = '2026-01-02' } = {}) => [id, name, supplier, state, `Why ${name}`, live, `Reach ${name}`, `Data ${name}`, credentials, risks, found, read];
const supplier = (name, tried = 'Never') => [name, `${name} closes`, `${name} costs`, `${name} terms`, `${name} outside`, `${name} exit`, tried];
const MD = `# Tools

- **Named, but no tool:** none. Links stand here.

### 2.1 For building

${table(TOOL, [
    tool('TOOL-1', 'Linter', 'Lint Club', 'In use', 'No', '`package:lint`, `package:@lint/names`'),
    tool('TOOL-2', 'Forge', 'Forge Inc', 'In use', 'Yes', '`action:forge/checkout`', { credentials: 'CR-1', risks: 'RSK-1, RSK-2' }),
    tool('TOOL-3', 'Scanner', 'Scan Ltd', 'On trial', 'No', '`uvx:scan`, `npx:peek`, `download:scan/leaks`', { read: 'Not read yet' }),
  ])}

### 2.2 For the app

${table(TOOL, [
    tool('TOOL-4', 'Cloud', 'Cloud Co', 'In use', 'Yes', '`binding:d1_databases`, `binding:queues`'),
    tool('TOOL-5', 'Mailer', 'Cloud Co', 'In use', 'No', '`host:api.mail.test`'),
    tool('TOOL-6', 'Robot', 'Robot Works', 'Planned', 'No', '`none`', { read: 'Not read yet' }),
    tool('TOOL-7', 'Old', 'Gone', 'Ended', 'No', '`none`'),
  ])}

## 3. Suppliers

${table(SUPPLIER, [supplier('Lint Club'), supplier('Forge Inc', '2026-01-02'), supplier('Scan Ltd'), supplier('Cloud Co')])}

## 4. News

${table(NEWS, [['2026-01-02', 'Scan Ltd', 'It was sold', 'We stay', '[Its page](https://scan.test/news)']])}
`;
const FILES = {
  [FILE]: MD,
  'docs/operations/credential-inventory.md': '| ID | Name |\n|---|---|\n| CR-1 | Key |\n',
  'docs/risk/risk-register.md': '| ID | Area |\n|---|---|\n| RSK-1 | A |\n| RSK-2 | B |\n',
  'package.json': JSON.stringify({ scripts: { scan: 'uvx --quiet scan@1.2.3 run', lint: 'npx lint .', peek: 'npx --yes peek' }, dependencies: { lint: '1' }, optionalDependencies: { '@lint/names': '1' } }),
  '.github/workflows/check.yml': 'steps:\n  # once: https://github.com/old/tool/releases/download/v1/x and uvx old\n  - uses: forge/checkout@abc # v1\n  - name: x\n    uses: ./own\n  - run: curl https://github.com/scan/leaks/releases/download/v1/x.tgz\n',
  'wrangler.jsonc': '{ // the app\n "d1_databases": [{ "binding": "DB" }], "previews": { "queues": { "producers": [{ "binding": "Q", "queue": "q" }] } } }',
  'src/index.js': "fetch('https://api.mail.test/send'); const ns = 'http://www.w3.org/2000/svg'; const me = 'http://localhost:1';",
};
const FACTS = { app: 'Shop', repo: 'https://github.com/a/b', commit: 'a'.repeat(40), commitDate: '2026-01-02T00:00:00Z', changed: false };
const TMP = [];
test.after(() => TMP.forEach((d) => rmSync(d, { recursive: true, force: true })));

/** Reads the made-up project. `edit`: path -> a function of the old text; null as its result deletes the file. */
function project(edit = {}, owner = '') {
  const root = mkdtempSync(join(tmpdir(), 'ecosystem-'));
  TMP.push(root);
  const files = { ...FILES };
  for (const [path, change] of Object.entries(edit)) {
    const text = change(files[path] ?? '');
    assert.notEqual(text, files[path], `the test changes nothing in ${path}`);
    files[path] = text;
  }
  for (const [path, text] of Object.entries(files)) {
    if (text === null) continue;
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return readEcosystem(root, owner);
}
const errors = (edit) => formErrors(project(edit)).join('\n');
const changed = (from, to) => errors({ [FILE]: (s) => s.replace(from, to) });

test('NF-OPS38: this repository names every tool that it uses, and each supplier has its end', () => {
  assert.deepEqual(formErrors(readEcosystem(ROOT)), []);
  assert.deepEqual(formErrors(project()), []);
});

test('NF-OPS38: something that the repository uses and no tool in use names is reported, with the file that uses it', () => {
  const pkg = (key, name) => ({ 'package.json': (s) => { const p = JSON.parse(s); p[key] = { ...p[key], [name]: '1' }; return JSON.stringify(p); } });
  for (const key of ['dependencies', 'devDependencies', 'optionalDependencies']) assert.match(errors(pkg(key, 'new-one')), /:1 no tool in use is found as package:new-one, which package\.json uses/, key);
  const flow = (line) => errors({ '.github/workflows/new.yaml': () => `steps:\n${line}\n` });
  assert.match(flow('  - uses: "other/action/sub@v1"'), /action:other\/action, which \.github\/workflows\/new\.yaml uses/);
  assert.match(flow('    uses: other/action@v1'), /action:other\/action,/);
  assert.match(flow('  - run: uvx --from tool tool'), /uvx:tool,/);
  assert.match(flow('  - run: curl -L https://github.com/some/tool/releases/download/v1/a'), /download:some\/tool,/);
  assert.match(errors({ 'package.json': (s) => s.replace('npx --yes peek', 'npx --yes @new/peek@2') }), /npx:@new\/peek,/);
  assert.match(errors({ 'wrangler.jsonc': (s) => s.replace('"previews"', '"r2_buckets": [{ "binding": "F" }], "previews"') }), /binding:r2_buckets, which wrangler\.jsonc uses/);
  assert.match(errors({ 'src/deep/a.js': () => "fetch('https://api.new.test')" }), /host:api\.new\.test, which src\/deep\/a\.js uses/);
  assert.match(changed('| Mailer | Cloud Co | In use |', '| Mailer | Cloud Co | Planned |'), /no tool in use is found as host:api\.mail\.test/, 'a planned tool does not cover a use');
  assert.equal(errors({ 'wrangler.jsonc': () => null, [FILE]: (s) => s.replace('`binding:d1_databases`, `binding:queues`', '`none`') }), '', 'a project without that file has no bindings to compare');
});

test('NF-OPS38: an address that a page loads needs a tool; one that it only links to does not', () => {
  const at = (path, text) => errors({ [path]: () => text });
  assert.match(at('web/index.html', '<script src="https://cdn.new.test/x.js"></script>'), /host:cdn\.new\.test, which web\/index\.html uses/);
  assert.match(at('web/index.html', '<img src=//img.new.test/x.png>'), /host:img\.new\.test,/);
  assert.match(at('web/a.css', '@font-face { src: url(https://font.new.test/x) }'), /host:font\.new\.test,/);
  assert.match(at('src/a.tsx', "new WebSocket('wss://live.new.test')"), /host:live\.new\.test,/);
  assert.equal(at('web/index.html', '<a class="x" href="https://linked.test/">x</a> <svg xmlns="http://www.w3.org/2000/svg">'), '');
  assert.match(at('src/x.js', 'const y = (n <a ? fetch("https://api.new.test/x") : 0) || n > 1;'), /host:api\.new\.test,/, 'code that only looks like a link');
  assert.match(at('web/index.html', '<img srcset="/a.png 1x, https://set.new.test/b.png 2x">'), /host:set\.new\.test,/);
  for (const kind of ['js', 'mjs', 'cjs', 'jsx', 'ts', 'htm', 'vue', 'svelte', 'svg', 'webmanifest']) assert.match(at(`web/a.${kind}`, '"https://CDN.new.test/x"'), /host:cdn\.new\.test,/, kind);
  assert.equal(at('web/a.svg', '<svg xmlns:ink="http://www.ink.test/ns"><a href=\'https://linked.test\' id=b>x</a></svg>'), '');
  assert.equal(at('web/index.html', '<script type="application/ld+json">{ "@context": "https://schema.org" }</script>'), '');
  assert.equal(at('web/node_modules/x/index.js', "'https://deep.test'"), '');
  const config = (text) => ({ 'loop.config.json': () => '{ "pr": { "pageDir": "site/" } }', 'site/index.html': () => text });
  assert.match(errors(config("<script>fetch('https://api.site.test')</script>")), /host:api\.site\.test, which site\/index\.html/);
  const named = (list) => ({ 'src/b.js': () => "const help = 'https://help.test/x'", [FILE]: (x) => x.replace('no tool:** none.', `no tool:** ${list}.`) });
  assert.equal(errors(named('`host:other.test`, `host:help.test`')), '');
  assert.match(errors(named('`host:other.test`')), /host:help\.test, which src\/b\.js/);
  assert.match(errors({ 'package.json': (x) => x.replace('"lint":"1"', '"lint":"1","new":"1"'), [FILE]: (x) => x.replace('no tool:** none.', 'no tool:** `package:new`.') }), /package:new,/, 'only an address can be left out');
  assert.deepEqual(notes(project(named('`host:help.test`'))).slice(-1), ['named, but no tool: host:help.test']);
});

test('NF-OPS38: a tool in use whose sign is gone, or that two rows claim, is reported', () => {
  assert.match(errors({ 'src/index.js': () => '' }), /TOOL-5 is in use and found as host:api\.mail\.test, which the repository no longer uses/);
  assert.match(errors({ 'package.json': (s) => s.replace('uvx --quiet scan@1.2.3 run', 'true') }), /TOOL-3 is on trial and found as uvx:scan/);
  assert.match(changed('`host:api.mail.test`', '`host:api.mail.test`, `package:lint`'), /TOOL-5 and TOOL-1 are both found as package:lint/);
  assert.match(changed('`host:api.mail.test`', '`api.mail.test`'), /TOOL-5 is found as "api\.mail\.test", which is no known form/);
});

test('NF-OPS38: a row with a wrong or an empty cell is reported', () => {
  assert.match(changed('| TOOL-5 |', '| TOOL-4 |'), /the ID TOOL-4 is given twice/);
  assert.match(changed('| TOOL-5 |', '| T5 |'), /"T5" is no ID/);
  assert.match(changed('| Mailer | Cloud Co | In use |', '| Mailer | Cloud Co | Used |'), /TOOL-5 has the state "Used"/);
  assert.match(changed('| Why Mailer | No |', '| Why Mailer | Perhaps |'), /TOOL-5 does not say Yes or No/);
  assert.match(changed('| CR-1 |', '| CR-9 |'), /TOOL-2 names the credential CR-9/);
  assert.match(changed('| RSK-1, RSK-2 |', '| RSK-1, RSK-9 |'), /TOOL-2 names the risk RSK-9/);
  assert.match(changed('`action:forge/checkout` | 2026-01-02', '`action:forge/checkout` | soon'), /TOOL-2 has neither a date nor "Not read yet"/);
  for (const day of ['2099-01-01', '2026-13-45', '2026-02-30']) assert.match(changed('`action:forge/checkout` | 2026-01-02', `\`action:forge/checkout\` | ${day}`), /TOOL-2 has neither a date/, day);
  for (const [name, text] of [['What for', 'Why Mailer'], ['What it can reach', 'Reach Mailer'], ['Data it sees, and where it lies', 'Data Mailer']]) assert.ok(changed(`| ${text} |`, '| |').includes(`TOOL-5 has no text under "${name}"`), name);
  const later = (days) => new Date(Date.now() + days * 864e5).toJSON().slice(0, 10);
  for (const day of [later(3), '2099-01-01']) {
    assert.match(changed('| Cloud Co exit | Never |', `| Cloud Co exit | ${day} |`), /neither a date nor "Never"/, day);
    assert.match(changed('| 2026-01-02 | Scan Ltd |', `| ${day} | Scan Ltd |`), /a piece of news has no date/, day);
  }
  assert.equal(changed('| Cloud Co exit | Never |', `| Cloud Co exit | ${later(0)} |`), '');
  assert.match(changed('| Credentials | Risks |', '| Keys | Risks |'), /no tool in use is found as package:lint/);
  assert.match(changed('| Date read |', '| Date |'), /the table with the columns Date, Supplier.* has none of the heads/);
  assert.match(errors({ [FILE]: () => null }), /no table with the columns ID[\s\S]*no table with the columns Supplier[\s\S]*no table with the columns Date read/);
  for (const amount of ['$20', '20 €', 'EUR 5', '7 PLN', '20 $', '20 zł', 'CZK 20', '20 dollars', '3 euros', '4 Pounds', '5 francs', '6 zloty', '7 eur']) assert.match(changed('Reach Mailer', `Costs ${amount} a month`), /holds an amount of money/, amount);
  assert.match(changed('Scan Ltd costs', 'It costs $5'), /holds an amount of money/);
  assert.match(changed('It was sold', 'It costs $5'), /holds an amount of money/);
});

test('NF-OPS38: a supplier in use has one full row, and a row without a tool is reported', () => {
  const drop = (name) => (s) => s.replace(`| ${supplier(name).join(' | ')} |\n`, '');
  assert.match(errors({ [FILE]: drop('Scan Ltd') }), /the supplier "Scan Ltd" of TOOL-3 has no row in section 3/, 'a tool on trial counts too');
  for (const [name, key] of [['If it closes', 'closes'], ['If it gets too expensive', 'costs'], ['If it changes its terms', 'terms'], ['What we keep outside it', 'outside'], ['Way out', 'exit']]) assert.ok(changed(`| Cloud Co ${key} |`, '| |').includes(`the supplier "Cloud Co" has no text under "${name}"`), name);
  assert.match(changed('| Cloud Co exit | Never |', '| Cloud Co exit | Soon |'), /neither a date nor "Never"/);
  assert.match(changed('| Cloud Co | Cloud Co closes |', '| Lint Club | Cloud Co closes |'), /"Lint Club" is given twice/);
  assert.match(changed('| Cloud Co | Cloud Co closes |', '| Nobody | Cloud Co closes |'), /"Nobody" delivers no tool/);
  assert.match(changed('| 2026-01-02 | Scan Ltd |', '| lately | Scan Ltd |'), /a piece of news has no date/);
  for (const cell of ['It was sold', 'We stay', '[Its page](https://scan.test/news)']) assert.match(changed(`| ${cell} |`, '| |'), /a piece of news lacks/, cell);
  assert.match(changed('| 2026-01-02 | Scan Ltd |', '| 2026-01-02 | Nobody |'), /news about "Nobody"/);
});

test('NF-OPS38: the name of the owner takes the place of its placeholder', () => {
  const edit = { [FILE]: (x) => x.replace('Reach Mailer', 'What {{' + 'OWNER}} allows') }, reach = (q) => q.tools.find((t) => t.id === 'TOOL-5').reach;
  assert.equal(reach(project(edit, 'Ada')), 'What Ada allows');
});

test('NF-OPS38: the notes name what nobody read, what is on trial or planned, and the ways out never tried', () => {
  assert.ok(notes(project(), Date.parse('2026-07-02')).includes('read more than 180 days ago: TOOL-1, TOOL-2, TOOL-4, TOOL-5'));
  assert.ok(!notes(project(), Date.parse('2026-07-01')).some((x) => x.startsWith('read more')));
  assert.deepEqual(notes(project(), Date.parse('2026-01-03')), ['in use and not read yet: TOOL-3', 'on trial or planned: TOOL-3, TOOL-6', 'way out never tried: Lint Club, Scan Ltd, Cloud Co']);
});

test('NF-OPS38: a tool without a row stops the command before it writes a page, and fails the trace', () => {
  const root = mkdtempSync(join(tmpdir(), 'ecosystem-kit-')), out = join(root, 'page.html');
  TMP.push(root);
  const skip = /(^|[/\\])(node_modules|\.git|dist)$/;
  cpSync(ROOT, root, { recursive: true, filter: (x) => !skip.test(x) });
  const run = (script, ...args) => spawnSync(process.execPath, [join(root, 'scripts', script), ...args], { encoding: 'utf8' });
  const good = run('ecosystem.mjs', '--out', out);
  assert.equal(good.status, 0, good.stderr);
  assert.match(good.stdout, /Wrote .*: \d+ tools, \d+ suppliers/);
  assert.equal(run('trace.mjs').status, 0);
  rmSync(out);
  const file = join(root, 'package.json'), pkg = JSON.parse(readFileSync(file, 'utf8'));
  writeFileSync(file, JSON.stringify({ ...pkg, dependencies: { ...pkg.dependencies, 'no-such-row': '1' } }));
  assert.equal(run('ecosystem.mjs', '--out', out).status, 1);
  assert.ok(!existsSync(out), 'no page is written');
  const trace = run('trace.mjs');
  assert.equal(trace.status, 1);
  assert.match(trace.stderr, /FORM docs\/architecture\/ecosystem\.md:1 no tool in use is found as package:no-such-row/);
});

/** Runs the page's code on a stand-in for the browser's document. */
function open(q, facts = FACTS, hash = '') {
  const parts = new Map(), opened = [];
  const find = (s) => parts.get(s) ?? parts.set(s, { textContent: '', innerHTML: '' }).get(s);
  const html = page(facts, q);
  find('#data').textContent = html.match(/id="data">([\s\S]*?)<\/script>/)[1];
  const document = { querySelector: find, getElementById: (id) => ({ tagName: 'DETAILS', scrollIntoView: () => opened.push(id) }) };
  runInContext(html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>')), createContext({ document, location: { hash }, window: { addEventListener: () => {} }, URL }));
  return { find, opened, all: () => [...parts].filter(([k]) => k !== '#data').map(([, x]) => x.innerHTML).join('\n') };
}

test('NF-OPS38: the page shows each supplier with its end, and each tool with its reach', () => {
  const at = open(project(), FACTS, '#TOOL-4'), who = at.find('#who').innerHTML, what = at.find('#what').innerHTML;
  assert.equal(at.find('#state').textContent, '5 tools from 4 suppliers. 2 of them can change the live app or its data.');
  for (const name of ['Lint Club', 'Forge Inc', 'Scan Ltd', 'Cloud Co']) for (const key of ['closes', 'costs', 'terms', 'outside', 'exit']) assert.ok(who.includes(`${name} ${key}`), `${name} ${key}`);
  assert.match(who, /<dt>If it closes<\/dt><dd>Cloud Co closes<\/dd>/);
  assert.match(at.find('#tried').textContent, /never tried for 3 of 4 suppliers/);
  assert.match(at.find('#map').innerHTML, /^<a href="#supplier-3"><span>Cloud Co<\/span><span class="sq"><i class="full"><\/i><i><\/i><\/span>/, 'the supplier with the most tools comes first');
  assert.match(who, /<a href="#TOOL-4">Cloud<\/a><br><a href="#TOOL-5">Mailer<\/a>/);
  for (const name of ['Linter', 'Forge', 'Scanner', 'Cloud', 'Mailer', 'Robot', 'Old']) for (const key of ['Why', 'Reach', 'Data']) assert.ok(what.includes(`${key} ${name}`), `${key} ${name}`);
  assert.deepEqual([...what.matchAll(/<h3>(.*?)<\/h3>/g)].map((m) => m[1]), ['For building', 'For the app', 'Planned, not in use yet', 'No longer in use']);
  assert.equal(what.match(/Can change the live app/g).length, 2);
  assert.match(what, /Why Scanner<em>On trial<\/em>/);
  assert.equal(what.match(/On trial/g).length, 1);
  assert.match(what, /CR-1, in <a[\s\S]*RSK-1, RSK-2, in <a/);
  assert.match(at.find('#told').innerHTML, /Scan Ltd[\s\S]*It was sold[\s\S]*We stay[\s\S]*<a href="https:\/\/scan\.test\/news">Its page<\/a>, read 2026-01-02/);
  assert.deepEqual(at.opened, ['TOOL-4'], 'a link to an entry opens it');
  const calm = project({ [FILE]: (s) => s.replaceAll('| Never |', '| 2026-01-02 |').replace(/\n\| 2026-01-02 \| Scan Ltd.*/, '') });
  assert.match(open(calm).find('#tried').textContent, /^Every way out was tried/);
  assert.match(open(calm).find('#told').innerHTML, /Nothing noted yet/);
});

test('NF-OPS38: every text of the project is escaped', () => {
  const evil = `"'<evil>`, plant = (x, key) => {
    if (typeof x === 'string') return ['state', 'live'].includes(key) ? x : x + evil;
    if (Array.isArray(x)) return x.map((y) => plant(y));
    return x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, plant(v, k)])) : x;
  };
  const html = open(plant(project()), { ...FACTS, commit: evil, commitDate: evil }).all();
  assert.ok(html.split('&#60;evil').length > 80, 'the planted text is on the page');
  assert.doesNotMatch(html, /<evil|'&#60;evil|"(?:'|&#39;)&#60;evil/, 'no bracket and no quote mark of a text is left as it is');
  const q = project();
  q.news[0].what = '</script><script>x';
  assert.equal(page(FACTS, q).match(/<\/script>/g).length, 2, 'no text ends the script it stands in');
});
