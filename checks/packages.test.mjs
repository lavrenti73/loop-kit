// NF-OPS29: the technology packages (packages/README.md). Each case changes one file of a copy and names the finding.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { CONFIG, ROOT } from './config.mjs';
import { choiceFindings, contractIds, coreStandards, packageFindings, platformLines, projectFindings, PROJECT, ruleIds, standardFindings } from './packages.mjs';

const NAMES = { packages: { platform: 'cloudflare', language: 'javascript' } };
/** A copy of the parts these checks read, changed by edit(root), handed to use(root). */
function copy(edit, use) {
  const root = mkdtempSync(join(tmpdir(), 'packages-'));
  try {
    for (const p of ['packages', 'docs/standards', 'prelive', 'wrangler.jsonc', 'eslint.config.js', 'package.json', 'package-lock.json']) cpSync(join(ROOT, p), join(root, p), { recursive: true });
    edit(root);
    return use(root);
  } finally { rmSync(root, { recursive: true, force: true }); }
}
const change = (root, f, from, to) => { const t = readFileSync(join(root, f), 'utf8'); assert.ok(t.includes(from), `${f} holds no "${from}"`); writeFileSync(join(root, f), t.replace(from, to)); };

const OWN = '| ID | Rule | How it is checked |\n|---|---|---|\n', EXCEPTIONS = '| Rule | Where it applies | Reason | Allowed by | Review on |\n|---|---|---|---|---|\n';
/** Writes a project.md that holds these rows only: a project's own file may hold other rows and other words. */
const project = (root, { own = '', exceptions = '', words = '' }) => writeFileSync(join(root, PROJECT), `# Standards\n\n${OWN}${own}\n${words}\n\n## Exceptions\n\n${EXCEPTIONS}${exceptions}`);

test('NF-OPS29: the packages of this repository are chosen, complete, and match their files', () => {
  assert.deepEqual([...choiceFindings(ROOT, CONFIG), ...packageFindings(ROOT), ...standardFindings(ROOT), ...projectFindings(ROOT, CONFIG)], []);
  assert.ok(contractIds(ROOT).length >= 12);
});

test('NF-OPS29: the rules and the core standards of the template name no platform', () => {
  const rules = readFileSync(join(ROOT, 'docs/rules.md'), 'utf8');
  // A project fills {{OWNER}} at set-up; from then on its rules may hold its own facts.
  if (rules.includes('{{OWNER}}')) {
    assert.deepEqual(['docs/rules.md', ...coreStandards(ROOT)].flatMap((f) => platformLines(readFileSync(join(ROOT, f), 'utf8'), f)), []);
    assert.ok(coreStandards(ROOT).length >= 3);
  }
  assert.deepEqual(platformLines('a\nIt runs on AWS', 'x.md'), ['x.md:2: names a platform: AWS']);
  for (const l of ['Threads change the Cloudflare settings', 'It binds a D1 database only', 'a Worker starts', 'on the Preview', 'reads `d1_migrations` first', 'deploys to AWS']) assert.equal(platformLines(l).length, 1, l);
  for (const l of ['The coworker works', 'See [prelive.md](../packages/cloudflare/prelive.md)', 'a prelive copy', 'the weekly run R2', 'the daily watch D1', 'F001-R2']) assert.deepEqual(platformLines(l), [], l);
});

test('NF-OPS29: a missing, unknown or misplaced choice is a finding, and set-up stops on it before it writes', () => {
  assert.equal(choiceFindings(ROOT, {}).length, 1);
  assert.deepEqual(choiceFindings(ROOT, {}, { required: false }), []);
  assert.match(choiceFindings(ROOT, { packages: { platform: 'aws', language: 'javascript' } }).join(), /packages\/aws\/README\.md does not exist/);
  assert.match(choiceFindings(ROOT, { packages: { platform: 'javascript', language: 'javascript' } }).join(), /Kind: language/);
  assert.match(choiceFindings(ROOT, { packages: { platform: 'cloudflare' } }).join(), /packages\.language is empty/);
  const root = mkdtempSync(join(tmpdir(), 'packages-init-'));
  try {
    for (const p of ['packages', 'checks', 'scripts', 'loop.config.json']) cpSync(join(ROOT, p), join(root, p), { recursive: true });
    writeFileSync(join(root, 'a.md'), '{{GITHUB_REPO}}');
    const before = readFileSync(join(root, 'loop.config.json'), 'utf8');
    const init = (...args) => spawnSync(process.execPath, [join(root, 'scripts/init.mjs'), ...args], { encoding: 'utf8' });
    const r = init('--set', 'packages.platform=aws');
    assert.equal(r.status, 2, r.stderr); assert.match(r.stderr, /packages\/aws/);
    assert.equal(readFileSync(join(root, 'a.md'), 'utf8'), '{{GITHUB_REPO}}');
    assert.equal(readFileSync(join(root, 'loop.config.json'), 'utf8'), before);
    assert.equal(init().status, 0);
    // The configuration of a project from a kit without packages: the update fills the new kit with it.
    const { packages: _, ...old } = JSON.parse(before);
    writeFileSync(join(root, 'loop.config.json'), JSON.stringify(old));
    assert.equal(init().status, 0);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('NF-OPS29: a contract row without its one answer, or an answer with an empty cell, is a finding', () => {
  const at = 'packages/cloudflare/README.md';
  const cases = [
    [(r) => change(r, at, '| PK8 |', '| PK88 |'), /PK8 of the contract has 0 answers[\s\S]*PK88 is not in the contract/],
    [(r) => change(r, at, '| PK3 |', '| PK2 |'), /PK2 of the contract has 2 answers/],
    [(r) => change(r, 'packages/README.md', '| PK12 |', '| PK12 | Something |\n| PK13 |'), /PK13 of the contract has 0 answers/],
    [(r) => change(r, at, 'Weekly R3 and R10 | None known |', 'Weekly R3 and R10 | |'), /PK9 has no "Open gap"/],
    [(r) => change(r, at, '| Weekly R15 |', '| |'), /PK10 has no "Check"/],
    [(r) => change(r, at, '| Weekly R15 |', '| TBD |'), /PK10 has no "Check"/],
    [(r) => change(r, at, '| Weekly R15 |', '| \u2014 |'), /PK10 has no "Check"/],
    [(r) => { change(r, at, '| ID | Mechanism', '```\n| ID | Mechanism'); change(r, at, '\nA path in this table', '```\n\nA path in this table'); }, /PK1 of the contract has 0 answers/],
    [(r) => change(r, at, '- `prelive/`', '* `nope/`'), /nope\/ does not exist/],
    [(r) => change(r, at, '- `prelive/`', '- prelive'), /"prelive" does not start with a path/],
    [(r) => change(r, at, '## Files outside this folder', '## Files elsewhere'), /no section "Files outside this folder"/],
    [(r) => change(r, at, 'Kind: platform', 'Kind: cloud'), /no line "Kind: platform"/],
    [(r) => change(r, at, 'Status: Draft', 'Status: Good'), /no line "Status: Draft"/],
    [(r) => rmSync(join(r, 'wrangler.jsonc')), /wrangler\.jsonc does not exist/],
    [(r) => rmSync(join(r, 'eslint.config.js')), /packages\/javascript\/README\.md: eslint\.config\.js does not exist/],
    [(r) => mkdirSync(join(r, 'packages/aws')), /packages\/aws\/README\.md does not exist/],
  ];
  // An example inside a code fence is no row of the contract.
  assert.deepEqual(copy((r) => change(r, 'packages/README.md', '## 3. Status', '```\n| ID | What must be true |\n|---|---|\n| PK99 | An example |\n```\n\n## 3. Status'), packageFindings), []);
  for (const [edit, finding] of cases) assert.match(copy(edit, packageFindings).join('\n'), finding);
});

test('NF-OPS29: an exception names a rule that exists, where, why, who allowed it and when it is reviewed', () => {
  const with_ = (row) => (root) => {
    for (const f of [...coreStandards(root), 'packages/cloudflare/standards.md']) rmSync(join(root, f));
    writeFileSync(join(root, 'docs/standards/code.md'), '# Code\n\n| ID | Rule |\n|---|---|\n| STD-C1 | Names say what a thing is |\n\n- **STD-C13.** Short functions.\n\nSee STD-C99.\n');
    writeFileSync(join(root, 'packages/javascript/standards.md'), '| ID | Rule |\n|---|---|\n| JS-1 | No default export |\n');
    project(root, { exceptions: row });
  };
  const find = (row, config = NAMES) => copy(with_(row), (root) => projectFindings(root, config));
  for (const id of ['STD-C1', 'STD-C13', 'JS-1']) assert.deepEqual(find(`| ${id} | src/a.js | Speed | {{OWNER}} | 2027-03-31 |\n`), [], id);
  assert.match(find('| STD-C99 | src/a.js | Speed | {{OWNER}} | 2027-03-31 |\n').join(), /STD-C99/);
  assert.match(find('| STD-C | src/a.js | Speed | {{OWNER}} | 2027-03-31 |\n').join(), /"STD-C"/);
  assert.match(find('| JS-1 | src/a.js | Speed | {{OWNER}} | 2027-03-31 |\n', { packages: { platform: 'cloudflare', language: 'python' } }).join(), /JS-1/);
  assert.match(find('| STD-C1 | src/a.js | | {{OWNER}} | 2027-03-31 |\n').join(), /no "Reason"/);
  assert.match(find('| STD-C1 | src/a.js | Speed | | 2027-03-31 |\n').join(), /no "Allowed by"/);
  assert.match(find('| STD-C1 | src/a.js | Speed | {{OWNER}} | later |\n').join(), /no date under "Review on"/);
  assert.match(find('| STD-C1 | src/a.js | Speed | {{OWNER}} | 2027-02-30 |\n').join(), /no date under "Review on"/);
  assert.equal(copy(with_(''), (root) => ruleIds(root, NAMES).size), 3);
});

test('NF-OPS29: a rule number stands once in the standards, and a cited number has its rule', () => {
  const add = (f, line) => (root) => { const p = join(root, f); writeFileSync(p, `${readFileSync(p, 'utf8')}\n${line}\n`); };
  const find = (f, line) => copy(add(f, line), standardFindings);
  const js = 'packages/javascript/standards.md';
  assert.deepEqual(find('docs/standards/code.md', 'See STD-C1 and ISA-101.\n\n```\n- **STD-C1.** An example, as is STD-C99.\n```'), []);
  assert.deepEqual(find('docs/standards/code.md', '- **STD-C1.** Again.'), ['docs/standards/code.md: STD-C1 is given twice, first in docs/standards/code.md']);
  assert.deepEqual(find(js, '| STD-A1 | Again |'), [`${js}: STD-A1 is given twice, first in docs/standards/architecture.md`]);
  assert.deepEqual(find(js, 'See STD-C99.'), [`${js}: STD-C99 is cited, and no standard defines it`]);
  assert.deepEqual(find('docs/standards/design.md', 'See JS-99.'), ['docs/standards/design.md: JS-99 is cited, and no standard defines it']);
  const cf = 'packages/cloudflare/standards.md';
  assert.deepEqual(find(js, '- **JS-1.** Again.'), [`${js}: JS-1 is given twice, first in ${js}`]);
  assert.deepEqual(find(cf, '| CF-1 | Again |\n\nSee STD-C99.'), [`${cf}: CF-1 is given twice, first in ${cf}`, `${cf}: STD-C99 is cited, and no standard defines it`]);
  assert.deepEqual(copy((root) => project(root, { words: 'See STD-C88.' }), standardFindings), [`${PROJECT}: STD-C88 is cited, and no standard defines it`]);
});

test('NF-OPS29: a rule of the project has its own ID once, a text and a check', () => {
  const find = (rows) => copy((root) => project(root, { own: rows }), (root) => projectFindings(root, NAMES));
  assert.deepEqual(find('| APP-1 | The brand colour is blue | Review |\n'), []);
  assert.match(find('| APP-1 | A | Review |\n| APP-1 | B | Review |\n').join(), /APP-1 is given twice/);
  assert.match(find('| STD-C1 | A | Review |\n').join(), /not an ID of the form APP-1/);
  assert.match(find('| APP-2 | A | |\n').join(), /APP-2 has no "How it is checked"/);
  assert.match(copy((root) => rmSync(join(root, PROJECT)), (root) => projectFindings(root, NAMES)).join(), /does not exist/);
});
