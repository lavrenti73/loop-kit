#!/usr/bin/env node
// npm run budget: writes the budget as one web page for a person (docs/operations/budget.md s. 6). It reads the
// repository and Git, sends nothing and changes no tracked file.
//
//   npm run budget                    writes dist/budget.html
//   npm run budget -- --out <file>    writes it somewhere else
//   npm run budget -- --notes         only lists what to look at, such as an old price; writes nothing
//
// Exit code 1 when a row breaks the form: the page would then show something wrong, so none is written.
import { isMain } from './is-main.mjs';
import { questionPage, writeQuestions } from './page.mjs';
import { FILE, formErrors, notes, readBudget, waiting } from '../checks/budget.mjs';

/** The groups of the list, in the order in which a person needs them. Each limit and each cost belongs to one. */
const GROUPS = [
  ['Costs that wait for you', 'You approve the amount, or you ask for something cheaper. Nobody else may decide these.', (c) => c.waits],
  ['Approved', 'You said yes to these amounts.', (c) => c.state === 'Approved' && !c.waits],
  ['Free by plan', 'We need these, and by plan they cost nothing.', (c) => c.state === 'Free' && !c.waits],
  ['Ended', 'No longer paid.', (c) => c.state === 'Ended'],
];

/** The groups with their rows, as the shared page of a list wants them. */
export const groups = ({ limits, costs }) => [
  { name: 'Your limits', about: 'The line at which you are asked. Only you set it.', questions: limits.map((l) => ({ ...l, kind: 'limit', question: l.on === 'One time' ? 'What we may buy once' : 'What we may spend each month' })) },
  ...GROUPS.map(([name, about, belongs]) => ({
    name, about, questions: costs.filter(belongs).sort((a, b) => (b.plan ?? Infinity) - (a.plan ?? Infinity) || 0).map((c) => ({ ...c, grows: c.kind, kind: 'cost', question: c.name })),
  })),
].filter((g) => g.questions.length);

/** The page as one HTML text. No text of the project can end the script it stands in. */
export const page = (facts, q) => questionPage(new URL('./budget/', import.meta.url), {
  ...facts, file: FILE, currency: q.currency, plans: q.plans, sides: q.sides, months: q.months, topics: groups(q),
});

if (isMain(import.meta.url)) {
  writeQuestions(process.argv.slice(2), {
    name: 'budget',
    file: 'budget.html',
    read: readBudget,
    formErrors,
    notes,
    page,
    count: (q) => `${q.costs.length} costs, ${waiting(q).length} points wait for the owner`,
  });
}
