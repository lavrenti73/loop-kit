// The questions of each role (docs/requirements/role-questions.md): can the data of the app answer what a person wants
// to know? `readRoles` parses the file, `formErrors` says which rows break its form or claim more than the repository
// shows (these fail `npm run check` and `npm run trace`), `notes` says what a person may want to look at. NF-OPS32.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { col, loadModel, tables } from './trace/model.mjs';
import { allQuestions, isHead, plain, rowErrors, topicsOf } from './questions.mjs';

export const FILE = 'docs/requirements/role-questions.md';
const REGISTER = 'docs/requirements/feature-register.md', SPECS = 'docs/specs';
export const ANSWERS = ['Yes', 'Partly', 'No', 'Left open', 'Not asked yet', 'Does not apply'];
export const COLUMNS = ['ID', 'Question', 'How they want to see it', 'Today', 'With approved designs', 'What answers it', 'What is missing, or why not'];
const KEYS = ['id', 'question', 'form', 'today', 'later', 'by', 'missing'];
export const GAP_COLUMNS = ['Gap', 'Questions', 'Why it matters', 'Proposal', 'Decision'];
export const WISH_COLUMNS = ['Wishes', 'Questions', 'The conflict', 'A way to hold both', 'Decision'];
const RANK = { No: 0, Partly: 1, Yes: 2 };
const idsIn = (text) => text.match(/\bRQ-\d+\b/g) ?? [];

/** Empties each block comment that starts a line, and keeps its line ends, so that line numbers stay right. */
const withoutComments = (text) => text.replace(/^[ \t]*\/\*[\s\S]*?\*\//gm, (x) => x.replace(/[^\n]/g, ''));

/**
 * Whether the test that starts the text runs each time. One that is switched off proves nothing: test.skip, test.todo,
 * or an option `skip` or `todo` other than false. A condition counts as off, because the test may then not run. The
 * forms that it does not see, such as a suite around the test that is off, stand in role-questions.md s. 1.
 */
function isOn(text, label) {
  const head = text.match(/^\s*(?:test|it)(?:\.only)?\(\s*['"`]/)?.[0]; // none: test.skip, test.todo, or in a comment
  if (!head || !text.startsWith(label, head.length)) return false;
  const options = text.slice(head.length + label.length).split(/=>|\bfunction\b/, 1)[0];
  return !/[{,]\s*['"]?(?:skip|todo)['"]?\s*(?:[,}]|:(?!\s*(?:false|undefined)\s*[,}]))/.test(options);
}

/** Of the labels of the trace model, those whose test runs each time. The map of qualities reads them the same way. */
export function runningLabels(root, labels) {
  const source = new Map();
  return labels.filter(({ file, line, label }) => {
    if (!source.has(file)) source.set(file, withoutComments(readFileSync(join(root, file), 'utf8')).split('\n'));
    if (file.endsWith('.py')) return !/^\s*#/.test(source.get(file)[line - 1]); // a browser suite has no such options
    return isOn(source.get(file).slice(line - 1).join('\n'), label);
  });
}

/** The specifications: the questions that each one names, and whether it has the line "**Questions**" at all. */
const specsOf = (root) => (existsSync(join(root, SPECS)) ? readdirSync(join(root, SPECS)).filter((f) => f.endsWith('.md')).sort() : []).map((f) => {
  const text = readFileSync(join(root, SPECS, f), 'utf8');
  const lines = text.split('\n').map((x, i) => ({ line: i + 1, ids: idsIn(x) })).filter((x) => x.ids.length);
  return { file: `${SPECS}/${f}`, asked: /^\*\*Questions\*\*/m.test(text), lines };
});

/** Everything the page and the checks need. `owner` replaces the placeholder that `npm run init` fills. */
export function readRoles(root, owner = '') {
  const read = (path) => {
    const text = existsSync(join(root, path)) ? readFileSync(join(root, path), 'utf8') : '';
    return owner ? text.replaceAll('{{' + 'OWNER}}', owner) : text;
  };
  const text = read(FILE);
  const { topics, unread } = topicsOf(text, { columns: COLUMNS, keys: KEYS, prefix: 'RQ' });
  const roles = topics.map(({ name, line, lines, questions }) => {
    const said = (word) => lines.map((x) => x.match(new RegExp(`^${word}:\\s*(.+)$`))?.[1].trim()).find(Boolean) ?? '';
    const none = said('No such role');
    return {
      name, line, none, spoken: said('Spoken to'),
      about: lines.filter((x) => !/^(Spoken to|No such role):/.test(x)).join(' '),
      questions: questions.map((x) => {
        const q = { ...x, today: plain(x.today), later: plain(x.later) };
        const untouched = q.today === 'Not asked yet' && q.later === 'Not asked yet';
        return none && untouched ? { ...q, today: 'Does not apply', later: 'Does not apply', missing: none } : q;
      }),
    };
  });
  const list = (columns, keys) => (tables(text).find((t) => isHead(t, columns))?.rows ?? null)
    ?.map(({ cells, line }) => ({ ...Object.fromEntries(keys.map((k, i) => [k, cells[i] ?? ''])), line, cells: cells.length }));
  const maturity = tables(read(REGISTER)).filter((t) => col(t, 'F') === 0 && col(t, 'Maturity') > 0)
    .flatMap((t) => t.rows.map((r) => [plain(r.cells[0]), plain(r.cells[col(t, 'Maturity')] ?? '')]));
  return {
    answered: text.match(/^Last answered:\s*(.+)$/m)?.[1].trim() ?? '',
    topics: roles,
    unread,
    gaps: list(GAP_COLUMNS, ['name', 'questions', 'why', 'proposal', 'decision']),
    wishes: list(WISH_COLUMNS, ['name', 'questions', 'why', 'proposal', 'decision']),
    approved: new Set(maturity.filter(([, m]) => /^M3\b/.test(m)).map(([f]) => f)),
    tested: new Set(runningLabels(root, loadModel(root).labels.filter((l) => /\bRQ-\d/.test(l.label))).flatMap((l) => idsIn(l.label))),
    specs: specsOf(root),
  };
}

/** What is wrong with the two answers of one question, as sentences without its ID. */
function answerErrors(q, x) {
  const { today, later, by, missing } = x, out = [];
  for (const [name, value] of [['Today', today], ['With approved designs', later]]) {
    if (!ANSWERS.includes(value)) out.push(`has "${value}" under "${name}", which is none of: ${ANSWERS.join(', ')}`);
  }
  if (out.length) return out;
  if (today === 'Left open') return ['says "Left open" under "Today"; that word belongs under "With approved designs"'];
  const whole = ['Not asked yet', 'Does not apply'].find((a) => (today === a) !== (later === a));
  if (whole) return [`says "${whole}" in one of the two answers only`];
  if (today === 'Not asked yet') return by || missing ? ['is not asked yet, but has text in the last two cells, so somebody did look'] : [];
  if (today === 'Does not apply') return missing ? [] : ['does not apply, and gives no reason in the last cell'];

  if (RANK[later] < RANK[today] || (today === 'Yes' && later === 'Left open')) out.push(`is answered worse with the approved designs (${later}) than today (${today})`);
  if (today === 'Yes' && !q.tested.has(x.id)) out.push('says Yes under "Today", but no test that runs names it in its title');
  if (RANK[today] > 0 && !/`[^`]+`/.test(by)) out.push('names no table and field in "What answers it", in code marks');
  if (RANK[later] > RANK[today] && !(by.match(/\bF\d{3}[a-z]?\b/g) ?? []).some((f) => q.approved.has(f))) {
    out.push('will be answered better, but "What answers it" names no feature of the register at M3, approved and not built');
  }
  if (later !== 'Yes' && !missing) out.push(later === 'Left open' ? 'is left open, and gives no reason in the last cell' : 'does not say in the last cell what is missing');
  return out;
}

/** The rows that break the form or claim more than the repository shows: one sentence each. An empty list is a pass. */
export function formErrors(q) {
  const out = [], all = allQuestions(q), byId = new Map(all.map((x) => [x.id, x]));
  const say = (line, text) => out.push(`${FILE}:${line} ${text}`);
  for (const t of q.unread) say(t.line, t.why);
  rowErrors(all, { columns: COLUMNS, prefix: 'RQ', say });
  if (!q.answered) say(1, 'the line "Last answered:" is missing');
  for (const t of q.topics) {
    if (!t.spoken && !t.none) say(t.line, `the role "${t.name}" has no line "Spoken to:" or "No such role:"`);
    if (t.none && t.questions.some((x) => x.today !== 'Does not apply')) say(t.line, `the role "${t.name}" does not exist, but one of its questions has an answer`);
  }
  for (const x of all) for (const text of answerErrors(q, x)) say(x.line, `${x.id} ${text}`);
  if (/^never\b/i.test(q.answered) && all.some((x) => x.today in RANK)) say(1, 'questions have an answer, but "Last answered:" says never');
  for (const [rows, columns] of [[q.gaps, GAP_COLUMNS], [q.wishes, WISH_COLUMNS]]) {
    if (!rows) say(1, `no table with the columns ${columns.join(', ')}`);
    for (const g of rows ?? []) {
      if (g.cells !== columns.length) say(g.line, `"${g.name}" has ${g.cells} cells, not ${columns.length}`);
      if (!idsIn(g.questions).length) say(g.line, `"${g.name}" names no question`);
      if (!g.why || !g.proposal) say(g.line, `"${g.name}" lacks "${columns[g.why ? 3 : 2]}"`);
      for (const id of idsIn(g.questions)) {
        const x = byId.get(id);
        if (!x) say(g.line, `"${g.name}" names ${id}, which is not in the list`);
        else if (rows === q.gaps && !['No', 'Partly'].includes(x.later)) say(g.line, `"${g.name}" is no gap for ${id}, which says "${x.later}"`);
      }
    }
  }
  for (const s of q.specs) for (const { line, ids } of s.lines) for (const id of ids) if (!byId.has(id)) out.push(`${s.file}:${line} names ${id}, which is not in ${FILE}`);
  return out;
}

/** What a person may want to look at. It fails nothing. */
export function notes(q) {
  const all = allQuestions(q), inGap = new Set((q.gaps ?? []).flatMap((g) => idsIn(g.questions)));
  const out = all.filter((x) => x.later === 'No' && !inGap.has(x.id)).map((x) => `${x.id} has no answer and stands in no gap: ${x.question}`);
  const mute = q.specs.filter((s) => !s.asked).map((s) => s.file);
  if (mute.length) out.push(`no line "**Questions**" in: ${mute.join(', ')}`);
  const silent = q.topics.filter((t) => !t.none && /^nobody\b/i.test(t.spoken)).map((t) => t.name);
  if (silent.length) out.push(`nobody of these roles was asked: ${silent.join(', ')}`);
  const waiting = all.filter((x) => x.today === 'Not asked yet').length;
  if (waiting) out.push(`${waiting} of ${all.length} questions are not asked yet`);
  return out;
}
