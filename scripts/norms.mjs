#!/usr/bin/env node
// npm run norms: writes the laws and norms of the app as one web page for a person: which ones apply and why, what
// covers them, what is missing, and when to look again (docs/requirements/norms.md s. 3). It reads the repository and
// Git, sends nothing and changes no tracked file.
//
//   npm run norms                    writes dist/norms.html
//   npm run norms -- --out <file>    writes it somewhere else
//   npm run norms -- --notes         only lists what to look at, such as a gap that is late; writes nothing
//
// Exit code 1 when a row breaks the form: the page would then show something wrong, so none is written.
import { isMain } from './is-main.mjs';
import { questionPage, writeQuestions } from './page.mjs';
import { FILE, MAPS, STATES, formErrors, isLate, notes, readNorms } from '../checks/norms.mjs';

/** The groups of the list. Every norm is in exactly one: its state. */
const ABOUT = [
  'Only you decide whether a law or norm applies, and how far. Until then nothing is built for it.',
  'You said that these apply, and something they ask for is missing.',
  'You said that these apply. Nobody has gone through their clauses yet, so nobody knows what is missing.',
  'You said that these apply, and each clause on the list has something that covers it.',
  'These stay on the page, so that the next look sees why they were left out.',
];
/** The Markdown of a cell as plain text: links of two folders would otherwise point to the wrong place. */
const bare = (text) => text.replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1');

export const groups = ({ norms }, today) => STATES.map((name, i) => ({
  name, about: ABOUT[i],
  questions: norms.filter((n) => n.state === name).map((n) => ({
    ...n, question: bare(n.title),
    clauses: n.clauses.map((c) => ({ clause: c.clause, title: bare(c.title), cover: bare(c.cover), said: bare(c.said), state: c.state, deadline: c.deadline, late: isLate(c, today) })),
  })),
})).filter((g) => g.questions.length);

/** The page as one HTML text. No text of the project can end the script it stands in. */
export const page = (facts, q, today) => questionPage(new URL('./norms/', import.meta.url), { ...facts, file: FILE, maps: MAPS, topics: groups(q, today) });

if (isMain(import.meta.url)) {
  writeQuestions(process.argv.slice(2), {
    name: 'norms',
    file: 'norms.html',
    read: readNorms,
    formErrors,
    notes,
    page,
    count: ({ norms }) => `${norms.length} laws and norms, ${norms.filter((n) => n.applies === 'open').length} not decided yet`,
  });
}
