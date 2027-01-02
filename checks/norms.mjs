// The laws and norms of the app (docs/requirements/norms.md s. 3, and a clause map per norm), as the page for a person
// needs them: does each apply, what covers its clauses, what is missing, which qualities ask for it. `formErrors` says
// what would make the page wrong or leave a norm out (these fail `npm run check` and `npm run trace`). `notes` fails
// nothing. Nobody but the owner decides whether a norm applies. NF-OPS46.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { CONFIG } from './config.mjs';
import { isDate } from './phase-gates.mjs';
import { coverFault, coverIds, readMap } from './quality-map.mjs';
import { allQuestions } from './questions.mjs';
import { col, tables } from './trace/model.mjs';
import { NORM, RULE } from './trace/sources.mjs';

export const FILE = 'docs/requirements/norms.md', MAPS = 'docs/requirements/norms';
/** The columns of the register, besides "Why", whose header may say more; and those of a clause map. */
const COLUMNS = ['ID', 'Norm, version', 'Kind', 'Applies', 'Level or scope', 'Re-assess when', 'Last review', 'Next review', 'Qualities'];
const MAP_COLUMNS = ['Clause', 'What it asks of this app', 'Existing cover', 'State', 'Deadline'];
/** The states of a norm, in the order in which a person needs them. */
export const STATES = ['Not decided yet', 'Applies, with gaps', 'Applies, not worked out', 'Applies, no gap listed', 'Does not apply'];
const TODAY = () => new Date().toISOString().slice(0, 10);
const names = (list) => list.map((n) => n.id).join(', ');

function stateOf({ applies, clauses }) {
  if (applies !== 'yes') return STATES[applies === 'open' ? 0 : 4];
  if (clauses.some((c) => c.state === 'Gap')) return STATES[1];
  return STATES[clauses.length ? 3 : 2];
}

/** Every norm of the register with its clauses, the requirements that come from it and its qualities; and the raw rows. */
export function readNorms(root, owner = '', config = CONFIG) {
  const { sources, covers, ...map } = readMap(root, owner, config), lines = new Map(allQuestions(map).map((x) => [x.id, x]));
  const text = existsSync(join(root, FILE)) ? readFileSync(join(root, FILE), 'utf8') : '';
  const isNorm = (r) => /^[`*]*NORM-/.test(r.cells[0] ?? ''), lacks = (t, wanted) => wanted.filter((name) => col(t, name) < 0);
  const registers = tables(text).filter((t) => col(t, 'Applies') >= 0 || t.rows.some(isNorm));
  const files = existsSync(join(root, MAPS)) ? readdirSync(join(root, MAPS)).filter((f) => f.endsWith('.md') && f !== 'README.md') : [];
  const maps = files.map((file) => {
    const all = tables(readFileSync(join(root, MAPS, file), 'utf8')).filter((t) => col(t, 'Clause') >= 0 || col(t, 'State') >= 0);
    return { file, rows: all.reduce((n, t) => n + t.rows.length, 0), lacks: all.map((t) => ({ line: t.line, names: lacks(t, MAP_COLUMNS) })).filter((t) => t.names.length) };
  });
  const norms = [...sources.norms.values()].map((n) => {
    const clauses = [...sources.clauses.values()].filter((c) => c.norm === n.id), own = new Set([n.id, ...clauses.map((c) => c.id)]);
    const rows = [...sources.origins].filter(([, o]) => o.sources.some((s) => own.has(s.id))).map(([id]) => id);
    return { ...n, clauses, rows, state: stateOf({ ...n, clauses }), said: n.state, qualities: n.qualities.map((id) => ({ id, name: lines.get(id)?.quality, state: lines.get(id)?.state })) };
  });
  return {
    norms, covers, maps,
    lacks: registers.map((t) => ({ line: t.line, names: [...lacks(t, COLUMNS), ...(t.headers.some((h) => /^why\b/i.test(h)) ? [] : ['Why'])] })).filter((t) => t.names.length),
    ids: registers.flatMap((t) => t.rows.map((r) => ({ id: (r.cells[col(t, 'ID')] ?? '').replace(/[`*]/g, '').trim(), line: r.line }))),
  };
}

/** What would make the page wrong: one sentence each. An empty list is a pass. */
export function formErrors(q) {
  const out = [], say = (line, text, file = FILE) => out.push(`${file}:${line} ${text}`);
  if (!q.ids.length) say(1, 'there is no register with a column "Applies", or it has no row');
  for (const t of q.lacks) say(t.line, `the register has no column ${t.names.map((n) => `"${n}"`).join(', ')}`);
  q.ids.forEach(({ id, line }, i) => {
    if (!NORM.test(id)) say(line, `"${id}" is no ID of a norm (NORM- and capital letters or digits), so no page and no check would show this row`);
    else if (q.ids.findIndex((x) => x.id === id) < i) say(line, `${id} is given twice`);
  });
  for (const n of q.norms) {
    if (n.applies === 'open' && !/^to set\b/i.test(n.said)) say(n.line, `${n.id} has "${n.said}" under "Applies"; it says Yes, No or To set, and more only after a comma, a colon or a day`);
    if (n.applies !== 'open' && !/\p{L}{2,}\W+\p{L}{2,}/u.test(n.why)) say(n.line, `${n.id} says "${n.said}", and gives no reason under "Why"`);
    if (n.applies === 'yes' && !n.asks) say(n.line, `${n.id} applies, and names no quality; "None" says that it asks for none`);
    if (!/^none\b/i.test(n.asks) && n.asks.replace(/\bQM-\d+\b|\band\b|[\s,;.]/g, '')) say(n.line, `${n.id} has "${n.asks}" under "Qualities"; it holds the IDs of lines, each one written out, or None`);
    for (const x of n.qualities) if (!x.name) say(n.line, `${n.id} names ${x.id}, which is not in the map of qualities`);
    for (const c of n.clauses) {
      const tell = (text) => say(c.line, `${c.id} ${text}`, c.file);
      if (!c.state) tell(`has the state "${c.said}"; it is Covered and nothing more, or starts with Gap or Not applicable`);
      if (c.deadline && !isDate(c.deadline)) tell(`has "${c.deadline}" under "Deadline", which is no day (2027-04-01)`);
      if (c.state !== 'Covered') continue;
      if (!coverIds(c.cover).length && !RULE.test(c.cover)) tell('is covered, and names no requirement, rule or document that covers it');
      for (const id of coverIds(c.cover)) if (coverFault(q.covers, id)) tell(`names ${id}${coverFault(q.covers, id)}`);
    }
  }
  for (const m of q.maps) {
    const tell = (line, text) => say(line, text, `${MAPS}/${m.file}`);
    if (!q.norms.some((n) => `${n.id}.md` === m.file)) tell(1, `belongs to no norm of ${FILE}`);
    for (const t of m.lacks) tell(t.line, `the clause map has no column ${t.names.map((n) => `"${n}"`).join(', ')}`);
    if (!m.rows) tell(1, `holds no clause that can be read; its table has the columns ${MAP_COLUMNS.join(', ')}`);
  }
  return out;
}

/** True when a gap should be closed by now. */
export const isLate = (c, today = TODAY()) => c.state === 'Gap' && isDate(c.deadline) && c.deadline < today;

/** What a person or the weekly run may want to look at. It fails nothing. */
export function notes(q, today = TODAY()) {
  const out = [], open = q.norms.filter((n) => n.applies === 'open');
  if (open.length) out.push(`${open.length} of ${q.norms.length} laws and norms are not decided yet: ${names(open)}`);
  for (const n of q.norms.filter((x) => x.applies !== 'open')) {
    const tell = (text) => out.push(`${n.id} ${text}`);
    if (isDate(n.next) && n.next < today) tell(`was to be looked at again by ${n.next}`);
    if (!isDate(n.next)) tell('has no date under "Next review"');
    if (n.applies === 'no') continue;
    if (!n.level || /^candidate\b/i.test(n.level)) tell('applies, and nobody has chosen its level or scope');
    if (n.state === STATES[2]) tell(`applies, and no clause is worked out in ${MAPS}/${n.id}.md`);
    for (const c of n.clauses.filter((x) => x.state === 'Gap')) tell(`${c.clause} is a gap${isLate(c, today) ? `, late since ${c.deadline}` : c.deadline ? `, to close by ${c.deadline}` : ' without a deadline'}`);
  }
  return out;
}
