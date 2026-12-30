#!/usr/bin/env node
// npm run role-questions: writes the questions of each role, the gaps and the conflicting wishes as one web page for a
// person (docs/requirements/role-questions.md s. 5). It reads the repository and Git, sends nothing and changes no
// tracked file.
//
//   npm run role-questions                    writes dist/role-questions.html
//   npm run role-questions -- --out <file>    writes it somewhere else
//   npm run role-questions -- --notes         only lists what to look at, such as a role nobody was asked; writes nothing
//
// Exit code 1 when a row breaks the form: the page would then show something wrong, so none is written.
import { isMain } from './is-main.mjs';
import { questionPage, writeQuestions } from './page.mjs';
import { allQuestions } from '../checks/questions.mjs';
import { FILE, formErrors, notes, readRoles } from '../checks/role-questions.mjs';

/** The page as one HTML text. No text of the project can end the script it stands in. */
export const page = (facts, { answered, topics, gaps, wishes }) => questionPage(new URL('./role-questions/', import.meta.url), { ...facts, file: FILE, answered, topics, gaps, wishes });

if (isMain(import.meta.url)) {
  writeQuestions(process.argv.slice(2), {
    name: 'role-questions',
    file: 'role-questions.html',
    read: readRoles,
    formErrors,
    notes,
    page,
    count: (q) => `${allQuestions(q).length} questions of ${q.topics.length} roles, ${q.gaps.length} gaps, ${q.wishes.length} conflicts`,
  });
}
