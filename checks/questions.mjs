// The testing questions (docs/verification/test-questions.md) and the table of methods (testing-strategy.md s. 1), read
// from their files. `readQuestions` parses, `formErrors` says which rows break the form of test-questions.md s. 1 (these
// fail `npm run check` and `npm run trace`), `notes` says what a person may want to look at (these fail nothing). NF-OPS31.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tables } from './trace/model.mjs';

export const ANSWERS = ['Proven', 'In part', 'No proof', 'Not built', 'Not asked yet', 'Does not apply'];
export const COLUMNS = ['ID', 'Question', 'Answer', 'What we know', 'What is missing', 'Links'];
export const METHOD_COLUMNS = ['Step', 'Method', 'The question it answers', 'When', 'What it cannot tell', 'Held by', 'Detail'];
export const FILES = {
  questions: 'docs/verification/test-questions.md',
  strategy: 'docs/verification/testing-strategy.md',
  harms: 'docs/verification/must-never-happen.md',
  risks: 'docs/risk/risk-register.md',
};
const plain = (cell) => cell.replace(/\*\*/g, '').trim();
const isHead = (t, names) => names.length === t.headers.length && names.every((x, i) => t.headers[i] === x);

/** The rows whose first cell is an ID of the given form, over all tables of a text. */
const rowsOf = (text, id) => tables(text).flatMap((t) => t.rows.map((r) => r.cells)).filter((c) => id.test(plain(c[0])));

/** A harm is open while its proof is empty or its result is not "Noticed" (must-never-happen.md s. 1, step 6). */
function harmsOf(text) {
  const list = text.replace(/```[\s\S]*?```/g, ''); // the examples in the text are no rows
  const rows = rowsOf(list, /^MN-[A-Z]\d+$/).map(([id, harm, proof = '', broken = '']) => {
    const dropped = /^Dropped \d{4}-\d\d-\d\d\b/.test(plain(proof)); // step 7: the mark stands first in this cell
    return [plain(id), { harm: plain(harm), dropped, open: !dropped && (!plain(proof) || /^Empty\b/.test(plain(proof)) || !/^Noticed\b/.test(plain(broken))) }];
  });
  const ids = rows.map(([id]) => id);
  return { harms: new Map(rows), twice: [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))] };
}

/** Everything the page and the checks need. `owner` replaces the placeholder that `npm run init` fills. */
export function readQuestions(root, owner = '') {
  const read = (path) => {
    const file = join(root, path);
    const text = existsSync(file) ? readFileSync(file, 'utf8') : '';
    return owner ? text.replaceAll('{{' + 'OWNER}}', owner) : text;
  };
  const text = read(FILES.questions), lines = text.split('\n'), topics = [], unread = [];
  for (const t of tables(text)) {
    if (!t.headers.includes('Question') && !t.rows.some((r) => /^TQ-/.test(plain(r.cells[0])))) continue;
    const odd = (why) => unread.push({ line: t.line, why: `the table of "${t.heading}" ${why}` });
    if (!isHead(t, COLUMNS)) { odd(`has other columns than ${COLUMNS.join(', ')}`); continue; }
    let start = t.line - 2; // the heading above the table, whatever its level
    while (start >= 0 && !/^#{1,6}\s/.test(lines[start])) start--;
    if (!/^###\s/.test(lines[start] ?? '')) odd('stands under no heading of its own, "### <topic>"');
    const about = lines.slice(start + 1, t.line - 1).filter((x) => x.trim()).join(' ');
    const questions = t.rows.map(({ cells, line }) => {
      const [id, question, answer, know, missing, links] = COLUMNS.map((_, i) => (cells[i] ?? '').replace(/\\\|/g, '|'));
      return { id: plain(id), question, answer: plain(answer), know, missing, links, line, cells: cells.length };
    });
    topics.push({ name: t.heading, about, questions });
  }
  const methods = tables(read(FILES.strategy)).find((t) => isHead(t, METHOD_COLUMNS));
  return {
    answered: text.match(/^Last answered:\s*(.+)$/m)?.[1].trim() ?? '',
    topics,
    unread,
    methods: (methods?.rows ?? []).map(({ cells }) => {
      const [step, method, asks, when, blind, held, detail] = cells;
      return { step, method, asks, when, blind, held, detail };
    }),
    ...harmsOf(read(FILES.harms)),
    risks: new Set(rowsOf(read(FILES.risks), /^RSK-\d+$/).map((c) => plain(c[0]))),
  };
}

export const allQuestions = (q) => q.topics.flatMap((t) => t.questions);
const idsIn = (links, id) => links.match(id) ?? [];
const harmIds = (x) => idsIn(x.links, /\bMN-[A-Z]\d+\b/g);

/** What each answer must hold: [cell, wanted, message]. */
const NEEDS = {
  Proven: [['know', /`[^`]+`|\]\([^)]+\)|#\d+/, 'names no test, measurement or issue in "What we know", as a link or in code marks']],
  'In part': [['know', /\S/, 'says nothing in "What we know"'], ['missing', /\S/, 'says nothing in "What is missing"']],
  'No proof': [['missing', /\S/, 'does not say in "What is missing" which proof would settle it']],
  'Does not apply': [['know', /\S/, 'gives no reason in "What we know"']],
  'Not asked yet': [['know', /^$/, 'has text in "What we know", so somebody did look'], ['missing', /^$/, 'has text in "What is missing", so somebody did look']],
};

/** The rows that break the form: one sentence each, with file and line. An empty list is a pass. */
export function formErrors(q) {
  const out = [], seen = new Map();
  const say = (line, text) => out.push(`${FILES.questions}:${line} ${text}`);
  for (const t of q.unread) say(t.line, t.why);
  for (const id of q.twice) out.push(`${FILES.harms}:1 ${id} is given twice`);
  if (!allQuestions(q).length) say(1, 'no question was found');
  if (!q.answered) say(1, 'the line "Last answered:" is missing');
  if (!q.methods.length) out.push(`${FILES.strategy}:1 no table with the columns ${METHOD_COLUMNS.join(', ')}`);
  for (const x of allQuestions(q)) {
    if (!/^TQ-[1-9]\d*$/.test(x.id)) say(x.line, `"${x.id}" is not of the form TQ-<number>`);
    if (seen.has(x.id)) say(x.line, `${x.id} is given twice, first in line ${seen.get(x.id)}`);
    else seen.set(x.id, x.line);
    if (x.cells !== COLUMNS.length) say(x.line, `${x.id} has ${x.cells} cells, not ${COLUMNS.length}`);
    if (!x.question) say(x.line, `${x.id} has no question`);
    if (!ANSWERS.includes(x.answer)) say(x.line, `${x.id} has the answer "${x.answer}", which is none of: ${ANSWERS.join(', ')}`);
    for (const [cell, wanted, text] of NEEDS[x.answer] ?? []) if (!wanted.test(x[cell])) say(x.line, `${x.id} (${x.answer}) ${text}`);
    for (const id of harmIds(x)) {
      if (!q.harms.has(id)) say(x.line, `${x.id} names ${id}, which is not in the list of harms`);
      else if (x.answer === 'Proven' && q.harms.get(id).open) say(x.line, `${x.id} says Proven, but the harm ${id} is still open`);
    }
    for (const id of idsIn(x.links, /\bRSK-\d+\b/g)) if (!q.risks.has(id)) say(x.line, `${x.id} names ${id}, which is not in the risk register`);
  }
  if (/^never\b/i.test(q.answered) && allQuestions(q).some((x) => ['Proven', 'In part', 'No proof', 'Not built'].includes(x.answer))) {
    say(1, 'questions have an answer, but "Last answered:" says never');
  }
  return out;
}

/** What a person may want to look at. It fails nothing. */
export function notes(q) {
  const named = new Set(allQuestions(q).flatMap(harmIds));
  const out = [...q.harms].filter(([id, h]) => !h.dropped && !named.has(id)).map(([id, h]) => `${id} stands under no question: ${h.harm}`);
  const waiting = allQuestions(q).filter((x) => x.answer === 'Not asked yet').length;
  if (waiting) out.push(`${waiting} of ${allQuestions(q).length} questions are not asked yet`);
  return out;
}
