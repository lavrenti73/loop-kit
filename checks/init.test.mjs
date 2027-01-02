// NF-OPS12: `npm run init` fills the template's placeholders from loop.config.json and lists the ones left.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, writeFileSync, readFileSync, readdirSync, mkdirSync, chmodSync, rmSync, symlinkSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { SEEN } from './figures.mjs';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { fill, values, set, run } from '../scripts/init.mjs';

const config = {
  app: { name: 'Field Notes', slug: 'fieldnotes', owner: 'Ana', timeZoneLabel: 'UTC' },
  github: { owner: 'ana', repo: 'fieldnotes' },
  cloudflare: { liveDatabase: 'fieldnotes', liveDatabaseId: '', liveBucket: 'fieldnotes-files-eu' },
  models: { build: 'm-build', review: 'm-review' },
};

test('NF-OPS12: known placeholders are filled, unknown ones are kept and listed', () => {
  const r = fill('{{APP}} by {{OWNER}} on {{GITHUB_REPO}}, db {{liveDatabaseId}}, {{NOPE}}', values(config));
  assert.equal(r.out, 'Field Notes by Ana on ana/fieldnotes, db {{liveDatabaseId}}, {{NOPE}}');
  assert.deepEqual(r.left.sort(), ['NOPE', 'liveDatabaseId']);
});

test('NF-OPS12: --set writes a dotted key', () => {
  const c = {};
  set(c, 'cloudflare.liveDatabaseId', 'abc');
  assert.deepEqual(c, { cloudflare: { liveDatabaseId: 'abc' } });
});

test('NF-OPS12: a run over a tree changes text files, names the package, skips node_modules, and can run again', () => {
  const root = mkdtempSync(join(tmpdir(), 'init-'));
  mkdirSync(join(root, 'docs')); mkdirSync(join(root, 'node_modules'));
  writeFileSync(join(root, 'docs/a.md'), '# {{APP}}\n{{liveDatabaseId}}\n');
  writeFileSync(join(root, 'node_modules/x.md'), '{{APP}}');
  writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'myapp' }));
  const first = run(root, config);
  assert.ok(first.changed.includes('docs/a.md') && first.changed.includes('package.json'));
  assert.equal(readFileSync(join(root, 'docs/a.md'), 'utf8'), '# Field Notes\n{{liveDatabaseId}}\n');
  assert.equal(readFileSync(join(root, 'node_modules/x.md'), 'utf8'), '{{APP}}');
  assert.equal(JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).name, 'fieldnotes');
  assert.deepEqual(first.left, { liveDatabaseId: ['docs/a.md'] });
  const second = run(root, { ...config, cloudflare: { ...config.cloudflare, liveDatabaseId: 'id-1' } });
  assert.deepEqual(second.changed, ['docs/a.md']);
  assert.deepEqual(second.left, {});
});

test('NF-OPS12: a run leaves the files alone that hold placeholders on purpose, so the checks pass right after it', () => {
  const root = mkdtempSync(join(tmpdir(), 'init-')), text = 'const a = "{{APP}}";';
  for (const d of ['scripts', 'checks', 'packages/cloudflare/checks']) mkdirSync(join(root, d), { recursive: true });
  const keep = ['scripts/init.mjs', 'checks/init.test.mjs', 'checks/packages.test.mjs', 'packages/cloudflare/checks/startup.test.mjs'];
  for (const f of [...keep, 'checks/other.mjs']) writeFileSync(join(root, f), text);
  assert.deepEqual(run(root, config).changed, ['checks/other.mjs']);
  for (const f of keep) assert.equal(readFileSync(join(root, f), 'utf8'), text, f);
});

test('NF-OPS27: a run leaves the bytes of stored records alone, and fills their register', () => {
  const root = mkdtempSync(join(tmpdir(), 'init-')), kept = ['docs/records/pages/a/x.js', 'docs/records/documents/b/c/x.md'];
  for (const f of [...kept, 'docs/records/register.md', 'docs/pages/x.md']) { mkdirSync(dirname(join(root, f)), { recursive: true }); writeFileSync(join(root, f), '{{APP}}'); }
  assert.deepEqual(run(root, config).changed.sort(), ['docs/pages/x.md', 'docs/records/register.md']);
  for (const f of kept) assert.equal(readFileSync(join(root, f), 'utf8'), '{{APP}}', f);
});

test('NF-OPS12: the label step of SETUP.md creates the 34 labels with their whole names', () => {
  const md = readFileSync(fileURLToPath(new URL('../SETUP.md', import.meta.url)), 'utf8');
  const script = md.split('```').find((b) => b.includes('labels -f name=')).replaceAll('<owner>/<slug>', 'o/s');
  const dir = mkdtempSync(join(tmpdir(), 'labels-'));
  try {
    // A stand-in for gh that writes down the name of each label it is asked to create.
    writeFileSync(join(dir, 'gh'), '#!/bin/sh\nfor a in "$@"; do case "$a" in name=*) echo "${a#name=}" >> "$OUT";; esac; done\n');
    chmodSync(join(dir, 'gh'), 0o755);
    const r = spawnSync('bash', ['-e', '-c', script], { encoding: 'utf8', env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, OUT: join(dir, 'out') } });
    assert.equal(r.status, 0, r.stderr);
    const names = readFileSync(join(dir, 'out'), 'utf8').trim().split('\n');
    assert.equal(new Set(names).size, 34, names.join(', '));
    assert.equal(names.length, 34);
    for (let n = 1; n <= 17; n++) assert.ok(names.includes(`activity: A${n}`));
    assert.ok(!names.includes('activity:') && !names.includes('A1') && names.includes('run log'));
    for (const l of Object.values(SEEN)) assert.ok(names.includes(l), l);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('NF-OPS12: the checks pass in a project that npm run init has just filled, whatever the owner is called', () => {
  const kit = fileURLToPath(new URL('../', import.meta.url)), root = mkdtempSync(join(tmpdir(), 'filled-'));
  const node = (...args) => spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8', env: { ...process.env, NODE_TEST_CONTEXT: undefined } });
  try {
    cpSync(kit, root, { recursive: true, filter: (x) => !/(^|[/\\])(node_modules|\.git|\.wrangler|dist)$/.test(x) });
    symlinkSync(join(kit, 'node_modules'), join(root, 'node_modules'), 'junction');
    const filled = node('scripts/init.mjs', '--set', 'app.name=Field & Notes', '--set', 'app.slug=fieldnotes', '--set', "app.owner=Ana O'Neil");
    assert.equal(filled.status, 0, filled.stderr);
    // This file would start itself again. The other three play with Git in folders of their own, and take most of the time.
    const left = new Set(['init', 'claims', 'reconcile', 'mutate'].map((x) => `${x}.test.mjs`));
    const files = readdirSync(join(root, 'checks')).filter((x) => x.endsWith('.test.mjs') && !left.has(x)).map((x) => `checks/${x}`);
    const ran = node('--disable-warning=ExperimentalWarning', '--test', '--test-reporter=tap', ...files);
    assert.equal(ran.status, 0, ran.stdout.split('\n').filter((x) => /^\s*(not ok|error:)/.test(x)).join('\n'));
    assert.ok(Number(ran.stdout.match(/^# pass (\d+)/m)?.[1]) > 200, 'the tests ran');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
