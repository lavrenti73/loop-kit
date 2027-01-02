// The owner's card for an incident: read from docs/operations/incidents.md (s. 3 and 8) and from the section "The
// owner's own steps" of the platform package's recovery.md. `readCard` parses, `formErrors` says what would make the
// card wrong or too long (these fail `npm run check` and `npm run trace`), `notes` says what a person may want to look
// at (these fail nothing). NF-OPS37.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CONFIG } from './config.mjs';
import { isHead, plain } from './questions.mjs';
import { tables } from './trace/model.mjs';
import { fill, values } from '../scripts/init.mjs';

export const FILE = 'docs/operations/incidents.md';
export const COLUMNS = ['Step', 'Who decides', 'In plain words'];
export const DECIDES = ['Anybody', 'Thread alone', "Owner's word", 'Only the owner'];
/** The headings of the card in FILE, and their names in the data. */
export const PARTS = {
  First: 'first',
  'No answer after 10 minutes': 'alone',
  'Please do not': 'not',
  'You will be asked': 'asked',
  'If somebody may have your password': 'password',
};
const CARD = "The owner's card", STEPS = "The owner's own steps";
export const MOST_WORDS = 350;

/** The lines below the heading of that level and name, up to the next heading of the same or a higher level; null if none. */
function section(text, level, name) {
  const lines = text.split('\n'), head = new RegExp(`^#{${level}} (?:\\d+\\. )?(.*)$`);
  const at = lines.findIndex((l) => l.match(head)?.[1].trim() === name);
  if (at < 0) return null;
  const rest = lines.slice(at + 1), end = rest.findIndex((l) => new RegExp(`^#{1,${level}} `).test(l));
  return (end < 0 ? rest : rest.slice(0, end)).join('\n').trim();
}

const stepsOf = (text) => (text ?? '').split('\n').map((l) => l.match(/^\d+\. (.+)$/)?.[1].trim()).filter(Boolean);

/** Everything the card and the checks need. Placeholders that `npm run init` fills are filled from `config`. */
export function readCard(root, _owner = '', config = CONFIG) {
  const read = (path) => (existsSync(join(root, path)) ? fill(readFileSync(join(root, path), 'utf8'), values(config)).out : null);
  const recovery = `packages/${config.packages?.platform ?? ''}/recovery.md`;
  const plan = read(FILE), platform = read(recovery), card = plan && section(plan, 2, CARD);
  const table = plan && tables(plan).find((t) => isHead(t, COLUMNS));
  return {
    recovery,
    found: { plan: plan !== null, platform: platform !== null, card: Boolean(card), table: Boolean(table) },
    parts: Object.fromEntries(Object.entries(PARTS).map(([name, key]) => [key, (card && section(card, 3, name)) || ''])),
    steps: stepsOf(platform && section(platform, 2, STEPS)),
    tried: platform?.match(/^Last tried:\s*(.+)$/m)?.[1].trim() ?? '',
    decisions: (table?.rows ?? []).map(({ cells, line }) => ({ line, step: plain(cells[0] ?? ''), who: plain(cells[1] ?? ''), words: plain(cells[2] ?? '') })),
  };
}

const cardText = (q) => [...Object.values(q.parts), ...q.steps].join('\n');
export const wordsOf = (q) => (cardText(q).match(/[\p{L}\p{N}][\p{L}\p{N}.'-]*/gu) ?? []).length;

/** What would make the card wrong, incomplete or too long: one sentence each. An empty list is a pass. */
export function formErrors(q) {
  const out = [];
  if (!q.found.plan) return [`${FILE} is missing`];
  if (!q.found.card) out.push(`${FILE}: no section "${CARD}"`);
  else for (const [name, key] of Object.entries(PARTS)) if (!q.parts[key]) out.push(`${FILE}: the card has no text under "${name}"`);
  if (!q.found.platform) out.push(`${q.recovery} is missing: the card could not say how to go back without Claude`);
  else {
    if (!q.steps.length) out.push(`${q.recovery}: no numbered steps under "${STEPS}"`);
    if (!q.tried) out.push(`${q.recovery}: the line "Last tried:" is missing`);
  }
  if (!q.found.table) out.push(`${FILE}: no table with the columns ${COLUMNS.join(', ')}`);
  for (const d of q.decisions) {
    if (!DECIDES.includes(d.who)) out.push(`${FILE}:${d.line} "${d.step}" is decided by "${d.who}", which is none of: ${DECIDES.join(', ')}`);
    if (!d.words) out.push(`${FILE}:${d.line} "${d.step}" has no plain words`);
  }
  if (q.found.table) for (const who of DECIDES) if (!q.decisions.some((d) => d.who === who)) out.push(`${FILE}: no step is decided by "${who}"`);
  const text = cardText(q), left = text.match(/\{\{\w+\}\}/)?.[0];
  if (left) out.push(`the card still holds ${left}: fill loop.config.json`);
  if (/\]\(/.test(text)) out.push('the card holds a link; it must also work on paper');
  if (wordsOf(q) > MOST_WORDS) out.push(`the card has ${wordsOf(q)} words, more than ${MOST_WORDS}`);
  return out;
}

export const neverTried = (q) => /^never\b/i.test(q.tried);
/** What a person may want to look at. It fails nothing. */
export const notes = (q) => (neverTried(q) ? [`nobody has tried the steps of ${q.recovery} yet`] : []);
