// The joints between two parts (docs/verification/integration.md): was each connection described before it was built, and
// was it tested with the real neighbour, one at a time? `readJoints` reads the table "Joints" of each specification, the
// messages of its sequence diagrams and the labels of the tests. `formErrors` says which connection has no row, which row
// says too little, and which joint was added before the one above it held (these fail `npm run check` and
// `npm run trace`). It is the part of the phase gates D and E that a program can see. NF-OPS45.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { CONFIG } from './config.mjs';
import { RE, idsIn, tables } from './trace/model.mjs';
import { isHead } from './questions.mjs';
import { filled as hasText, isDate, older, parts, rowOf, sizeOf } from './phase-gates.mjs';
import { INSIDE, OWN_WORK, WORDS, clean, filled, readWalk, starts } from './failure-walk.mjs';
import { runningLabels } from './role-questions.mjs';

export const FILE = 'docs/verification/integration.md';
const PROCESS = 'docs/architecture/diagrams/DG-12-process.md';
export const COLUMNS = ['Joint', 'From, to', 'Call', 'Messages', 'What passes', 'At most', '"Nothing" means', 'Stand-in', 'Left out'];
/** The word of the test in which both parts work. The other five are those of the failure walk. */
export const JOINED = 'joined';
const TODAY = new Date(Date.now() + 14 * 3600e3).toISOString().slice(0, 10); // in the time zone that is furthest ahead

/** What a test label says it tries at its joints: the words between the IDs and the first colon. */
export function wordsOf(label, ids) {
  const words = label.split(':')[0].trim().split(/[\s,]+/).slice(ids.length).join(' ');
  return words.replace(/too many/g, 'too_many').split(' ').filter(Boolean).map((w) => w.replace('_', ' '));
}

/** Everything the checks need, as plain data. */
export function readJoints(root, owner = CONFIG.app?.owner ?? '') {
  const read = (path) => (existsSync(join(root, path)) ? readFileSync(join(root, path), 'utf8') : '');
  const walk = readWalk(root, owner), { model, gates } = walk, unread = [];
  for (const { file } of model.specs) for (const t of tables(read(file))) {
    if ((/^Joints$/i.test(t.heading) || t.headers[0] === 'Joint') && !isHead(t, COLUMNS)) unread.push({ file, line: t.line });
  }
  const joints = [...model.joints.values()].map(({ id, feature, cells, file, line }) => {
    const [, ends = '', call = '', messages = '', passes = '', most = '', nothing = '', standIn = '', left = ''] = cells;
    const named = /^-?$/.test(messages) ? [] : messages.split(/\s*;\s*(?=F)/).map((name) => {
      const [diagram, ...rest] = name.split(/\s+/), text = rest.join(' ');
      return { name, steps: walk.steps.filter((x) => x.feature === feature && x.diagram === diagram && starts(x.text, text)) };
    });
    return { id, feature, ends: idsIn(ends).filter((x) => RE.comp.test(x)), call, named, passes, most, nothing, standIn, left, file, line, cells: cells.length };
  });
  const labels = runningLabels(root, model.labels.filter((l) => l.ids.some((x) => RE.joint.test(x)))).map((l) => ({ ...l, words: wordsOf(l.label, l.ids) }));
  return {
    root, walk, model, gates, joints, labels, unread,
    calls: new Set(tables(read(PROCESS)).filter((t) => t.headers[0] === 'No.').flatMap((t) => t.rows.map((r) => clean(r.cells[0])))),
  };
}

/** The words that a joint leaves out, with the reason: "twice, late: it only reads; too many: ...". */
const leftOut = (j) => parts(j.left).flatMap(([words, why]) => words.split(/\s*,\s*/).map((w) => [w.toLowerCase(), why]));
const stage = (q, f) => q.gates.features.get(f)?.stage ?? 0;
const container = (q, id) => q.model.components.get(id)?.container;
/** A module stands for its container, because a drawing may show either. */
const same = (q, a, b) => a === b || container(q, a) === b || container(q, b) === a;
const between = (q, j, x) => j.ends.length === 2 && same(q, j.ends[0], x.from) && same(q, j.ends[1], x.to);
/** Whether gate E accepted the uncertainty about this stand-in (E5), and the joint names the same risk. */
const accepted = (q, j) => parts(rowOf(q.gates, j.feature, 'E')?.accepted ?? 'none').some(([id, risk]) => id === 'E5' && idsOfRisks(j.standIn).includes(risk));
const idsOfRisks = (text) => text.match(/\bRSK-\d+\b/g) ?? [];

/** A joint inside the app. What has left the app cannot be taken back, so the others are asked more. */
const inside = (j) => j.named.every((n) => n.steps.every((x) => INSIDE.test(x.key)));
/** The words that a joint needs a test for. In a small feature, a joint inside the app needs the first one only. */
export const wanted = (q, j) => [JOINED, ...(sizeOf(q.gates, j.feature) === 'small' && inside(j) ? [] : WORDS.filter((w) => !leftOut(j).some(([x]) => x === w)))];
/** The words that no running test names yet. */
export const open = (q, j) => wanted(q, j).filter((w) => !q.labels.some((l) => l.ids.includes(j.id) && l.words.includes(w)));
/** Whether the next joint may be added: every word has its test. */
export const holds = (q, j) => !open(q, j).length;
/** The day on which the stand-in was last compared with the real part, or ''. */
export const compared = (j) => j.standIn.match(/\bcompared (\d{4}-\d\d-\d\d)\b/)?.[1] ?? '';
const needsComparison = (j) => !/^none\b/i.test(j.standIn) && !compared(j);

export const jointsOf = (q, f) => q.joints.filter((j) => j.feature === f);
/** The messages between two parts that no joint names. Steps of our own work and a sign-in are no joints of the app. */
export const unnamed = (q, f) => q.walk.steps.filter((x) => x.feature === f && !x.internal && !OWN_WORK.test(x.key) && !jointsOf(q, f).some((j) => between(q, j, x) && j.named.some((n) => n.steps.includes(x))));
/** The failure of highest priority that the walk found on a message of this joint. */
export const worst = (q, j) => q.walk.rows.filter((r) => r.cannot === undefined && r.named.some((n) => n.steps.some((x) => j.named.some((m) => m.steps.includes(x)))))
  .sort((a, b) => 'CHML'.indexOf(a.ap) - 'CHML'.indexOf(b.ap) || b.s - a.s)[0];

/** The features whose joints are asked for: those with a drawing or a joint that did not pass gate E before it existed. */
export const joined = (q) => [...new Set([...q.walk.steps.map((x) => x.feature), ...q.joints.map((j) => j.feature)])].filter((f) => !older(q.gates, f, 'E') && !q.gates.ended.has(f)).sort();

/** For a reader: imports between two files of `src/` that a feature uses and that no joint names. It fails nothing. */
export function importsLeft(q, f) {
  const files = new Map([...q.model.components.values()].filter((c) => /^file:src\//.test(c.anchor)).map((c) => [c.anchor.slice(5), c.id])), out = [];
  const used = new Set([...q.model.requirements.values()].filter((r) => r.feature === f && !r.withdrawn).flatMap((r) => idsIn(r.alloc)));
  for (const [file, id] of files) {
    if (!used.has(id) || !existsSync(join(q.root, file))) continue;
    for (const [, path] of readFileSync(join(q.root, file), 'utf8').matchAll(/^\s*(?:import|export)\b[^'"]*['"](\.[^'"]+)['"]/gm)) {
      const to = files.get(posix.join(dirname(file), path));
      if (to && !q.joints.some((j) => j.ends[0] === id && j.ends[1] === to)) out.push(`${id} -> ${to}`);
    }
  }
  return [...new Set(out)];
}

/** What is wrong in one row. */
function rowErrors(q, j) {
  if (j.cells !== COLUMNS.length) return [`has ${j.cells} cells, not ${COLUMNS.length}`];
  const out = [];
  if (j.ends.length !== 2) out.push('names not exactly two parts under "From, to"');
  for (const x of j.ends) if (!q.model.components.has(x)) out.push(`names ${x}, which is not in the component catalogue`);
  if (j.call === 'inside') {
    const [a, b] = j.ends.map((x) => container(q, x) ?? x);
    if (j.ends.length === 2 && a !== b) out.push('says "inside", but its two parts are in different containers');
  } else if (!q.calls.has(j.call)) out.push(`has "${j.call}" under "Call", which is neither "inside" nor a call of Table K in ${PROCESS}`);
  if (!j.named.length && j.call !== 'inside') out.push('names no message of a sequence diagram');
  for (const n of j.named) {
    if (!n.steps.length) out.push(`names "${n.name}", but no message of this feature starts so`);
    else if (!n.steps.some((x) => between(q, j, x))) out.push(`names "${n.name}", which goes from ${n.steps[0].from} to ${n.steps[0].to}`);
  }
  for (const [name, text] of [['What passes', j.passes], ['At most', j.most], ['"Nothing" means', j.nothing], ['Stand-in', j.standIn], ['Left out', j.left]]) if (!filled(text)) out.push(`has nothing under "${name}"`);
  const day = compared(j);
  if (/\bcompared\b/.test(j.standIn) && !isDate(day)) out.push('says "compared" under "Stand-in" without a date of the form 2026-01-31');
  else if (day > TODAY) out.push(`was compared on ${day}, a day that has not come yet`);
  for (const [word, why] of filled(j.left) ? leftOut(j) : []) {
    if (word === JOINED || word === 'none') out.push(`leaves out "${word}"; every joint needs that test`);
    else if (!WORDS.includes(word)) out.push(`leaves out "${word}", which is none of ${WORDS.slice(1).join(', ')}`);
    else if (!hasText(why)) out.push(`leaves out "${word}" and gives no reason`);
    else {
      const row = q.walk.rows.find((r) => r.cannot === undefined && r.words.includes(word) && r.named.some((n) => n.steps.some((x) => between(q, j, x) && j.named.some((m) => m.steps.includes(x)))));
      if (row) out.push(`leaves out "${word}", but the failure walk says how it happens (line ${row.line})`);
    }
  }
  return out;
}

/** A connection without a row, a row that says too little, or a joint added too early: one sentence each. An empty list is a pass. */
export function formErrors(q) {
  const out = [], say = (x, text) => out.push(`${x.file}:${x.line} ${text}`);
  for (const x of q.unread) say(x, `the table "Joints" has other columns than ${COLUMNS.join(', ')}`);
  for (const j of q.joints) for (const text of rowErrors(q, j)) say(j, `the joint ${j.id} ${text}`);
  for (const l of q.labels) {
    const wrong = l.words.filter((w) => w !== JOINED && !WORDS.includes(w));
    if (l.ids.filter((x) => RE.joint.test(x)).length > 1) say(l, `the label "${l.label.slice(0, 60)}" names more than one joint; give each joint its own test`);
    if (!l.words.length || wrong.length) say(l, `the label "${l.label.slice(0, 60)}" names a joint and ${wrong.length ? `"${wrong.join(' ')}"` : 'no word'}; between the IDs and the colon stand one or more of ${[JOINED, ...WORDS].join(', ')}`);
  }
  for (const f of joined(q)) {
    const list = jointsOf(q, f), at = stage(q, f), e = rowOf(q.gates, f, 'E');
    if (rowOf(q.gates, f, 'D') || (at >= 3 && !older(q.gates, f, 'D')) || at >= 4) for (const x of unnamed(q, f)) say(x, `no joint of ${f} names the message "${x.name}" from ${x.from} to ${x.to}`);
    const last = list.findLastIndex((j) => q.labels.some((l) => l.ids.includes(j.id)));
    list.forEach((j, i) => {
      const left = open(q, j).join(', ');
      if (i < last && !holds(q, j)) say(j, `${list[last].id} was added before ${j.id} holds: no test tries ${j.id} ${left}`);
      else if (!holds(q, j) && (at >= 4 || (e && idsIn(e.scope).includes(j.id)))) say(j, `gate E needs a running test of ${j.id} for: ${left}`);
      if (e && idsIn(e.scope).includes(j.id) && needsComparison(j) && !accepted(q, j)) say(j, `gate E is passed, but the stand-in of ${j.id} was not compared with the real part: write "compared <date>", or accept E5 as a risk and name it there`);
    });
  }
  return out;
}
