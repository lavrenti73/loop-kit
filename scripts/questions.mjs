#!/usr/bin/env node
// npm run questions: writes the testing questions and the role of each method as one web page for a person
// (docs/verification/test-questions.md s. 4). It reads the repository and Git, sends nothing and changes no tracked file.
//
//   npm run questions                    writes dist/test-questions.html
//   npm run questions -- --out <file>    writes it somewhere else
//   npm run questions -- --notes         only lists what to look at, such as a harm under no question; writes nothing
//
// Exit code 1 when a row breaks the form: the page would then show something wrong, so none is written.
import { isMain } from './is-main.mjs';
import { questionPage, writeQuestions } from './page.mjs';
import { FILES, allQuestions, formErrors, notes, readQuestions } from '../checks/questions.mjs';

/** The page as one HTML text. No text of the project can end the script it stands in. */
export const page = (facts, { answered, topics, methods, recipes }) => questionPage(new URL('./questions/', import.meta.url), { ...facts, files: FILES, answered, topics, methods, recipes });

if (isMain(import.meta.url)) {
  writeQuestions(process.argv.slice(2), {
    name: 'questions',
    file: 'test-questions.html',
    read: readQuestions,
    formErrors,
    notes,
    page,
    count: (q) => `${allQuestions(q).length} questions in ${q.topics.length} topics, ${q.methods.length} methods, ${q.recipes.length} recipes`,
  });
}
