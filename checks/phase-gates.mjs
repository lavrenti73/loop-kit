// The phase gates (docs/verification/phase-gates.md): may the next phase of a feature start? `readGates` reads the
// criteria, the gate rows of the decision records and specifications, and the uncertainties that passed a gate.
// `formErrors` says where a gate is missing, or claims more than the documents show (these fail `npm run check` and
// `npm run trace`). `hints` and `counts` are for a reader and fail nothing. NF-OPS34.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { CONFIG } from './config.mjs';
import { col, loadModel, tables } from './trace/model.mjs';
import { isHead, plain } from './questions.mjs';

export const FILE = 'docs/verification/phase-gates.md';
const REGISTER = 'docs/requirements/feature-register.md', RISKS = 'docs/risk/risk-register.md', DEFAULTS = 'docs/decisions/provisional-register.md', NORMS = 'docs/requirements/norms.md';
export const CRITERIA_COLUMNS = ['ID', 'Criterion', 'It passes when', 'Checked by', 'As a risk'];
export const GATE_COLUMNS = ['Gate', 'Passed', 'Read by', 'Sent back', 'False alarms', 'Accepted as risk', 'Does not apply'];
export const OPEN_COLUMNS = ['Risk', 'Passed', 'What we do not know', 'The observation that settles it', 'Settle before', 'Answer'];
export const AIM = ['Size', 'Should change', 'By', 'Not worth it if', 'Without it', 'Cannot'];
/** The nine product quality characteristics of ISO/IEC 25010:2023. */
export const QUALITIES = ['Functional suitability', 'Performance efficiency', 'Compatibility', 'Interaction capability', 'Reliability', 'Security', 'Maintainability', 'Flexibility', 'Safety'];
const LETTERS = ['A', 'B', 'C'];
/** The points before which an uncertainty can be due, in order. "Build" is maturity M3, "Live" is M4. */
const DUE = ['Gate B', 'Gate C', 'Build', 'Live'];
const FEATURE = /^F\d{3}[a-z]?$/;
const OPEN_MARK = /\b(TBD|TBC|TODO|to be (?:decided|defined|determined|confirmed|clarified)|not (?:yet )?decided|still open)\b|\?\?/i;
const NO_LIMIT = /\b(eventually|in the end|at some point|sooner or later|in due course|after a while)\b/i;
const LIMIT = /\b\d+(?:[.,]\d+)?\s*(?:ms|milliseconds?|s|seconds?|min|minutes?|h|hours?|days?|weeks?|months?)\b/i;
const VAGUE = /\b(fast|quick(?:ly)?|slow|easy|easily|simple|simply|user[- ]friendly|intuitive|appropriate(?:ly)?|adequate(?:ly)?|sufficient(?:ly)?|reasonabl[ey]|robust|flexible|efficient(?:ly)?|seamless(?:ly)?|as possible|if possible|if necessary|where needed|usually|normally|often|several|various|some|many|etc|and\/or)\b/i;

const filled = (s) => Boolean(s) && !/^<.*>$/.test(s) && /[\p{L}\d]/u.test(s);
const isDate = (s) => /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s);

/** The parts of a cell such as "B3: RSK-21; B5: RSK-22": [[id, text]]. "none" gives an empty list. */
const parts = (cell) => (/^none\.?$/i.test(cell) ? [] : cell.split(/\s*;\s*/).map((x) => { const [id, ...rest] = x.split(':'); return [id.trim(), rest.join(':').trim()]; }));
const ids = (cell) => (/^none\.?$/i.test(cell) ? [] : cell.split(/\s*[,;]\s*/));

/** The "Name: text" lines under the heading "Aim", and the table under "Qualities", of one record. */
function sectionsOf(text) {
  const lines = text.split('\n'), start = lines.findIndex((l) => /^#{2,}\s+Aim\s*$/.test(l));
  const rest = start < 0 ? [] : lines.slice(start + 1), end = rest.findIndex((l) => /^#{1,6}\s/.test(l));
  const aim = new Map();
  for (const l of end < 0 ? rest : rest.slice(0, end)) {
    const m = plain(l).match(/^(?:-\s+)?([^:]+):\s*(.*)$/);
    if (m && AIM.includes(m[1])) aim.set(m[1], m[2].trim());
  }
  const table = tables(text).find((t) => /^Qualities$/i.test(t.heading));
  return { aim, qualities: table && new Map(table.rows.map((r) => [plain(r.cells[0]).toLowerCase(), plain(r.cells[1] ?? '')])) };
}

/** Everything the checks need, as plain data. */
export function readGates(root, owner = CONFIG.app?.owner ?? '') {
  const read = (path) => (existsSync(join(root, path)) ? readFileSync(join(root, path), 'utf8') : '');
  const list = (dir) => (existsSync(join(root, dir)) ? readdirSync(join(root, dir)).filter((f) => f.endsWith('.md')).sort().map((f) => `${dir}/${f}`) : []);
  const rowsOf = (path, columns) => tables(read(path)).filter((t) => isHead(t, columns)).flatMap((t) => t.rows.map((r) => ({ cells: r.cells.map(plain), file: path, line: r.line })));
  const method = read(FILE), model = loadModel(root), docs = new Map(), rows = [], unread = [];
  for (const file of [...list('docs/decisions'), ...list('docs/specs')]) {
    const text = read(file);
    docs.set(file, sectionsOf(text));
    for (const t of tables(text)) if (/^Gates$/i.test(t.heading) && !isHead(t, GATE_COLUMNS)) unread.push({ file, line: t.line });
    for (const { cells, line } of rowsOf(file, GATE_COLUMNS)) {
      const [name, date, reader, back, alarms, accepted, not] = cells, [feature, gate] = name.split(/\s+/);
      rows.push({ name, feature, gate, date, reader, back, alarms, accepted, not, file, line, cells: cells.length });
    }
  }
  const register = tables(read(REGISTER)).find((t) => col(t, 'F') === 0 && col(t, 'Maturity') > 0);
  const stage = (r) => Number(plain(r.cells[col(register, 'Maturity')] ?? '').match(/^M(\d)/)?.[1] ?? 0);
  const dropped = (r) => /^Dropped\b/.test(plain(r.cells[col(register, 'Priority')] ?? '')) || /^Dropped\b/.test(plain(r.cells[col(register, 'Maturity')] ?? ''));
  const risks = tables(read(RISKS)).filter((t) => col(t, 'AP') > 0).flatMap((t) => t.rows.map(({ cells }) => {
    const at = (n) => plain(cells[col(t, n)] ?? '');
    return [at('ID'), { ap: at('AP'), by: at('Accepted by'), state: at('State') }];
  }));
  return {
    root, owner, model, docs, rows, unread,
    criteria: new Map(rowsOf(FILE, CRITERIA_COLUMNS).map(({ cells, line }) => [cells[0], { never: /^Never\b/.test(cells[4] ?? ''), risk: cells[4] ?? '', line }])),
    before: new Set(method.match(/^Passed before these gates:\s*(.*)$/m)?.[1].match(/\bF\d{3}[a-z]?\b/g) ?? []),
    features: new Map((register?.rows ?? []).filter((r) => FEATURE.test(plain(r.cells[0])) && !dropped(r)).map((r) => [plain(r.cells[0]), { stage: stage(r), line: r.line }])),
    ended: new Set((register?.rows ?? []).filter(dropped).map((r) => plain(r.cells[0]))),
    risks: new Map(risks),
    defaults: new Set(tables(read(DEFAULTS)).flatMap((t) => t.rows.map((r) => plain(r.cells[0]))).filter((x) => /^PRV-\d+$/.test(x))),
    unsetNorms: tables(read(NORMS)).filter((t) => col(t, 'Applies') > 0).flatMap((t) => t.rows.filter((r) => !/^(Yes|No)\b/i.test(plain(r.cells[col(t, 'Applies')] ?? ''))).map((r) => plain(r.cells[0]))),
    open: rowsOf(RISKS, OPEN_COLUMNS).map(({ cells, file, line }) => {
      const [risk, passed, unknown, settles, due, answer = ''] = cells;
      return { risk, passed, unknown, settles, due, answer, file, line, cells: cells.length };
    }),
  };
}

const live = (q, f) => [...q.model.requirements.values()].filter((r) => r.feature === f && !r.withdrawn);
const needsOf = (q, f) => [...q.model.needs.values()].filter((n) => n.feature === f && !/^(withdrawn|dropped)\b/i.test(n.text));
const rowOf = (q, f, gate) => q.rows.find((r) => r.feature === f && r.gate === gate);

/** An open mark, or (in a requirement) a promise without a time, passes only in a row that names its RSK or PRV entry. */
function openWords(q, x, texts, limits) {
  const text = texts.join(' '), out = [];
  const carried = (text.match(/\b(?:RSK|PRV)-\d+\b/g) ?? []).some((id) => q.defaults.has(id) || q.open.some((u) => u.risk === id && u.passed.startsWith(`${x.feature} `)));
  if (carried) return out;
  const mark = text.match(OPEN_MARK)?.[0], word = limits && !LIMIT.test(text) && text.match(NO_LIMIT)?.[0];
  if (mark) out.push(`${x.id} says "${mark}" and names no accepted uncertainty (RSK) and no default (PRV)`);
  if (word) out.push(`${x.id} says "${word}" and gives no time, so no observation can show it broken`);
  return out.map((text) => ({ file: x.file, line: x.line, text }));
}

/** What the program can see against passing a gate: {file, line, text}. An empty list is no proof that it may pass. */
export function against(q, feature, gate) {
  const needs = needsOf(q, feature), out = [];
  const file = rowOf(q, feature, 'A')?.file ?? needs[0]?.file ?? REGISTER; // the decision record
  const say = (text, at = { file, line: 1 }) => out.push({ file: at.file, line: at.line, text: `${feature}: ${text}` });
  const { aim = new Map(), qualities } = q.docs.get(file) ?? {};
  if (gate === 'A') {
    for (const name of AIM) if (!filled(aim.get(name))) say(`the section "Aim" has no text after "${name}:"`);
    const [, size, why = ''] = (aim.get('Size') ?? '').match(/^(small|normal|sensitive)\b(.*)$/i) ?? [];
    if (filled(aim.get('Size')) && !size) say('"Size:" is none of small, normal, sensitive');
    if (size && !/\p{L}{3}/u.test(why.replace(/\bbecause\b/i, ''))) say('"Size:" gives no reason');
    const carried = parts(rowOf(q, feature, 'A')?.accepted ?? 'none').some(([id]) => id === 'A6');
    if (q.unsetNorms.length && !carried) say(`nobody decided whether these norms apply: ${q.unsetNorms.join(', ')}`);
  }
  if (gate === 'B') {
    if (!needs.length) say('no decision record holds a need of this feature');
    for (const n of needs) {
      if (!filled(n.notMet)) say(`${n.id} has nothing under "Not met if"`, n);
      out.push(...openWords(q, n, [n.text, n.criterion, n.notMet ?? ''], false));
    }
    if (!/^small\b/i.test(aim.get('Size') ?? '')) for (const x of QUALITIES) if (!filled(qualities?.get(x.toLowerCase()))) say(`the table "Qualities" has nothing for ${x}`);
  }
  if (gate === 'C') {
    const reqs = live(q, feature);
    if (!reqs.length) say('no specification holds a requirement of this feature');
    for (const r of reqs) out.push(...openWords(q, r, [r.text, r.failsIf ?? ''], true));
  }
  return out;
}

/** The gates that a feature must have passed: M2 needs A; a specification with requirements needs A and B; M3 all. */
function due(q, f) {
  const stage = q.features.get(f)?.stage ?? 0;
  if (stage >= 3) return LETTERS;
  return live(q, f).length ? ['A', 'B'] : stage === 2 ? ['A'] : [];
}
const reached = (q, f, point) => (point.startsWith('Gate ') ? Boolean(rowOf(q, f, point.slice(5))) : (q.features.get(f)?.stage ?? 0) >= (point === 'Build' ? 3 : 4));
const tracked = (q) => [...new Set([...q.features.keys(), ...[...q.model.requirements.values()].map((r) => r.feature)])].filter((f) => !q.before.has(f) && !q.ended.has(f)).sort();

/** What is wrong in the cells of one gate row. */
function rowErrors(q, r) {
  if (r.cells !== GATE_COLUMNS.length) return [`has ${r.cells} cells, not ${GATE_COLUMNS.length}`];
  if (!FEATURE.test(r.feature) || !LETTERS.includes(r.gate) || r.name !== `${r.feature} ${r.gate}`) return [`is not of the form "F012 A", with a gate ${LETTERS.join(', ')}`];
  const out = [], home = r.gate === 'A' ? 'docs/decisions/' : 'docs/specs/';
  if (!r.file.startsWith(home)) out.push(`stands in the wrong file; gate ${r.gate} belongs in ${home}`);
  if (!isDate(r.date)) out.push(`has "${r.date}" under "Passed", which is no date of the form 2026-01-31`);
  if (!filled(r.reader)) out.push('does not say who read it');
  const before = LETTERS[LETTERS.indexOf(r.gate) - 1], earlier = before && rowOf(q, r.feature, before);
  if (before && !earlier) out.push(`passed without gate ${before}`);
  else if (earlier && isDate(r.date) && isDate(earlier.date) && earlier.date > r.date) out.push(`passed on ${r.date}, before gate ${before} on ${earlier.date}`);
  const known = (id, column) => {
    if (q.criteria.has(id) && id.startsWith(r.gate)) return true;
    out.push(`has "${id}" under "${column}", which is no criterion of gate ${r.gate}; write "none" for an empty cell`);
    return false;
  };
  for (const [column, cell] of [['Sent back', r.back], ['False alarms', r.alarms]]) for (const id of ids(cell)) known(id, column);
  const taken = new Set();
  for (const [column, cell] of [['Accepted as risk', r.accepted], ['Does not apply', r.not]]) for (const [id, text] of parts(cell)) {
    if (!known(id, column)) continue;
    if (q.criteria.get(id).never) out.push(`lets ${id} through under "${column}"; this criterion always holds`);
    if (taken.has(id)) out.push(`gives two results for ${id}`);
    taken.add(id);
    if (column === 'Does not apply') { if (!filled(text)) out.push(`gives no reason why ${id} does not apply`); continue; }
    if (!/^RSK-\d+$/.test(text)) out.push(`accepts ${id} without one risk entry, "${id}: RSK-<n>"`);
    else if (!q.open.some((u) => u.risk === text && u.passed === `${r.feature} ${id}`)) out.push(`accepts ${id} as ${text}, but ${RISKS} has no row "${text} | ${r.feature} ${id}" among the uncertainties`);
  }
  return out;
}

/** What is wrong with one uncertainty that passed a gate. */
function openErrors(q, u) {
  if (u.cells !== OPEN_COLUMNS.length) return [`has ${u.cells} cells, not ${OPEN_COLUMNS.length}`];
  const [, feature, gate, n] = u.passed.match(/^(F\d{3}[a-z]?) ([A-C])(\d+)$/) ?? [], out = [];
  if (!feature) return [`has "${u.passed}" under "Passed", not a feature and a criterion such as "F012 B3"`];
  if (!parts(rowOf(q, feature, gate)?.accepted ?? 'none').some(([id, text]) => id === gate + n && text === u.risk)) out.push(`says it passed ${u.passed}, but the row of that gate does not accept it`);
  for (const [name, text] of [['What we do not know', u.unknown], ['The observation that settles it', u.settles]]) if (!filled(text)) out.push(`has nothing under "${name}"`);
  const risk = q.risks.get(u.risk);
  if (!risk) out.push('has no row in the register above');
  else {
    if (/^C\b/.test(risk.ap)) out.push('is Critical; nobody may accept it');
    if (!filled(risk.by)) out.push('is accepted by nobody in the register');
    else if (/^[HM]\b/.test(risk.ap) && !risk.by.includes(q.owner) && !risk.by.includes('{{' + 'OWNER}}')) out.push(`has priority ${risk.ap}, which only the owner accepts, but was accepted by "${risk.by}"`);
    if (!(u.answer ? ['Treating', 'Accepted', 'Closed'] : ['Treating', 'Accepted']).includes(risk.state)) out.push(`has the state "${risk.state}" in the register`);
  }
  if (!DUE.includes(u.due)) out.push(`has "${u.due}" under "Settle before", which is none of: ${DUE.join(', ')}`);
  else if (`Gate ${gate}` >= u.due && u.due.startsWith('Gate ')) out.push(`is to be settled before ${u.due}, which it had already reached`);
  else if (!u.answer && !q.ended.has(feature) && reached(q, feature, u.due)) out.push(`is still open, but ${feature} has reached "${u.due}": settle it, or stop the work`);
  if (u.answer && !/^\d{4}-\d\d-\d\d: ./.test(u.answer)) out.push('has an answer that does not start with its date, "2026-01-31: ..."');
  return out;
}

/** A gate that is missing, or that claims more than the documents show: one sentence each. An empty list is a pass. */
export function formErrors(q) {
  const out = [], seen = new Set();
  const say = (file, line, text) => out.push(`${file}:${line} ${text}`);
  for (const gate of LETTERS) if (![...q.criteria.keys()].some((id) => new RegExp(`^${gate}\\d+$`).test(id))) say(FILE, 1, `no criteria of gate ${gate} were found, in a table with the columns ${CRITERIA_COLUMNS.join(', ')}`);
  for (const [id, c] of q.criteria) if (!/^(Yes|Never)\b/.test(c.risk)) say(FILE, c.line, `${id} says neither "Yes" nor "Never" under "As a risk"`);
  for (const x of q.unread) say(x.file, x.line, `the table of "Gates" has other columns than ${GATE_COLUMNS.join(', ')}`);
  for (const r of q.rows) {
    if (seen.has(r.name)) say(r.file, r.line, `the gate "${r.name}" is given twice`);
    seen.add(r.name);
    for (const text of rowErrors(q, r)) say(r.file, r.line, `the gate "${r.name}" ${text}`);
    if (!q.ended.has(r.feature)) for (const x of against(q, r.feature, r.gate)) say(x.file, x.line, `gate ${r.gate} is passed, but ${x.text}`);
  }
  for (const f of tracked(q)) for (const gate of due(q, f)) if (!rowOf(q, f, gate)) {
    say(REGISTER, q.features.get(f)?.line ?? 1, `${f} went on without gate ${gate}: ${gate === 'A' ? 'its decision record' : 'its specification'} has no row "${f} ${gate}"`);
  }
  for (const u of q.open) for (const text of openErrors(q, u)) say(u.file, u.line, `the uncertainty ${u.risk} ${text}`);
  return out;
}

/** Wording that a reader may want to look at. A word list is wrong too often to stop anything (phase-gates.md s. 7). */
export function hints(q) {
  const out = [], rows = tracked(q).flatMap((f) => [...needsOf(q, f), ...live(q, f)]);
  for (const x of rows) {
    const say = (text) => out.push(`${x.file}:${x.line} ${x.id} ${text}`), words = x.text.split(/\s+/).length;
    const vague = x.text.match(VAGUE)?.[0];
    if (vague) say(`says "${vague}": can two readers mean two things by it?`);
    if (words > 25) say(`has ${words} words`);
    if (/;|[.!?]\s+\p{Lu}/u.test(x.text)) say('has more than one sentence: is it more than one duty?');
  }
  return out;
}

/** Where each feature stands: {feature, passed, next, open}. `open` is what the program sees against the next gate. */
export const standing = (q) => tracked(q).map((feature) => {
  const passed = LETTERS.filter((g) => rowOf(q, feature, g)), next = LETTERS.find((g) => !passed.includes(g)) ?? '';
  return { feature, passed, next, open: next ? against(q, feature, next) : [] };
});

/** For the monthly Method round: how often each criterion found something, was wrong, was accepted, did not apply. */
export function counts(q) {
  return [...q.criteria.keys()].map((id) => {
    const rows = q.rows.filter((r) => r.gate === id[0]);
    const named = (key, read) => rows.filter((r) => read(r[key]).includes(id)).length;
    const first = (cell) => parts(cell).map(([x]) => x);
    return { id, passed: rows.length, back: named('back', ids), alarms: named('alarms', ids), accepted: named('accepted', first), not: named('not', first) };
  });
}
