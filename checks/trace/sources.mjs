// Where requirements come from (vv-method s. 12), read as data for the trace map and the gates: the norms and their
// clauses, the decision records, and the reason of each requirement. It calls nothing outside and changes no file.
//
//   docs/requirements/norms.md          section 3: one row per norm, NORM-<X>
//   docs/requirements/norms/NORM-X.md   the clause map: a clause's ID is the norm's ID and its cell "Clause"
//   docs/decisions/*.md                 one record per file, with its numbered decisions
//   must-never-happen.md, risk-register.md   harms MN-<X><n> and risks RSK-<n>
//
// A requirement names its sources in one cell: "Derived from" in a specification, "Was" in nfr.md. The reason is read
// from them and is never typed, so that it cannot disagree with them. A cell without a known source gives no reason,
// and neither does a norm before the owner has said "Yes" to it in the register.
import { existsSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { RE, col, idsIn, tables } from './model.mjs';

const REGISTER = 'docs/requirements/norms.md';
export const NORM = /^NORM-[A-Z][A-Z0-9]*$/;
const HARMS = 'docs/verification/must-never-happen.md';
const RISKS = 'docs/risk/risk-register.md';
/** A rule of the loop, as nfr.md names it: "rules s. 13", "P1", or a file with or without its section. */
export const RULE = /\b[\w-]+(?:\.md)? s\. \d+|\bP\d+\b|[\w./-]+\.md\b/;
export const REASONS = ['business', 'legal', 'normative', 'quality'];
/** The reason behind each kind of source. A norm that applies, and its clauses, have the reason of the norm's kind. */
const REASON_OF = {
  need: 'business',
  decision: 'business',
  harm: 'quality',
  risk: 'quality',
  threat: 'quality',
  rule: 'quality',
};
export const CLAUSE_STATES = ['Covered', 'Gap', 'Not applicable'];

const plain = (s) =>
  String(s ?? '')
    .replace(/[`*]/g, '')
    .trim();
const read = (root, file) => (existsSync(join(root, file)) ? readFileSync(join(root, file), 'utf8') : '');

/** A row as an object: the cell under each of the named headers, '' where the table has no such column. */
function pick(table, { cells, line }, names) {
  const out = Object.entries(names).map(([key, header]) => [key, plain(cells[col(table, header)])]);
  return { ...Object.fromEntries(out), line };
}

/** Yes, no or open: what the owner's cell "Applies" says. After Yes or No comes a mark or a day: "No decision yet" is open. */
const applies = (cell) => /^(yes|no)(?=$|\s*[:;,.(]|\s+\d{4}-)/i.exec(cell)?.[1].toLowerCase() ?? 'open';

function readNorms(root) {
  const out = new Map();
  const names = {
    id: 'ID',
    title: 'Norm, version',
    kind: 'Kind',
    state: 'Applies',
    level: 'Level or scope',
    again: 'Re-assess when',
    last: 'Last review',
    next: 'Next review',
    asks: 'Qualities',
  };
  for (const t of tables(read(root, REGISTER)).filter((x) => col(x, 'Applies') >= 0)) {
    const why = t.headers.find((h) => /^why\b/i.test(h)) ?? 'Why'; // "Why (Claude's reading, to confirm)"
    for (const row of t.rows) {
      const norm = pick(t, row, { ...names, why });
      if (!NORM.test(norm.id)) continue;
      const reason = /law|terms/i.test(norm.kind) ? 'legal' : 'normative';
      const qualities = [...new Set(norm.asks.match(/\bQM-\d+\b/g) ?? [])];
      out.set(norm.id, { ...norm, file: REGISTER, applies: applies(norm.state), reason, qualities });
    }
  }
  return out;
}

/** The harms or the risks: {id, title, file, line}. */
function readDangers(root, file, pattern, header) {
  const out = new Map();
  for (const t of tables(read(root, file)).filter((x) => col(x, header) >= 0))
    for (const row of t.rows) {
      const danger = pick(t, row, { id: 'ID', title: header });
      if (pattern.test(danger.id)) out.set(danger.id, { ...danger, file });
    }
  return out;
}

/** The clause map of a norm. Its state is the first word or words of the cell; the rest is the reason. "Covered" stands
 *  alone: "Covered partly" is none of the states. */
function readClauses(root, norm, notes) {
  const file = `docs/requirements/norms/${norm.id}.md`;
  const out = [];
  const names = {
    clause: 'Clause',
    title: 'What it asks of this app',
    cover: 'Existing cover',
    said: 'State',
    deadline: 'Deadline',
  };
  for (const t of tables(read(root, file)).filter((x) => col(x, 'Clause') >= 0))
    for (const row of t.rows) {
      const c = pick(t, row, names);
      const state = CLAUSE_STATES.find((s) => (s === 'Covered' ? /^covered\.?$/i.test(c.said) : c.said.toLowerCase().startsWith(s.toLowerCase())));
      if (!state) notes.push(`${file}:${c.line} ${c.clause} has the state "${c.said}"`);
      out.push({ ...c, id: `${norm.id} ${c.clause}`, norm: norm.id, state: state ?? '', file });
    }
  if (!out.length && norm.applies === 'yes')
    notes.push(`${REGISTER}:${norm.line} ${norm.id} applies and has no clause map ${file}`);
  return out;
}

/** The numbered decisions of a record: the first sentence or bold part of each. */
function readRecord(root, file) {
  const lines = read(root, file).split('\n');
  const heading = /^#{1,6}\s+(.*)$/;
  const decisions = [],
    touched = [];
  let section = '';
  lines.forEach((l, i) => {
    section = l.match(heading)?.[1] ?? section;
    if (/norms and risks/i.test(section)) touched.push(l);
    const [, n, text] = l.match(/^(\d+)\.\s+(.*)$/) ?? [];
    if (n && /decisions/i.test(section) && !/beyond/i.test(section))
      decisions.push({ n: Number(n), text: plain(text), line: i + 1 });
  });
  const title = plain(lines.find((l) => /^#\s/.test(l))?.slice(2)) || basename(file, '.md');
  const rows = idsIn(touched.join('\n')).filter((x) => RE.nf.test(x) || RE.req.test(x));
  return { id: `decision:${basename(file, '.md')}`, file, line: 1, title, decisions, rows };
}

/** The record a specification names in its line "Decision record:", else the record of the feature's needs. */
function recordOf(m, requirement) {
  const named = read(m.root, requirement.file).match(/Decision record:[^\n]*?\/([\w-]+)\.md\)/)?.[1];
  const file = `docs/decisions/${named}.md`;
  if (m.decisions.has(file)) return file;
  return [...m.needs.values()].find((n) => n.feature === requirement.feature)?.file;
}

/** What is left, between commas, of the text after a norm's ID when its clauses and the other sources that the
 *  project knows are taken out: clauses that the map does not have. */
function strangers(rest, found, known) {
  const isKnown = (word) => known.has(word) || /^(?:MN-[A-Z]|RSK-)\d+$/.test(word);
  return found
    .reduce((text, re) => text.replaceAll(new RegExp(re, 'g'), ''), rest)
    .replace(/\b(?:rules s\.|decision) \d+\b/gi, '')
    .replace(/(?:[\w.-]+\/)*([\w-]+)(?:\.md\b)?/g, (all, word) => (isKnown(word) ? '' : all))
    .replace(/\band\b/g, ',')
    .split(',')
    .map((x) => x.trim())
    .filter((x) => /\w/.test(x));
}

/** The norms and clauses that a cell names: "NORM-GDPR Art. 30; NORM-ASVS 5.1.1". Without a clause: the norm.
 *  Where the norm has a clause map, a clause that is not in it is unknown. */
export function normsIn(cell, { norms, clauses, known }) {
  const out = [],
    unknown = [];
  for (const [text, id] of plain(cell).matchAll(/(NORM-[A-Z][A-Z0-9]*)(?:(?!NORM-)[^;])*/g)) {
    const rest = text.slice(id.length);
    const named = (c) => {
      const words = c.clause.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp(`(?<![\\w.])${words}(?!\\.?\\w|\\()`);
    };
    const map = [...clauses.values()].filter((c) => c.norm === id);
    const found = map.filter((c) => named(c).test(rest)).sort((a, b) => b.clause.length - a.clause.length);
    if (found.length) out.push(...found.map((c) => c.id));
    else (norms.has(id) ? out : unknown).push(id);
    if (map.length) unknown.push(...strangers(rest, found.map(named), known).map((x) => `${id} ${x}`));
  }
  return { named: [...new Set(out)], unknown: [...new Set(unknown)] };
}

/** The decision records a row names: by their file name, or "decision <n>" for the record of its feature. */
function decisionsIn(m, base, row, cell) {
  const byName = [...base.records.values()].filter((r) => cell.includes(r.id.replace('decision:', '')));
  const numbers = [...cell.matchAll(/\bdecision (\d+)\b/gi)].map((x) => Number(x[1]));
  const own = row.derived !== undefined && numbers.length ? base.records.get(recordOf(m, row)) : null;
  const records = byName.length ? byName : [own].filter(Boolean);
  const vague = numbers.length > 0 && !records.length ? ['a decision without its record'] : [];
  const lineOf = (r) => r.decisions.find((d) => numbers.includes(d.n))?.line ?? r.line;
  return { records: records.map((r) => ({ ...r, line: lineOf(r) })), vague };
}

/** The reason a source gives; none for a norm that the owner has not said "Yes" to. */
function reasonOf({ norms, clauses }, { kind, id }) {
  const norm = norms.get(clauses.get(id)?.norm ?? id);
  return REASON_OF[kind] ?? (norm.applies === 'yes' ? norm.reason : undefined);
}

/** Where one requirement comes from: {sources, unknown, reasons}. A source is {kind, id, file, line, named}. It is
 *  not named where only the clause map lists the row, under "Existing cover". No reason means: to settle. */
function originOf(m, base, row) {
  const cell = plain(row.derived ?? row.was);
  const { named, unknown } = normsIn(cell, base);
  const covers = [...base.clauses.values()].filter((c) => idsIn(c.cover).includes(row.id));
  const { records, vague } = decisionsIn(m, base, row, cell);
  const ids = (re) => [...new Set(cell.match(re) ?? [])];
  const dangers = [
    ...ids(/\bMN-[A-Z]\d+\b/g).map((id) => ['harm', id, base.harms.get(id)]),
    ...ids(/\bRSK-\d+\b/g).map((id) => ['risk', id, base.risks.get(id)]),
  ];
  const needs = row.derived === undefined ? [] : idsIn(cell).filter((x) => m.needs.has(x));
  const norms = [...new Set([...named, ...covers.map((c) => c.id)])];
  const found = [
    ...needs.map((id) => ['need', id, m.needs.get(id)]),
    ...records.map((r) => ['decision', r.id, r]),
    ...norms.map((id) => [base.clauses.has(id) ? 'clause' : 'norm', id, base.clauses.get(id) ?? base.norms.get(id)]),
    ...dangers.filter(([, , at]) => at),
  ];
  if (m.threats.has(row.id)) found.push(['threat', row.id, row]);
  if (!found.length && row.was !== undefined && RULE.test(cell)) found.push(['rule', cell, row]);
  const sources = found.map(([kind, id, { file, line }]) => ({
    kind,
    id,
    file,
    line,
    named: kind !== 'clause' || named.includes(id),
  }));
  const reasons = new Set(sources.map((x) => reasonOf(base, x)));
  return {
    sources,
    unknown: [...unknown, ...vague, ...dangers.filter(([, , at]) => !at).map(([, id]) => id)],
    reasons: REASONS.filter((x) => reasons.has(x)),
  };
}

/** Everything the trace model m does not hold: {norms, clauses, records, harms, risks, origins, notes}. */
export function loadSources(m) {
  const notes = [],
    norms = readNorms(m.root);
  const clauses = new Map(
    [...norms.values()].flatMap((n) => readClauses(m.root, n, notes)).map((c) => [c.id, c]),
  );
  const records = new Map([...m.decisions.keys()].map((file) => [file, readRecord(m.root, file)]));
  const rows = [...m.requirements.values(), ...m.nfrs.values(), ...m.threats.values()];
  const harms = readDangers(m.root, HARMS, /^MN-[A-Z]\d+$/, 'Must never happen');
  const risks = readDangers(m.root, RISKS, /^RSK-\d+$/, 'Risk: cause, event, effect');
  const names = [...records.values()].map((r) => r.id.replace('decision:', ''));
  const known = new Set([...m.needs.keys(), ...rows.map((r) => r.id), ...names]);
  const base = { norms, clauses, records, harms, risks, known };
  const origins = new Map(rows.map((r) => [r.id, originOf(m, base, r)]));
  for (const r of rows)
    for (const x of origins.get(r.id).unknown)
      notes.push(`${r.file}:${r.line} ${r.id} names ${x}, which no document defines`);
  for (const c of clauses.values())
    for (const x of idsIn(c.cover).filter((y) => (RE.nf.test(y) || RE.req.test(y)) && !origins.has(y)))
      notes.push(`${c.file}:${c.line} ${c.id} is covered by ${x}, which no document defines`);
  return { ...base, origins, notes };
}
