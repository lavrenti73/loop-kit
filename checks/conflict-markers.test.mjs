// NF-OPS24: no file holds the markers of an unfinished merge. A document with markers breaks no other check.
//
// The lines "<<<<<<< ", "||||||| " and ">>>>>>> " at the start of a line are findings. A line of seven "=" is not: under a
// line of text it is a heading in Markdown. So a block whose other markers were removed by hand is not seen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { ROOT } from './config.mjs';

/** The lines with a marker, "file:line:text", in every text file under root that .gitignore does not name. It works in
 *  a copy without Git history too. */
function markers(root) {
  const r = spawnSync('git', ['grep', '--no-index', '--exclude-standard', '-nIE', '^(<{7}|>{7}|[|]{7})([[:space:]]|$)'], { cwd: root, encoding: 'utf8' });
  // git grep exits 1 when it finds nothing, and with a higher number when it did not search.
  assert.ok(r.status === 0 || r.status === 1, `git grep did not run: ${r.stderr || r.error}`);
  return r.stdout.split('\n').filter(Boolean);
}

test('NF-OPS24: no file of the repository holds a merge conflict marker', () => assert.deepEqual(markers(ROOT), []));

test('NF-OPS24: each marker is found in any text file; a heading, a quoted marker and an ignored folder are not', () => {
  const dir = mkdtempSync(join(tmpdir(), 'markers-')), m = (c) => c.repeat(7);
  try {
    for (const d of ['docs/deep', 'src', 'node_modules']) mkdirSync(join(dir, d), { recursive: true });
    writeFileSync(join(dir, '.gitignore'), 'node_modules\n');
    const block = [`${m('<')} HEAD`, 'ours', `${m('|')} base`, 'old', m('='), 'theirs', `${m('>')} branch`, ''];
    writeFileSync(join(dir, 'node_modules/x.md'), block.join('\n'));
    writeFileSync(join(dir, 'clean.md'), `Heading\n${m('=')}\n\n    ${m('<')} HEAD in a code block\n${m('<')}<\n`);
    assert.deepEqual(markers(dir), []);
    writeFileSync(join(dir, 'docs/deep/a.md'), block.join('\n'));
    writeFileSync(join(dir, 'src/b.jsonc'), `${m('>')}\r\n`);
    assert.deepEqual(markers(dir).map((l) => l.split(':').slice(0, 2).join(':')), ['docs/deep/a.md:1', 'docs/deep/a.md:3', 'docs/deep/a.md:7', 'src/b.jsonc:1']);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
