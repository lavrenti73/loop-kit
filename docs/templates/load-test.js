// Load test and stress test for k6 (https://grafana.com/docs/k6/), a starting point. Recipes 1 and 2 of
// docs/verification/test-recipes.md. Copy it to checks/load/load-test.js, replace CALLS by the app's own main calls, then:
//
//   k6 run -e KIND=load   -e BASE=https://<the prelive copy> -e RATE=5 -e LIMIT_MS=1000 -e MAX_REQUESTS=20000 checks/load/load-test.js
//   k6 run -e KIND=stress -e BASE=https://<the prelive copy> -e RATE=5 -e LIMIT_MS=1000 -e MAX_REQUESTS=50000 checks/load/load-test.js
//
// RATE is the number of calls per second in the busiest hour. MAX_REQUESTS is the most calls this run may send.
// It asks /api/health first and sends nothing else unless the answer is "prelive". Exit code 0 means that every limit held.
import http from 'k6/http';
import { check } from 'k6';
import exec from 'k6/execution';
import { Counter, Rate } from 'k6/metrics';

// The app's main calls. `share` is how often one is made compared with the others. `right` says what a right answer holds:
// take it from the requirement, never from what the app happened to answer.
const CALLS = [
  { share: 1, method: 'GET', path: '/api/health', body: null, right: (r) => r.json('env') === 'prelive' },
];
const STEPS = [1, 2, 3, 4, 6, 8, 10]; // the stress test: times RATE, two minutes each

const number = (name) => {
  const n = Number(__ENV[name]);
  if (!(n > 0)) throw new Error(`${name} is missing or not a number above 0`);
  return n;
};
const KIND = __ENV.KIND, BASE = (__ENV.BASE || '').replace(/\/+$/, '');
if (!['load', 'stress'].includes(KIND)) throw new Error('KIND is load or stress');
if (!/^https?:\/\/[^/]+$/.test(BASE)) throw new Error('BASE is the address of the prelive copy, without a path');
const RATE = number('RATE'), LIMIT_MS = number('LIMIT_MS'), MAX_REQUESTS = number('MAX_REQUESTS');

const step = (times, startMinute, minutes) => ({
  executor: 'constant-arrival-rate', // sends at this rate however slowly the app answers
  rate: Math.ceil(RATE * times * 60),
  timeUnit: '1m',
  startTime: `${startMinute}m`,
  duration: `${minutes}m`,
  preAllocatedVUs: Math.ceil(RATE * times * 2),
  maxVUs: Math.ceil(RATE * times * 11), // enough for calls that last the full 10 seconds
  gracefulStop: '15s',
});
const scenarios = {};
if (KIND === 'load') {
  scenarios.warm_up = step(0.5, 0, 5);
  scenarios.busy = step(1, 5, 30);
} else {
  STEPS.forEach((times, i) => (scenarios[`x${times}`] = step(times, i * 2, 2)));
  scenarios.after = step(1, STEPS.length * 2 + 5, 5); // five minutes of rest, then the normal rate again
}
const planned = Object.values(scenarios).reduce((sum, s) => sum + s.rate * parseInt(s.duration, 10), 0);
if (planned > MAX_REQUESTS) throw new Error(`this run would send ${planned} calls, more than MAX_REQUESTS (${MAX_REQUESTS})`);

const wrong = new Counter('wrong_answers'); // the app said yes, and the answer was not right
const refused = new Rate('refused'); // the app said clearly "not now": 429 or 503
const broken = new Rate('broken'); // no answer in time, or an error that is no clear refusal
const accepted = new Counter('accepted_writes'); // compare it with the rows in the database after the run

const thresholds = {
  wrong_answers: [{ threshold: 'count<1', abortOnFail: true }],
  dropped_iterations: [`count<${Math.ceil(planned / 100)}`], // more: this machine was too weak, so the run says nothing
};
const held = KIND === 'load' ? ['busy'] : ['x1', 'x2', 'after'];
for (const name of Object.keys(scenarios)) {
  // Every step gets its line in the summary. Only the steps in `held` have a limit that can fail.
  const holds = held.includes(name);
  thresholds[`http_req_duration{scenario:${name}}`] = [holds ? `p(95)<${LIMIT_MS}` : 'p(95)>=0'];
  thresholds[`refused{scenario:${name}}`] = [holds ? 'rate<0.01' : 'rate>=0'];
  thresholds[`broken{scenario:${name}}`] = [holds ? 'rate<0.01' : 'rate>=0'];
}
export const options = { scenarios, thresholds, setupTimeout: '30s', summaryTrendStats: ['med', 'p(95)', 'p(99)', 'max'] };

/** Runs once before the first call. Anything but a prelive copy ends the run here. */
export function setup() {
  const r = http.get(`${BASE}/api/health`, { redirects: 0, timeout: '10s' });
  let env = '';
  try {
    env = r.json('env');
  } catch { /* no JSON: not an answer of the app */ }
  if (r.status !== 200 || env !== 'prelive') exec.test.abort(`${BASE} does not say that it is prelive (status ${r.status}, env "${env}"). Nothing was sent.`);
}

const total = CALLS.reduce((sum, c) => sum + c.share, 0);
const pick = () => {
  let x = Math.random() * total;
  return CALLS.find((c) => (x -= c.share) < 0) || CALLS[0];
};

export default function () {
  const c = pick();
  const r = http.request(c.method, `${BASE}${c.path}`, c.body && JSON.stringify(c.body), {
    headers: { 'content-type': 'application/json' },
    redirects: 0, // a redirect could lead away from the prelive copy
    timeout: '10s',
    tags: { name: `${c.method} ${c.path}` },
  });
  const no = r.status === 429 || r.status === 503, yes = r.status >= 200 && r.status < 300;
  refused.add(no);
  broken.add(!no && !yes);
  if (!yes) return;
  if (c.method !== 'GET') accepted.add(1);
  let right = false;
  try {
    right = c.right(r) === true;
  } catch { /* the answer could not be read: not right */ }
  check(r, { 'the answer is right': () => right });
  if (!right) wrong.add(1);
}
