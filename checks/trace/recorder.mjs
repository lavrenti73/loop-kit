// The call recorder of gate G5 (vv-method s. 5, rules s. 13). A Node test that runs an interaction of a sequence
// diagram records the calls that cross components, as "from -> to: key arg", and conforms() checks that the diagram's
// messages appear in that log in the diagram's order. Extra calls are allowed; a missing or reordered message fails.
//
// What it records, with no change to src/:
//   - modules listed in MODULES below: a module hook (node:module registerHooks) loads them through a wrapper that logs
//     the listed functions. Use it for the one module that sends paid calls (for example src/upstream.js with a
//     function anthropic()), so a diagram can show "claude.<prompt id>". Import this file before any module of src/.
//   - bindings: bind(env, map) wraps D1, R2, Durable Object namespaces, AI and any other binding of a test environment.
//   - fetch: record() wraps globalThis.fetch as it is when the recording starts (so a test's own fake fetch stays).
//   - requests to the Worker: request(from, to, method, path, fn).
// Who calls is the current actor: as(actor, fn) sets it; inside a wrapped component, the component is the actor.
import { registerHooks } from 'node:module';
import { AsyncLocalStorage } from 'node:async_hooks';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { loadModel } from './model.mjs';
import { opOf } from './ops.mjs';

const SRC = new URL('../../src/', import.meta.url);
const SELF = import.meta.url;

/** The modules loaded through a wrapper: the component each is, and the key of each logged function from its arguments.
 *  Empty in the template. Example, for an app whose paid calls all leave through src/upstream.js:
 *    [new URL('upstream.js', SRC).href]: { id: 'C3.src/upstream.js',
 *      fns: { anthropic: (env, path, init, prompts = []) => prompts.map((p) => [`claude.${p}`, null]) } }  */
const MODULES = {};

/** Export names of a module's source: export function, class, const, let, and export { a, b as c }. */
const exportNames = (text) => [...new Set([
  ...[...text.matchAll(/^export\s+(?:async\s+)?(?:function\*?|class|const|let|var)\s+([A-Za-z_$][\w$]*)/gm)].map((m) => m[1]),
  ...[...text.matchAll(/^export\s*\{([^}]*)\}/gm)].flatMap((m) => m[1].split(',').map((x) => x.trim().split(/\s+as\s+/).pop()).filter(Boolean))
])];

registerHooks({
  resolve(specifier, context, next) {
    const r = next(specifier, context);
    if (MODULES[r.url] && !(context.parentURL || '').endsWith('?trace-wrap')) return { ...r, url: r.url + '?trace-wrap', shortCircuit: true };
    return r;
  },
  load(url, context, next) {
    if (!url.endsWith('?trace-wrap')) return next(url, context);
    const real = url.slice(0, -'?trace-wrap'.length);
    const names = exportNames(readFileSync(fileURLToPath(real), 'utf8'));
    const source = `import * as real from ${JSON.stringify(real + '?trace-real')};\nimport { wrapModule } from ${JSON.stringify(SELF)};\n` +
      `const w = wrapModule(${JSON.stringify(real)}, real);\n` + names.map((n) => `export const ${n} = w.${n};`).join('\n');
    return { format: 'module', source, shortCircuit: true };
  }
});

const actor = new AsyncLocalStorage();
let log = null;   // the log of the running record(), or null: nothing is kept outside a recording

const push = (to, key, arg = null) => { if (log) log.push({ from: actor.getStore() || 'test', to, key, arg }); };

/** Runs fn with actor as the caller of every call it makes. */
export const as = (who, fn) => actor.run(who, fn);

/** Used by the generated wrapper: the module's exports, with the logged functions wrapped. */
export function wrapModule(url, real) {
  const cfg = MODULES[url];
  const out = { ...real };
  for (const [name, keys] of Object.entries(cfg.fns)) {
    if (typeof real[name] !== 'function') continue;
    out[name] = (...args) => { for (const [k, a] of keys(...args)) push(cfg.id, k, a); return as(cfg.id, () => real[name](...args)); };
  }
  return out;
}

/** The operation of one SQL statement: ['d1.insert', 'ideas'], or ['d1.exec', null] for a script or schema change. */
export function sqlOp(sql) {
  const s = String(sql).replace(/--[^\n]*/g, ' ').replace(/\s+/g, ' ').trim();
  let m;
  if ((m = s.match(/^(?:WITH .*?\) )?INSERT (?:OR \w+ )?INTO "?(\w+)/i))) return ['d1.insert', m[1]];
  if ((m = s.match(/^(?:WITH .*?\) )?UPDATE (?:OR \w+ )?"?(\w+)/i))) return ['d1.update', m[1]];
  if ((m = s.match(/^(?:WITH .*?\) )?DELETE FROM "?(\w+)/i))) return ['d1.delete', m[1]];
  if (/^(WITH|SELECT)\b/i.test(s) && (m = s.match(/\bFROM "?(\w+)/i))) return ['d1.select', m[1]];
  return ['d1.exec', null];
}

/** A D1 binding whose statements log their operation when they run, alone or in a batch. */
function wrapD1(db, id) {
  const real = new WeakMap();
  const stmt = (r, sql) => {
    const p = {
      bind: (...a) => { const n = r.bind(...a); return n === r ? p : stmt(n, sql); },
      all: (...a) => { push(id, ...sqlOp(sql)); return as(id, () => r.all(...a)); },
      first: (...a) => { push(id, ...sqlOp(sql)); return as(id, () => r.first(...a)); },
      run: (...a) => { push(id, ...sqlOp(sql)); return as(id, () => r.run(...a)); },
      raw: (...a) => { push(id, ...sqlOp(sql)); return as(id, () => r.raw(...a)); }
    };
    for (const k of Object.keys(r)) if (!(k in p)) p[k] = r[k];
    real.set(p, r);
    return p;
  };
  return new Proxy(db, { get: (t, k) => {
    if (k === 'prepare') return (sql) => stmt(t.prepare(sql), sql);
    if (k === 'batch') return (list) => { for (const s of list) push(id, ...sqlOp(s.sql)); return as(id, () => t.batch(list.map((s) => real.get(s) || s))); };
    if (k === 'exec') return (sql) => { push(id, 'd1.exec'); return as(id, () => t.exec(sql)); };
    return t[k];
  } });
}

/** An object whose methods log "<prefix>.<method in small letters>". */
const wrapMethods = (obj, id, prefix) => new Proxy(obj, { get: (t, k) => {
  const v = t[k];
  if (typeof v !== 'function' || typeof k !== 'string') return v;
  return (...a) => { push(id, `${prefix}.${k.toLowerCase()}`); return as(id, () => v.apply(t, a)); };
} });

/** A Durable Object namespace whose stubs log "do.<method>". */
const wrapNamespace = (ns, id) => new Proxy(ns, { get: (t, k) => {
  if (k !== 'get') return t[k];
  return (...a) => {
    const stub = t.get(...a);
    return new Proxy(stub, { get: (s, m) => {
      const v = s[m];
      if (typeof v !== 'function' || typeof m !== 'string' || m === 'then') return v;
      return (...args) => { push(id, `do.${m}`); return as(id, () => v.apply(s, args)); };
    } });
  };
} });

/**
 * A copy of env whose bindings log their calls. map: binding name to component ID, for example
 * { DB: 'C2.D1', FILES: 'C2.R2', AI: 'C1.CloudflareAI' }. The kind of each binding is
 * read from its shape: prepare (D1), put and list (R2), idFromName (Durable Object), run (AI), anything else by method.
 */
export function bind(env, map) {
  const out = { ...env };
  for (const [name, id] of Object.entries(map)) {
    const b = env[name];
    if (!b) continue;
    if (typeof b.prepare === 'function') out[name] = wrapD1(b, id);
    else if (typeof b.idFromName === 'function') out[name] = wrapNamespace(b, id);
    else if (typeof b.put === 'function' && typeof b.list === 'function') out[name] = wrapMethods(b, id, 'r2');
    else if (typeof b.run === 'function') out[name] = wrapMethods(b, id, 'ai');
    else out[name] = wrapMethods(b, id, name === 'BROWSER' ? 'browser' : name.toLowerCase());
  }
  return out;
}

/** Outside hosts with a component and key of their own; any other host logs as host:<name>, fetch.<method>.
 *  Add a row per outside system of DG-1, with the key of checks/trace/ops.mjs that its diagrams use. */
export const HOSTS = [
  [/(^|\.)anthropic\.com$/, 'C1.Claude', 'claude.request']
];
/** The component and key of one outside request. */
export function fetchOp(url, init = {}) {
  const u = new URL(String(url));
  const method = String(init.method || 'GET').toLowerCase();
  for (const [re, id, key] of HOSTS) if (re.test(u.hostname)) return [id, key, null];
  return [`host:${u.hostname}`, `fetch.${method}`, null];
}

/** Logs one request from a caller to the Worker (or a Preview), and runs fn with the receiver as the actor. */
export function request(from, to, method, path, fn) {
  return as(from, () => { push(to, `http.${method.toLowerCase()}`, path); return as(to, fn); });
}

/**
 * Runs fn and returns the log of its calls: [{from, to, key, arg}]. globalThis.fetch is wrapped for the run, around
 * whatever fetch is set when it starts. Recordings do not nest.
 */
export async function record(fn) {
  if (log) throw new Error('record() does not nest');
  const out = [], realFetch = globalThis.fetch;
  log = out;
  globalThis.fetch = (url, init) => { const [to, k, a] = fetchOp(url, init); push(to, k, a); return realFetch(url, init); };
  try { await fn(); } finally { globalThis.fetch = realFetch; log = null; }
  return out;
}

/** One log entry or diagram message as text: "C2.Worker -> C2.D1: d1.insert settings". */
export const show = (e) => `${e.from} -> ${e.to}: ${e.key}${e.arg ? ' ' + e.arg : ''}`;

const argMatches = (kind, want, got) => {
  if (!kind || want == null) return true;
  if (kind !== 'path') return want === got;
  const w = want.split('/'), g = String(got || '').split('/');
  return w.length === g.length && w.every((x, i) => x.startsWith(':') || x === g[i]);
};

/**
 * Compares a log with the diagram of id (a docs/specs heading "### F0xx-Sn"). Returns { ok, expected, missing, log }:
 * missing is the first diagram message not found, in order, after the messages before it. Messages inside alt, opt
 * or par blocks, and self messages, are not compared (checks/trace/model.mjs).
 */
export function conformance(entries, id, model = loadModel()) {
  const d = model.sequences.get(id);
  if (!d) throw new Error(`No sequence diagram ${id} in docs/specs/`);
  const expected = d.messages.filter((m) => !m.conditional && !m.internal);
  if (!expected.length) throw new Error(`${id} has no unconditional message to compare`);
  let i = 0;
  for (const m of expected) {
    const op = opOf(m.key);
    const k = entries.findIndex((e, j) => j >= i && e.from === m.from && e.to === m.to && e.key === m.key && argMatches(op && op.arg, m.arg, e.arg));
    if (k < 0) return { ok: false, expected, missing: m, log: entries };
    i = k + 1;
  }
  return { ok: true, expected, missing: null, log: entries };
}

/** Fails the running test unless the log conforms to the diagram id; the message names the first missing step. */
export function conforms(entries, id, model) {
  const r = conformance(entries, id, model);
  assert.ok(r.ok, r.ok ? '' : `${id}: "${show(r.missing)}" (${r.missing.line ? 'line ' + r.missing.line : ''}) is not in the recorded calls in the diagram's order.\n` +
    `Recorded:\n  ${entries.map(show).join('\n  ')}`);
  return r;
}
