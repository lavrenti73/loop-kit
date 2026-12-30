// The drawings of a project, read as data for the trace map (vv-method s. 12): every Mermaid block
// under docs/architecture/, and the sequence diagrams of the specifications. It names no platform,
// calls nothing outside and changes no file.
//
//   DG-7-*.md   one sequence per heading "DG-7-<flow>-<n>"
//   DG-8-*.md   one state machine per section with a line "ID: DG-8-<name>"
//   DG-9-*.md   one activity per file; a box "<step>: ..." is a step
//   others      one drawing per file; "DG-<n>-<name>.md" gives the ID DG-<n>, dfd.md gives DG-5
//
// Two lines of a file or section are links: "Realises:" (requirements, NF rows, features) and
// "Zooms in on:" (the component that the drawing opens).
import { readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { RE, diagrams, idsIn, tables, walk } from './model.mjs';

const DOCS = 'docs/architecture';
const SEQUENCE_ID = /DG-7-[a-z0-9]+(?:-[a-z0-9]+)*-\d+/;
const HEADING = /^(#{1,6})\s+(.*)$/;

const plain = (s) => s.replace(/[`*]/g, '').trim();

/** Every Mermaid block: {source, line of its first line, title: the heading above it}. */
export function blocks(text) {
  const out = [];
  let title = '',
    open = null;
  text.split('\n').forEach((l, i) => {
    if (open && /^```/.test(l)) {
      out.push({ ...open, source: open.source.join('\n') });
      open = null;
    } else if (open) open.source.push(l);
    else if (/^```mermaid/.test(l)) open = { title, line: i + 2, source: [] };
    else title = plain(l.match(HEADING)?.[2] ?? title);
  });
  return out;
}

/** The value of a line "<name>: ..." between line `from` (0-based) and the next heading or block. */
export function lineValue(text, name, from = 0) {
  const lines = text.split('\n').slice(from);
  const end = lines.findIndex((l, i) => (from > 0 || i > 0) && /^(#{1,6}\s|```)/.test(l));
  const head = end < 0 ? lines : lines.slice(0, end);
  const found = head.find((l) => l.startsWith(`${name}:`));
  return found ? found.slice(name.length + 1).trim() : '';
}

/** What a "Realises:" value names: requirement and NF IDs, and features that stand alone. */
export function realisesIds(value) {
  const items = idsIn(value).filter((x) => RE.req.test(x) || RE.nf.test(x));
  const features = [...value.matchAll(/\bF\d{3}[a-z]?\b(?!-)/g)].map((x) => x[0]);
  return [...new Set([...items, ...features])];
}

/** The part of a file's "Realises:" line for one machine: "F002 (order); F003 (payment)". */
function partFor(value, name) {
  const parts = value.split(';').filter((p) => /\(/.test(p));
  if (!parts.length) return value;
  const words = (p) => (p.match(/\(([^)]*)\)/)?.[1] ?? '').split(/[\s,]+/);
  return parts.filter((p) => words(p).includes(name)).join(', ');
}

/** A Mermaid stateDiagram: its states and its transitions, in order. */
export function stateDiagram(source) {
  const transitions = [],
    states = new Set();
  for (const l of source.split('\n')) {
    const t = l.trim().match(/^(\[\*\]|\w+)\s*-->\s*(\[\*\]|\w+)(?:\s*:\s*(.*))?$/);
    if (!t) continue;
    for (const s of [t[1], t[2]].filter((x) => x !== '[*]')) states.add(s);
    transitions.push({ from: t[1], to: t[2], label: t[3] ?? '' });
  }
  return { states: [...states], transitions };
}

/** The tables of an erDiagram, from their boxes and from their relationships. */
export function entities(source) {
  const out = new Set();
  for (const l of source.split('\n')) {
    const box = l.match(/^\s*(\w+)\s*(?:\[[^\]]*\]\s*)?\{\s*$/);
    const rel = l.match(/^\s*(\w+)\s+[|}o][|o](?:--|\.\.)[|o][|{o]\s+(\w+)\s*:/);
    for (const name of [box?.[1], rel?.[1], rel?.[2]].filter(Boolean)) out.add(name);
  }
  return [...out];
}

/** A label between bars, a box with a quoted label, a box with a bare one, or other quoted text.
 *  Reading all four in order keeps the label of an arrow apart from the label of a box. */
const LABELS =
  /\|[^|\n]*\||\w[[({]+[/\\]?"(?<quoted>[^"]*)"|\w[[({]+(?<bare>[^"\])}\n]+)|"[^"]*"/g;

/** The steps of an activity: boxes whose label starts with "<step>:". */
export function steps(source) {
  const out = new Map(),
    boxes = source.replace(/^\s*subgraph\b.*$/gm, '');
  for (const { groups } of boxes.matchAll(LABELS)) {
    const label = groups.quoted ?? groups.bare ?? '';
    const [, name, title] = label.match(/^\s*([a-z][\w-]*):\s+([\s\S]+)$/) ?? [];
    if (name && !out.has(name)) out.set(name, title.replace(/<br\s*\/?>/g, ' ').trim());
  }
  return [...out].map(([name, title]) => ({ name, title }));
}

const viewsOf = (found) => found.map(({ title, line, source }) => ({ title, line, source }));

/** The sequence diagrams of one file, each with its picture and its links. */
function sequences(text, file, found, notes, idRe) {
  const out = [],
    lines = text.split('\n');
  for (const d of diagrams(text, file, idRe)) {
    const next = lines.findIndex((l, i) => i >= d.line && HEADING.test(l));
    const view = found.find((b) => b.line > d.line && (next < 0 || b.line <= next));
    if (!view && /^See \[/m.test(lines.slice(d.line, d.line + 4).join('\n'))) continue;
    if (!view) {
      notes.push(`${file}:${d.line} ${d.id} has no diagram`);
      continue;
    }
    const title = plain(lines[d.line - 1].replace(HEADING, '$2')).slice(d.id.length);
    const messages = d.messages.map(({ from, to, text: call, line, answer }) => ({
      from,
      to,
      call,
      line,
      answer,
    }));
    out.push({
      id: d.id,
      kind: 'sequence',
      title: title.replace(/^[:\s]+/, '') || d.id,
      file,
      line: d.line,
      participants: [...new Set(d.participants.values())],
      messages,
      realises: lineValue(text, 'Realises', d.line) || lineValue(text, 'Realises'),
      verified: d.verified,
      views: viewsOf([view]),
    });
  }
  return out;
}

/** The state machines of one DG-8 file: a section with "ID: DG-8-<name>" and a diagram. */
function machines(text, file, found, notes) {
  const out = [],
    lines = text.split('\n');
  for (const b of found) {
    const at = lines.slice(0, b.line - 1).findLastIndex((l) => HEADING.test(l));
    const section = lines.slice(at, b.line).join('\n');
    const id = section.match(/^ID:\s*(DG-8-[a-z0-9-]+)\s*$/m)?.[1];
    if (!id) {
      notes.push(`${file}:${b.line} a state machine has no line "ID: DG-8-<name>"`);
      continue;
    }
    const heading = lines[at] ?? '';
    const columns = [...heading.matchAll(/`(\w+)(?:\.(\w+))?`/g)];
    out.push({
      id,
      kind: 'state_machine',
      title: b.title.replace(/^\d+\.\s*/, ''),
      file,
      line: at + 1,
      columns: columns.map((x) => ({ table: x[1], column: x[2] ?? null })),
      ...stateDiagram(b.source),
      parent: 'DG-8',
      views: viewsOf([b]),
      realises:
        lineValue(text, 'Realises', at + 1) ||
        partFor(lineValue(text, 'Realises'), id.replace('DG-8-', '')),
    });
  }
  return out;
}

/** A drawing that is one element: everything that is not a sequence or a state machine. */
function whole(text, file, id, found) {
  const all = found.map((b) => b.source).join('\n');
  const er = found.filter((b) => /^\s*erDiagram/.test(b.source));
  const activity = /^DG-9-/.test(id);
  return {
    id,
    kind: 'diagram',
    file,
    line: 1,
    title: plain(text.match(/^#\s+(.*)$/m)?.[1] ?? id).replace(/^DG-\d+:\s*/, ''),
    tables: er.flatMap((b) => entities(b.source)),
    steps: activity ? steps(all) : [],
    realises: lineValue(text, 'Realises'),
    views: viewsOf(found),
  };
}

const idOf = (file) => {
  const name = basename(file, '.md');
  if (name === 'dfd') return 'DG-5';
  if (/^DG-9-/.test(name)) return name;
  return name.match(/^DG-\d+/)?.[0] ?? `drawing:${name}`;
};

function readFile(root, file, notes) {
  const text = readFileSync(join(root, file), 'utf8');
  const found = blocks(text),
    id = idOf(file);
  if (!found.length) return [];
  const zoomsInOn = idsIn(lineValue(text, 'Zooms in on')).filter((x) => RE.comp.test(x));
  if (id === 'DG-7') return sequences(text, file, found, notes, SEQUENCE_ID);
  if (id !== 'DG-8') return [{ ...whole(text, file, id, found), zoomsInOn }];
  const inside = machines(text, file, found, notes);
  const owned = new Set(inside.flatMap((x) => x.views.map((v) => v.line)));
  const rest = found.filter((b) => !owned.has(b.line));
  return [{ ...whole(text, file, id, rest), realises: '', zoomsInOn }, ...inside];
}

/** The table "element | Catalogue ID" of the data-flow diagram: {E1: "C1.Owner", ...}. */
function flowElements(root, files) {
  const out = {},
    file = files.find((f) => basename(f) === 'dfd.md');
  if (!file) return out;
  const all = tables(readFileSync(join(root, file), 'utf8'));
  const rows = all.filter((t) => t.headers[1] === 'Catalogue ID').flatMap((t) => t.rows);
  for (const { cells } of rows) {
    const component = idsIn(cells[1]).find((x) => RE.comp.test(x));
    const names = cells[0].match(/\b(?:E|P|DS)\d+\b/g) ?? [];
    if (component) for (const x of names) out[x] = component;
  }
  return out;
}

/** An ID that is already taken falls back to the file's name, so that no drawing is lost. */
function unique(drawings, notes) {
  const seen = new Set(),
    out = [];
  for (const d of drawings) {
    const id = seen.has(d.id) ? `drawing:${d.file}#${d.line}` : d.id;
    if (id !== d.id && d.id !== 'DG-8')
      notes.push(`${d.file}:${d.line} the ID ${d.id} is already taken`);
    if (id !== d.id && !d.views.length) continue;
    seen.add(id);
    out.push({ ...d, id });
  }
  return out;
}

/** {drawings, flow, notes}: every drawing of the project, and what could not be read. */
export function loadDrawings(m) {
  const notes = [],
    files = walk(m.root, DOCS).filter((f) => f.endsWith('.md'));
  const drawings = files.flatMap((f) => readFile(m.root, f, notes));
  for (const { file } of m.specs) {
    const text = readFileSync(join(m.root, file), 'utf8');
    drawings.push(...sequences(text, file, blocks(text), notes));
  }
  return { drawings: unique(drawings, notes), flow: flowElements(m.root, files), notes };
}
