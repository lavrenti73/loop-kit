#!/usr/bin/env node
// npm run outside-reviews: writes the types of outside review as one web page for a person: what each one answers, when
// it is worth its cost, when it was last done, and the words that start it (docs/reviews/external/README.md s. 7). It
// reads the repository and Git, sends nothing and changes no tracked file.
//
//   npm run outside-reviews                    writes dist/outside-reviews.html
//   npm run outside-reviews -- --out <file>    writes it somewhere else
//   npm run outside-reviews -- --notes         only lists when each type was last done; writes nothing
//
// Exit code 1 when a type breaks the form: the page would then show something wrong, so none is written.
import { isMain } from './is-main.mjs';
import { questionPage, writeQuestions } from './page.mjs';
import { DIR, formErrors, notes, readReviews, subjectOf } from '../checks/outside-reviews.mjs';

/** The page as one HTML text. No text of the project can end the script it stands in. */
export const page = (facts, { types, line, waiting, norms }) => questionPage(new URL('./outside-reviews/', import.meta.url), {
  ...facts, dir: DIR, line, waiting, norms, types: types.map((t) => ({ ...t, subject: subjectOf(t) })),
});

if (isMain(import.meta.url)) {
  writeQuestions(process.argv.slice(2), {
    name: 'outside-reviews',
    file: 'outside-reviews.html',
    read: readReviews,
    formErrors,
    notes,
    page,
    count: (q) => `${q.types.length} types, ${q.done.length} reviews done`,
  });
}
