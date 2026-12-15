// Lessons index check (rules s. 16, docs/improvement/pdca.md s. 10; NF-OPS2). The first test runs the check on the
// repository. The tests after it break a copy, one rule at a time, and show that the check fails on each.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, findings, parseLesson, isFile, ROOT } from './lessons.mjs';
import { join } from 'node:path';

const REPO = load(ROOT);
const copy = () => ({ ...REPO, files: { ...REPO.files } });
const first = Object.keys(REPO.files)[0];
const firstId = first.slice(0, 4);
const fails = (c, re) => {
  const f = findings(c);
  assert.ok(f.some((x) => re.test(x)), `expected a finding matching ${re}, got:\n${f.join('\n')}`);
};

test('NF-OPS2: docs/improvement/lessons/ and its index agree, and every lesson has its fields and sections', () => {
  assert.ok(Object.keys(REPO.files).length > 0, 'at least one lesson');
  assert.deepEqual(findings(REPO), []);
});

test('NF-OPS2: a lesson file without an index row fails', () => {
  const c = copy();
  c.files['L999-new-lesson.md'] = REPO.files[first].replace(/^# L\d{3}:/, '# L999:');
  fails(c, /L999-new-lesson\.md: no row in the index/);
});

test('NF-OPS2: an index row without a file fails', () => {
  const c = copy();
  delete c.files[first];
  fails(c, new RegExp(`index: ${firstId} has no file`));
});

test('NF-OPS2: a title, trigger or status that differs between the file and its row fails', () => {
  const t = copy(); t.files[first] = REPO.files[first].replace(/^(# L\d{3}: ).+$/m, '$1Another title');
  fails(t, new RegExp(`index: ${firstId} title`));
  const g = copy(); g.files[first] = REPO.files[first].replace(/^- Trigger: T\d$/m, (m) => (m.endsWith('T4') ? '- Trigger: T1' : '- Trigger: T4'));
  fails(g, new RegExp(`index: ${firstId} trigger`));
  const other = parseLesson(REPO.files[first]).fields.Status.startsWith('Knowledge') ? 'Withdrawn' : 'Knowledge';
  const s = copy(); s.files[first] = REPO.files[first].replace(/^- Status: .*$/m, `- Status: ${other} ([record](../rules.md))`);
  fails(s, new RegExp(`index: ${firstId} status`));
});

test('NF-OPS2: a missing field or an empty section fails', () => {
  const f = copy(); f.files[first] = REPO.files[first].replace(/^- Effect check: .*\n/m, '');
  fails(f, /field "Effect check" is missing/);
  const s = copy(); s.files[first] = REPO.files[first].replace(/(## Root cause\n)[\s\S]*?(\n## )/, '$1\n$2');
  fails(s, /section "Root cause" is missing or empty/);
});

test('NF-OPS2: an unknown trigger or status fails', () => {
  const g = copy(); g.files[first] = REPO.files[first].replace(/^- Trigger: .*$/m, '- Trigger: T9');
  fails(g, /trigger "T9" is not one of/);
  const s = copy(); s.files[first] = REPO.files[first].replace(/^- Status: .*$/m, '- Status: Done');
  fails(s, /status "Done" is not one of/);
});

test('NF-OPS2: a closed status needs a link, and the link must point to a file', () => {
  const n = copy(); n.files[first] = REPO.files[first].replace(/^- Status: .*$/m, '- Status: Adopted');
  fails(n, /status Adopted has no link/);
  const b = copy(); b.files[first] = REPO.files[first].replace(/^- Status: .*$/m, '- Status: Adopted ([record](../decisions/no-such-record.md))');
  fails(b, /status link \.\.\/decisions\/no-such-record\.md points to no file/);
});

test('NF-OPS2: a bad file name, a heading that differs from it, or an ID given twice fails', () => {
  const a = copy(); a.files['lesson-one.md'] = REPO.files[first];
  fails(a, /lesson-one\.md: the name is not L<nnn>-<slug>\.md/);
  const h = copy(); h.files[first] = REPO.files[first].replace(/^# L\d{3}:/, '# L998:');
  fails(h, new RegExp(`${first}: the heading is not`));
  const d = copy(); d.files[`${firstId}-twin.md`] = REPO.files[first];
  fails(d, new RegExp(`${firstId} is given to two files`));
});

test('NF-OPS2: an index without its markers fails', () => {
  fails({ ...REPO, index: REPO.index.replace('<!-- index: start -->', '') }, /markers .* are missing/);
});

const row = (id) => REPO.index.split('\n').find((l) => l.startsWith(`| [${id}](`));

test('NF-OPS2: two index rows for one ID fail', () => {
  const r = row(firstId);
  fails({ ...REPO, index: REPO.index.replace(r, `${r}\n${r}`) }, new RegExp(`index: ${firstId} has two rows`));
});

test('NF-OPS2: a malformed index row fails', () => {
  const r = row(firstId);
  fails({ ...REPO, index: REPO.index.replace(r, r.replace(/ \|$/, '')) }, /index: malformed row/);
});

test('NF-OPS2: an index row that links to another file fails', () => {
  const r = row(firstId);
  fails({ ...REPO, index: REPO.index.replace(r, r.replace(`(${first})`, '(L999-other.md)')) }, new RegExp(`index: ${firstId} links to L999-other\\.md, the file is ${first.replace('.', '\\.')}`));
});

test('NF-OPS2: a closed status that links to a directory fails; the repository reader counts only files', () => {
  assert.equal(isFile(join(ROOT, 'docs/decisions')), false, 'a directory is not a file');
  assert.equal(isFile(join(ROOT, 'docs/rules.md')), true);
  assert.equal(REPO.exists('docs/decisions'), false, 'load() uses the file test');
  const c = copy(); c.files[first] = REPO.files[first].replace(/^- Status: .*$/m, '- Status: Adopted ([records](../decisions/))');
  fails(c, /status link \.\.\/decisions\/ points to no file/);
});

/* Second cases, so a fix narrowed to the first input fails (two-way mutation, rules s. 9). */
const names = Object.keys(REPO.files);
const last = names[names.length - 1], lastId = last.slice(0, 4);

test('NF-OPS2: two rows for a later lesson fail too', () => {
  const r = row(lastId);
  fails({ ...REPO, index: REPO.index.replace(r, `${r}\n${r}`) }, new RegExp(`index: ${lastId} has two rows`));
});

test('NF-OPS2: a row with an extra column is malformed', () => {
  const r = row(lastId);
  fails({ ...REPO, index: REPO.index.replace(r, `${r} extra |`) }, /index: malformed row/);
});

test('NF-OPS2: a row that links to another real lesson file fails', () => {
  const r = row(lastId);
  fails({ ...REPO, index: REPO.index.replace(r, r.replace(`(${last})`, `(${first})`)) }, new RegExp(`index: ${lastId} links to ${first.replace('.', '\\.')}, the file is ${last.replace('.', '\\.')}`));
});

test('NF-OPS2: a status link to any directory fails, not only docs/decisions', () => {
  for (const dir of ['./', '../trace/', '../../checks']) {
    assert.equal(REPO.exists(join('docs/improvement/lessons', dir)), false, `${dir} is a directory`);
    const c = copy(); c.files[last] = REPO.files[last].replace(/^- Status: .*$/m, `- Status: Knowledge ([x](${dir}))`);
    fails(c, /points to no file/);
  }
});
