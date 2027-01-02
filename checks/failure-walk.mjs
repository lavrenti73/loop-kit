// The failure walk, a design FMEA (docs/risk/failure-walk.md): did somebody ask of each step of a design how it can fail,
// what happens then, and how we would notice? `readWalk` reads the steps from the sequence diagrams and the rows from the
// table "Failure walk" of each specification. `formErrors` says which question was not asked, and which answer claims more
// than the documents show (these fail `npm run check` and `npm run trace`). NF-OPS40.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CONFIG } from './config.mjs';
import { idsIn, tables } from './trace/model.mjs';
import { isHead } from './questions.mjs';
import { readGates, sizeOf } from './phase-gates.mjs';
import { FILE as REGISTER, METHOD, readRisks } from './risks.mjs';

export const FILE = 'docs/risk/failure-walk.md';
const RUN = 'docs/operations/run-process.md';
export const COLUMNS = ['Step', 'Words', 'How it fails', 'What happens then', 'How we would notice', 'S', 'O', 'D', 'AP', 'Held by', 'Risk'];
export const WORDS = ['none', 'twice', 'late', 'wrong', 'too many'];
const RANK = ['C', 'H', 'M', 'L'];
/** Answers, sign-in and the steps of our own work (a push, a build). Every other operation is walked when it changes
 *  something, also one that this list has never heard of. */
export const OWN_WORK = /^(http\.\d{3}|access\.\w+|git\.\w+|github\.\w+|builds\.\w+|build|guard|wrangler\.\w+|mock\.\w+)$/;
const READS = /^(http\.get|d1\.select|r2\.(get|head|list)|fetch\.get)$/;
/** Steps that stay inside the app. A small feature leaves them out; what leaves the app cannot be taken back. A key that
 *  this list has never heard of counts as leaving. */
export const INSIDE = /^(http|d1|r2|do)\./;
/** A step of the weekly run (R5, R-RSK), but not the end of a requirement (F012-R5). */
const RUN_STEP = /(?<![\w-])R(?:\d{1,2}|-[A-Z]{3})\b/g;

export const clean = (s = '') => s.replace(/\*\*|`/g, '').trim();
export const filled = (s) => !/^<.*>$/.test(s) && /[\p{L}\d]/u.test(s) && !/\b(TBD|TBC|TODO)\b|\?\?/.test(s);
const listed = (cell) => cell.split(/\s*,\s*/).filter(Boolean);
/** Whether the text of a message starts with these words, whole words only. */
export const starts = (text, words) => text === words || text.startsWith(`${words} `);

/** Everything the checks need, as plain data. */
export function readWalk(root, owner = CONFIG.app?.owner ?? '') {
  const read = (path) => (existsSync(join(root, path)) ? readFileSync(join(root, path), 'utf8') : '');
  const gates = readGates(root, owner), { model } = gates, rows = [], unread = [];
  const steps = [...model.sequences.values()].flatMap((d) => d.messages.filter((x) => !x.answer).map((x) => ({
    feature: d.id.split('-')[0], diagram: d.id, name: `${d.id} ${clean(x.text)}`, key: clean(x.key), text: clean(x.text), internal: x.internal, from: x.from, to: x.to, file: d.file, line: x.line,
  })));
  for (const { file } of model.specs) for (const t of tables(read(file))) {
    if (!isHead(t, COLUMNS)) { if (/^Failure walk$/i.test(t.heading)) unread.push({ file, line: t.line }); continue; }
    for (const { cells, line } of t.rows) {
      const [step, words, fails, effect, notice, s, o, d, ap, held, risk] = cells.map(clean);
      const named = step.split(/\s*;\s*(?=F)/).map((name) => {
        const [diagram, ...rest] = name.split(/\s+/), text = rest.join(' ');
        return { name, diagram, steps: steps.filter((x) => x.diagram === diagram && starts(x.text, text)) };
      });
      rows.push({ step, named, words: listed(words.toLowerCase()), fails, cannot: fails.match(/^Cannot\b:?\s*(.*)$/i)?.[1], effect, notice, s: Number(s), o: Number(o), d: Number(d), ap, held, risk, file, line, cells: cells.length });
    }
  }
  const { risks, policy } = readRisks(root, owner), before = read(FILE).match(/^Designed before this walk:\s*(.*)$/m)?.[1] ?? '';
  return {
    root, gates, model, steps, rows, unread,
    older: before.replace(/\.$/, '').split(/\s*[,;]\s*/).filter((x) => x && !/^none$/i.test(x)),
    ap: policy.ap,
    risks: new Map(risks.map((r) => [r.id, r])),
    runSteps: new Set(tables(read(RUN)).flatMap((t) => t.rows.map((r) => clean(r.cells[0])))),
  };
}

/** Whether the program asks for this step: it changes something, and the feature is not too small for it. */
const asked = (q, x) => !x.internal && !OWN_WORK.test(x.key) && !READS.test(x.key) && (sizeOf(q.gates, x.feature) !== 'small' || !INSIDE.test(x.key));
const rowsOf = (q, x, word) => q.rows.filter((r) => r.words.includes(word) && r.named.some((n) => n.steps.includes(x)));

/** The questions of a feature that nobody asked: {step, words}. An empty list is no proof that the answers are true. */
export const missing = (q, feature) => q.steps.filter((x) => x.feature === feature && asked(q, x))
  .map((x) => ({ step: x, words: WORDS.filter((w) => !rowsOf(q, x, w).length) })).filter((x) => x.words.length);

/** Reading steps without a row. The program cannot tell whether something is decided on what they return. */
export const readsLeft = (q, feature) => q.steps.filter((x) => x.feature === feature && READS.test(x.key) && !q.rows.some((r) => r.named.some((n) => n.steps.includes(x))));

/** The features with a drawing that the walk is for. */
export const walked = (q) => [...new Set(q.steps.map((x) => x.feature))].filter((f) => !q.older.includes(f) && !q.gates.ended.has(f)).sort();
/** The rated failures of a feature, the worst first. */
export const failures = (q, feature) => q.rows.filter((r) => r.cannot === undefined && r.named.some((n) => n.diagram.startsWith(`${feature}-`)))
  .sort((a, b) => RANK.indexOf(a.ap) - RANK.indexOf(b.ap) || b.s - a.s || b.o - a.o || b.d - a.d);

/** What is wrong in one row. */
function rowErrors(q, r) {
  if (r.cells !== COLUMNS.length) return [`has ${r.cells} cells, not ${COLUMNS.length}`];
  if (r.named.some((n) => !/^F\d{3}[a-z]?-S\d+$/.test(n.diagram))) return ['names no step of the form "F012-S1 fetch.post /charges"; delete the rows of the template'];
  const out = [];
  for (const n of r.named) {
    const texts = [...new Set(n.steps.map((x) => x.text))];
    if (!texts.length) out.push(`names "${n.name}", but no message of that diagram starts so`);
    if (texts.length > 1) out.push(`names "${n.name}", which fits ${texts.length} messages: ${texts.join('; ')}. Take more words, or name each one, parted by a semicolon`);
  }
  if (!r.words.length) out.push(`names none of the words ${WORDS.join(', ')}`);
  for (const w of r.words) if (!WORDS.includes(w)) out.push(`has "${w}" under "Words", which is none of ${WORDS.join(', ')}`);
  if (r.cannot !== undefined) {
    if (!filled(r.cannot)) out.push('says "Cannot" and gives no reason');
    if (r.words.includes('none')) out.push('says that the step cannot fail to happen; every step can');
    for (const w of r.words) if (r.named.some((n) => n.steps.some((x) => rowsOf(q, x, w).some((y) => y.cannot === undefined)))) out.push(`says "Cannot" for "${w}", but another row says how it happens`);
    return out;
  }
  for (const [name, text] of [['How it fails', r.fails], ['What happens then', r.effect], ['How we would notice', r.notice]]) if (!filled(text)) out.push(`has nothing under "${name}"`);
  const wrong = ['s', 'o', 'd'].filter((k) => !Number.isInteger(r[k]) || r[k] < 1 || r[k] > 10);
  if (wrong.length) return [...out, `has no whole number from 1 to 10 under ${wrong.join(', ').toUpperCase()}`];
  const right = q.ap(r.s, r.o, r.d);
  if (r.ap === 'C' ? r.s !== 10 : r.ap !== right) out.push(r.ap === 'C' ? `is Critical with severity ${r.s}; C needs 10` : `has the priority "${r.ap}", but ${METHOD} s. 5.4 gives ${right || 'none'} for S ${r.s}, O ${r.o}, D ${r.d}`);
  const held = idsIn(r.held), known = (id) => q.model.nfrs.has(id) || q.model.threats.has(id) || (q.model.requirements.has(id) && !q.model.requirements.get(id).withdrawn);
  for (const id of held) if (!known(id)) out.push(`names ${id} under "Held by", which is no requirement in force`);
  const seen = (r.notice.match(RUN_STEP) ?? []).some((x) => q.runSteps.has(x)) || /\bcheck issue\b/i.test(r.notice);
  if ((r.d === 4 || r.d === 5) && !held.some(known) && !seen) out.push(`claims D ${r.d}, and names no step of the weekly run (R5), no check issue and no requirement; without one, D is 6 or higher`);
  const claims = [r.o <= 2 && `O ${r.o}`, r.d <= 3 && `D ${r.d}`].filter(Boolean);
  if (claims.length && !held.some(known)) out.push(`claims ${claims.join(' and ')}, and names no requirement under "Held by" whose test shows it`);
  const risk = r.risk.match(/^RSK-\d+$/)?.[0], row = q.risks.get(risk), features = [...new Set(r.named.map((n) => n.diagram.split('-')[0]))];
  if (risk ? !row : !/^none\.?$/i.test(r.risk)) out.push(`has "${r.risk}" under "Risk", which is neither a row of ${REGISTER} nor "none"`);
  else if (risk && row.state === 'Closed') out.push(`names ${risk}, which is closed`);
  else if (risk && !features.some((f) => new RegExp(`\\b${f}(?![0-9a-z])`).test(row.source))) out.push(`names ${risk}, whose "Source" does not name ${features.join(' or ')}`);
  else if (!risk && (r.ap !== 'L' || r.s >= 8)) out.push(`has priority ${r.ap} and severity ${r.s}, and needs a row in ${REGISTER}`);
  return out;
}

/** A question that nobody asked, or an answer that claims too much: one sentence each. An empty list is a pass. */
export function formErrors(q) {
  const out = [];
  for (const f of q.older.filter((x) => !q.gates.ended.has(x))) {
    const at = q.gates.features.get(f)?.stage;
    if (at === undefined) out.push(`${FILE}:1 "${f}" on the line "Designed before this walk:" is no feature of the register`);
    else if (at < 3) out.push(`${FILE}:1 ${f} is on the line "Designed before this walk:", but stands at M${at} in the register`);
  }
  if (q.ap(10, 10, 10) !== 'H') out.push(`${METHOD}:1 the Action Priority table of s. 5.4 was not found`);
  for (const x of q.unread) out.push(`${x.file}:${x.line} the table "Failure walk" has other columns than ${COLUMNS.join(', ')}`);
  for (const r of q.rows) for (const text of rowErrors(q, r)) out.push(`${r.file}:${r.line} the failure "${r.step} | ${r.words.join(', ')}" ${text}`);
  for (const f of walked(q)) if ((q.gates.features.get(f)?.stage ?? 0) >= 3) {
    for (const { step, words } of missing(q, f)) out.push(`${step.file}:${step.line} nobody asked how "${step.name}" fails: ${words.join(', ')}`);
  }
  return out;
}
