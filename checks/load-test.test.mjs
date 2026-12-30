// The script of the load and stress tests (docs/verification/test-recipes.md, NF-OPS39): it never reaches the live app and
// never plans more calls than agreed. k6 is not installed here, so its modules are stand-ins: what k6 itself does with the
// plan (rates, times, thresholds) is not shown by these tests.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './config.mjs';

const TEXT = readFileSync(join(ROOT, 'docs/templates/load-test.js'), 'utf8');
const ENV = { KIND: 'load', BASE: 'https://copy.example', RATE: '5', LIMIT_MS: '1000', MAX_REQUESTS: '20000' };

/** Loads the script with the given settings and an app that gives the given answers, in order; the last one repeats. */
function load(env, answers = []) {
  const sent = [], counts = {};
  const reply = (method, url, params) => {
    sent.push({ method, url, params });
    const { status = 200, body } = answers.length > 1 ? answers.shift() : answers[0];
    return { status, json: (key) => {
      if (body === undefined) throw new Error('no JSON');
      return body[key];
    } };
  };
  class Metric {
    constructor(name) { this.name = name; }
    add(x) { counts[this.name] = (counts[this.name] ?? 0) + Number(x); }
  }
  const code = TEXT.replace(/^import .*$/gm, '').replace('export default function ()', 'function run()').replace(/^export /gm, '');
  const k6 = {
    http: { get: (url, params) => reply('GET', url, params), request: (method, url, _, params) => reply(method, url, params) },
    exec: { test: { abort: (why) => { throw new Error(`aborted: ${why}`); } } },
  };
  const parts = new Function('__ENV', 'http', 'check', 'exec', 'Counter', 'Rate', `${code}\nreturn { options, setup, run };`)(env, k6.http, () => true, k6.exec, Metric, Metric);
  return { ...parts, sent, counts };
}

test('NF-OPS39: only a copy that says "prelive" gets more than the first question', () => {
  const ok = load(ENV, [{ body: { env: 'prelive' } }]);
  assert.doesNotThrow(ok.setup);
  const refused = {
    'the live app': { body: { env: 'live' } },
    'an app that does not say': { body: { ok: true } },
    'a sign-in page': {},
    'a redirect': { status: 302, body: { env: 'prelive' } },
    'an error': { status: 500, body: { env: 'prelive' } },
  };
  for (const [name, answer] of Object.entries(refused)) {
    const at = load(ENV, [answer]);
    assert.throws(at.setup, /aborted: .* does not say that it is prelive/, name);
    assert.deepEqual(at.sent.map((x) => x.url), ['https://copy.example/api/health'], name);
  }
});

test('NF-OPS39: no call follows a redirect, which could lead to the live app', () => {
  const at = load(ENV, [{ body: { env: 'prelive' } }]);
  at.setup();
  at.run();
  assert.equal(at.sent.length, 2);
  for (const x of at.sent) assert.equal(x.params.redirects, 0, x.url);
});

test('NF-OPS39: a run that plans more calls than agreed, or lacks a setting, does not start', () => {
  // By hand. Load: 5 minutes at 150 a minute and 30 at 300 = 9750. Stress: 2 minutes each at 1+2+3+4+6+8+10 = 34 times 300, and 5 at 300 = 21900.
  for (const [KIND, calls] of [['load', 9750], ['stress', 21900]]) {
    assert.doesNotThrow(() => load({ ...ENV, KIND, MAX_REQUESTS: String(calls) }));
    assert.throws(() => load({ ...ENV, KIND, MAX_REQUESTS: String(calls - 1) }), new RegExp(`would send ${calls} calls`));
  }
  for (const name of Object.keys(ENV)) assert.throws(() => load({ ...ENV, [name]: '' }), new RegExp(name));
  assert.throws(() => load({ ...ENV, MAX_REQUESTS: 'many' }), /MAX_REQUESTS/);
  assert.throws(() => load({ ...ENV, BASE: 'https://copy.example/path' }), /BASE/);
});

test('NF-OPS39: a wrong answer, a clear refusal and a break are counted apart, and a wrong answer ends the run', () => {
  const after = (answer) => {
    const at = load(ENV, [answer]);
    at.run();
    return [at.counts.wrong_answers ?? 0, at.counts.refused, at.counts.broken];
  };
  assert.deepEqual(after({ body: { env: 'prelive' } }), [0, 0, 0]);
  assert.deepEqual(after({ body: { env: 'other' } }), [1, 0, 0]);
  assert.deepEqual(after({}), [1, 0, 0], 'a yes that cannot be read');
  for (const status of [429, 503]) assert.deepEqual(after({ status }), [0, 1, 0]);
  for (const status of [0, 302, 404, 500]) assert.deepEqual(after({ status }), [0, 0, 1]);
  const { thresholds } = load(ENV).options;
  assert.deepEqual(thresholds.wrong_answers, [{ threshold: 'count<1', abortOnFail: true }]);
  assert.deepEqual([thresholds['http_req_duration{scenario:busy}'], thresholds['broken{scenario:busy}']], [['p(95)<1000'], ['rate<0.01']]);
  const stress = load({ ...ENV, KIND: 'stress', MAX_REQUESTS: '30000' }).options.thresholds;
  assert.deepEqual(['x1', 'x2', 'x3', 'after'].map((x) => stress[`http_req_duration{scenario:${x}}`][0]), ['p(95)<1000', 'p(95)<1000', 'p(95)>=0', 'p(95)<1000']);
});
