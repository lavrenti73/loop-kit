// Handoff check (rules s. 20, docs/handoffs/README.md; NF-OPS17). The first tests run the check on the repository and
// hold the template to the check's form. The tests after it break a valid handoff, one rule at a time.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, copyFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { load, findings, parseHandoff, words, FIELDS, SECTIONS, MAX_WORDS, TEMPLATE, ROOT } from './handoffs.mjs';

const NAME = '2026-12-19-build-f003-orders.md';
const GOOD = readFileSync(join(ROOT, 'checks/fixtures/handoffs', NAME), 'utf8');
const TPL = readFileSync(join(ROOT, TEMPLATE), 'utf8');
const one = (text, name = NAME) => findings({ files: { [name]: text }, template: TPL });
const fails = (text, re, name) => {
  const f = one(text, name);
  assert.ok(f.some((x) => re.test(x)), `expected a finding matching ${re}, got:\n${f.join('\n')}`);
};
const field = (text, f, v) => text.replace(new RegExp(`^- ${f}: .*$`, 'm'), `- ${f}: ${v}`);

test('NF-OPS17: every handoff in docs/handoffs/ has the fixed form', () => {
  const R = load(ROOT);
  assert.equal(R.template, readFileSync(join(ROOT, TEMPLATE), 'utf8'), 'load passes the template, so the template-text compare runs');
  assert.deepEqual(findings(R), []);
});

test('NF-OPS17: the template has the fields and sections of the check, in its order', () => {
  const T = parseHandoff(readFileSync(join(ROOT, 'docs/templates/handoff.md'), 'utf8'));
  assert.ok(T.title, 'heading "# Handoff: <title>"');
  assert.deepEqual(Object.keys(T.fields), FIELDS);
  assert.deepEqual(T.order, SECTIONS);
  assert.ok(words(readFileSync(join(ROOT, 'docs/templates/handoff.md'), 'utf8')) <= MAX_WORDS, 'the template fits the limit it sets');
});

test('NF-OPS17: a valid handoff passes', () => {
  assert.deepEqual(one(GOOD), []);
});

test('NF-OPS17: a missing field, an unknown reason or a bad heading fails', () => {
  fails(GOOD.replace(/^- Next: .*\n/m, ''), /field "Next" is missing/);
  fails(field(GOOD, 'Holder', ''), /field "Holder" is missing or empty/);
  fails(field(GOOD, 'Reason', 'finished'), /reason "finished" is not one of merged, done, checkpoint, stopped/);
  fails(GOOD.replace(/^# Handoff: /, '# Notes: '), /first line is not "# Handoff:/);
});

test('NF-OPS17: "merged" needs a pull request link, and the field takes only a link or "none"', () => {
  fails(field(GOOD, 'Pull request', 'none'), /reason "merged" needs the link/);
  const two = '[PR 12](https://github.com/example/app/pull/12), https://github.com/example/app/pull/13';
  assert.deepEqual(one(field(GOOD, 'Pull request', two)), [], 'the pull requests of one feature slice');
  assert.deepEqual(one(field(GOOD, 'Pull request', two.replace(/\[[^\]]+\]/, '[PR 12, orders]'))), [], 'a comma inside a label');
  for (const bad of [`${two}, PR 14`, `PR 11, ${two}`, `${two}, none`, `${two},`]) fails(field(GOOD, 'Pull request', bad), /neither a link/);
  fails(field(GOOD, 'Pull request', 'PR 12'), /neither a link to a GitHub pull request, or several separated by commas, nor "none"/);
  assert.deepEqual(one(field(field(GOOD, 'Reason', 'checkpoint'), 'Pull request', 'none')), [], 'a checkpoint before any pull request');
  assert.deepEqual(one(field(GOOD, 'Pull request', 'https://github.com/example/app/pull/12')), [], 'a bare link');
  assert.deepEqual(one(field(field(GOOD, 'Reason', 'done'), 'Pull request', 'none')), [], 'a decision record on main, no pull request');
  assert.deepEqual(one(field(field(GOOD, 'Reason', 'stopped'), 'Pull request', 'none')), [], 'stopped by the owner');
});

test('NF-OPS17: an empty, missing, extra or reordered section fails', () => {
  fails(GOOD.replace(/(## Risks\n)[\s\S]*?(\n## )/, '$1\n$2'), /section "Risks" is missing or empty/);
  fails(GOOD.replace(/## Options rejected\n[\s\S]*?(?=## Open items)/, ''), /section "Options rejected" is missing/);
  fails(GOOD + '\n## Transcript\n\nAll of it.\n', /section "Transcript" is not part of the form/);
  const swapped = GOOD.replace('## Goal', '## TMP').replace('## What changed', '## Goal').replace('## TMP', '## What changed');
  fails(swapped, /not in the order/);
});

test('NF-OPS17: "Pointers" must name a path or a link', () => {
  fails(GOOD.replace(/(## Pointers\n)[\s\S]*$/, '$1\nRead the specification.\n'), /"Pointers" names no path or link/);
});

test('NF-OPS17: a handoff over the word limit fails', () => {
  const long = GOOD.replace(/(## What changed\n)/, `$1\n${'word '.repeat(MAX_WORDS)}\n`);
  fails(long, new RegExp(`more than ${MAX_WORDS}`));
});

test('NF-OPS17: a bad file name, or a name whose date differs from "Ended", fails', () => {
  fails(GOOD, /the name is not <yyyy-mm-dd>-<slug>\.md/, 'handoff.md');
  fails(GOOD, /date of the name differs from "Ended"/, '2026-12-18-build-f003-orders.md');
});

test('NF-OPS17: the check reads the real folder: one bad file there is a finding, and a missing folder is empty', () => {
  const root = mkdtempSync(join(tmpdir(), 'handoffs-'));
  try {
    mkdirSync(join(root, 'docs/templates'), { recursive: true });
    copyFileSync(join(ROOT, TEMPLATE), join(root, TEMPLATE));
    assert.deepEqual(findings(load(root)), [], 'no folder, no finding');
    mkdirSync(join(root, 'docs/handoffs'));
    writeFileSync(join(root, 'docs/handoffs/README.md'), '# Handoffs\n');
    writeFileSync(join(root, 'docs/handoffs', NAME), GOOD);
    assert.deepEqual(findings(load(root)), [], 'a valid file, and the README is skipped');
    writeFileSync(join(root, 'docs/handoffs/2026-12-20-bad.md'), field(GOOD, 'Ended', '2026-12-20 09:00 CET').replace(/^- Next: .*\n/m, ''));
    assert.deepEqual(findings(load(root)), ['2026-12-20-bad.md: field "Next" is missing or empty']);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('NF-OPS17: a copy of the template with its placeholders and instruction text fails', () => {
  const f = one(TPL.replace('{{TZ_LABEL}}', 'CET'), NAME);
  for (const x of ['Thread', 'Holder', 'Ended', 'Reason', 'Pull request', 'Next']) assert.ok(f.some((m) => m.includes(`field "${x}" still holds a placeholder`)), x);
  for (const s of SECTIONS) assert.ok(f.some((m) => m.includes(`section "${s}" still holds the template's text`)), s);
  assert.ok(f.some((m) => /title still holds a placeholder/.test(m)));
  fails(GOOD.replace(/(## Goal\n)[\s\S]*?(\n## )/, `$1\n${parseHandoff(TPL).sections.Goal.trim()}\n$2`), /section "Goal" still holds the template's text/);
});

test('NF-OPS17: "Ended" must be a real date with a time, and a field given twice fails', () => {
  fails(field(GOOD, 'Ended', '2026-12-19'), /"Ended" is not a real date and time/);
  fails(GOOD.replace('2026-12-19 16:40', '2026-12-19 25:40'), /"Ended" is not a real date and time/);
  fails(GOOD.replace('2026-12-19 16:40', '2026-12-19 16:60'), /"Ended" is not a real date and time/);
  fails(field(GOOD, 'Ended', '2026-12-19 16:40'), /"Ended" is not a real date and time/, undefined);
  fails(field(GOOD, 'Ended', '2026-12-19 16:40:99 whatever'), /"Ended" is not a real date and time/);
  assert.deepEqual(one(field(GOOD, 'Ended', '2026-12-19 16:40 UTC+1')), [], 'a zone as an offset');
  for (const z of ['+01:00', 'Europe/Berlin', 'Central European Time']) assert.deepEqual(one(field(GOOD, 'Ended', `2026-12-19 16:40 ${z}`)), [], `zone label ${z}: app.timeZoneLabel is free text`);
  fails(field(GOOD, 'Ended', '2026-02-30 10:00 CET'), /"Ended" is not a real date and time/, '2026-02-30-build-f003-orders.md');
  fails(GOOD.replace(/^- Next: .*$/m, '$&\n- Reason: checkpoint'), /field "Reason" is given twice/);
});

test('NF-OPS17: an extra top-level heading fails; Windows line ends, a byte order mark and headings inside a code fence pass', () => {
  fails(GOOD + '\n# Transcript\n\nAll of it.\n', /heading "# Transcript" is not part of the form/);
  assert.deepEqual(one(GOOD.replace(/\n/g, '\r\n')), [], 'CRLF');
  assert.deepEqual(one('\uFEFF' + GOOD), [], 'BOM');
  assert.deepEqual(one(GOOD.replace(/(## What changed\n)/, '$1\n```\n## not a section\n# not a heading\n```\n')), [], 'fenced');
});

test('NF-OPS17: a handoff of exactly the word limit passes', () => {
  const pad = MAX_WORDS - words(GOOD);
  assert.ok(pad > 0);
  assert.deepEqual(one(GOOD.replace(/(## What changed\n)/, `$1\n${'word '.repeat(pad)}\n`)), []);
});
