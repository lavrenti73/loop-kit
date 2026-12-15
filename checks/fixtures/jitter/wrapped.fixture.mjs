// Fixture of checks/jitter.test.mjs: passes only under the jitter preload, with the digest unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
test('the digest is wrapped by checks/jitter.mjs and still right', async () => {
  assert.equal(globalThis[Symbol.for('loop.jitter')], true, 'checks/jitter.mjs was not loaded');
  const d = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('abc'))).toString('hex');
  assert.equal(d, 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});
