#!/usr/bin/env node
// npm run ecosystem: writes the tools and suppliers of the project as one web page for a person: what we depend on, what
// each tool can reach, and what happens without its supplier (docs/architecture/ecosystem.md s. 6). It reads the
// repository and Git, sends nothing and changes no tracked file.
//
//   npm run ecosystem                    writes dist/ecosystem.html
//   npm run ecosystem -- --out <file>    writes it somewhere else
//   npm run ecosystem -- --notes         only lists what to look at; writes nothing
//
// Exit code 1 when a row breaks the form or a tool has no row: the page would then show something wrong, so none is written.
import { isMain } from './is-main.mjs';
import { questionPage, writeQuestions } from './page.mjs';
import { FILE, active, formErrors, notes, readEcosystem } from '../checks/ecosystem.mjs';

/** The page as one HTML text. No text of the project can end the script it stands in. */
export const page = (facts, { tools, suppliers, news }) => questionPage(new URL('./ecosystem/', import.meta.url), {
  ...facts, file: FILE, suppliers, news, tools: tools.map((t) => ({ ...t, now: active(t) })),
});

if (isMain(import.meta.url)) {
  writeQuestions(process.argv.slice(2), {
    name: 'ecosystem',
    file: 'ecosystem.html',
    read: readEcosystem,
    formErrors,
    notes,
    page,
    count: (q) => `${q.tools.length} tools, ${q.suppliers.length} suppliers`,
  });
}
