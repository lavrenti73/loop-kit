// The trace map as data (vv-method s. 12): one node per norm, clause, harm, risk, decision, need, requirement,
// component, drawing, code file and check, and one link per trace. scripts/roses.mjs draws "Door of roses" from it.
// It reads only what the project's documents and drawings hold, so the same files always give the same map.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { RE, col, idsIn, tables, walk } from './model.mjs';
import { loadDrawings, realisesIds } from './drawings.mjs';
import { loadSources } from './sources.mjs';

const REGISTER = 'docs/requirements/feature-register.md';
const BY_PERSON = /\b(Inspection|Demonstration|Analysis)\b/;
const plain = (s) =>
  String(s ?? '')
    .replace(/[`*]/g, '')
    .trim();
const uniq = (xs) => [...new Set(xs)];

/** Collects nodes and links. A second node with the same ID is ignored, a loose link is dropped. */
export function graph() {
  const nodes = new Map(),
    links = new Map();
  return {
    nodes,
    node: (id, kind, title, file, more = {}) => {
      if (!nodes.has(id)) nodes.set(id, { id, kind, title, file, ...more });
    },
    link: (from, type, to) => links.set(`${from}|${type}|${to}`, { from, type, to }),
    links: () => [...links.values()].filter((l) => nodes.has(l.from) && nodes.has(l.to)),
  };
}

/** The feature register: {id, title, state}. A row's first cell is the ID and its second the title.
 *  The state is a cell that says the feature ended, else "State", else "Maturity". */
export function features(root) {
  if (!existsSync(join(root, REGISTER))) return [];
  const out = [];
  for (const t of tables(readFileSync(join(root, REGISTER), 'utf8'))) {
    const state = col(t, 'State') < 0 ? col(t, 'Maturity') : col(t, 'State');
    for (const { cells, line } of t.rows.filter((r) => /^F\d{3}[a-z]?$/.test(plain(r.cells[0])))) {
      const ended = cells.slice(2).find((c) => /^(Dropped|Removed|Parked)\b/i.test(c));
      out.push({
        id: plain(cells[0]),
        title: plain(cells[1]),
        line,
        state: plain(ended ?? cells[state]),
      });
    }
  }
  return out;
}

/** Requirements, NF rows and threat rows in one shape. */
function items(m) {
  const reqs = [...m.requirements.values()]
    .filter((r) => !r.withdrawn)
    .map((r) => ({ ...r, kind: 'requirement', class: /^\W*NF/.test(r.kind) ? 'NF' : 'F' }));
  const threats = [...m.threats.values()].map((t) => {
    const alloc = boundariesIn(t.boundary)
      .map((b) => m.boundaries.get(b)?.alloc ?? '')
      .join(', ');
    return {
      ...t,
      alloc,
      verified: BY_PERSON.test(alloc) ? `Inspection; ${t.verified}` : t.verified,
    };
  });
  const nfrs = [...m.nfrs.values(), ...threats].map((r) => ({
    ...r,
    kind: 'nfr',
    class: 'NF',
    area: r.id.match(/^NF-(\w*?)\d+$/)[1],
  }));
  return [...reqs, ...nfrs];
}
const boundariesIn = (boundary) => boundary.match(/B\d+/g) ?? [];

/** How far a requirement reaches: full, code, container, person or none. */
function reach(m, r, comps, named) {
  const anchors = comps.map((x) => m.components.get(x)).filter((c) => c.anchor !== 'none');
  const code = anchors.some((c) => c.level === 3 && /^(file|dir):/.test(c.anchor));
  if (code) return named ? 'full' : 'code';
  if (anchors.length) return 'container';
  return BY_PERSON.test(r.verified) ? 'person' : 'none';
}

function addNeeds(g, m) {
  for (const f of features(m.root)) g.node(f.id, 'feature', f.title, REGISTER, f);
  for (const n of m.needs.values()) {
    g.node(n.id, 'need', n.text, n.file, { line: n.line, feature: n.feature });
    g.link(n.id, 'zoom_out', n.feature);
  }
}

function addNorms(g, { norms, clauses, harms, risks }) {
  for (const x of harms.values()) g.node(x.id, 'harm', x.title, x.file, { line: x.line });
  for (const x of risks.values()) g.node(x.id, 'risk', x.title, x.file, { line: x.line });
  for (const n of norms.values()) {
    const { line, applies, state, level, reason } = n;
    g.node(n.id, 'norm', n.title, n.file, { line, applies, state, level, reasons: [reason] });
  }
  for (const c of clauses.values()) {
    const { line, state, said, cover, deadline } = c,
      reasons = [norms.get(c.norm).reason];
    g.node(c.id, 'clause', c.title, c.file, { line, state, said, cover, deadline, reasons });
    g.link(c.id, 'zoom_out', c.norm);
  }
}

function addRecords(g, m, { records }) {
  for (const { id, title, file, line, decisions, rows } of records.values()) {
    g.node(id, 'decision', title, file, { line, decisions });
    for (const x of rows) g.link(x, 'touched_by', id);
  }
  for (const n of m.needs.values()) g.link(n.id, 'decided_in', records.get(n.file).id);
}

/** What a requirement comes from, beside its needs. */
function addOrigin(g, { origins }, id) {
  const { sources, reasons } = origins.get(id);
  g.nodes.get(id).reasons = reasons;
  for (const x of sources) {
    if (x.kind === 'decision') g.link(id, 'decided_in', x.id);
    else if (!['rule', 'threat'].includes(x.kind)) g.link(id, 'derives_from', x.id);
  }
}

function addItems(g, m, rows) {
  for (const r of rows) {
    const { line, feature, area } = r;
    g.node(r.id, r.kind, r.text, r.file, {
      line,
      feature,
      area,
      class: r.class,
      verified: plain(r.verified),
    });
    if (feature) g.link(r.id, 'zoom_out', feature);
    for (const x of idsIn(r.derived ?? '').filter((y) => RE.need.test(y)))
      g.link(r.id, 'derives_from', x);
    const named = idsIn(r.alloc).filter((x) => m.components.has(x));
    const parents = named.map((x) => m.components.get(x).container).filter(Boolean);
    for (const x of uniq([...named, ...parents])) g.link(r.id, 'allocated_to', x);
    for (const x of idsIn(r.verified).filter((y) => RE.seq.test(y))) g.link(x, 'realises', r.id);
  }
}

function addCode(g, root, path) {
  const dir = existsSync(join(root, path)) && statSync(join(root, path)).isDirectory();
  g.node(`code:${path}`, 'code', path, path, dir ? { dir } : {});
}

function addComponents(g, m, system) {
  for (const c of m.components.values()) {
    g.node(c.id, `component.c${c.level}`, c.duty, c.file, { line: c.line, anchor: c.anchor });
    const parent = c.level === 2 ? system : c.container;
    if (parent && parent !== c.id) g.link(c.id, 'zoom_out', parent);
    const path = c.anchor.match(/^(?:file|dir):(.+)$/)?.[1];
    if (!path) continue;
    addCode(g, m.root, path);
    g.link(`code:${path}`, 'implements', c.id);
  }
  const covered = [...m.components.values()]
    .filter((c) => c.anchor.startsWith('dir:'))
    .map((c) => `${c.anchor.slice(4).replace(/\/$/, '')}/`);
  for (const p of walk(m.root, 'src'))
    if (!covered.some((d) => p.startsWith(d))) addCode(g, m.root, p);
}

function addDrawing(g, d) {
  const { id, kind, title, file, line, messages, states, transitions } = d;
  g.node(id, kind, title, file, { line, messages, states, transitions });
  for (const x of [...(d.participants ?? []), ...(d.zoomsInOn ?? [])]) {
    g.link(x, 'refined_by', id);
    g.link(id, 'zoom_out', x);
  }
  if (d.parent) {
    g.link(d.parent, 'refined_by', id);
    g.link(id, 'zoom_out', d.parent);
  }
  if (id === 'DG-2') g.link(id, 'zoom_out', 'DG-1');
  for (const t of d.tables ?? []) {
    g.node(`table:${t}`, 'table', t, file, {});
    g.link(`table:${t}`, 'zoom_out', id);
  }
  for (const s of d.steps ?? []) {
    g.node(`${id}/${s.name}`, 'activity_step', s.title, file, { step: s.name });
    g.link(`${id}/${s.name}`, 'zoom_out', id);
  }
  const feature = id.match(/^(F\d{3}[a-z]?)-S\d+$/)?.[1];
  for (const x of [...realisesIds(d.realises ?? ''), feature].filter(Boolean))
    g.link(id, 'realises', x);
  for (const x of idsIn(d.verified ?? '').filter((y) => RE.req.test(y))) g.link(id, 'realises', x);
}

/** A machine describes its table; a sequence moves it with a message "<table> <column> <state>". */
function addMoves(g, drawings) {
  const messages = drawings.flatMap((d) =>
    (d.messages ?? []).map((x) => ({ id: d.id, call: x.call })),
  );
  const machines = drawings.filter((d) => d.columns);
  for (const { id, columns, states } of machines)
    for (const { table, column } of columns) {
      g.link(id, 'describes', `table:${table}`);
      const moves = new RegExp(`\\b${table}\\s+${column ?? 'status'}\\s+(${states.join('|')})\\b`);
      const by = states.length ? messages.filter((x) => moves.test(x.call)) : [];
      by.forEach((x) => g.link(x.id, 'moves', id));
    }
}

function addChecks(g, m) {
  for (const l of m.labels.filter((x) => x.ids.length)) {
    g.node(`check:${l.file}`, 'check', l.file, l.file);
    for (const id of l.ids) g.link(`check:${l.file}`, 'verifies', id);
  }
}

/** A short address per node, for the part of the link after "#". */
function addSlugs(nodes) {
  const seen = new Set();
  for (const n of nodes) {
    const base = `n-${n.id.replace(/[^A-Za-z0-9]+/g, '-')}`;
    let slug = base;
    for (let i = 2; seen.has(slug); i++) slug = `${base}-${i}`;
    seen.add(slug);
    n.slug = slug;
  }
}

/** Notes for the reader: what a drawing leaves unsaid, so that the map cannot place it. */
function gaps(m, drawings) {
  const out = [];
  for (const d of drawings) {
    const { id, file, line } = d,
      known = (x) => m.components.has(x);
    if (d.kind === 'diagram' && !['DG-1', 'DG-8'].includes(id) && !d.zoomsInOn?.length) {
      out.push(`${file}:1 ${id} has no line "Zooms in on:", so nothing opens it`);
    }
    const loose = [...(d.participants ?? []), ...(d.zoomsInOn ?? [])].filter((x) => !known(x));
    loose.forEach((x) =>
      out.push(`${file}:${line} ${id} names ${x}, which is not in the catalogue`),
    );
  }
  return out;
}

/** The whole map of the project that the trace model m was read from. */
export function traceMap(m) {
  const g = graph(),
    { drawings, flow, notes } = loadDrawings(m),
    sources = loadSources(m),
    rows = items(m);
  const system = drawings.find((d) => d.id === 'DG-2')?.zoomsInOn[0];
  addNeeds(g, m);
  addNorms(g, sources);
  addRecords(g, m, sources);
  addItems(g, m, rows);
  for (const r of rows) addOrigin(g, sources, r.id);
  addComponents(g, m, system);
  for (const d of drawings) addDrawing(g, d);
  addMoves(g, drawings);
  addChecks(g, m);
  const views = [];
  for (const d of drawings) {
    const mine = d.views.map((v, i) => ({ id: `${d.id}~${i}`, file: d.file, ...v }));
    g.nodes.get(d.id).views = mine.map((v) => v.id);
    views.push(...mine);
  }
  const links = g.links(),
    named = new Set(links.filter((l) => l.type === 'realises').map((l) => l.to));
  for (const r of rows) {
    const comps = idsIn(r.alloc).filter((x) => m.components.has(x));
    g.nodes.get(r.id).chain = reach(m, r, comps, named.has(r.id));
  }
  const nodes = [...g.nodes.values()];
  addSlugs(nodes);
  return { format: 3, nodes, links, views, flow, notes: [...notes, ...sources.notes, ...gaps(m, drawings)] };
}
