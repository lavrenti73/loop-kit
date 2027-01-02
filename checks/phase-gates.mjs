// The phase gates (docs/verification/phase-gates.md): may the next phase of a feature start? `readGates` reads the
// criteria, the gate rows of the decision records and specifications, and the uncertainties that passed a gate.
// `formErrors` says where a gate is missing, or claims more than the documents show (these fail `npm run check` and
// `npm run trace`). `hints` and `counts` are for a reader and fail nothing. NF-OPS34.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { CONFIG } from './config.mjs';
import { col, idsIn, loadModel, tables } from './trace/model.mjs';
import { isHead, plain } from './questions.mjs';

export const FILE = 'docs/verification/phase-gates.md';
const REGISTER = 'docs/requirements/feature-register.md', RISKS = 'docs/risk/risk-register.md', DEFAULTS = 'docs/decisions/provisional-register.md', NORMS = 'docs/requirements/norms.md';
export const CRITERIA_COLUMNS = ['ID', 'Criterion', 'It passes when', 'Checked by', 'As a risk'];
export const GATE_COLUMNS = ['Gate', 'Passed', 'Read by', 'Read', 'Sent back', 'False alarms', 'Accepted as risk', 'Does not apply'];
export const OPEN_COLUMNS = ['Risk', 'Passed', 'What we do not know', 'The observation that settles it', 'Settle before', 'Answer'];
export const AIM = ['Size', 'Should change', 'By', 'Not worth it if', 'Without it', 'Cannot'];
/** The nine product quality characteristics of ISO/IEC 25010:2023. */
export const QUALITIES = ['Functional suitability', 'Performance efficiency', 'Compatibility', 'Interaction capability', 'Reliability', 'Security', 'Maintainability', 'Flexibility', 'Safety'];
const LETTERS = ['A', 'B', 'C', 'D', 'E'];
/** The maturity that a feature on the line of older features has at least, per gate. */
const OLDER_FROM = { A: 2, B: 2, C: 3, D: 3, E: 3 };
/** Today in the time zone that is furthest ahead: a gate can have passed there already. */
const TODAY = new Date().toISOString().slice(0, 10), LATEST = new Date(Date.now() + 14 * 3600e3).toISOString().slice(0, 10);
/** The points before which an uncertainty can be due, in order. "Build" is maturity M3, "Live" is M4. After gate E none
 *  of them is left, so an uncertainty of gate E is due on a date. */
const DUE = ['Gate B', 'Gate C', 'Gate D', 'Build', 'Live'];
const FEATURE = /^F\d{3}[a-z]?$/;
/** A line of the map of qualities. It belongs to the app, not to a feature: checks/quality-map.mjs compares it. */
const MAP_LINE = /^QM-[1-9]\d*$/;
/** These two fail a gate, so they hold only words that no app uses for its own subject. The doubtful ones are hints. */
export const OPEN_MARK = /\b(TBD|TBC|TODO|[Tt]o be (?:decided|defined|determined))\b|\?\?/;
const NO_LIMIT = /\b(eventually|sooner or later|in due course)\b/i;
const MAYBE_OPEN = /\b(to be (?:confirmed|clarified)|not (?:yet )?decided|still open|in the end|at some point|after a while|soon|later)\b/i;
const LIMIT = /\b\d+(?:[.,]\d+)?\s*(?:ms|milliseconds?|s|seconds?|min|minutes?|h|hours?|days?|weeks?|months?)\b/i;
const VAGUE = /\b(fast|quick(?:ly)?|slow|easy|easily|simple|simply|user[- ]friendly|intuitive|appropriate(?:ly)?|adequate(?:ly)?|sufficient(?:ly)?|reasonabl[ey]|robust|flexible|efficient(?:ly)?|seamless(?:ly)?|as possible|if possible|if necessary|where needed|usually|normally|often|several|various|some|many|etc|and\/or)\b/i;

export const filled = (s) => Boolean(s) && !/^<.*>$/.test(s) && /[\p{L}\d]/u.test(s);
export const isDate = (s) => /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s);

/** An acceptance by the owner starts with the owner's name, or with the placeholder of the kit. */
export const byOwner = (q, by) => [q.owner, '{{' + 'OWNER}}'].some((x) => by.startsWith(x) && !/^[\p{L}\d]/u.test(by.slice(x.length)));

/** The parts of a cell such as "B3: RSK-21; B5: RSK-22": [[id, text]]. "none" gives an empty list. */
export const parts = (cell) => (/^none\.?$/i.test(cell) ? [] : cell.split(/\s*;\s*/).map((x) => { const [id, ...rest] = x.split(':'); return [id.trim(), rest.join(':').trim()]; }));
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
  const likely = plain(text).match(/^Likely changes:[ \t]*(.*)$/m)?.[1] ?? '';
  return { aim, likely, qualities: table && new Map(table.rows.map((r) => [plain(r.cells[0]).toLowerCase(), plain(r.cells[1] ?? '')])) };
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
      const [name, date, reader, scope, back, alarms, accepted, not] = cells, [feature, gate] = name.split(/\s+/);
      rows.push({ name, feature, gate, date, reader, scope, back, alarms, accepted, not, file, line, cells: cells.length });
    }
  }
  const register = tables(read(REGISTER)).find((t) => col(t, 'F') === 0 && col(t, 'Maturity') > 0);
  const stage = (r) => Number(plain(r.cells[col(register, 'Maturity')] ?? '').match(/^M(\d)/)?.[1] ?? 0);
  const dropped = (r) => /^Dropped\b/.test(plain(r.cells[col(register, 'Priority')] ?? '')) || /^Dropped\b/.test(plain(r.cells[col(register, 'Maturity')] ?? ''));
  const linked = (r) => (r.cells[col(register, 'Decision record')] ?? '').match(/decisions\/([\w.-]+\.md)/)?.[1];
  const older = (method.match(/^Passed before these gates:\s*(.*)$/m)?.[1] ?? '').split(/\s*[,;]\s*/).filter((x) => x && !/^none\.?$/i.test(x));
  const risks = tables(read(RISKS)).filter((t) => col(t, 'AP') > 0).flatMap((t) => t.rows.map(({ cells }) => {
    const at = (n) => plain(cells[col(t, n)] ?? '');
    return [at('ID'), { ap: at('AP'), by: at('Accepted by'), state: at('State') }];
  }));
  return {
    root, owner, model, docs, rows, unread,
    criteria: new Map(rowsOf(FILE, CRITERIA_COLUMNS).map(({ cells, line }) => [cells[0], { never: /^Never\b/.test(cells[4] ?? ''), risk: cells[4] ?? '', dropped: cells[4]?.match(/^Dropped (\d{4}-\d\d-\d\d)\b/)?.[1] ?? '', line }])),
    older: older.map((text) => { const [feature, gate = ''] = text.replace(/\.$/, '').split(/\s+/); return { text, feature, gate }; }),
    register: Boolean(register),
    unreadable: (register?.rows ?? []).filter((r) => FEATURE.test(plain(r.cells[0])) && !/^(M[0-4]|Parked|Dropped)\b/.test(plain(r.cells[col(register, 'Maturity')] ?? ''))).map((r) => ({ feature: plain(r.cells[0]), line: r.line })),
    features: new Map((register?.rows ?? []).filter((r) => FEATURE.test(plain(r.cells[0])) && !dropped(r)).map((r) => [plain(r.cells[0]), { stage: stage(r), line: r.line, record: linked(r) && `docs/decisions/${linked(r)}` }])),
    ended: new Set((register?.rows ?? []).filter(dropped).map((r) => plain(r.cells[0]))),
    risks: new Map(risks),
    defaults: new Set(tables(read(DEFAULTS)).flatMap((t) => t.rows.filter((r) => !/^Settled\b/.test(plain(r.cells[col(t, 'State')] ?? ''))).map((r) => plain(r.cells[0]))).filter((x) => /^PRV-\d+$/.test(x))),
    unsetNorms: tables(read(NORMS)).filter((t) => col(t, 'Applies') > 0).flatMap((t) => t.rows.filter((r) => !/^(Yes|No)\b/i.test(plain(r.cells[col(t, 'Applies')] ?? ''))).map((r) => plain(r.cells[0]))),
    open: rowsOf(RISKS, OPEN_COLUMNS).map(({ cells, file, line }) => {
      const [risk, passed, unknown, settles, due, answer = ''] = cells;
      return { risk, passed, unknown, settles, due, answer, file, line, cells: cells.length };
    }),
  };
}

/** What a row of each gate read, and where it is defined. */
const DEFINED = { A: 'requirements', B: 'needs', C: 'requirements', D: 'sequences', E: 'joints' };
const live = (q, f) => [...q.model.requirements.values()].filter((r) => r.feature === f && !r.withdrawn);
const needsOf = (q, f) => [...q.model.needs.values()].filter((n) => n.feature === f && !/^(withdrawn|dropped)\b/i.test(n.text));
export const rowOf = (q, f, gate) => q.rows.find((r) => r.feature === f && r.gate === gate);

/** The decision records of a feature: those with its needs, and the one that the register links. */
const recordsOf = (q, f) => [...new Set([...needsOf(q, f).map((n) => n.file), q.features.get(f)?.record])].filter((x) => q.docs.has(x));
/** The size of a feature by harm, from "Aim" of its record: small, normal, sensitive, or '' when none is given. */
export const sizeOf = (q, f) => recordsOf(q, f).map((x) => q.docs.get(x).aim.get('Size') ?? '').find(Boolean)?.match(/^(small|normal|sensitive)\b/i)?.[1].toLowerCase() ?? '';
/** Whether the feature stood behind this gate before the gate existed. */
export const older = (q, f, gate) => q.older.some((x) => x.feature === f && x.gate >= gate);
/** Whether the feature passed the gate: by a row, or before the gate existed. */
const hasPassed = (q, f, gate) => Boolean(rowOf(q, f, gate)) || older(q, f, gate);

/** Whether the text names an uncertainty of the feature that is still open and fits. */
const carriedBy = (q, f, text, fits) => (text.match(/\bRSK-\d+\b/g) ?? []).some((id) => q.open.some((u) => u.risk === id && !u.answer && u.passed.startsWith(`${f} `) && fits(u.passed.slice(f.length + 1))));
/** An open mark passes only beside an uncertainty that passed this gate or one above it, or a default not yet settled. */
function openMark(q, f, gate, text) {
  const mark = text.match(OPEN_MARK)?.[0];
  if (!mark || carriedBy(q, f, text, (criterion) => criterion[0] <= gate)) return '';
  return (text.match(/\bPRV-\d+\b/g) ?? []).some((id) => q.defaults.has(id)) ? '' : `says "${mark}" and names no accepted uncertainty (RSK) of this gate and no open default (PRV)`;
}
/** A promise without a time passes only beside an uncertainty that passed criterion C3. */
function noLimit(q, f, text) {
  const word = !LIMIT.test(text) && text.match(NO_LIMIT)?.[0];
  return !word || carriedBy(q, f, text, (criterion) => criterion === 'C3') ? '' : `says "${word}" and gives no time, so no observation can show it broken`;
}

/** What the program can see against passing a gate: {file, line, text}. An empty list is no proof that it may pass. */
export function against(q, feature, gate) {
  const needs = needsOf(q, feature), out = [], records = recordsOf(q, feature), row = rowOf(q, feature, gate);
  const file = records.find((x) => x === rowOf(q, feature, 'A')?.file) ?? records[0] ?? REGISTER; // the decision record
  const say = (text, at = { file, line: 1 }) => out.push({ file: at.file, line: at.line, text: `${feature}: ${text}` });
  const { aim = new Map(), qualities } = q.docs.get(file) ?? {};
  const unread = (list) => { for (const x of row ? list.filter((y) => !idsIn(row.scope).includes(y.id)) : []) say(`${x.id} is not under "Read" in the row of gate ${gate}: read it, and name it there`, x); };
  if (gate === 'A') {
    for (const name of AIM) {
      const text = aim.get(name), open = openMark(q, feature, gate, text ?? '');
      if (!filled(text)) say(`the section "Aim" has no text after "${name}:"`);
      else if (open) say(`the line "${name}:" of "Aim" ${open}`);
    }
    const [, size, why = ''] = (aim.get('Size') ?? '').match(/^(small|normal|sensitive)\b(.*)$/i) ?? [];
    if (filled(aim.get('Size')) && !size) say('"Size:" is none of small, normal, sensitive');
    if (size && !/\p{L}{3}/u.test(why.replace(/\bbecause\b/i, ''))) say('"Size:" gives no reason');
  }
  if (gate === 'B') {
    if (!needs.length) say('no decision record holds a need of this feature');
    unread(needs);
    for (const n of needs) {
      const open = openMark(q, feature, gate, [n.text, n.criterion, n.notMet].join(' '));
      if (!filled(n.notMet)) say(`${n.id} has nothing under "Not met if"`, n);
      if (open) say(`${n.id} ${open}`, n);
    }
    if (!/^small\b/i.test(aim.get('Size') ?? '')) for (const x of QUALITIES) {
      const text = qualities?.get(x.toLowerCase()), open = openMark(q, feature, gate, text ?? '');
      if (!filled(text)) say(`the table "Qualities" has nothing for ${x}`);
      else if (open) say(`the quality ${x} ${open}`);
    }
  }
  if (gate === 'C') {
    const reqs = live(q, feature);
    if (!reqs.length) say('no specification holds a requirement of this feature');
    unread(reqs);
    for (const r of reqs) {
      const text = `${r.text} ${r.failsIf ?? ''}`;
      for (const why of [openMark(q, feature, gate, text), noLimit(q, feature, text)]) if (why) say(`${r.id} ${why}`, r);
    }
  }
  if (gate === 'D' || gate === 'E') {
    const spec = { file: row?.file ?? live(q, feature)[0]?.file ?? REGISTER, line: row?.line ?? 1 };
    if (gate === 'D') {
      const likely = q.docs.get(spec.file)?.likely ?? '', open = openMark(q, feature, gate, likely);
      if (!filled(likely)) say('the specification has no text after "Likely changes:"', spec);
      else if (open) say(`the line "Likely changes:" ${open}`, spec);
      unread([...q.model.sequences.values()].filter((d) => d.id.startsWith(`${feature}-`)));
    } else if ((q.features.get(feature)?.stage ?? 0) >= 4) unread([...q.model.joints.values()].filter((j) => j.feature === feature));
  }
  return out;
}

/** The norms that nobody decided, when the feature did not accept that at gate A. It is reported and fails nothing: a
 *  candidate norm may be added at any time, and must not stop every push of documents (phase-gates.md s. 7). */
export const openNorms = (q, f) => (hasPassed(q, f, 'A') && parts(rowOf(q, f, 'A')?.accepted ?? 'none').some(([id]) => id === 'A6') ? [] : q.unsetNorms);

/** The gates that a feature must have passed: M2 needs A; a specification with requirements A and B; M3 A to D; M4 all. */
function due(q, f) {
  const stage = q.features.get(f)?.stage ?? 0;
  if (stage >= 3) return stage >= 4 ? LETTERS : LETTERS.slice(0, 4);
  return live(q, f).length ? ['A', 'B'] : stage === 2 ? ['A'] : [];
}
const reached = (q, f, point) => (point.startsWith('Gate ') ? hasPassed(q, f, point.slice(5)) : (q.features.get(f)?.stage ?? 0) >= (point === 'Build' ? 3 : 4));
const tracked = (q) => [...new Set([...q.features.keys(), ...[...q.model.requirements.values()].map((r) => r.feature)])].filter((f) => !older(q, f, 'E') && !q.ended.has(f)).sort();

/** What is wrong in the cells of one gate row. */
function rowErrors(q, r) {
  if (r.cells !== GATE_COLUMNS.length) return [`has ${r.cells} cells, not ${GATE_COLUMNS.length}`];
  if (!FEATURE.test(r.feature) || !LETTERS.includes(r.gate) || r.name !== `${r.feature} ${r.gate}`) return [`is not of the form "F012 A", with a gate ${LETTERS.join(', ')}; delete a row of the template until its gate is passed`];
  const out = [], home = r.gate === 'A' ? 'docs/decisions/' : 'docs/specs/';
  if (!r.file.startsWith(home)) out.push(`stands in the wrong file; gate ${r.gate} belongs in ${home}`);
  else if (r.gate === 'A' && !recordsOf(q, r.feature).includes(r.file)) out.push(`stands in a record that holds no need of ${r.feature} and that the register does not link to it`);
  if (!isDate(r.date)) out.push(`has "${r.date}" under "Passed", which is no date of the form 2026-01-31`);
  else if (r.date > LATEST) out.push(`passed on ${r.date}, a day that has not come yet`);
  for (const id of idsIn(r.scope)) if (!q.model[DEFINED[r.gate]].has(id)) out.push(`names ${id} under "Read", which no document defines`);
  if (!filled(r.scope)) out.push(`says nothing under "Read": ${{ A: '"Aim"', B: 'the IDs of the needs', C: 'the IDs of the requirements', D: 'the IDs of the sequence diagrams, or "no drawing"', E: 'the IDs of the joints, or "no joint"' }[r.gate]}`);
  if (!filled(r.reader)) out.push('does not say who read it');
  const before = LETTERS[LETTERS.indexOf(r.gate) - 1], earlier = before && rowOf(q, r.feature, before);
  if (before && !hasPassed(q, r.feature, before)) out.push(`passed without gate ${before}`);
  else if (earlier && isDate(r.date) && isDate(earlier.date) && earlier.date > r.date) out.push(`passed on ${r.date}, before gate ${before} on ${earlier.date}`);
  const known = (id, column) => {
    const { dropped } = q.criteria.get(id) ?? {};
    if (dropped && dropped < r.date) { out.push(`names ${id} under "${column}", which was dropped on ${dropped}`); return false; }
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
  const [, feature, gate, n] = u.passed.match(/^(F\d{3}[a-z]?) ([A-E])(\d+)$/) ?? [], out = [];
  const line = MAP_LINE.test(u.passed);
  if (!feature && !line) return [`has "${u.passed}" under "Passed", not a feature and a criterion such as "F012 B3", or a line of the map of qualities such as "QM-20"`];
  if (feature && !parts(rowOf(q, feature, gate)?.accepted ?? 'none').some(([id, text]) => id === gate + n && text === u.risk)) out.push(`says it passed ${u.passed}, but the row of that gate does not accept it`);
  for (const [name, text] of [['What we do not know', u.unknown], ['The observation that settles it', u.settles]]) if (!filled(text)) out.push(`has nothing under "${name}"`);
  const risk = q.risks.get(u.risk);
  if (!risk) out.push('has no row in the register above');
  else {
    if (/^C\b/.test(risk.ap)) out.push('is Critical; nobody may accept it');
    if (!filled(risk.by)) out.push('is accepted by nobody in the register');
    else if (/^[HM]\b/.test(risk.ap) && !q.owner) out.push('needs the owner\'s word, and loop.config.json names no owner');
    else if (/^[HM]\b/.test(risk.ap) && !byOwner(q, risk.by)) out.push(`has priority ${risk.ap}, which only the owner accepts, but was accepted by "${risk.by}"`);
    if (!(u.answer ? ['Treating', 'Accepted', 'Closed'] : ['Treating', 'Accepted']).includes(risk.state)) out.push(`has the state "${risk.state}" in the register`);
  }
  if (line) { if (!DUE.slice(-2).includes(u.due) && !isDate(u.due)) out.push(`has "${u.due}" under "Settle before"; a line of the map takes ${DUE.slice(-2).join(', ')} or a date`); }
  else if (gate === 'E') {
    if (!isDate(u.due)) out.push(`has "${u.due}" under "Settle before"; after gate E no point is left, so it takes a date`);
    else if (!u.answer && !q.ended.has(feature) && u.due < TODAY) out.push(`is still open, and its date ${u.due} has passed: settle it, or accept it again with a new date`);
  } else if (!DUE.includes(u.due)) out.push(`has "${u.due}" under "Settle before", which is none of: ${DUE.join(', ')}`);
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
  for (const [id, c] of q.criteria) if (!/^(Yes|Never)\b/.test(c.risk) && !c.dropped) say(FILE, c.line, `${id} says none of "Yes", "Never" and "Dropped <date>" under "As a risk"`);
  if (!q.register) say(REGISTER, 1, 'no table with the columns F and Maturity was found');
  for (const x of q.unreadable) say(REGISTER, x.line, `${x.feature} has a maturity that starts with none of M0 to M4, Parked, Dropped`);
  for (const x of q.older) {
    const at = q.features.get(x.feature)?.stage ?? 0;
    if (!FEATURE.test(x.feature) || !LETTERS.includes(x.gate)) say(FILE, 1, `"${x.text}" on the line of older features is not a feature and its last gate, such as "F004 A"`);
    else if (!q.ended.has(x.feature) && at < OLDER_FROM[x.gate]) say(FILE, 1, `${x.feature} is on the line of older features with gate ${x.gate}, but stands at M${at} in the register`);
  }
  for (const x of q.unread) say(x.file, x.line, `the table of "Gates" has other columns than ${GATE_COLUMNS.join(', ')}`);
  for (const r of q.rows) {
    if (seen.has(r.name)) say(r.file, r.line, `the gate "${r.name}" is given twice`);
    seen.add(r.name);
    for (const text of rowErrors(q, r)) say(r.file, r.line, `the gate "${r.name}" ${text}`);
    if (FEATURE.test(r.feature) && LETTERS.includes(r.gate) && !q.ended.has(r.feature)) for (const x of against(q, r.feature, r.gate)) say(x.file, x.line, `gate ${r.gate} is passed, but ${x.text}`);
  }
  for (const f of tracked(q)) for (const gate of due(q, f)) if (!hasPassed(q, f, gate)) {
    say(REGISTER, q.features.get(f)?.line ?? 1, `${f} went on without gate ${gate}: ${gate === 'A' ? 'its decision record' : 'its specification'} has no row "${f} ${gate}"${q.older.some((x) => x.feature === f) ? `, and the line "Passed before these gates:" of ${FILE} names an earlier one` : ''}`);
  }
  for (const u of q.open) for (const text of openErrors(q, u)) say(u.file, u.line, `the uncertainty ${u.risk} ${text}`);
  return out;
}

/** Wording that a reader may want to look at. A word list is wrong too often to stop anything (phase-gates.md s. 7). */
export function hints(q) {
  const out = [], rows = tracked(q).flatMap((f) => [...needsOf(q, f), ...live(q, f)]);
  for (const x of rows) {
    const say = (text) => out.push(`${x.file}:${x.line} ${x.id} ${text}`), words = x.text.split(/\s+/).length;
    const vague = x.text.match(VAGUE)?.[0], open = x.text.match(MAYBE_OPEN)?.[0];
    if (vague) say(`says "${vague}": can two readers mean two things by it?`);
    if (open) say(`says "${open}": is something undecided, or is a time missing?`);
    if (words > 25) say(`has ${words} words`);
    if (/;|[.!?]\s+\p{Lu}/u.test(x.text)) say('has more than one sentence: is it more than one duty?');
  }
  return out;
}

/** Where each feature stands: {feature, passed, next, open}. `open` is what the program sees against the next gate. */
export const standing = (q) => tracked(q).map((feature) => {
  const passed = LETTERS.filter((g) => hasPassed(q, feature, g)), next = LETTERS.find((g) => !passed.includes(g)) ?? '';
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
