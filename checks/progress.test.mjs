// NF-OPS18: the files of the daily count (docs/operations/progress/, rules s. 8 and 14) keep the columns their README names.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CONFIG } from './config.mjs';

const read = (f) => readFileSync(new URL(`../docs/operations/progress/${f}`, import.meta.url), 'utf8');

test('NF-OPS18: each file of the daily count has the columns that its README names', () => {
  const rows = [...read('README.md').matchAll(/^\| `([\w-]+\.csv)` \|[^|]*\| `([^`]+)` \|$/gm)];
  assert.deepEqual(rows.map((m) => m[1]), ['daily.csv', 'figures.csv', 'issue-kinds.csv', 'findings.csv', 'closed-tickets.csv', 'verifications.csv']);
  for (const [, file, columns] of rows) assert.equal(read(file).split('\n')[0], columns.replaceAll(', ', ','), file);
});

test('NF-OPS18: the limit on open Medium faults is set, as a whole number', () => {
  assert.ok(Number.isInteger(CONFIG.limits?.openMediumFaults) && CONFIG.limits.openMediumFaults >= 0);
});
