// The trace model (vv-method s. 3 to 5, rules s. 13): reads the links from the documents and the checks of the
// repository, and returns them as plain data. It calls nothing outside and changes no file. checks/trace.test.mjs runs
// the gates on it; scripts/trace.mjs prints the matrix from it.
//
// Sources, each the authority for its IDs:
//   docs/decisions/*.md       needs (section "Needs": ID, Need, Acceptance criterion) and numbered decisions
//   docs/specs/*.md           requirements (section "Requirements"), sequence diagrams (### F0xx-Sn, mermaid) and the
//                             joints between two parts (table "Joints", F0xx-Jn)
//   docs/architecture/components.md  C1, C2, C3 components with their anchors
//   docs/requirements/nfr.md         NF- requirements; NF-SEC<n> is row n of docs/risk/threat-model.md
//   checks/*.test.mjs         test labels: test('<IDs>: ...') and it(...)
//   checks/browser/*.py       browser suite labels: ok('<IDs>: ...') and check(...)
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));

/* ---------- IDs ---------- */
const FEAT = 'F\\d{3}[a-z]?';
export const RE = {
  need: new RegExp(`^${FEAT}-N\\d+$`),
  req: new RegExp(`^${FEAT}-R\\d+$`),
  seq: new RegExp(`^${FEAT}-S\\d+$`),
  joint: new RegExp(`^${FEAT}-J\\d+$`),
  nf: /^NF-[A-Z][A-Z0-9]*?\d+$/,
  comp: /^C[123]\.[A-Za-z0-9_./-]*[A-Za-z0-9_]$/
};
/** Any ID kind of rules s. 13. */
export const isId = (s) => Object.values(RE).some((re) => re.test(s));
/** The feature of an item ID: F001-R3 gives F001. */
export const featureOf = (id) => (id.match(new RegExp(`^(${FEAT})-`)) || [])[1] || null;

const TOKEN = new RegExp(`(${FEAT})-([JNRS])(\\d+)|NF-[A-Z][A-Z0-9]*?\\d+(?![A-Za-z0-9])|C[123]\\.[A-Za-z0-9_./-]*[A-Za-z0-9_]|\\b([JNRS])(\\d+)\\b`, 'g');

/**
 * The IDs named in a cell, in order, once each. A bare item number right after a list word inherits the feature of
 * the ID before it: "F001-R2 to R4" gives R2, R3, R4; "F001-R6, R28" gives R6 and R28. A bare number elsewhere
 * ("S1 review") is prose and is not read.
 */
export function idsIn(text) {
  const out = [];
  let last = null, m;
  TOKEN.lastIndex = 0;
  while ((m = TOKEN.exec(String(text)))) {
    if (m[1]) { last = { f: m[1], k: m[2], n: +m[3], end: TOKEN.lastIndex }; out.push(m[0]); continue; }
    if (m[4]) {
      if (!last || last.k !== m[4]) continue;
      const between = String(text).slice(last.end, m.index);
      if (/^\s*(,|and|or)\s*$/.test(between)) out.push(`${last.f}-${m[4]}${m[5]}`);
      else if (/^\s*(to|-|–)\s*$/.test(between)) for (let n = last.n + 1; n <= +m[5]; n++) out.push(`${last.f}-${m[4]}${n}`);
      else continue;
      last = { ...last, n: +m[5], end: TOKEN.lastIndex };
      continue;
    }
    last = null;
    out.push(m[0]);
  }
  return [...new Set(out)];
}

/** The IDs a check label starts with: "F001-R9 F001-R13: ..." gives both; "F001-R5: ..." gives F001-R5. */
export function labelIds(label) {
  const ids = [];
  for (const w of String(label).trim().split(/[\s,]+/)) {
    const t = w.replace(/[:;.]$/, '');
    if (isId(t)) { ids.push(t); if (w !== t) break; } else break;
  }
  return ids;
}

/* ---------- Markdown ---------- */
const cellsOf = (line) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map((c) => c.trim());
const strip = (s) => String(s).replace(/\*\*/g, '').replace(/`/g, '').trim();

/** Every table of a Markdown text: {heading, headers, rows: [{cells, line}], line}. Headers are plain text. */
export function tables(text) {
  const lines = text.split('\n'), out = [];
  let heading = '';
  for (let i = 0; i < lines.length; i++) {
    const h = lines[i].match(/^#{1,6}\s+(.*)$/);
    if (h) { heading = h[1].trim(); continue; }
    if (!/^\s*\|/.test(lines[i]) || !/^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1] || '') || !/-/.test(lines[i + 1])) continue;
    const t = { heading, headers: cellsOf(lines[i]).map(strip), rows: [], line: i + 1 };
    for (i += 2; i < lines.length && /^\s*\|/.test(lines[i]); i++) t.rows.push({ cells: cellsOf(lines[i]), line: i + 1 });
    i--;
    out.push(t);
  }
  return out;
}
/** The index of a column by its header, or -1. */
export const col = (t, name) => t.headers.findIndex((h) => h.toLowerCase() === name.toLowerCase());

/* ---------- sequence diagrams ---------- */
/**
 * The sequence diagrams of a spec: each "### <F0xx-Sn>: title" heading followed by a mermaid sequenceDiagram block.
 * Messages inside alt, opt or par blocks are marked conditional; a self message (A to A) is marked internal. G5
 * compares only unconditional, non-internal messages. A message drawn with a dashed arrow (-->>) is an answer. idRe is
 * the ID pattern of the headings: specification diagrams by default; G9 passes DG-7-<flow>-<n> for the legacy files.
 */
export function diagrams(text, file, idRe = /F\d{3}[a-z]?-S\d+/) {
  const lines = text.split('\n'), out = [];
  const head = new RegExp(`^#{2,6}\\s+(${idRe.source})\\b`);
  for (let i = 0; i < lines.length; i++) {
    const h = lines[i].match(head);
    if (!h) continue;
    const d = { id: h[1], file, line: i + 1, verified: '', participants: new Map(), messages: [], errors: [] };
    let j = i + 1;
    for (; j < lines.length && !/^#{1,6}\s/.test(lines[j]) && !/^```mermaid/.test(lines[j]); j++) {
      const v = lines[j].match(/^Verified by:\s*(.*)$/i);
      if (v) d.verified = v[1].trim();
    }
    if (!/^```mermaid/.test(lines[j] || '')) { d.errors.push('no mermaid block'); out.push(d); continue; }
    let depth = 0;
    for (j++; j < lines.length && !/^```/.test(lines[j]); j++) {
      const l = lines[j].trim();
      if (!l || l === 'sequenceDiagram' || /^%%/.test(l)) continue;
      const p = l.match(/^(participant|actor)\s+(\S+)(?:\s+as\s+(.+))?$/);
      if (p) { d.participants.set(p[2], strip(p[3] || p[2])); continue; }
      if (/^(alt|opt|par|critical|break)\b/.test(l)) { depth++; continue; }
      if (/^(loop|rect)\b/.test(l)) { depth += 0; continue; }
      if (/^end$/.test(l)) { depth = Math.max(0, depth - 1); continue; }
      if (/^(else|and|option)\b/.test(l) || /^(note|activate|deactivate|autonumber)\b/i.test(l)) continue;
      const msg = l.match(/^([^\s-]+?)\s*(-{1,2}(?:>>|>|x|\))[+-]?)\s*([^\s:]+)\s*:\s*(.*)$/);
      if (!msg) { d.errors.push(`line ${j + 1}: not a message: ${l}`); continue; }
      const [from, to] = [msg[1], msg[3]];
      const words = msg[4].trim().split(/\s+/);
      d.messages.push({ from, to, key: words[0], arg: words[1] || null, text: msg[4].trim(), line: j + 1, answer: msg[2].startsWith('--'), conditional: depth > 0, internal: from === to });
    }
    for (const m of d.messages) { m.from = d.participants.get(m.from) || m.from; m.to = d.participants.get(m.to) || m.to; }
    out.push(d);
  }
  return out;
}

/* ---------- labels ---------- */
const STR = `(?:'((?:[^'\\\\]|\\\\.)*)'|"((?:[^"\\\\]|\\\\.)*)"|\`((?:[^\`\\\\]|\\\\.)*)\`)`;
const NODE_LABEL = new RegExp(`^\\s*(?:test|it)(?:\\.(?:skip|only|todo))?\\(\\s*${STR}`, 'gm');
const PY_LABEL = new RegExp(`\\b(?:ok|check)\\(\\s*f?${STR}`, 'g');

/** The labels of one check file: [{label, ids, line}]. */
export function labelsOf(text, file) {
  const re = file.endsWith('.py') ? PY_LABEL : NODE_LABEL, out = [];
  re.lastIndex = 0;
  let m;
  while ((m = re.exec(text))) {
    const label = m[1] ?? m[2] ?? m[3];
    out.push({ file, label, ids: labelIds(label), line: text.slice(0, m.index).split('\n').length });
  }
  return out;
}

/* ---------- the whole model ---------- */
const read = (root, p) => readFileSync(join(root, p), 'utf8');
const list = (root, dir, re) => (existsSync(join(root, dir)) ? readdirSync(join(root, dir)).filter((f) => re.test(f)).sort().map((f) => `${dir}/${f}`) : []);

/** Every file under dir (relative to root), recursively. */
export function walk(root, dir) {
  const out = [];
  const go = (d) => {
    for (const e of readdirSync(join(root, d), { withFileTypes: true })) {
      const p = `${d}/${e.name}`;
      if (e.isDirectory()) go(p); else out.push(p);
    }
  };
  if (existsSync(join(root, dir))) go(dir);
  return out.sort();
}

/**
 * Reads the repository at root (default: this one) and returns the trace model:
 * { needs, decisions, specs, joints, nfrs, threats, boundaries, components, labels, checkFiles }.
 * Maps are keyed by ID; problems of form (a malformed row, a duplicate ID) are listed in model.errors.
 */
export function loadModel(root = ROOT) {
  const m = { root, needs: new Map(), decisions: new Map(), specs: [], nfrs: new Map(), threats: new Map(), boundaries: new Map(), joints: new Map(),
    components: new Map(), labels: [], checkFiles: [], errors: [] };
  const dup = (map, id, where) => { if (map.has(id)) m.errors.push(`${where}: ${id} is given twice (also ${map.get(id).file})`); };

  for (const file of list(root, 'docs/decisions', /^\d{4}-.*\.md$/)) {
    const text = read(root, file);
    const nums = new Set();
    let inDec = false;
    for (const l of text.split('\n')) {
      if (/^#{1,6}\s/.test(l)) inDec = /decisions/i.test(l) && !/beyond/i.test(l);
      const n = inDec && l.match(/^(\d+)\.\s/);
      if (n) nums.add(+n[1]);
    }
    m.decisions.set(file, { file, numbers: nums });
    for (const t of tables(text)) {
      if (!/needs/i.test(t.heading)) continue;
      const [ci, cn, ca, cm] = ['ID', 'Need', 'Acceptance criterion', 'Not met if'].map((n) => col(t, n));
      if (ci < 0) continue;
      for (const r of t.rows) {
        const id = strip(r.cells[ci]);
        if (!RE.need.test(id)) { m.errors.push(`${file}:${r.line}: "${id}" is not a need ID`); continue; }
        dup(m.needs, id, `${file}:${r.line}`);
        m.needs.set(id, { id, feature: featureOf(id), text: strip(r.cells[cn] || ''), criterion: strip(r.cells[ca] || ''), notMet: strip(r.cells[cm] || ''), file, line: r.line, decisions: nums });
      }
    }
  }

  const reqIds = new Map();
  for (const file of list(root, 'docs/specs', /\.md$/)) {
    const text = read(root, file);
    const spec = { file, requirements: [], diagrams: diagrams(text, file), hasTable: false };
    for (const t of tables(text)) {
      if (t.headers[0] === 'Joint') for (const r of t.rows) {
        const id = strip(r.cells[0]);
        if (!RE.joint.test(id)) { m.errors.push(`${file}:${r.line}: "${id}" is not a joint ID such as F012-J1; delete the rows of the template`); continue; }
        dup(m.joints, id, `${file}:${r.line}`);
        m.joints.set(id, { id, feature: featureOf(id), cells: r.cells.map(strip), file, line: r.line });
      }
      const [ci, cr, ck, cd, ca, cv, cfi] = ['ID', 'Requirement', 'Kind', 'Derived from', 'Allocated to', 'Verified by', 'Fails if'].map((n) => col(t, n));
      if (ci < 0 || cr < 0 || ca < 0 || cd < 0) continue;
      spec.hasTable = true;
      for (const r of t.rows) {
        const id = strip(r.cells[ci]);
        if (RE.nf.test(id)) continue;   // a copy of a catalogue row; docs/requirements/nfr.md is the authority
        if (!RE.req.test(id)) { m.errors.push(`${file}:${r.line}: "${id}" is not a requirement ID`); continue; }
        dup(reqIds, id, `${file}:${r.line}`);
        const text = strip(r.cells[cr] || '');
        const req = { id, feature: featureOf(id), text, kind: strip(r.cells[ck] || ''), derived: r.cells[cd] || '', alloc: r.cells[ca] || '',
          verified: r.cells[cv] || '', failsIf: cfi < 0 ? undefined : strip(r.cells[cfi] || ''), file, line: r.line, withdrawn: /^(withdrawn|dropped)\b/i.test(text) };
        reqIds.set(id, req);
        spec.requirements.push(req);
      }
    }
    m.specs.push(spec);
  }
  m.requirements = reqIds;
  m.sequences = new Map(m.specs.flatMap((s) => s.diagrams).map((d) => [d.id, d]));

  if (existsSync(join(root, 'docs/requirements/nfr.md'))) {
    for (const t of tables(read(root, 'docs/requirements/nfr.md'))) {
      const [ci, cr, ca, cv, cw] = ['ID', 'Requirement', 'Allocated to', 'Verified by', 'Was'].map((n) => col(t, n));
      if (col(t, 'Boundary') >= 0) {
        for (const r of t.rows) m.boundaries.set(strip(r.cells[0]), { alloc: r.cells[1] || '', line: r.line });
        continue;
      }
      if (ci < 0 || ca < 0) continue;
      for (const r of t.rows) {
        const id = strip(r.cells[ci]);
        if (!RE.nf.test(id)) { m.errors.push(`docs/requirements/nfr.md:${r.line}: "${id}" is not an NF ID`); continue; }
        dup(m.nfrs, id, `docs/requirements/nfr.md:${r.line}`);
        m.nfrs.set(id, { id, text: strip(r.cells[cr] || ''), alloc: r.cells[ca] || '', verified: r.cells[cv] || '', was: strip(r.cells[cw] || ''), file: 'docs/requirements/nfr.md', line: r.line });
      }
    }
  }
  if (existsSync(join(root, 'docs/risk/threat-model.md'))) {
    for (const t of tables(read(root, 'docs/risk/threat-model.md'))) {
      if (t.headers[0] !== '#' || col(t, 'B') < 0) continue;
      for (const r of t.rows) {
        const n = strip(r.cells[0]);
        if (!/^\d+$/.test(n)) continue;
        const id = `NF-SEC${n}`;
        m.threats.set(id, { id, boundary: strip(r.cells[col(t, 'B')]), text: strip(r.cells[col(t, 'Threat')] || ''), verified: r.cells[col(t, 'Verified by')] || '', file: 'docs/risk/threat-model.md', line: r.line });
      }
    }
  }

  if (existsSync(join(root, 'docs/architecture/components.md'))) {
    for (const t of tables(read(root, 'docs/architecture/components.md'))) {
      const [ci, cc, cd, ca] = ['ID', 'Container', 'Duty', 'Anchor'].map((n) => col(t, n));
      if (ci < 0 || ca < 0) continue;
      for (const r of t.rows) {
        const id = strip(r.cells[ci]);
        if (!RE.comp.test(id)) { m.errors.push(`docs/architecture/components.md:${r.line}: "${id}" is not a component ID`); continue; }
        dup(m.components, id, `docs/architecture/components.md:${r.line}`);
        m.components.set(id, { id, level: +id[1], container: cc >= 0 ? strip(r.cells[cc]) : null, duty: strip(r.cells[cd] || ''),
          anchor: strip(r.cells[ca] || ''), file: 'docs/architecture/components.md', line: r.line });
      }
    }
  }

  const packages = list(root, 'packages', /^[a-z][a-z0-9-]*$/);   // the checks of each technology package (packages/README.md)
  const checkFiles = [...list(root, 'checks', /\.test\.mjs$/), ...packages.flatMap((p) => list(root, `${p}/checks`, /\.test\.mjs$/)), ...list(root, 'checks/browser', /\.py$/)];
  for (const file of checkFiles) {
    const labels = labelsOf(read(root, file), file);
    if (!labels.length) continue;
    m.checkFiles.push({ file, labels, unlabelled: labels.filter((l) => !l.ids.length).length });
    m.labels.push(...labels);
  }
  return m;
}

/** Path of a file relative to the repository, with forward slashes. */
export const rel = (root, p) => relative(root, p).split('\\').join('/');
