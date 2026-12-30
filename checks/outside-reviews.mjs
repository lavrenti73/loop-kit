// The types of outside review (docs/reviews/external/), read from their files. `readReviews` parses, `formErrors` says
// what breaks the form of README.md s. 2 and 7 (these fail `npm run check` and `npm run trace`), `notes` says what a
// person may want to look at (these fail nothing). NF-OPS33.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fields } from '../scripts/closed-tickets.mjs';
import { isHead, plain } from './questions.mjs';
import { tables } from './trace/model.mjs';

export const DIR = 'docs/reviews/external';
export const COLUMNS = ['Type', 'Letter', 'Its file', 'Closed tickets with', 'It judges'];
/** The rows of the table at the head of each type's file, in this order, and their names in the data. */
export const HEAD = {
  'The question': 'question',
  When: 'when',
  'Before it starts': 'before',
  'Add to the line': 'add',
  'You get back': 'back',
  'What it cannot show': 'blind',
};
const NORMS = 'docs/requirements/norms.md', PROGRESS = 'docs/operations/progress';
/** A returned file: <date>-<type>[-<subject>]-<maker>, with the ends that a review may have. */
const RETURNED = /^(\d{4}-\d\d-\d\d)-([a-z]+)-.+$/;

/** Everything the page and the checks need. `owner` replaces the placeholder that `npm run init` fills. */
export function readReviews(root, owner = '') {
  const read = (path) => {
    const file = join(root, path), text = existsSync(file) ? readFileSync(file, 'utf8') : '';
    return owner ? text.replaceAll('{{' + 'OWNER}}', owner) : text;
  };
  const rows = (path) => read(path).trim().split('\n').slice(1).filter(Boolean).map(fields);
  const readme = read(`${DIR}/README.md`), table = tables(readme).find((t) => isHead(t, COLUMNS));
  const names = existsSync(join(root, DIR)) ? readdirSync(join(root, DIR)).sort() : [];
  const found = rows(`${PROGRESS}/findings.csv`).map(([, , file = '']) => file.split('/').at(-1));
  const done = names.filter((n) => n.endsWith('.md') && RETURNED.test(n)).map((name) => {
    const [, date, type] = name.match(RETURNED);
    return { name, date, type, findings: found.filter((f) => f === name).length };
  });
  const types = (table?.rows ?? []).map(({ cells, line }) => {
    const [name = '', letter = '', link = '', tickets = '', judges = ''] = cells.map(plain);
    const file = `${name}.md`, head = tables(read(`${DIR}/${file}`)).find((t) => t.headers[0] === 'About this type');
    const about = Object.fromEntries((head?.rows ?? []).map((r) => [HEAD[plain(r.cells[0])], r.cells[1] ?? '']));
    return { name, letter, link, tickets, judges, line, file, exists: names.includes(file), rows: (head?.rows ?? []).map((r) => plain(r.cells[0])), ...about, done: done.filter((d) => d.type === name).reverse() };
  });
  return {
    line: readme.match(/^> (Read .+)$/m)?.[1] ?? '',
    types,
    done,
    others: names.filter((n) => n.endsWith('.md') && n !== 'README.md' && !RETURNED.test(n)),
    waiting: rows(`${PROGRESS}/closed-tickets.csv`).length,
    norms: tables(read(NORMS)).filter((t) => t.headers[0] === 'ID' && t.headers.includes('Applies'))
      .flatMap((t) => t.rows.map((r) => ({ id: plain(r.cells[0]), norm: plain(r.cells[1] ?? ''), applies: plain(r.cells[t.headers.indexOf('Applies')] ?? '') }))),
  };
}

/** The word that names the subject of a type, as "Norm" in `Norm: <id>.`; '' for a type without one. */
export const subjectOf = (type) => type.add?.match(/^`([A-Z][a-z]+): </)?.[1] ?? '';

/** What breaks the form: one sentence each, with the file. An empty list is a pass. */
export function formErrors(q) {
  const out = [], say = (file, line, text) => out.push(`${DIR}/${file}:${line} ${text}`);
  if (!q.types.length) say('README.md', 1, `no table with the columns ${COLUMNS.join(', ')}`);
  if (!q.line.includes('<type>') || !q.line.includes('<full commit id>')) say('README.md', 1, 'the line that starts a review does not name <type> and <full commit id>');
  const letters = new Map(), seen = new Set(), names = Object.keys(HEAD);
  for (const t of q.types) {
    if (seen.has(t.name)) say('README.md', t.line, `the type "${t.name}" is given twice`);
    seen.add(t.name);
    if (!/^[A-Z]$/.test(t.letter)) say('README.md', t.line, `the type "${t.name}" has "${t.letter}", which is not one capital letter`);
    else if (letters.has(t.letter)) say('README.md', t.line, `"${t.name}" and "${letters.get(t.letter)}" have the same letter ${t.letter}`);
    else letters.set(t.letter, t.name);
    if (t.link !== `[${t.file}](${t.file})`) say('README.md', t.line, `the type "${t.name}" does not link its file ${t.file}`);
    if (!/^(`A\d+`|Every row)$/.test(t.tickets)) say('README.md', t.line, `the type "${t.name}" does not say which closed tickets it takes`);
    if (!t.exists) { say('README.md', t.line, `the type "${t.name}" has no file`); continue; }
    if (t.rows.join() !== names.join()) say(t.file, 1, `the table "About this type" does not have the rows ${names.join(', ')}`);
    for (const [name, key] of Object.entries(HEAD)) if (t.rows.includes(name) && !t[key]) say(t.file, 1, `the row "${name}" is empty`);
    if (t.add && t.add !== 'Nothing' && !subjectOf(t)) say(t.file, 1, 'the row "Add to the line" is neither "Nothing" nor a subject such as `Norm: <id>.`');
  }
  for (const f of q.others) if (!q.types.some((t) => t.file === f)) say(f, 1, 'is no type of the table in README.md s. 2, and no returned review with a date');
  for (const d of q.done) if (!seen.has(d.type)) say(d.name, 1, `names the type "${d.type}", which is not in the table of README.md s. 2`);
  return out;
}

/** What a person may want to look at. It fails nothing. */
export function notes(q) {
  const out = q.types.filter((t) => t.done.length).map((t) => `${t.name}: last done on ${t.done[0].date}`);
  const never = q.types.filter((t) => !t.done.length).map((t) => t.name);
  if (never.length) out.push(`never done: ${never.join(', ')}`);
  if (q.waiting) out.push(`${q.waiting} closed tickets wait for a second look, by the last list`);
  return out;
}
