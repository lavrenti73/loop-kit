// NF-OPS12: `npm run init` fills the template's placeholders from loop.config.json and lists the ones left.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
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
