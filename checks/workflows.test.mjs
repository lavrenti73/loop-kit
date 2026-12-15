// NF-OPS4 NF-OPS5: the scheduled workflow files load and wire their report steps (docs/operations/run-process.md section 4a).
// GitHub refuses a workflow file that is not valid YAML. No YAML library is installed, so this check reads the
// one YAML rule the files can break by hand: a plain (unquoted) value may not hold ": " or " #".
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './trace/model.mjs';

const DIR = join(ROOT, '.github/workflows');
const read = (f) => readFileSync(join(DIR, f), 'utf8');

/** Lines whose plain scalar value YAML would misread. */
export function plainValueErrors(text) {
  const out = [];
  text.split('\n').forEach((l, i) => {
    const m = l.match(/^\s*(?:- )?[\w.-]+:\s+(.*)$/);
    if (!m) return;
    const v = m[1].replace(/\s+#.*$/, '');
    if (!v || /^["'|>{[&*!]/.test(v)) return;
    if (/: /.test(v) || /:$/.test(v)) out.push(`line ${i + 1}: plain value holds ": "; quote it or use a block (run: |)`);
  });
  return out;
}

test('NF-OPS4 NF-OPS5 every workflow file has no plain value that YAML would read as a second mapping', () => {
  for (const f of readdirSync(DIR).filter((x) => /\.ya?ml$/.test(x))) assert.deepEqual(plainValueErrors(read(f)), [], f);
  assert.equal(plainValueErrors('    run: node a.mjs "Daily watch: npm advisories" audit').length, 1);
  assert.equal(plainValueErrors('    run: |\n      node a.mjs "Daily watch: x" audit').length, 0);
});

test('NF-OPS4 the daily watch runs the issue script after the audit whatever its exit, and the script decides the result', () => {
  const w = read('watch.yml');
  assert.match(w, /cron: '17 5 \* \* \*'/);
  assert.match(w, /npm audit --package-lock-only --json > all\.json/);
  assert.match(w, /npm audit --package-lock-only --omit=dev --json > prod\.json/);
  assert.match(w, /node scripts\/watch-issue\.mjs "Daily watch: npm advisories" audit/);
  assert.match(w, /issues: write/);
});

test('NF-OPS5 a nightly check stopped by its time limit still opens the issue', () => {
  const w = read('nightly.yml');
  const step = w.slice(w.indexOf('name: npm run check'), w.indexOf('name: Open or update'));
  const job = Number(w.match(/^\s{4}timeout-minutes: (\d+)/m)[1]);
  const own = Number(step.match(/timeout-minutes: (\d+)/)?.[1]);
  assert.ok(own < job, `the npm run check step has its own limit (${own}) below the job limit (${job})`);
  assert.match(w.slice(w.indexOf('name: Open or update')), /if: failure\(\) \|\| cancelled\(\)/);
  assert.match(w, /node scripts\/watch-issue\.mjs "Nightly check of main failed" check/);
});

test('NF-OPS4 the audit step exits 0 under bash -e when npm audit exits 1, and leaves both JSON files for the report step', async () => {
  const { mkdtempSync, writeFileSync, chmodSync, existsSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { spawnSync } = await import('node:child_process');
  const w = read('watch.yml').split('\n');
  const start = w.findIndex((l) => /name: npm audit \(all packages/.test(l));
  const runAt = w.findIndex((l, i) => i > start && /^\s+run: \|\s*$/.test(l));
  const ind = w[runAt + 1].match(/^\s*/)[0].length;
  const body = [];
  for (let i = runAt + 1; i < w.length && (w[i].trim() === '' || w[i].match(/^\s*/)[0].length >= ind); i++) body.push(w[i].slice(ind));
  const d = mkdtempSync(join(tmpdir(), 'watch-step-'));
  try {
    writeFileSync(join(d, 'npm'), '#!/bin/sh\necho \'{"metadata":{"vulnerabilities":{"high":1,"total":1}},"vulnerabilities":{}}\'\nexit 1\n');
    chmodSync(join(d, 'npm'), 0o755);
    const r = spawnSync('bash', ['-e', '-c', body.join('\n')], { cwd: d, env: { ...process.env, PATH: `${d}:${process.env.PATH}` }, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    assert.ok(existsSync(join(d, 'all.json')) && existsSync(join(d, 'prod.json')));
  } finally { rmSync(d, { recursive: true, force: true }); }
});
