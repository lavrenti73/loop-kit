// NF-OPS20: the security checks of each pull request (.github/workflows/pr-security.yml, scripts/new-advisories.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, symlinkSync, cpSync, writeFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { compare } from '../scripts/new-advisories.mjs';
import { ROOT } from './config.mjs';

/** An npm audit result. list: [package, advisory id]; a package without an id is vulnerable through another one. */
const audit = (...list) => ({
  metadata: { vulnerabilities: { high: list.length, total: list.length } },
  vulnerabilities: Object.fromEntries(list.map(([name, id]) => [name, { name, severity: 'high', via: id ? [{ name, title: `flaw ${id}`, url: `https://github.com/advisories/${id}`, severity: 'high' }] : ['other'] }])),
});

test('NF-OPS20: an advisory that the base lacks fails; one that the base has is listed and passes', () => {
  assert.equal(compare(audit(), audit()).code, 0);
  const added = compare(audit(['a', 'G-1']), audit(['a', 'G-1'], ['b', 'G-2']));
  assert.equal(added.code, 1);
  assert.match(added.text, /^1 new advisories.*\n- b: high, flaw G-2 .*G-2\)\n1 already on the base/);
  const kept = compare(audit(['a', 'G-1']), audit(['a', 'G-1']));
  assert.equal(kept.code, 0);
  assert.match(kept.text, /already on the base.*\n- a: high, flaw G-1/);
  assert.equal(compare(audit(['a', 'G-1']), audit(['a', 'G-3'])).code, 1, 'a second advisory of the same package is new');
  assert.equal(compare(audit(['a', 'G-1']), audit()).code, 0, 'a pull request that removes one passes');
  assert.equal(compare(audit(['a', 'G-1']), audit(['a', 'G-1'], ['c'])).code, 0, 'a package that is vulnerable through another names no advisory');
});

test('NF-OPS20: an audit without a result, on either side, is an error and never a pass', () => {
  const failed = { message: 'registry down', error: { summary: 'no answer' } };
  assert.deepEqual(compare(audit(), failed), { code: 3, text: 'npm audit of the pull request did not run: no answer' });
  assert.equal(compare(failed, audit()).code, 3);
  assert.equal(compare(null, audit()).code, 3);
  assert.equal(compare(audit(), {}).code, 3);
});

test('NF-OPS20: the command reads two files and returns the code; an unreadable file is an error', () => {
  const dir = mkdtempSync(join(tmpdir(), 'advisories-'));
  try {
    writeFileSync(join(dir, 'a.json'), JSON.stringify(audit())); writeFileSync(join(dir, 'b.json'), JSON.stringify(audit(['b', 'G-2'])));
    const run = (...a) => spawnSync(process.execPath, [join(ROOT, 'scripts/new-advisories.mjs'), ...a], { cwd: dir, encoding: 'utf8' }).status;
    assert.deepEqual([run('a.json', 'a.json'), run('a.json', 'b.json'), run('a.json', 'none.json'), run('a.json')], [0, 1, 3, 2]);
    // A folder name with a space: the script still runs, and does not pass in silence.
    const odd = join(dir, 'sp ace');
    mkdirSync(odd);
    cpSync(join(ROOT, 'scripts'), join(odd, 'scripts'), { recursive: true });
    cpSync(join(ROOT, 'checks'), join(odd, 'checks'), { recursive: true });
    cpSync(join(ROOT, 'loop.config.json'), join(odd, 'loop.config.json'));
    assert.equal(spawnSync(process.execPath, [join(odd, 'scripts/new-advisories.mjs'), 'a.json', 'b.json'], { cwd: dir }).status, 1);
    symlinkSync(join(ROOT, 'scripts'), join(dir, 'link'));
    assert.equal(spawnSync(process.execPath, [join(dir, 'link/new-advisories.mjs'), 'a.json', 'b.json'], { cwd: dir }).status, 1, 'called through a link');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('NF-OPS20: the workflow runs three checks on every pull request that is ready, reads only, and lets one failure hide no other', () => {
  const w = readFileSync(join(ROOT, '.github/workflows/pr-security.yml'), 'utf8');
  const steps = w.split(/\n {6}- (?=name:)/).slice(1);
  assert.equal(steps.length, 3);
  assert.match(steps[0], /run: npm run sast/);
  assert.match(steps[1], /new-advisories\.mjs/);
  assert.match(steps[1], /git merge-base[\s\S]*git show "\$base:[\s\S]*git show "\$HEAD_SHA:/, 'both sides come from the commits of the branch, not from the merge with main');
  assert.match(steps[1], /for side in base head; do\n\s+npm audit [^\n]*--prefix "\$RUNNER_TEMP\/\$side"/);
  assert.match(steps[2], /sha256sum -c -[\s\S]*tar [\s\S]*git \. --log-opts="\$BASE_SHA\.\.\$HEAD_SHA" --redact/, 'the archive is checked before it is unpacked, and secrets are not printed');
  for (const s of steps.slice(1)) assert.match(s, /if: \$\{\{ !cancelled\(\) \}\}/);
  assert.match(w, /types: \[opened, synchronize, reopened, ready_for_review\]/);
  assert.match(w, /permissions:\n {2}contents: read\n/);
  assert.doesNotMatch(w, /: write|pull_request_target/);
  assert.match(w, /persist-credentials: false/);
  assert.ok([...w.matchAll(/uses: (\S+)/g)].every((m) => /@[0-9a-f]{40}$/.test(m[1])));
});
