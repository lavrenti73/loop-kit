// Fixture of checks/jitter.test.mjs: always fails.
import test from 'node:test';
import assert from 'node:assert/strict';
test('fails on purpose', () => assert.fail('FIXTURE-FAILURE-MARK'));
