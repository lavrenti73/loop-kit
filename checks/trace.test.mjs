// Trace gates G1 to G5 and G8 (rules s. 13, vv-method s. 5; NF-OPS1). The first tests run the gates on the repository:
// a finding in traced work fails, a finding in a file of checks/trace/legacy.mjs is printed as a diagnostic. The tests
// after them change a copy of the model, one link at a time, and show that each gate fails when its link breaks. They
// use the kit's example feature F001 (docs/specs/health.md); when F001 is dropped, point them at the app's own spec.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { loadModel, idsIn, labelIds, labelsOf, diagrams, tables, ROOT } from './trace/model.mjs';
import { g1, g2, g3, g4, g5, g8, ratchet, split } from './trace/gates.mjs';
import { FROZEN_SPECS, FROZEN_UNLABELLED, FROZEN_NOT_TRACED } from './trace/frozen.mjs';
import { legacy, LEGACY_SPECS, LEGACY_CHECKS } from './trace/legacy.mjs';
import { loadSources } from './trace/sources.mjs';
import { matrix } from './trace/matrix.mjs';
import { conformance, sqlOp, fetchOp } from './trace/recorder.mjs';
import { opOf } from './trace/ops.mjs';
import { parseJsonc } from '../packages/cloudflare/checks/prelive-guard.mjs';
import { APP } from './config.mjs';

const M = loadModel();
const LG = legacy();
const show = (xs) => xs.map((x) => `${x.gate} ${x.file}:${x.line} ${x.msg}`).join('\n');

/** Runs one gate on the repository: fails on findings in traced work, prints the legacy ones (first 15 and a count). */
function gate(t, name, findings) {
  const { failures, reports } = split(findings, LG);
  for (const x of reports.slice(0, 15)) t.diagnostic(`report ${x.gate} ${x.file}:${x.line} ${x.msg}`);
  if (reports.length > 15) t.diagnostic(`report ${name}: ${reports.length - 15} more (npm run trace lists the counts)`);
  assert.deepEqual(failures, [], `${name} fails in traced work:\n${show(failures)}`);
}

/* ---------- the gates on the repository ---------- */
test('NF-OPS1: the trace documents parse: no malformed ID row and no ID given twice', () => {
  assert.deepEqual(M.errors, []);
  assert.ok(M.components.size > 0 && M.nfrs.size > 0, 'the catalogues are not empty');
});
test('NF-OPS1: G1, every requirement of traced work derives from a need, a numbered decision or "Claude\'s choice", and every need of a traced feature has a requirement', (t) => gate(t, 'G1', g1(M, LG)));
test('NF-OPS1: G2, every requirement and NF row is allocated to components of docs/architecture/components.md', (t) => gate(t, 'G2', g2(M)));
test('NF-OPS1: G3, every Durable Object class, binding, cron and src/ file has a catalogue row, and every anchor exists', (t) => gate(t, 'G3', g3(M)));
test('NF-OPS1: G4, every requirement verified by Test has a check label naming it, and every label ID exists', (t) => gate(t, 'G4', g4(M, LG)));
test('NF-OPS1: G5, sequence diagrams name catalogue participants and known operation keys; a diagram verified by Test has its conforms() check', (t) => gate(t, 'G5', g5(M)));
test('NF-OPS1: G8, every requirement of traced work has a "Fails if" cell that names an observation', (t) => gate(t, 'G8', g8(M, LG)));

test('NF-OPS1: the legacy lists name existing files only; entries that could leave are reported', (t) => {
  for (const f of [...LEGACY_SPECS, ...LEGACY_CHECKS]) assert.ok(existsSync(join(ROOT, f)), `${f} is on checks/trace/legacy.mjs but does not exist`);
  for (const s of M.specs) if (LG.specs.has(s.file) && s.hasTable) t.diagnostic(`report: ${s.file} has a requirement table and can leave LEGACY_SPECS`);
});

const FROZEN = { specs: FROZEN_SPECS, unlabelled: FROZEN_UNLABELLED, notTraced: FROZEN_NOT_TRACED };
test('NF-OPS1: the legacy only shrinks: no new legacy spec or check file, no new "not traced yet" NF row', () => {
  const r = ratchet(M, LG, FROZEN);
  assert.deepEqual(r, [], show(r));
});

test('NF-OPS1: docs/verification/trace-matrix.md, when present, is the output of npm run trace (stale is reported, not failed)', (t) => {
  const p = join(ROOT, 'docs/verification/trace-matrix.md');
  const fresh = matrix(M, LG);
  assert.ok(fresh.startsWith(`# ${APP}: trace matrix`));
  if (!existsSync(p)) { t.diagnostic('report: docs/verification/trace-matrix.md is not on main yet'); return; }
  if (readFileSync(p, 'utf8') !== fresh) t.diagnostic('report: matrix stale; the daily count writes it on main once a day');
});

/* ---------- each gate fails when its link breaks ---------- */
const copy = (m, over = {}) => ({ ...m, needs: new Map(m.needs), requirements: new Map(m.requirements), components: new Map(m.components),
  nfrs: new Map(m.nfrs), sequences: new Map(m.sequences), specs: m.specs.map((s) => ({ ...s, requirements: [...s.requirements] })), labels: [...m.labels], checkFiles: [...m.checkFiles], ...over });
const EX = 'docs/specs/health.md', REQ = 'F001-R1';
const withReq = (m, change) => {
  const c = copy(m);
  const s = c.specs.find((x) => x.file === EX);
  s.requirements = s.requirements.map((r) => (r.id === REQ ? { ...r, ...change } : r));
  c.requirements.set(REQ, s.requirements.find((r) => r.id === REQ));
  return c;
};
const fails = (findings, re) => assert.ok(split(findings, LG).failures.some((x) => re.test(x.msg)), `expected a failure ${re}, got:\n${show(findings)}`);

test('NF-OPS1: the example feature F001 is in the model (the tests below break its links)', () => {
  assert.ok(M.requirements.has(REQ) && M.needs.has('F001-N1') && M.sequences.has('F001-S1'), 'F001 is missing: point these tests at another traced spec');
});

test('NF-OPS1: G1 fails for a requirement with no need, an unknown need, an unknown decision, a spec with no table, and a need left without a requirement', () => {
  fails(g1(withReq(M, { derived: 'nothing' }), LG), /F001-R1 names no need/);
  fails(g1(withReq(M, { derived: 'F001-N99' }), LG), /F001-N99, which no decision record/);
  fails(g1(withReq(M, { derived: 'decision 9' }), LG), /decision 9, which F001's record/);
  fails(g1(withReq(M, { derived: 'NORM-NOWHERE Art. 1' }), LG), /NORM-NOWHERE, which no document defines/);
  const [norm] = loadSources(M).norms.keys();
  assert.deepEqual(g1(withReq(M, { derived: norm }), LG).filter((x) => x.msg.includes(REQ)), [], 'a norm of the register is a source');
  const { origins } = loadSources(M);
  origins.get(REQ).sources = [{ kind: 'clause', id: `${norm} Art. 1`, file: '', line: 1, named: false }];
  fails(g1(withReq(M, { derived: 'nothing' }), LG, { origins }), /F001-R1 names no need/);
  const c = copy(M); c.specs.push({ file: 'docs/specs/new-feature.md', requirements: [], diagrams: [], hasTable: false });
  fails(g1(c, LG), /no "Requirements" table/);
  const d = copy(M); d.needs.set('F001-N2', { ...M.needs.get('F001-N1'), id: 'F001-N2' });
  fails(g1(d, LG), /F001-N2 has no requirement derived from it/);
});

test('NF-OPS1: G2 fails when a requirement names no component, an unknown one, or a component leaves the catalogue', () => {
  fails(g2(withReq(M, { alloc: '' })), /F001-R1 is allocated to no component/);
  fails(g2(withReq(M, { alloc: 'C2.Nowhere' })), /C2\.Nowhere, which docs\/architecture\/components\.md does not list/);
  const c = copy(M); c.components.delete('C2.Preview');
  fails(g2(c), /C2\.Preview/);
});

test('NF-OPS1: G3 fails for a binding, cron or src/ file without a row, a dead anchor, and a previews binding on live data', () => {
  const cfg = parseJsonc(readFileSync(join(ROOT, 'wrangler.jsonc'), 'utf8'));
  const d = copy(M); for (const [id, c] of d.components) if (c.anchor === 'file:src/index.js') d.components.delete(id);
  fails(g3(d), /src\/index\.js has no C3 row/);
  const e = copy(M); e.components.set('C3.src/gone.js', { ...M.components.get('C3.src/index.js'), id: 'C3.src/gone.js', anchor: 'file:src/gone.js' });
  fails(g3(e), /anchor "file:src\/gone\.js" is not a file/);
  const k = JSON.parse(JSON.stringify(cfg)); k.kv_namespaces = [{ binding: 'CACHE', id: 'x' }];
  fails(g3(M, { cfg: k }), /binding CACHE has no catalogue row/);
  const n = JSON.parse(JSON.stringify(cfg)); n.triggers = { crons: ['0 4 * * *'] };
  fails(g3(M, { cfg: n }), /cron "0 4 \* \* \*" has no catalogue row/);
  const o = JSON.parse(JSON.stringify(cfg)); o.durable_objects = { bindings: [{ name: 'JOBS', class_name: 'Jobs' }] };
  fails(g3(M, { cfg: o }), /class Jobs has no catalogue row/);
  const l = JSON.parse(JSON.stringify(cfg)); l.previews.d1_databases[0].database_id = cfg.d1_databases[0].database_id;
  fails(g3(M, { cfg: l }), /names the live resource/);
});

test('NF-OPS1: G4 fails when a requirement verified by Test loses its last check, when a label names an unknown ID, and for an unlabelled check', () => {
  fails(g4(copy(M, { labels: M.labels.filter((x) => !x.ids.includes(REQ)) }), LG), /F001-R1 is verified by Test, but no check label names it/);
  const bad = { file: 'checks/health.test.mjs', label: 'F001-R404: x', ids: ['F001-R404'], line: 1 };
  fails(g4(copy(M, { labels: [...M.labels, bad] }), LG), /names F001-R404, which no document defines/);
  const fresh = { file: 'checks/new.test.mjs', labels: [{ file: 'checks/new.test.mjs', label: 'it works', ids: [], line: 3 }], unlabelled: 1 };
  fails(g4(copy(M, { checkFiles: [...M.checkFiles, fresh] }), LG), /label without an ID/);
});

test('NF-OPS1: G5 fails for an unknown participant, an unknown operation key, an unrecorded key in a diagram verified by Test, and a Test diagram without its conforms() check', () => {
  const text = (verified, body) => `### F001-S9: test\n\nVerified by: ${verified}\n\n\`\`\`mermaid\nsequenceDiagram\n${body}\n\`\`\`\n`;
  const run = (verified, body) => { const c = copy(M); for (const d of diagrams(text(verified, body), EX)) c.sequences.set(d.id, d); return g5(c); };
  fails(run('Inspection', '  participant A as C2.Nowhere\n  participant B as C2.D1\n  A->>B: d1.insert settings'), /participant C2\.Nowhere/);
  fails(run('Inspection', '  participant A as C2.Worker\n  participant B as C2.D1\n  A->>B: teleport settings'), /"teleport" is not an operation key/);
  fails(run('Test', '  participant A as C1.Threads\n  participant B as C1.GitHub\n  A->>B: git.push branch'), /cannot be recorded/);
  fails(run('Test', '  participant A as C2.Worker\n  participant B as C2.D1\n  A->>B: d1.insert settings'), /no check label names it/);
  fails(run('Inspection', '  participant A as C2.Worker\n  participant B as C1.Claude\n  A->>B: claude.nope.nope'), /prompt nope\.nope is not registered/);
  assert.deepEqual(run('Test (F001-R1)', '  participant A as C1.Threads\n  participant B as C2.D1prelive\n  A->>B: d1.drop all'), [], 'a Test part naming a requirement verifies through that requirement: no recording');
});

test('NF-OPS1: G8 fails for an empty "Fails if" cell and for a table without the column; a legacy spec is skipped', () => {
  fails(g8(withReq(M, { failsIf: '' }), LG), /F001-R1: "Fails if" is empty/);
  fails(g8(withReq(M, { failsIf: undefined }), LG), /F001-R1: the requirement table has no "Fails if" column/);
  const lg = { ...LG, specs: new Set([EX]) };
  assert.equal(split(g8(withReq(M, { failsIf: '' }), lg), lg).failures.length, 0);
});

test('NF-OPS1: the ratchet fails for a spec or check file added to the legacy lists, and a new "not traced yet" NF row', () => {
  assert.ok(ratchet(M, { ...LG, specs: new Set([...LG.specs, 'docs/specs/new-feature.md']) }, FROZEN).some((x) => /new-feature\.md was added to LEGACY_SPECS/.test(x.msg)));
  assert.ok(ratchet(M, { ...LG, checks: new Set([...LG.checks, 'checks/new.test.mjs']) }, FROZEN).some((x) => /checks\/new\.test\.mjs was added to LEGACY_CHECKS/.test(x.msg)));
  const nf = copy(M); nf.nfrs.set('NF-OPS99', { ...M.nfrs.get('NF-OPS1'), id: 'NF-OPS99', verified: 'Test: not traced yet' });
  assert.ok(ratchet(nf, LG, FROZEN).some((x) => /NF-OPS99 is new/.test(x.msg)));
});

test('NF-OPS1: a diagram verified by Test with no unconditional message fails G5, and conformance refuses it', () => {
  const [d] = diagrams(['### F001-S9: empty', '', 'Verified by: Test', '', '```mermaid', 'sequenceDiagram',
    '  participant T as C1.Threads', '  participant W as C2.Worker', '  opt sometimes', '    T->>W: http.get /api/health', '  end', '```'].join('\n'), EX);
  const c = copy(M); c.sequences.set(d.id, d);
  fails(g5(c), /no unconditional message to compare/);
  assert.throws(() => conformance([], 'F001-S9', c), /no unconditional message/);
});

/* ---------- the parts the gates rest on ---------- */
test('NF-OPS1: IDs are read from cells and labels: lists, ranges, prose and label prefixes', () => {
  assert.deepEqual(idsIn('F001-R2 to R4'), ['F001-R2', 'F001-R3', 'F001-R4']);
  assert.deepEqual(idsIn('F001-R6, R28'), ['F001-R6', 'F001-R28']);
  assert.deepEqual(idsIn('Demonstration (S1 review: ...)'), []);
  assert.deepEqual(idsIn('C2.Preview, C3.src/index.js.'), ['C2.Preview', 'C3.src/index.js']);
  assert.deepEqual(idsIn('NF-A11Y1 and NF-SEC12'), ['NF-A11Y1', 'NF-SEC12']);
  assert.deepEqual(labelIds('F001-R1 F001-R2: in prelive'), ['F001-R1', 'F001-R2']);
  assert.deepEqual(labelIds('F001-R5 (#12): the guard'), ['F001-R5']);
  assert.deepEqual(labelIds('a label: F001-R1'), []);
  assert.deepEqual(labelsOf("test('F001-R1: a', () => {});\n  it(`F001-R2: b`, () => {});", 'checks/x.test.mjs').map((l) => l.ids), [['F001-R1'], ['F001-R2']]);
  assert.equal(tables('## Needs\n\n| ID | Need |\n|---|---|\n| F1 | a \\| b |\n')[0].rows[0].cells[1], 'a \\| b');
});

test('NF-OPS1: the recorder names each SQL statement and outside request by its operation key', () => {
  assert.deepEqual(sqlOp('INSERT OR IGNORE INTO settings (key) VALUES (?)'), ['d1.insert', 'settings']);
  assert.deepEqual(sqlOp('  UPDATE settings SET value = ?'), ['d1.update', 'settings']);
  assert.deepEqual(sqlOp('DELETE FROM settings WHERE key = ?'), ['d1.delete', 'settings']);
  assert.deepEqual(sqlOp('WITH x AS (SELECT 1) SELECT * FROM settings, x'), ['d1.select', 'settings']);
  assert.deepEqual(sqlOp('CREATE TABLE t (a)'), ['d1.exec', null]);
  assert.deepEqual(fetchOp('https://api.anthropic.com/v1/messages', { method: 'POST' }), ['C1.Claude', 'claude.request', null]);
  assert.deepEqual(fetchOp('https://example.org/x', { method: 'POST' }), ['host:example.org', 'fetch.post', null]);
  for (const k of ['http.post', 'd1.insert', 'claude.label.stance', 'mock.claude', 'r2.put', 'do.enqueue']) assert.ok(opOf(k)?.recorded, k);
  assert.equal(opOf('git.push').recorded, false);
});

test('NF-OPS1: conformance needs every unconditional message in order; extra calls pass, missing or reordered ones fail, opt blocks and :id segments are free', () => {
  const [d] = diagrams(['### F999-S1: x', '', 'Verified by: Test', '', '```mermaid', 'sequenceDiagram',
    '  participant W as C1.Owner', '  participant P as C2.Worker', '  participant D as C2.D1',
    '  W->>P: http.post /api/items/:id/file', '  opt sometimes', '    P->>D: d1.delete items', '  end', '  P->>D: d1.insert files', '  P->>D: d1.select usage', '```'].join('\n'), 'x.md');
  const m = { sequences: new Map([[d.id, d]]) };
  const e = (from, to, key, arg = null) => ({ from, to, key, arg });
  const good = [e('C1.Owner', 'C2.Worker', 'http.post', '/api/items/42/file'), e('C2.Worker', 'C2.D1', 'd1.select', 'items'), e('C2.Worker', 'C2.D1', 'd1.insert', 'files'), e('C2.Worker', 'C2.D1', 'd1.select', 'usage')];
  assert.equal(conformance(good, 'F999-S1', m).ok, true, 'extra calls and a skipped opt block pass');
  assert.equal(conformance([good[0], good[3], good[2]], 'F999-S1', m).ok, false, 'reordered fails');
  const r = conformance([good[0], good[2]], 'F999-S1', m);
  assert.equal(r.ok, false); assert.equal(r.missing.key, 'd1.select');
  assert.equal(conformance([e('C1.Owner', 'C2.Worker', 'http.post', '/api/items/42/other'), ...good.slice(1)], 'F999-S1', m).ok, false, 'a fixed path segment must match');
});
