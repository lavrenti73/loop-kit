// Jitter preload (lesson L010, NF-OPS6): `node --import ./checks/jitter.mjs --test <file>`. It adds a random delay
// after each crypto.subtle.digest, as threadpool contention can, so a test that depends on the order of async calls
// fails here when it can fail anywhere. The digest is unchanged. Each delay is at least 1 ms (the timer floor) and
// at most about 5 ms. Inherited from the first project that used the loop.
// `npm run check:jitter -- <file>` (scripts/jitter.mjs) runs one test file 15 times under it.
// The marker lets a test see that the preload ran (Node's digest is JavaScript, so its source text cannot tell).
globalThis[Symbol.for('loop.jitter')] = true;
const real = crypto.subtle.digest.bind(crypto.subtle);
crypto.subtle.digest = async (...a) => {
  const r = await real(...a);
  await new Promise((ok) => setTimeout(ok, Math.random() * 5));
  return r;
};
