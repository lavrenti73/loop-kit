// The map of qualities (docs/requirements/quality-map.md): each part of the product quality model ISO/IEC 25010:2023,
// and four lines that the model lacks, answered once for the whole app. `readMap` reads the map with the requirements,
// rules, harms, norms and uncertainties it leans on. `formErrors` says which lines break the form, claim more than the
// documents show, or are open past their point (these fail `npm run check` and `npm run trace`). `notes` fails nothing. NF-OPS41.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CONFIG } from './config.mjs';
import { ruleIds } from './packages.mjs';
import { OPEN_MARK, QUALITIES, byOwner, filled, isDate, readGates, standing } from './phase-gates.mjs';
import { allQuestions, plain, readQuestions, rowErrors, topicsOf } from './questions.mjs';
import { runningLabels } from './role-questions.mjs';
import { loadSources } from './trace/sources.mjs';
import { RE, col, idsIn, tables } from './trace/model.mjs';

export const FILE = 'docs/requirements/quality-map.md';
const NFR = 'docs/requirements/nfr.md', THREATS = 'docs/risk/threat-model.md', OWN_RULES = 'docs/standards/project.md', NOBODY = /^(none|never|nothing|no event|not applicable|n\/a)\b/i;
export const COLUMNS = ['ID', 'Quality', 'Question', 'Answer', 'Covered by, or why not', 'Look again when, or settle before'];
export const ANSWERS = ['Needed', 'Not needed', 'Open', 'Not asked yet'];
/** The points before which an open line is settled: the first feature at M3 (its code may start), the first at M4. */
export const POINTS = { Build: 3, Live: 4 };
const TODAY = () => new Date().toISOString().slice(0, 10);
export const BEYOND = 'Beyond the model';
/** The parts of each characteristic, by their names in the standard. The line QM-<n> is part n, counted through. */
const PARTS = [
  ['Functional completeness', 'Functional correctness', 'Functional appropriateness'],
  ['Time behaviour', 'Resource utilization', 'Capacity'],
  ['Co-existence', 'Interoperability'],
  ['Appropriateness recognizability', 'Learnability', 'Operability', 'User error protection', 'User engagement', 'Inclusivity', 'User assistance', 'Self-descriptiveness'],
  ['Faultlessness', 'Availability', 'Fault tolerance', 'Recoverability'],
  ['Confidentiality', 'Integrity', 'Non-repudiation', 'Accountability', 'Authenticity', 'Resistance'],
  ['Modularity', 'Reusability', 'Analysability', 'Modifiability', 'Testability'],
  ['Adaptability', 'Scalability', 'Installability', 'Replaceability'],
  ['Operational constraint', 'Risk identification', 'Fail safe', 'Hazard warning', 'Safe integration'],
];
/** Every line that the kit defines: [topic, quality]. Index 0 is QM-1. */
export const LINES = [...PARTS.flatMap((names, i) => names.map((n) => [QUALITIES[i], n])), ...['Cost', 'Privacy', 'Licences and terms', 'Honesty of an AI'].map((n) => [BEYOND, n])];
const idOf = (quality) => `QM-${LINES.findIndex(([, n]) => n === quality) + 1}`;

/** What a line leans on, by ID: {text, measure, shown, state}. `measure` is what could show it broken. */
function coversOf(root, model, config) {
  const read = (path) => (existsSync(join(root, path)) ? readFileSync(join(root, path), 'utf8') : ''), out = new Map();
  const cells = (path, id) => tables(read(path)).filter((t) => col(t, id) === 0).flatMap((t) => t.rows.map((r) => (name) => plain(r.cells[col(t, name)] ?? '')));
  const measures = new Map(cells(NFR, 'ID').map((at) => [at('ID'), at('Measure')]));
  for (const r of model.requirements.values()) if (!r.withdrawn) out.set(r.id, { text: r.text, measure: r.failsIf ?? '', shown: plain(r.verified) });
  for (const r of model.nfrs.values()) out.set(r.id, { text: r.text, measure: measures.get(r.id) ?? '', shown: plain(r.verified) });
  for (const at of cells(THREATS, '#')) if (/^\d+$/.test(at('#'))) out.set(`NF-SEC${at('#')}`, { text: at('Threat'), measure: at('Control in place'), shown: at('Verified by'), state: at('State') });
  for (const at of cells(OWN_RULES, 'ID')) if (/^APP-\d+$/.test(at('ID'))) out.set(at('ID'), { text: at('Rule'), measure: at('Rule'), shown: at('How it is checked'), rule: true });
  for (const id of ruleIds(root, config)) out.set(id, { text: 'A rule of the standards', measure: 'The question of the rule', shown: 'A tool or the review', rule: true });
  return out;
}
/** The IDs that a cell names as cover: requirements of features, NF rows, rules of the standards. */
export const coverIds = (text) => [...new Set([...idsIn(text).filter((x) => RE.req.test(x) || RE.nf.test(x)), ...(text.match(/\b(?:STD-[A-Z]+|APP-)\d+\b/g) ?? [])])];

/** Why a named row covers nothing, as the end of a sentence; '' if it can. */
export function coverFault(covers, id) {
  const c = covers.get(id);
  if (!c) return ', which no document defines';
  if (!filled(c.measure) || OPEN_MARK.test(c.measure)) return ', which has no measure, so nothing could show it broken';
  return /^(open|not applicable)\b/i.test(c.state ?? '') ? `, whose state is "${c.state}", so it covers nothing yet` : '';
}

/** What a cover cell says besides its IDs. A sentence could deny the cover, so only separators may stand there. */
const besides = (text) => coverIds(text).reduce((s, id) => s.replace(new RegExp(`\\b${id}\\b`, 'g'), ''), text).replace(/\band\b|[\s,;.`]/g, '');

/** Everything the page and the checks need. `owner` replaces the placeholder that `npm run init` fills. */
export function readMap(root, owner = '', config = CONFIG) {
  const raw = existsSync(join(root, FILE)) ? readFileSync(join(root, FILE), 'utf8') : '';
  const text = owner ? raw.replaceAll('{{' + 'OWNER}}', owner) : raw;
  const { topics, unread } = topicsOf(text, { columns: COLUMNS, keys: ['id', 'quality', 'question', 'answer', 'why', 'when'], prefix: 'QM' });
  const gates = readGates(root, owner || (config.app?.owner ?? '')), covers = coversOf(root, gates.model, config);
  const tested = new Set(runningLabels(root, gates.model.labels).flatMap((l) => l.ids));
  for (const x of topics.flatMap((t) => t.questions)) {
    x.quality = plain(x.quality);
    x.answer = plain(x.answer);
    x.covers = x.answer === 'Needed' ? coverIds(x.why) : [];
    const own = x.covers.filter((id) => !covers.get(id)?.rule);
    x.state = x.answer !== 'Needed' ? x.answer : !own.every((id) => tested.has(id)) ? 'Needed, no test' : own.length < x.covers.length ? 'Needed, by a rule' : 'Needed, tested';
  }
  const stages = standing(gates).map((x) => gates.features.get(x.feature)?.stage ?? 0);
  const sources = loadSources(gates.model);
  return {
    answered: text.match(/^Last answered:\s*(.+)$/m)?.[1].trim() ?? '',
    topics,
    unread,
    covers,
    tested,
    stage: Math.max(0, ...stages),
    norms: sources.norms,
    sources,
    harms: readQuestions(root).harms,
    owner: gates.owner,
    risks: gates.risks,
    open: gates.open.filter((u) => /^QM-/.test(u.passed)),
    named: [...gates.docs].flatMap(([file, d]) => [...(d.qualities?.values() ?? [])].flatMap((cell) => (cell.match(/\bQM-\d+\b/g) ?? []).map((id) => ({ file, id })))),
  };
}

const reached = (q, point) => q.stage >= (Object.hasOwn(POINTS, point) ? POINTS[point] : Infinity);
/** The accepted uncertainty that lets a line stay open: named in the line, with a row of its own that has no answer. */
const carriedBy = (q, x) => q.open.find((u) => u.passed === x.id && !u.answer && (x.why.match(/\bRSK-\d+\b/g) ?? []).includes(u.risk));

/** What is wrong with the answer of one line, as sentences without its ID. */
function answerErrors(q, x) {
  const { answer, why, when } = x, out = [];
  if (!ANSWERS.includes(answer)) return [`has the answer "${answer}", which is none of: ${ANSWERS.join(', ')}`];
  if (answer === 'Not asked yet') {
    if (why || when) out.push('is not asked yet, but has text in the last two cells, so somebody did look');
    if (reached(q, 'Build')) out.push('is not asked yet, but a feature is specified already (M3): answer it, or say "Open" with its point');
  }
  if (answer === 'Needed') {
    if (!x.covers.length) out.push('is needed and names no requirement, NF row or rule that covers it; without one it is "Open"');
    else if (besides(x.why)) out.push(`says more than IDs in the cell of its cover: "${x.why}"`);
    for (const id of x.covers) if (coverFault(q.covers, id)) out.push(`names ${id}${coverFault(q.covers, id)}`);
  }
  if (answer === 'Not needed') {
    if (!/\p{L}{2,}\W+\p{L}{2,}/u.test(why)) out.push('is not needed, and gives no reason');
    if (!/\p{L}{2,}/u.test(when) || NOBODY.test(when) || OPEN_MARK.test(when)) out.push('is not needed, and names no event that asks the question again');
  }
  if (answer === 'Open') {
    if (!/\p{L}{2,}\W+\p{L}{2,}/u.test(why)) out.push('is open, and does not say what is undecided and who decides it');
    if (!Object.hasOwn(POINTS, when)) out.push(`is open, and has "${when}" in the last cell, which is none of: ${Object.keys(POINTS).join(', ')}`);
    else if (reached(q, when) && !carriedBy(q, x)) out.push(`is still open, but a feature has reached "${when}": settle it, or name its accepted risk (RSK) with a row under "Uncertainties that passed a gate"`);
  }
  return out;
}

/** The norms that the owner said "Yes" to, and that ask for a quality (norms.md s. 3, column "Qualities"). */
export const askedBy = (q, id) => [...q.norms.values()].filter((n) => n.applies === 'yes' && n.qualities.includes(id));

/** Answers that another document contradicts: [the lines, a condition, what it says]. All the lines say "Not needed". */
function contradictions(q) {
  const lines = new Map(allQuestions(q).map((x) => [x.id, x]));
  const danger = [...q.harms].find(([id, h]) => /^MN-S/.test(id) && !h.dropped)?.[0];
  const cases = [
    [LINES.filter(([t]) => t === 'Safety').map(([, n]) => idOf(n)), danger, 'is a harm to a person'],
    ...[...lines.keys()].map((id) => [[id], askedBy(q, id)[0]?.id, 'applies and asks for it']),
  ];
  return cases.filter(([ids, by]) => by && ids.every((id) => lines.get(id)?.answer === 'Not needed'))
    .map(([ids, by, what]) => ({ line: lines.get(ids[0]).line, text: `${ids.length > 1 ? `${ids[0]} to ${ids.at(-1)} all say` : `${ids[0]} says`} "Not needed", but ${by} ${what}` }));
}

/** The lines that break the form or that the documents contradict: one sentence each. An empty list is a pass. */
export function formErrors(q, today = TODAY()) {
  const out = [], all = allQuestions(q), byId = new Map(all.map((x) => [x.id, x]));
  const say = (line, text) => out.push(`${FILE}:${line} ${text}`);
  for (const t of q.unread) say(t.line, t.why);
  rowErrors(all, { columns: COLUMNS, prefix: 'QM', say });
  if (!q.answered) say(1, 'the line "Last answered:" is missing');
  if (/^never\b/i.test(q.answered) && all.some((x) => x.answer !== 'Not asked yet')) say(1, 'lines have an answer, but "Last answered:" says never');
  LINES.forEach(([topic, quality], i) => {
    const id = `QM-${i + 1}`, x = byId.get(id);
    if (!x) return say(1, `${id} (${quality}) is missing; a line that does not matter says "Not needed"`);
    if (x.quality !== quality) say(x.line, `${id} is "${x.quality}", but this number belongs to ${quality}`);
    if (!q.topics.find((t) => t.name === topic)?.questions.includes(x)) say(x.line, `${id} does not stand under "${topic}"`);
  });
  for (const x of all) {
    const n = Number(x.id.slice(3));
    if (n > LINES.length && n < 500) say(x.line, `${x.id} is a number of the kit; a line of the project starts at QM-500`);
    if (!x.quality) say(x.line, `${x.id} has no name under "Quality"`);
    for (const text of answerErrors(q, x)) say(x.line, `${x.id} ${text}`);
  }
  for (const x of contradictions(q)) say(x.line, x.text);
  for (const u of q.open.filter((y) => !y.answer)) {
    const tell = (text) => out.push(`${u.file}:${u.line} the uncertainty ${u.risk} ${text}`), x = byId.get(u.passed);
    if (x?.answer !== 'Open' || carriedBy(q, x) !== u) tell(`has no answer, but no open line ${u.passed} of ${FILE} names it`);
    if (q.open.some((y) => y !== u && !y.answer && y.risk === u.risk)) tell('carries more than one line; each line needs a risk of its own');
    if (isDate(u.due) && u.due < today) tell(`was to be settled before ${u.due}: settle it, or accept it again with a new date`);
    if (reached(q, 'Live') && !byOwner(q, q.risks.get(u.risk)?.by ?? '')) tell('is open although a feature has reached "Live", so only the owner can accept it');
    if (reached(q, u.due)) tell(`is still open, but a feature has reached "${u.due}": settle it, or stop the work`);
  }
  for (const { file, id } of q.named) if (!byId.has(id)) out.push(`${file}:1 the table "Qualities" names ${id}, which is not in ${FILE}`);
  return out;
}

/** What a person may want to look at. It fails nothing. */
export function notes(q) {
  const all = allQuestions(q), out = [];
  for (const x of all.filter((y) => y.answer === 'Open')) out.push(`${x.id} ${x.quality} is open, settle before ${carriedBy(q, x)?.due ?? x.when}: ${plain(x.why)}`);
  for (const x of all.filter((y) => y.state === 'Needed, no test')) out.push(`${x.id} ${x.quality} is needed, and no running test shows all of it: ${x.covers.join(', ')}`);
  const waiting = all.filter((x) => x.answer === 'Not asked yet').length;
  if (waiting) out.push(`${waiting} of ${all.length} lines are not asked yet`);
  return out;
}
