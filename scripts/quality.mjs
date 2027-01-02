#!/usr/bin/env node
// npm run quality: writes the map of qualities as one web page for a person: which qualities the app needs and what
// shows them, which it does not need and why, and what is still open (docs/requirements/quality-map.md s. 4). It reads
// the repository and Git, sends nothing and changes no tracked file.
//
//   npm run quality                    writes dist/quality.html
//   npm run quality -- --out <file>    writes it somewhere else
//   npm run quality -- --notes         only lists what to look at, such as the open lines; writes nothing
//
// Exit code 1 when a line breaks the form: the page would then show something wrong, so none is written.
import { isMain } from './is-main.mjs';
import { questionPage, writeQuestions } from './page.mjs';
import { BEYOND, FILE, formErrors, notes, readMap } from '../checks/quality-map.mjs';
import { allQuestions } from '../checks/questions.mjs';

/** The page as one HTML text. No text of the project can end the script it stands in. */
export const page = (facts, { answered, topics, covers, tested, norms }) => questionPage(new URL('./quality/', import.meta.url), {
  ...facts, file: FILE, beyond: BEYOND, answered,
  norms: [...norms.values()].map(({ id, title, kind, applies, qualities }) => ({ id, title, kind, applies, qualities })),
  topics: topics.map((t) => ({ ...t, questions: t.questions.map((x) => ({ ...x, covers: x.covers.map((id) => ({ id, ...covers.get(id), tested: tested.has(id) })) })) })),
});

if (isMain(import.meta.url)) {
  writeQuestions(process.argv.slice(2), {
    name: 'quality',
    file: 'quality.html',
    read: readMap,
    formErrors,
    notes,
    page,
    count: (q) => `${allQuestions(q).length} lines, ${allQuestions(q).filter((x) => x.answer === 'Needed').length} needed`,
  });
}
