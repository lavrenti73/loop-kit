#!/usr/bin/env node
// npm run risks: writes the risk register as one web page for a person (docs/risk/risk-register.md, "In plain words").
// It reads the repository and Git, sends nothing and changes no tracked file.
//
//   npm run risks                    writes dist/risks.html
//   npm run risks -- --out <file>    writes it somewhere else
//   npm run risks -- --notes         only lists what to look at, such as a review that is late; writes nothing
//
// Exit code 1 when a row breaks the form: the page would then show something wrong, so none is written.
import { isMain } from './is-main.mjs';
import { questionPage, writeQuestions } from './page.mjs';
import { FILE, METHOD, formErrors, notes, readRisks, worstFirst } from '../checks/risks.mjs';

/** The groups of the list, in the order in which a person needs them. Each open or closed row belongs to one. */
const GROUPS = [
  ['Critical: first of all', 'Nobody may accept these, you neither. That part of the app stays off until it has a stop, an alarm and a plan for the first hour.', (r) => r.waits && r.ap === 'C'],
  ['Waiting for your decision', 'You accept the risk as it is, or you ask for the treatment. Nobody else may decide these.', (r) => r.waits && r.ap !== 'C'],
  ['Being treated', 'Somebody works on these, or they have a date.', (r) => r.state === 'Treating'],
  ['Low, not accepted yet', 'A thread may accept these and tells you once a month. You can object at any time.', (r) => r.state === 'Proposed' && !r.waits],
  ['Accepted', 'The risk stays, and somebody said yes to that.', (r) => r.state === 'Accepted'],
  ['Closed', 'Gone, or held by a check that works.', (r) => r.state === 'Closed'],
];
/** The bands of the grid. Each starts at a rating of the method's scale; a test compares them with the method's tables. */
export const BANDS = {
  bad: [[9, 'Grave'], [7, 'Serious'], [4, 'Noticeable'], [1, 'Small']],
  often: [[1, 'Ruled out'], [2, 'Under 5 % a year'], [4, '5 to 25 % a year'], [6, 'Over 25 % a year'], [8, 'Several times a year or more']],
};
/** The Markdown of a cell as plain text, for a line that holds no links. */
const bare = (text) => text.replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1').replace(/[`*]/g, '');

/** The groups with their risks, as the shared page of a list wants them. Every risk is in exactly one. */
export const groups = ({ risks }) => GROUPS.map(([name, about, belongs]) => ({
  name, about, questions: worstFirst(risks.filter(belongs)).map((r) => ({ ...r, question: bare(r.title || r.risk) })),
})).filter((g) => g.questions.length);

/** The page as one HTML text. No text of the project can end the script it stands in. */
export const page = (facts, q) => questionPage(new URL('./risks/', import.meta.url), { ...facts, file: FILE, method: METHOD, bands: BANDS, topics: groups(q) });

if (isMain(import.meta.url)) {
  writeQuestions(process.argv.slice(2), {
    name: 'risks',
    file: 'risks.html',
    read: readRisks,
    formErrors,
    notes,
    page,
    count: ({ risks }) => `${risks.length} risks, ${risks.filter((r) => r.waits).length} wait for the owner`,
  });
}
