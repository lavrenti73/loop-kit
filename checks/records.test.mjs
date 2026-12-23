// The records check on this repository, then on made-up records broken one rule at a time (NF-OPS27).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { ESLint } from 'eslint';
import { findings, KINDS, rows } from './records.mjs';
import { ROOT } from './config.mjs';

const ID = '2026-01-02-first-page', DIR = `pages/${ID}`;
const HEAD = '| Record | Title | Approved | Where | State |\n|---|---|---|---|---|\n';
const row = (id = ID, state = 'Approved', link = `(pages/${id}/)`) => `| [\`${id}\`]${link} | Title | Words | here | ${state} |\n`;
const sum = (t) => createHash('sha256').update(t).digest('hex');
const FILES = { 'index.html': 'page', 'pictures/a.png': 'picture' };
const GOOD = { 'register.md': HEAD + row(), [`${DIR}/SHA256SUMS`]: Object.entries(FILES).map(([n, t]) => `${sum(t)}  ${n}\n`).join(''), ...Object.fromEntries(Object.entries(FILES).map(([n, t]) => [`${DIR}/${n}`, t])) };

const of = (change) => {
  const d = mkdtempSync(join(tmpdir(), 'records-'));
  try {
    for (const [p, t] of Object.entries({ ...GOOD, ...change })) if (t !== null) { mkdirSync(dirname(join(d, p)), { recursive: true }); writeFileSync(join(d, p), t); }
    return findings(d);
  } finally { rmSync(d, { recursive: true, force: true }); }
};

test('NF-OPS27: docs/records/ of this repository holds every record as it was stored', () => {
  assert.deepEqual(findings(join(ROOT, 'docs/records')), []);
});

test('NF-OPS27: a stored record with its row passes, and so does a row whose bytes are a commit', () => {
  assert.deepEqual(of({}), []);
  assert.deepEqual(of({ 'register.md': `${HEAD}${row()}| \`2026-01-03-a-spec\` | T | W | commit | Approved |\n` }), []);
  const doc = '2026-01-05-a-plan', both = HEAD + row() + row(doc, 'Approved', `(documents/${doc}/)`);
  assert.deepEqual(of({ 'register.md': both, [`documents/${doc}/a.md`]: 'plan', [`documents/${doc}/SHA256SUMS`]: `${sum('plan')}  ./a.md\n` }), []);
  assert.equal(rows(`${HEAD}${row()}`).length, 1);
});

test('NF-OPS27: a changed, missing or added file is named, in a folder below too', () => {
  for (const n of Object.keys(FILES)) {
    assert.deepEqual(of({ [`${DIR}/${n}`]: 'other' }), [`${DIR}/${n}: changed after it was stored`]);
    assert.deepEqual(of({ [`${DIR}/${n}`]: null }), [`${DIR}/${n}: missing`]);
  }
  for (const n of ['new.html', 'pictures/new.png', 'pictures/SHA256SUMS']) assert.deepEqual(of({ [`${DIR}/${n}`]: 'x' }), [`${DIR}/${n}: not in SHA256SUMS`]);
  assert.deepEqual(of({ 'screens/a/x.html': 'x' }), ['screens: records lie in pages or documents only']);
  assert.deepEqual(of({ 'pages/loose.html': 'x' }), ['pages/loose.html: a file outside a record\'s folder']);
});

test('NF-OPS27: checksums that are missing or cannot be read are named', () => {
  assert.deepEqual(of({ [`${DIR}/SHA256SUMS`]: null }), [`${DIR}: no SHA256SUMS`]);
  assert.deepEqual(of({ [`${DIR}/SHA256SUMS`]: '', [`${DIR}/index.html`]: null, [`${DIR}/pictures/a.png`]: null }), [`${DIR}: no stored file`]);
  assert.deepEqual(of({ [`${DIR}/SHA256SUMS`]: GOOD[`${DIR}/SHA256SUMS`].replaceAll('  ', ' *') }), [], 'the form of a binary checksum');
  assert.ok(of({ [`${DIR}/SHA256SUMS`]: `${GOOD[`${DIR}/SHA256SUMS`]}not a checksum\n` }).some((x) => /no checksum: not a checksum/.test(x)));
});

test('NF-OPS27: folder and row belong together; only an archived row may stand alone; an id stands once', () => {
  assert.deepEqual(of({ 'register.md': HEAD }), [`${DIR}: no row in register.md`]);
  const two = '2026-01-04-second';
  assert.deepEqual(of({ 'register.md': HEAD + row() + row(two) }), [`register.md: ${two} names pages/${two}, which is not here`]);
  assert.deepEqual(of({ 'register.md': HEAD + row() + row(two, `Replaced by \`${ID}\``) }), [`register.md: ${two} names pages/${two}, which is not here`]);
  assert.deepEqual(of({ 'register.md': HEAD + row() + row(two, 'Archived in 2026-q4.zip') }), []);
  assert.equal(of({ 'register.md': HEAD + row() + row(two, 'Not Archived') }).length, 1);
  assert.deepEqual(of({ 'register.md': HEAD + row() + row(two, 'Approved', `(${DIR}/)`) }), [`register.md: ${two} links the folder of another record, ${DIR}`]);
  assert.deepEqual(of({ 'register.md': HEAD + row() + row() }), [`register.md: ${ID} stands twice`]);
});

test('NF-OPS27: lint and Semgrep leave stored files alone, and Git keeps their line endings', async () => {
  const eslint = new ESLint({ cwd: ROOT }), ignore = readFileSync(join(ROOT, '.semgrepignore'), 'utf8').split('\n');
  for (const kind of KINDS) {
    const f = `docs/records/${kind}/${ID}/js/app.js`;
    assert.equal(await eslint.isPathIgnored(join(ROOT, f)), true, f);
    assert.ok(ignore.includes(`docs/records/${kind}/`));
    assert.ok(readFileSync(join(ROOT, '.gitattributes'), 'utf8').includes(`docs/records/${kind}/** -text\n`));
  }
});

test('NF-OPS27: nothing that runs, builds or deploys reads a stored record, because no check scans those files', () => {
  const walk = (p) => (!existsSync(p) ? [] : statSync(p).isDirectory() ? readdirSync(p).flatMap((n) => walk(join(p, n))) : [p]);
  const live = ['src', 'prelive', 'scripts', 'migrations', '.github', 'wrangler.jsonc', 'package.json'].flatMap((p) => walk(join(ROOT, p)));
  assert.ok(live.length > 10);
  // init.mjs names the folders to skip them.
  assert.deepEqual(live.filter((p) => readFileSync(p, 'utf8').includes('docs/records')).map((p) => relative(ROOT, p)), ['scripts/init.mjs']);
});
