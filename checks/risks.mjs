// The risk register (docs/risk/risk-register.md): `readRisks` parses it with the scales and the Action Priority table of
// risk-management.md s. 5, `formErrors` says which rows break the form (these fail `npm run check` and `npm run trace`),
// `notes` says what a person may want to look at. Columns are found by name, so a project may add its own. NF-OPS35.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { col, tables } from './trace/model.mjs';
import { plain } from './questions.mjs';

export const FILE = 'docs/risk/risk-register.md', METHOD = 'docs/risk/risk-management.md';
export const RANK = ['C', 'H', 'M', 'L'];
export const STATES = ['Proposed', 'Treating', 'Accepted', 'Closed'];
/** The columns of the register, and the name that the code gives each one. */
export const COLUMNS = {
  ID: 'id', Cat: 'cat', 'Risk: cause, event, effect': 'risk', Source: 'source', 'Obj.': 'objectives', S: 's', O: 'o', D: 'd', AP: 'ap',
  'How we would notice': 'notice', 'Controls in place': 'controls', 'Treatment: option, action, owner, due': 'treatment',
  'Accepted by': 'by', Review: 'interval', 'Triggers for an early review': 'triggers', 'Last review': 'last', 'Next review': 'next', State: 'state',
};
export const PLAIN = { ID: 'id', 'In plain words': 'title', 'What it would mean': 'means', 'What protects us today': 'guard', 'What is planned': 'plan' };
const WORDS = 20;
const has = (t, names) => names.every((x) => col(t, x) >= 0);

/** The policy of risk-management.md: ap(s, o, d) from its table, and the words of each scale. */
function policyOf(text) {
  const all = tables(text), find = (...names) => all.find((t) => has(t, names));
  const range = (cell) => {
    if (/^any$/i.test(cell)) return [1, 10];
    const [from, to = from] = cell.match(/\d+/g)?.map(Number) ?? [];
    return [from, to];
  };
  const inside = (n, [from, to]) => n >= from && n <= to;
  const matrix = all.find((t) => has(t, ['S', 'O']) && t.headers.some((h) => /^D \d/.test(h)));
  const ap = (s, o, d) => {
    const row = matrix?.rows.find(({ cells }) => inside(s, range(cells[0])) && inside(o, range(cells[1])));
    const at = matrix?.headers.findIndex((h) => /^D \d/.test(h) && inside(d, range(h.slice(2))));
    return row && at > 0 ? plain(row.cells[at] ?? '') : '';
  };
  const words = (letter) => new Map((find(letter, 'Meaning')?.rows ?? []).map(({ cells }) => [Number(cells[0]), cells[1] ?? '']));
  const severity = all.find((t) => t.headers[0] === 'S' && t.headers.some((h) => /\bO1\b/.test(h)));
  const effect = (s, objectives) => {
    const row = severity?.rows.find(({ cells }) => Number(cells[0]) === s);
    return row ? severity.headers.map((h, i) => (i && objectives.some((o) => new RegExp(`\\b${o}\\b`).test(h)) ? row.cells[i] : '')).filter(Boolean).join('; or: ') : '';
  };
  const categories = new Map((find('Code', 'Category')?.rows ?? []).map(({ cells }) => [plain(cells[0]), (cells[1] ?? '').split(':')[0]]));
  const objectives = new Map((find('Code', 'Objective')?.rows ?? []).map(({ cells }) => { // the cell holds both: "O2 Safe data"
    const [code, ...name] = plain(cells[0]).split(' ');
    return [code, name.join(' ')];
  }));
  return { ap, effect, often: words('O'), noticed: words('D'), categories, objectives };
}

/** Everything the page and the checks need. `owner` replaces the placeholder that `npm run init` fills. */
export function readRisks(root, owner = '') {
  const read = (path) => {
    const text = existsSync(join(root, path)) ? readFileSync(join(root, path), 'utf8') : '';
    return owner ? text.replaceAll('{{' + 'OWNER}}', owner) : text;
  };
  const text = read(FILE), all = tables(text), policy = policyOf(read(METHOD));
  const register = all.find((t) => has(t, ['ID', 'S', 'O', 'D', 'AP'])), words = all.find((t) => has(t, Object.keys(PLAIN)));
  const missing = Object.keys(COLUMNS).filter((name) => !register || col(register, name) < 0);
  const simple = (words?.rows ?? []).map(({ cells, line }) => ({ ...Object.fromEntries(Object.entries(PLAIN).map(([name, key]) => [key, plain(cells[col(words, name)] ?? '')])), line }));
  const risks = (register?.rows ?? []).map(({ cells, line }) => {
    const r = Object.fromEntries(Object.entries(COLUMNS).map(([name, key]) => [key, cells[col(register, name)] ?? '']));
    const more = register.headers.flatMap((h, i) => (h in COLUMNS || !cells[i] ? [] : [[h, cells[i]]]));
    const id = plain(r.id), ap = plain(r.ap), state = plain(r.state).match(/^\w*/)[0], objectives = r.objectives.match(/\bO\d+\b/g) ?? [];
    const { title = '', means = '', guard = '', plan = '' } = simple.find((x) => x.id === id) ?? {};
    return {
      ...r, id, ap, state, stateText: r.state, s: Number(plain(r.s)), o: Number(plain(r.o)), d: Number(plain(r.d)), title, means, guard, plan, more, line,
      cells: cells.length, waits: state === 'Proposed' && ['C', 'H', 'M'].includes(ap),
      effect: policy.effect(Number(plain(r.s)), objectives), often: policy.often.get(Number(plain(r.o))) ?? '', noticed: policy.noticed.get(Number(plain(r.d))) ?? '',
      category: policy.categories.get(plain(r.cat)) ?? plain(r.cat), harms: objectives.map((o) => policy.objectives.get(o) || o),
    };
  });
  return { risks, missing, width: register?.headers.length ?? 0, simple, policy };
}

/** The worst first: priority, then severity, occurrence and detection. */
export const worstFirst = (risks) => [...risks].sort((a, b) => RANK.indexOf(a.ap) - RANK.indexOf(b.ap) || b.s - a.s || b.o - a.o || b.d - a.d);

/** The rows that break the form: one sentence each, with file and line. An empty list is a pass. */
export function formErrors({ risks, missing, width, simple, policy }) {
  const out = [], seen = new Map();
  const say = (line, text) => out.push(`${FILE}:${line} ${text}`);
  if (missing.length) return [`${FILE}:1 the register lacks the columns ${missing.join(', ')}`];
  for (const r of risks) {
    const bad = (text) => say(r.line, `${r.id} ${text}`);
    if (!/^RSK-[1-9]\d*$/.test(r.id)) bad('is not of the form RSK-<number>');
    if (seen.has(r.id)) bad(`is given twice, first in line ${seen.get(r.id)}`);
    else seen.set(r.id, r.line);
    if (r.cells !== width) { bad(`has ${r.cells} cells, not ${width}`); continue; }
    if (!r.risk) bad('does not say what may happen');
    if (!STATES.includes(r.state)) bad(`has the state "${r.stateText}", which is none of: ${STATES.join(', ')}`);
    const wrong = ['s', 'o', 'd'].filter((k) => !Number.isInteger(r[k]) || r[k] < 1 || r[k] > 10);
    if (wrong.length) bad(`has no whole number from 1 to 10 for ${wrong.join(', ').toUpperCase()}`);
    else if (r.ap === 'C') { if (r.s !== 10) bad(`is Critical (C) with severity ${r.s}; C needs 10`); } else {
      const right = policy.ap(r.s, r.o, r.d);
      if (r.ap !== right) bad(`has the priority "${r.ap}", but the table of ${METHOD} s. 5.4 gives ${right || 'none'} for S ${r.s}, O ${r.o}, D ${r.d}`);
    }
    if (r.state === 'Accepted' && r.ap === 'C') bad('is Critical and accepted; nobody accepts a C');
    if (r.state === 'Accepted' && !r.by) bad('is accepted, but "Accepted by" is empty');
    for (const [name, date] of [['Last review', r.last], ['Next review', r.next]]) if (date && !/^\d{4}-\d\d-\d\d$/.test(date)) bad(`has "${date}" under "${name}", which is no date of the form 2027-01-31`);
  }
  const twice = new Set();
  for (const x of simple) {
    if (!seen.has(x.id)) say(x.line, `"In plain words" names ${x.id}, which is not in the register`);
    if (twice.has(x.id)) say(x.line, `"In plain words" names ${x.id} twice`);
    twice.add(x.id);
    if (Object.values(PLAIN).some((key) => !x[key])) say(x.line, `"In plain words" has an empty cell for ${x.id}`);
  }
  return out;
}

/** What a person may want to look at. It fails nothing. */
export function notes({ risks, simple }, today = new Date().toISOString().slice(0, 10)) {
  const open = risks.filter((r) => r.state !== 'Closed'), ids = (list) => list.map((r) => r.id).join(', ');
  const late = open.filter((r) => r.next && r.next < today), waits = open.filter((r) => r.waits), dark = open.filter((r) => !r.title);
  const hard = simple.filter((x) => Object.values(PLAIN).slice(1).some((key) => x[key].split(/\s+/).length > WORDS || /`|\b[A-Z]+-[A-Z]*\d|\.(md|mjs|js|json)\b/.test(x[key])));
  return [
    waits.length && `${waits.length} wait for the owner's decision: ${ids(waits)}`,
    late.length && `past the date of their review: ${ids(late)}`,
    dark.length && `not in the table "In plain words", so the page shows the text of the register: ${ids(dark)}`,
    hard.length && `a plain line has more than ${WORDS} words in a cell, a file name or an ID: ${ids(hard)}`,
  ].filter(Boolean);
}
