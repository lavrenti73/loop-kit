// NF-OPS21: write protection per operation (checks/write-protection.mjs, rules s. 9). The first test is the gate of the
// app: it does nothing while the option is off. The others hold the gate itself to account, on made-up Workers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CONFIG, ROOT } from './config.mjs';
import { declarationFindings, undeclared, probe, cases, ROUTES_FILE, HARNESS_FILE } from './write-protection.mjs';

const on = CONFIG.options?.writeProtection === true;

test('NF-OPS21: each write route refuses a call without its permission or with an undeclared field', { skip: on ? false : 'options.writeProtection is off in loop.config.json' }, async () => {
  for (const f of [ROUTES_FILE, HARNESS_FILE]) assert.ok(existsSync(join(ROOT, f)), `${f} is missing (checks/write-protection.mjs says what it holds)`);
  const { WRITE_ROUTES } = await import(pathToFileURL(join(ROOT, ROUTES_FILE)).href);
  const { call } = await import(pathToFileURL(join(ROOT, HARNESS_FILE)).href);
  assert.deepEqual(declarationFindings(WRITE_ROUTES), []);
  const files = readdirSync(join(ROOT, 'src'), { recursive: true }).map((f) => `src/${f.split('\\').join('/')}`).filter((f) => /\.(m?js|ts)$/.test(f));
  assert.deepEqual(undeclared(Object.fromEntries(files.map((f) => [f, readFileSync(join(ROOT, f), 'utf8')]))), []);
  assert.deepEqual(await probe(WRITE_ROUTES, call), []);
});

const ROUTES = [
  { method: 'POST', path: '/api/orders', permission: 'orders:write', fields: ['title', 'amount'], example: { title: 'x', amount: 1 } },
  { method: 'DELETE', path: '/api/users/7', permission: 'users:admin', fields: [], example: {} },
];
/** A made-up Worker. skip names the guard that it lacks, for one route. */
const worker = (skip = {}) => async ({ method, path, body, permissions }) => {
  const r = ROUTES.find((x) => x.method === method && x.path === path), lacks = skip[path];
  if (lacks !== 'permission' && !(lacks === 'any role' ? permissions.length : permissions.includes(r.permission))) return { status: 403, wrote: false };
  if (lacks !== 'fields' && Object.keys(body).some((f) => !r.fields.includes(f))) return { status: lacks === 'ignored' ? 200 : 400, wrote: lacks === 'late' };
  return { status: lacks === 'broken' ? 500 : 200, wrote: !['broken', 'no write'].includes(lacks) };
};

test('NF-OPS21: a Worker that guards every route passes', async () => {
  assert.deepEqual(declarationFindings(ROUTES), []);
  assert.deepEqual(await probe(ROUTES, worker()), []);
});

test('NF-OPS21: a route without its permission check, its field list or a working example is named, whichever route it is', async () => {
  const rows = { permission: ['no permission', 'every other permission'], 'any role': ['every other permission'], fields: ['one undeclared field'], late: ['one undeclared field'], broken: ['its permission and its fields'], 'no write': ['its permission and its fields'], ignored: ['one undeclared field'] };
  for (const r of ROUTES) for (const [lacks, names] of Object.entries(rows)) {
    const f = await probe(ROUTES, worker({ [r.path]: lacks }));
    assert.deepEqual(f.map((x) => x.split(':')[0]), f.map((x) => x.split(':')[0]).filter((x) => x.startsWith(`${r.method} ${r.path}`)), lacks);
    assert.equal(f.length, names.length, `${r.path} ${lacks}: ${f.join(' | ')}`);
    names.forEach((n, i) => assert.ok(f[i].includes(n), f[i]));
  }
  assert.match((await probe(ROUTES.slice(0, 1), async () => ({ status: 200 })))[0], /does not say whether the call wrote/);
});

test('NF-OPS21: the undeclared field of a case is never one that the route declares', () => {
  for (const fields of [[], ['extra'], ['extra', 'extra_field']]) {
    const c = cases({ ...ROUTES[0], fields, example: {} }, ROUTES).at(-1);
    assert.equal(Object.keys(c.body).filter((f) => !fields.includes(f)).length, 1);
  }
});

test('NF-OPS21: a list entry with a gap is a finding', () => {
  const bad = (o) => declarationFindings([{ ...ROUTES[0], ...o }]);
  assert.match(declarationFindings(undefined)[0], /no list WRITE_ROUTES/);
  assert.match(bad({ method: 'GET' })[0], /method is not one of/);
  assert.match(bad({ path: 'api' })[0], /path does not start/);
  assert.match(bad({ permission: '' })[0], /no permission/);
  assert.match(bad({ fields: undefined })[0], /fields is not a list/);
  assert.match(bad({ example: undefined })[0], /no example/);
  assert.match(bad({ example: { title: 'x', role: 'admin' } })[0], /undeclared fields: role/);
  assert.match(declarationFindings([ROUTES[0], ROUTES[0]])[0], /declared twice/);
});

test('NF-OPS21: a write method handled outside the list is found in each form; reads and outgoing requests are not', () => {
  const hit = (text) => undeclared({ 'src/a.js': `\n${text}` });
  for (const t of ["if (request.method === 'POST') {", "if ('DELETE' == m)", 'case "PUT":', "app.patch('/x', f)", "router.all('/x', f)", "if (m !== `POST`)",
    "if (['POST', 'PUT'].includes(request.method)) {", "app.on('POST', '/x', f)", "app.on(['GET', 'PUT'], '/x', f)", "router.post(path, f)", "if (['PUT'].indexOf(m) >= 0)", "app.post(",
    "api.put('/x', f)", "if (env.LIVE) api.delete('/x', f)", "cacheRouter.put('/x', f)", "cache.put('/k', r); api.put('/x', f)", "env.API.post('/x', f)"]) assert.deepEqual(hit(t), ['src/a.js:2: a write method is handled outside src/write-routes.js'], t);
  for (const t of ["if (request.method === 'GET') {", "fetch(url, { method: 'POST' })", "map.delete('/x')", "cache.delete(key)", "if (request.method !== 'GET') return refuse(405);", "emitter.on('DELETE', f)", "await api.post(url, body)", "env.API.put(k, v)", "routes.delete(path)", "['a'].includes(x)",
    "await cache.put('/k', res)", "await env.BUCKET.put('/uploads/a.png', body)", "c.env['FILES'].put('/a', body)", "caches.default.put('/k', res)", "(await caches.open('v1')).put('/k', res)", "this.kv?.put('/k', v)", "userBucket.delete('/a', o)"]) assert.deepEqual(hit(t), [], t);
  assert.deepEqual(undeclared({ [ROUTES_FILE]: "case 'POST':" }), []);
});

test('NF-OPS21: both options of loop.config.json ship with a value, true or false', () => {
  assert.deepEqual(Object.entries(CONFIG.options || {}).map(([k, v]) => [k, typeof v]), [['writeProtection', 'boolean'], ['overnightStallCheck', 'boolean']]);
});
