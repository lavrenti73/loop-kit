// Gates G1 to G5 of the trace (vv-method s. 5, rules s. 13), run on the model of checks/trace/model.mjs. Each gate
// returns findings {gate, file, line, msg}. A finding whose file is on checks/trace/legacy.mjs is a report; any other
// finding fails `npm run check`: fail for new work, report for legacy.
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { RE, idsIn, walk } from './model.mjs';
import { loadSources } from './sources.mjs';
import { opOf } from './ops.mjs';
import { parseJsonc } from '../../packages/cloudflare/checks/prelive-guard.mjs';
import { CONFIG } from '../config.mjs';

const f = (gate, file, line, msg) => ({ gate, file, line, msg });
const CLAUDES_CHOICE = /Claude's choice/i;
const VERIFIED_BY_TEST = /\bTest\b/;
const NOT_TRACED = /not traced yet/i;
/** The parts of a "Verified by" cell that name the method Test: "Test (F001-R2 to R4); Demonstration (F001-R6)" gives
 *  "Test (F001-R2 to R4)". Requirement IDs inside them mean "verified through that requirement's checks". */
const testParts = (cell) => String(cell).split(/;\s*/).filter((x) => /^\W*Test\b/.test(x.trim()));
const viaRequirements = (cell) => testParts(cell).flatMap((x) => idsIn(x)).filter((x) => RE.req.test(x));

/** Requirements of a spec that count: not withdrawn or dropped. */
const live = (spec) => spec.requirements.filter((r) => !r.withdrawn);
/** Check labels that name id. */
const checksOf = (m, id) => m.labels.filter((l) => l.ids.includes(id));

/** G1, needs to requirements. A requirement names an existing need, a numbered decision of its feature's record, a
 *  norm, clause, harm or risk that a document defines, or "Claude's choice". A spec that is not legacy must have a requirement table. A need of a feature that has a traced
 *  spec has at least one requirement derived from it. */
export function g1(m, legacy, { origins } = loadSources(m)) {
  const out = [];
  const traced = new Set();
  for (const s of m.specs) {
    if (!s.hasTable) { out.push(f('G1', s.file, 1, 'no "Requirements" table (ID, Requirement, Kind, Derived from, Allocated to, Verified by)')); continue; }
    if (!legacy.specs.has(s.file)) for (const r of s.requirements) traced.add(r.feature);
    for (const r of live(s)) {
      const named = idsIn(r.derived);
      const needs = named.filter((x) => RE.need.test(x));
      for (const x of needs) if (!m.needs.has(x)) out.push(f('G1', r.file, r.line, `${r.id} derives from ${x}, which no decision record defines`));
      for (const x of named.filter((y) => !RE.need.test(y))) out.push(f('G1', r.file, r.line, `${r.id} derives from ${x}, which is not a need`));
      const record = [...m.needs.values()].find((n) => n.feature === r.feature);
      const decisions = [...r.derived.matchAll(/\bdecision (\d+)\b/gi)].map((x) => +x[1]);
      for (const d of decisions) if (!record || !record.decisions.has(d)) out.push(f('G1', r.file, r.line, `${r.id} derives from decision ${d}, which ${r.feature}'s record does not number`));
      const { sources, unknown } = origins.get(r.id);
      for (const x of unknown.filter((y) => /^[A-Z]/.test(y))) out.push(f('G1', r.file, r.line, `${r.id} derives from ${x}, which no document defines`));
      if (!needs.length && !decisions.length && !sources.some((x) => x.named) && !CLAUDES_CHOICE.test(r.derived)) out.push(f('G1', r.file, r.line, `${r.id} names no need, decision, norm, harm or risk and is not "Claude's choice"`));
    }
  }
  const derived = new Set([...m.requirements.values()].filter((r) => !r.withdrawn).flatMap((r) => idsIn(r.derived)));
  for (const n of m.needs.values()) {
    if (derived.has(n.id)) continue;
    const spec = m.specs.find((s) => s.requirements.some((r) => r.feature === n.feature));
    const x = f('G1', spec && traced.has(n.feature) ? spec.file : n.file, n.line, `${n.id} has no requirement derived from it`);
    out.push(traced.has(n.feature) ? x : { ...x, report: true });   // no traced spec yet: Architecture has not specified it
  }
  return out;
}

/** G2, requirements to architecture. Every live requirement and every NF row names at least one component, and every
 *  ID it names is in docs/architecture/components.md. A C3 row names its container; NF-SEC rows map through their boundary. */
export function g2(m) {
  const out = [];
  const alloc = (owner, text, file, line) => {
    const ids = idsIn(text);
    if (!ids.length) out.push(f('G2', file, line, `${owner} is allocated to no component`));
    for (const x of ids) {
      if (!RE.comp.test(x)) out.push(f('G2', file, line, `${owner} is allocated to ${x}, which is not a component ID`));
      else if (!m.components.has(x)) out.push(f('G2', file, line, `${owner} is allocated to ${x}, which docs/architecture/components.md does not list`));
    }
  };
  for (const s of m.specs) for (const r of live(s)) alloc(r.id, r.alloc, r.file, r.line);
  for (const n of m.nfrs.values()) alloc(n.id, n.alloc, n.file, n.line);
  for (const [b, row] of m.boundaries) if (!/^none\b/i.test(row.alloc.trim())) alloc(`boundary ${b}`, row.alloc, 'docs/requirements/nfr.md', row.line);
  for (const t of m.threats.values()) {
    if (!t.boundary.split(/[\s,]+/).filter(Boolean).every((b) => m.boundaries.has(b))) out.push(f('G2', t.file, t.line, `${t.id} has boundary ${t.boundary}, which docs/requirements/nfr.md does not map to components`));
  }
  for (const c of m.components.values()) {
    if (c.level !== 3) continue;
    if (!c.container || !m.components.has(c.container) || m.components.get(c.container).level === 3) out.push(f('G2', c.file, c.line, `${c.id} names container "${c.container}", which is not a C1 or C2 row`));
  }
  return out;
}

/** G3, architecture to code. Every Durable Object class, binding and cron of wrangler.jsonc, and every file of src/,
 *  has a catalogue row; every anchor exists; the previews block names no live database or bucket. */
export function g3(m, { cfg = null } = {}) {
  const out = [];
  const root = m.root, C = 'docs/architecture/components.md';
  cfg = cfg || parseJsonc(readFileSync(join(root, 'wrangler.jsonc'), 'utf8'));
  const classes = (cfg.durable_objects?.bindings || []).map((b) => b.class_name);
  const bindings = [
    ...(cfg.d1_databases || []).map((b) => b.binding), ...(cfg.r2_buckets || []).map((b) => b.binding),
    cfg.ai?.binding, cfg.browser?.binding, cfg.assets?.binding, ...(cfg.kv_namespaces || []).map((b) => b.binding),
    ...(cfg.services || []).map((b) => b.binding), ...(cfg.queues?.producers || []).map((b) => b.binding)
  ].filter(Boolean);
  const crons = cfg.triggers?.crons || [];
  const pv = cfg.previews || {};
  const previewKeys = new Set([
    ...(pv.d1_databases || []).map((b) => b.binding), ...(pv.r2_buckets || []).map((b) => b.binding),
    ...(pv.durable_objects?.bindings || []).map((b) => b.name), pv.ai?.binding, pv.browser?.binding, ...Object.keys(pv.vars || {})
  ].filter(Boolean));
  const srcText = walk(root, 'src').filter((p) => /\.(js|mjs|ts)$/.test(p)).map((p) => readFileSync(join(root, p), 'utf8')).join('\n');
  const anchors = new Map();
  for (const c of m.components.values()) {
    const [kind, ...rest] = c.anchor.split(':');
    const v = rest.join(':').trim();
    (anchors.get(c.anchor) || anchors.set(c.anchor, []).get(c.anchor)).push(c.id);
    const bad = (why) => out.push(f('G3', C, c.line, `${c.id}: anchor "${c.anchor}" ${why}`));
    switch (kind.trim()) {
      case 'none': break;
      case 'file': if (!existsSync(join(root, v)) || !statSync(join(root, v)).isFile()) bad('is not a file of the repository'); break;
      case 'dir': if (!existsSync(join(root, v)) || !statSync(join(root, v)).isDirectory()) bad('is not a folder of the repository'); break;
      case 'class': if (!classes.includes(v)) bad('is not a Durable Object class of wrangler.jsonc'); break;
      case 'binding': if (!bindings.includes(v)) bad('is not a binding of wrangler.jsonc'); break;
      case 'cron': if (!crons.includes(v)) bad('is not a cron of wrangler.jsonc'); break;
      case 'previews': if (!previewKeys.has(v)) bad('is not a binding or variable of the previews block'); break;
      case 'host': if (!srcText.includes(v)) bad('is named nowhere in src/'); break;
      default: bad('has an unknown form (none, file, dir, class, binding, cron, previews, host)');
    }
  }
  const has = (a) => anchors.has(a);
  for (const x of classes) if (!has(`class:${x}`)) out.push(f('G3', 'wrangler.jsonc', 1, `Durable Object class ${x} has no catalogue row (anchor class:${x})`));
  for (const x of bindings) if (!has(`binding:${x}`)) out.push(f('G3', 'wrangler.jsonc', 1, `binding ${x} has no catalogue row (anchor binding:${x})`));
  for (const x of crons) if (!has(`cron:${x}`)) out.push(f('G3', 'wrangler.jsonc', 1, `cron "${x}" has no catalogue row (anchor cron:${x})`));
  for (const p of walk(root, 'src')) if (/\.(js|mjs|ts)$/.test(p) && !has(`file:${p}`)) out.push(f('G3', p, 1, `${p} has no C3 row in the catalogue (anchor file:${p})`));
  const liveIds = new Set([...(cfg.d1_databases || []).flatMap((b) => [b.database_id, b.database_name]), ...(cfg.r2_buckets || []).map((b) => b.bucket_name)]);
  for (const b of [...(pv.d1_databases || []), ...(pv.r2_buckets || [])]) {
    for (const v of [b.database_id, b.database_name, b.bucket_name]) if (v && liveIds.has(v)) out.push(f('G3', 'wrangler.jsonc', 1, `previews binding ${b.binding} names the live resource ${v}`));
  }
  return out;
}

/** G4, requirements to checks. A live requirement verified by Test has a check label that names it; an NF row verified
 *  by Test has one too, or names requirements that have; every ID in a label exists; a check file that is not legacy
 *  starts every label with an ID. */
export function g4(m, legacy) {
  const out = [];
  for (const s of m.specs) for (const r of live(s)) {
    if (VERIFIED_BY_TEST.test(r.verified) && !checksOf(m, r.id).length) out.push(f('G4', r.file, r.line, `${r.id} is verified by Test, but no check label names it`));
  }
  for (const n of m.nfrs.values()) {
    if (!VERIFIED_BY_TEST.test(n.verified) || checksOf(m, n.id).length) continue;
    const via = viaRequirements(n.verified);
    if (NOT_TRACED.test(n.verified)) { out.push({ ...f('G4', n.file, n.line, `${n.id}: "Test: not traced yet"; no check label names it`), report: true }); continue; }
    if (!via.length) out.push(f('G4', n.file, n.line, `${n.id} is verified by Test, but no check label names it and it names no requirement`));
    for (const x of via) if (!checksOf(m, x).length) out.push(f('G4', n.file, n.line, `${n.id} is verified through ${x}, which no check label names`));
  }
  const known = (x) => m.needs.has(x) || m.requirements.has(x) || m.sequences.has(x) || m.joints?.has(x) || m.nfrs.has(x) || m.threats.has(x) || m.components.has(x);
  for (const l of m.labels) for (const x of l.ids) if (!known(x)) out.push(f('G4', l.file, l.line, `label names ${x}, which no document defines`));
  for (const c of m.checkFiles) for (const l of c.labels) if (!l.ids.length) out.push(f('G4', c.file, l.line, `label without an ID: "${l.label.slice(0, 70)}"`));
  return out;
}

/** G5, sequence diagrams (static part). Participants are catalogue IDs; each message starts with a known operation
 *  key; a claude or mock.claude key names a registered prompt. A diagram verified by Test uses recorded keys only, and
 *  a check label names it in a file that calls conforms() with its ID: that check compares the recorded calls with the
 *  diagram (checks/trace/recorder.mjs). */
export function g5(m) {
  const out = [];
  const PF = CONFIG.trace?.promptsFile || 'src/prompts.js';
  const prompts = existsSync(join(m.root, PF)) ? readFileSync(join(m.root, PF), 'utf8') : '';
  const registered = (id) => prompts.includes(`'${id}'`);
  for (const d of m.sequences.values()) {
    const at = (line, msg) => out.push(f('G5', d.file, line, `${d.id}: ${msg}`));
    for (const e of d.errors) at(d.line, e);
    if (!d.verified) at(d.line, 'no "Verified by:" line under its heading');
    for (const [, id] of d.participants) if (!m.components.has(id)) at(d.line, `participant ${id} is not in docs/architecture/components.md`);
    // Verified by a Test that names no requirement: the test runs the interaction and calls conforms(). A Test part that
    // names requirements verifies the diagram through their checks (G4), with no recording.
    const via = viaRequirements(d.verified);
    const byTest = testParts(d.verified).length > 0 && !via.length;
    for (const x of via) if (!m.requirements.has(x)) at(d.line, `verified through ${x}, which no specification defines`);
    for (const msg of d.messages) {
      if (msg.internal) continue;   // a self message is prose: work inside one participant
      const op = opOf(msg.key);
      if (!op) { at(msg.line, `"${msg.key}" is not an operation key of checks/trace/ops.mjs`); continue; }
      const prompt = msg.key.startsWith('claude.') && msg.key !== 'claude.request' ? msg.key.slice(7) : op.arg === 'prompt' ? msg.arg : null;
      if (prompt && !registered(prompt)) at(msg.line, `prompt ${prompt} is not registered in ${PF}`);
      if (byTest && !msg.conditional && !op.recorded) at(msg.line, `"${msg.key}" cannot be recorded in a Node test, but the diagram is verified by Test`);
    }
    if (byTest && !d.messages.some((x) => !x.conditional && !x.internal)) at(d.line, 'verified by Test, but it has no unconditional message to compare');
    if (byTest) {
      const files = new Set(checksOf(m, d.id).map((l) => l.file));
      if (!files.size) at(d.line, 'verified by Test, but no check label names it');
      else if (![...files].some((p) => new RegExp(`conforms\\([^)]*['"\`]${d.id}['"\`]`).test(readFileSync(join(m.root, p), 'utf8')))) at(d.line, 'the check that names it does not call conforms() with its ID');
    }
  }
  return out;
}

/** G8, falsifiable rows (vv-method s. 10). Every live requirement of a spec that is not legacy has a "Fails if" cell
 *  that names an observation; a requirement table without the column fails too. */
export function g8(m, legacy) {
  const out = [];
  for (const s of m.specs) {
    if (legacy.specs.has(s.file)) continue;
    for (const r of live(s)) {
      if (r.failsIf === undefined) out.push(f('G8', r.file, r.line, `${r.id}: the requirement table has no "Fails if" column`));
      else if (!/\p{L}{2,}/u.test(r.failsIf)) out.push(f('G8', r.file, r.line, `${r.id}: "Fails if" is empty; name the observation that shows it broken`));
    }
  }
  return out;
}

/** The ratchet: legacy only shrinks. Fails for a legacy spec or check file outside the frozen snapshot, a legacy
 *  file with more unlabelled labels than frozen, and an NF row "not traced yet" outside the frozen list. */
export function ratchet(m, legacy, frozen) {
  const out = [];
  const specs = new Set(frozen.specs);
  for (const s of legacy.specs) if (!specs.has(s)) out.push(f('R', 'checks/trace/legacy.mjs', 1, `${s} was added to LEGACY_SPECS; a new spec is traced from its first commit`));
  for (const c of legacy.checks) if (!(c in frozen.unlabelled)) out.push(f('R', 'checks/trace/legacy.mjs', 1, `${c} was added to LEGACY_CHECKS; a new check file is traced from its first commit`));
  for (const c of m.checkFiles) {
    if (!legacy.checks.has(c.file) || !(c.file in frozen.unlabelled)) continue;
    if (c.unlabelled > frozen.unlabelled[c.file]) out.push(f('R', c.file, 1, `${c.unlabelled} labels without an ID, more than the frozen ${frozen.unlabelled[c.file]}: a new check starts its label with an ID`));
  }
  const nt = new Set(frozen.notTraced);
  for (const n of m.nfrs.values()) if (NOT_TRACED.test(n.verified) && !nt.has(n.id)) out.push(f('R', n.file, n.line, `${n.id} is new and says "not traced yet": a new NF row names its check`));
  return out;
}

/** Splits findings into failures (new work) and reports (files on the legacy lists). */
export function split(findings, legacy) {
  const isLegacy = (x) => legacy.specs.has(x.file) || legacy.checks.has(x.file) || legacy.records.has(x.file);
  return { failures: findings.filter((x) => !isLegacy(x) && !x.report), reports: findings.filter((x) => isLegacy(x) || x.report) };
}

