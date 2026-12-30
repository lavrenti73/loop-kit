#!/usr/bin/env node
// npm run figures: writes the figures of each day as one web page for a person: open issues, the night run, and what our
// own reviews found and missed (docs/operations/progress/README.md). It reads the repository and Git, sends nothing and
// changes no tracked file. `npm run count-figures` counts; this command only draws.
//
//   npm run figures                    writes dist/figures.html
//   npm run figures -- --out <file>    writes it somewhere else
//   npm run figures -- --notes         only lists what to look at; writes nothing
//
// Exit code 1 when a row breaks the form: the page would then show something wrong, so none is written.
import { isMain } from './is-main.mjs';
import { questionPage, writeQuestions } from './page.mjs';
import { DAILY, FILE, formErrors, notes, readFigures } from '../checks/figures.mjs';
import { CONFIG } from '../checks/config.mjs';

/** One entry per day that either file names, with the cells of both; a cell that no file has is ''. */
export function days({ figures, daily }) {
  const all = new Map();
  for (const { columns, rows } of [figures, daily]) for (const r of rows) all.set(r.date, { ...all.get(r.date), ...Object.fromEntries(columns.map((c) => [c, r[c]])), date: r.date });
  return [...all.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/** The page as one HTML text. No text of the project can end the script it stands in. */
export const page = (facts, q, limit = CONFIG.limits?.openMediumFaults) => questionPage(new URL('./figures/', import.meta.url), { ...facts, files: [DAILY, FILE], limit, days: days(q) });

if (isMain(import.meta.url)) {
  writeQuestions(process.argv.slice(2), {
    name: 'figures',
    file: 'figures.html',
    read: readFigures,
    formErrors,
    notes,
    page,
    count: (q) => `${days(q).length} days`,
  });
}
