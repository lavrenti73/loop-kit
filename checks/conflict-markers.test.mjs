// NF-OPS24: no file holds the markers of an unfinished merge. A document with markers breaks no other check.
//
// The lines "<<<<<<< ", "||||||| " and ">>>>>>> " at the start of a line are findings. A line of seven "=" is not: under a
// line of text it is a heading in Markdown. So a block whose other markers were removed by hand is not seen. A document
// that shows a conflict as an example indents it, because a code fence does not hide it here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { ROOT } from './config.mjs';

// Without the GIT_ variables that a hook sets, so that each call reads the folder it is given. Messages in English.
const env = { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_'))), LC_ALL: 'C' };
const git = (args, cwd) => spawnSync('git', args, { cwd, env, encoding: 'utf8' });

/** The lines with a marker, "file:line:text", in every text file under root, except those that .gitignore names and Git
 *  does not track. The first search works in a copy without Git history too, unless a repository around it ignores it. */
function markers(root) {
  const search = ['-nIE', '^(<{7}|>{7}|[|]{7})([[:space:]]|$)'];
  const r = git(['grep', '--no-index', '--exclude-standard', ...search], root), tracked = git(['grep', ...search], root);
  // git grep exits 1 when it finds nothing, and with a higher number when it did not search.
  assert.ok(r.status === 0 || r.status === 1, `git grep did not run: ${r.stderr || r.error}`);
  // Without a repository no file is tracked. Any other failure, such as a folder that another user owns, is an error.
  assert.ok(tracked.status === 0 || tracked.status === 1 || /not a git repository \(or any/.test(tracked.stderr), `git grep did not run: ${tracked.stderr || tracked.error}`);
  return [...new Set(`${r.stdout}\n${tracked.stdout}`.split('\n').filter(Boolean))];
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
    // A file that Git tracks is read although .gitignore names it.
    writeFileSync(join(dir, '.gitignore'), 'node_modules\n.env*\n');
    writeFileSync(join(dir, '.env.example'), block.join('\n'));
    assert.equal(markers(dir).length, 4);
    for (const a of [['init', '-q'], ['add', '-f', '.env.example']]) assert.equal(git(a, dir).status, 0);
    assert.deepEqual(markers(dir).filter((l) => l.startsWith('.env')).map((l) => l.split(':')[1]), ['1', '3', '7']);
    // A repository whose list of tracked files cannot be read is an error, not a pass.
    writeFileSync(join(dir, '.git/index'), 'broken');
    assert.throws(() => markers(dir), /git grep did not run/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
