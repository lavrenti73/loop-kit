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
function load(env, answers = [], { text = TEXT, scenario = env.KIND === 'stress' ? 'x1' : 'busy' } = {}) {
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
  const code = text.replace(/^import .*$/gm, '').replace('export default function (data)', 'function run(data)').replace(/^export /gm, '');
  const k6 = {
    http: { get: (url, params) => reply('GET', url, params), request: (method, url, _, params) => reply(method, url, params) },
    exec: { scenario: { name: scenario }, test: { abort: (why) => { throw new Error(`aborted: ${why}`); } } },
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

test('NF-OPS39: without the question, or with another plan than the agreed one, no call is sent', () => {
  // k6 run --no-setup gives the function no data. k6 run --vus or --duration replaces the plan by one named "default".
  for (const data of [undefined, null, {}, { env: 'live' }]) {
    const at = load(ENV, [{ body: { env: 'prelive' } }]);
    assert.throws(() => at.run(data), /aborted: nobody asked/);
    assert.equal(at.sent.length, 0);
  }
  const at = load(ENV, [{ body: { env: 'prelive' } }], { scenario: 'default' });
  assert.throws(() => at.run({ env: 'prelive' }), /aborted: another plan/);
  assert.equal(at.sent.length, 0);
});

test('NF-OPS39: neither BASE nor a path can lead to another host than the one that was asked', () => {
  for (const BASE of ['https://copy.example/path', 'https://copy.example?x', 'https://copy.example#x', 'https://me@copy.example', 'copy.example']) {
    assert.throws(() => load({ ...ENV, BASE }), /BASE/, BASE);
  }
  for (const BASE of ['https://copy.example/', 'http://127.0.0.1:9100']) assert.doesNotThrow(() => load({ ...ENV, BASE }), BASE);
  for (const path of ['@other.example/x', '.other.example/x', ':81/x', '']) {
    const text = TEXT.replace("path: '/api/health'", `path: '${path}'`);
    assert.notEqual(text, TEXT);
    assert.throws(() => load(ENV, [], { text }), /must start with \//, path);
  }
});

test('NF-OPS39: no call follows a redirect, which could lead to the live app', () => {
  const at = load(ENV, [{ body: { env: 'prelive' } }]);
  at.run(at.setup());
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
});

test('NF-OPS39: a wrong answer, a clear refusal and a break are counted apart, and a wrong answer ends the run', () => {
  const after = (answer) => {
    const at = load(ENV, [answer]);
    at.run({ env: 'prelive' });
    assert.equal(at.counts.refused_or_broken, at.counts.refused + at.counts.broken);
    return [at.counts.wrong_answers ?? 0, at.counts.refused, at.counts.broken];
  };
  assert.deepEqual(after({ body: { env: 'prelive' } }), [0, 0, 0]);
  assert.deepEqual(after({ body: { env: 'other' } }), [1, 0, 0]);
  assert.deepEqual(after({}), [1, 0, 0], 'a yes that cannot be read');
  for (const status of [429, 503]) assert.deepEqual(after({ status }), [0, 1, 0]);
  for (const status of [0, 302, 404, 500]) assert.deepEqual(after({ status }), [0, 0, 1]);
  const { thresholds } = load(ENV).options;
  assert.deepEqual(thresholds.wrong_answers, [{ threshold: 'count<1', abortOnFail: true }]);
  assert.deepEqual(thresholds['http_req_duration{scenario:busy}'], ['p(95)<1000']);
  assert.deepEqual(thresholds['refused_or_broken{scenario:busy}'], ['rate<0.01']);
  const stress = load({ ...ENV, KIND: 'stress', MAX_REQUESTS: '30000' }).options.thresholds;
  const limits = (metric) => ['x1', 'x2', 'x3', 'after'].map((x) => stress[`${metric}{scenario:${x}}`][0]);
  assert.deepEqual(limits('http_req_duration'), ['p(95)<1000', 'p(95)<1000', 'p(95)>=0', 'p(95)<1000']);
  assert.deepEqual(limits('refused_or_broken'), ['rate<0.01', 'rate<0.01', 'rate>=0', 'rate<0.01']);
});

test('NF-OPS39: the app gets five minutes of rest, and a small app gets longer steps', () => {
  const plan = (RATE, KIND) => Object.entries(load({ ...ENV, RATE, KIND, MAX_REQUESTS: '99999' }).options.scenarios)
    .map(([name, s]) => [name, parseInt(s.startTime, 10), parseInt(s.duration, 10), s.rate * parseInt(s.duration, 10)]);
  assert.deepEqual(plan('5', 'stress').map(([name, start, minutes]) => `${name} ${start} ${minutes}`),
    ['x1 0 2', 'x2 2 2', 'x3 4 2', 'x4 6 2', 'x6 8 2', 'x8 10 2', 'x10 12 2', 'after 19 5']);
  // By hand, 0.2 calls a second: 12 a minute, so 300 calls take 25 minutes; at 10 times 120 a minute, so 3 minutes.
  const slow = plan('0.2', 'stress');
  assert.deepEqual([slow[0], slow[6][2], slow[7][2]], [['x1', 0, 25, 300], 3, 25]);
  for (const [name, , , calls] of slow) assert.ok(calls >= 300, name);
  const end = slow[6][1] + slow[6][2];
  assert.equal(slow[7][1], end + 5);
  assert.deepEqual(plan('0.1', 'load')[1], ['busy', 5, 50, 300]);
});
