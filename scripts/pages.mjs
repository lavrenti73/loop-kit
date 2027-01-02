#!/usr/bin/env node
// npm run pages: writes every page for a person, and the start page that links them, into one folder (docs/README.md,
// "Files for threads, pages for people"). It reads the repository and Git, sends nothing and changes no tracked file.
//
//   npm run pages                      writes dist/pages/index.html and the pages beside it
//   npm run pages -- --out <folder>    writes them somewhere else
//
// Exit code 1 when a file breaks its form: a page would then show something wrong, so nothing is written.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { isMain } from './is-main.mjs';
import { questionPage, state } from './page.mjs';
import * as roses from './roses.mjs';
import * as questions from './questions.mjs';
import * as roleQuestions from './role-questions.mjs';
import * as reviews from './outside-reviews.mjs';
import * as quality from './quality.mjs';
import * as norms from './norms.mjs';
import * as risks from './risks.mjs';
import * as budget from './budget.mjs';
import * as incident from './incident-card.mjs';
import * as ecosystem from './ecosystem.mjs';
import * as figures from './figures.mjs';
import * as testing from '../checks/questions.mjs';
import * as roles from '../checks/role-questions.mjs';
import * as outside from '../checks/outside-reviews.mjs';
import * as qualities from '../checks/quality-map.mjs';
import * as laws from '../checks/norms.mjs';
import * as register from '../checks/risks.mjs';
import * as money from '../checks/budget.mjs';
import * as card from '../checks/incident-card.mjs';
import * as landscape from '../checks/ecosystem.mjs';
import * as progress from '../checks/figures.mjs';
import { CONFIG, ROOT } from '../checks/config.mjs';
import { loadModel } from '../checks/trace/model.mjs';
import { traceMap } from '../checks/trace/map.mjs';

const many = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const notAsked = (list, answer) => list.filter((q) => q[answer] === 'Not asked yet').length;

/**
 * Every page for a person. A new page gets a row here; a test fails when a folder scripts/<name>/page.html has none.
 * command    `npm run <command>` writes this page alone
 * file       its name in the folder
 * title, asks  its name, and the question that it answers
 * sources    the files that it is made from: a person changes these, never the page
 * read, errors, notes, html   the data, what breaks its form, what to look at, and the page
 * now        [what the page says today, how many points wait for the owner's decision, what they are]
 */
export const PAGES = [
  {
    command: 'figures', file: 'figures.html', title: 'Day by day', asks: 'How much is open, did the tests pass last night, and what got past our reviews?',
    sources: [progress.DAILY, progress.FILE], read: progress.readFigures, errors: progress.formErrors, notes: progress.notes, html: figures.page,
    now(q) {
      const { date, open, night_run: night } = figures.days(q).at(-1) ?? {};
      return [date ? `${date}: ${open ? many(Number(open), 'open issue') : 'open issues not counted'}, night run ${night || 'not counted'}` : 'No day is counted yet', 0];
    },
  },
  {
    command: 'risks', file: 'risks.html', title: 'What can go wrong', asks: 'Which risks do we carry, and which ones must I decide?',
    sources: [register.FILE, register.METHOD], read: register.readRisks, errors: register.formErrors, notes: register.notes, html: risks.page,
    now: ({ risks: all }) => [`${many(all.filter((r) => r.state !== 'Closed').length, 'open risk')}`, all.filter((r) => r.waits).length, 'risk'],
  },
  {
    command: 'norms', file: 'norms.html', title: 'Which laws and norms apply', asks: 'What must the app meet, what is missing, and when do we look again?',
    sources: [laws.FILE, laws.MAPS], read: laws.readNorms, errors: laws.formErrors, notes: laws.notes, html: norms.page,
    now({ norms: all }) {
      const of = (applies) => all.filter((n) => n.applies === applies).length, gaps = all.filter((n) => n.applies === 'yes').flatMap((n) => n.clauses).filter((c) => c.state === 'Gap').length;
      return [`${of('yes')} of ${all.length} apply, ${many(gaps, 'gap')} in their clauses`, of('open'), 'law or norm'];
    },
  },
  {
    command: 'quality', file: 'quality.html', title: 'How good the app has to be', asks: 'Which qualities does the app need, which not, and what shows each?',
    sources: [qualities.FILE], read: qualities.readMap, errors: qualities.formErrors, notes: qualities.notes, html: quality.page,
    now(q) {
      const all = testing.allQuestions(q), of = (answer) => all.filter((x) => x.answer === answer).length;
      return [`${of('Needed')} of ${many(all.length, 'quality').replace(/ys$/, 'ies')} needed, ${of('Not asked yet')} not asked yet`, of('Open'), 'open quality line'];
    },
  },
  {
    command: 'budget', file: 'budget.html', title: 'What it costs', asks: 'What do we pay, what may it rise to, and what must I approve?',
    sources: [money.FILE], read: money.readBudget, errors: money.formErrors, notes: money.notes, html: budget.page,
    now(q) {
      const { sum, unknown } = q.plans['Each month'], limit = q.limits.find((l) => l.on === 'Each month').cents;
      const amount = (cents) => `${(cents / 100).toFixed(cents % 100 ? 2 : 0)} ${q.currency}`;
      const part = (side) => {
        const own = q.sides['Each month'][side];
        return `${side} ${own.unknown && !own.sum ? 'not known' : `${own.unknown ? 'at least ' : ''}${amount(own.sum)}`}`;
      };
      return [`${unknown ? 'At least ' : ''}${amount(sum)} a month planned (${part('DEV')}, ${part('RUN')}), ${limit === null ? 'no limit set' : `limit ${amount(limit)}`}`, money.waiting(q).length, 'limit or cost'];
    },
  },
  {
    command: 'role-questions', file: 'role-questions.html', title: 'What each person wants to know', asks: 'Can our data answer what a user, support, finance or an auditor asks?',
    sources: [roles.FILE], read: roles.readRoles, errors: roles.formErrors, notes: roles.notes, html: roleQuestions.page,
    now(q) {
      const all = testing.allQuestions(q), open = [...q.gaps, ...q.wishes].filter((x) => !x.decision).length;
      return [`${all.filter((x) => x.today === 'Yes').length} of ${many(all.length, 'question')} answered, ${notAsked(all, 'today')} not asked yet`, open, 'gap or conflict'];
    },
  },
  {
    command: 'questions', file: 'test-questions.html', title: 'What our checks prove', asks: 'What is tested, what is not, and how do we know?',
    sources: [testing.FILES.questions, testing.FILES.strategy, testing.FILES.recipes], read: testing.readQuestions, errors: testing.formErrors, notes: testing.notes, html: questions.page,
    now(q) {
      const all = testing.allQuestions(q);
      return [`${all.filter((x) => x.answer === 'Proven').length} of ${many(all.length, 'question')} proven, ${notAsked(all, 'answer')} not asked yet`, 0];
    },
  },
  {
    command: 'outside-reviews', file: 'outside-reviews.html', title: 'Reviews by another maker\'s AI', asks: 'What could an AI of another company check for us, and when did it last do so?',
    sources: [outside.DIR], read: outside.readReviews, errors: outside.formErrors, notes: outside.notes, html: reviews.page,
    now: ({ types }) => [`${types.filter((t) => t.done.length).length} of ${many(types.length, 'kind')} of review done at least once`, 0],
  },
  {
    command: 'incident-card', file: 'incident-card.html', title: 'When something goes wrong live', asks: 'What do I do, and what does Claude do without asking? Print this one.',
    sources: [card.FILE, `packages/${CONFIG.packages?.platform}/recovery.md`], read: card.readCard, errors: card.formErrors, notes: card.notes, html: incident.page,
    now: (q) => [`${many(q.steps.length, 'step')} that work without Claude, ${card.neverTried(q) ? 'not rehearsed yet' : `last rehearsed ${q.tried}`}`, 0],
  },
  {
    command: 'ecosystem', file: 'ecosystem.html', title: 'What we depend on', asks: 'Which tools and suppliers do we use, what can they reach, and what happens without them?',
    sources: [landscape.FILE], read: landscape.readEcosystem, errors: landscape.formErrors, notes: landscape.notes, html: ecosystem.page,
    now({ tools, suppliers }) {
      const used = tools.filter(landscape.active), from = suppliers.filter((s) => used.some((t) => t.supplier === s.name));
      return [`${many(used.length, 'tool')} from ${many(from.length, 'supplier')}, the way out tried for ${from.filter((s) => s.tried !== 'Never').length}`, 0];
    },
  },
  {
    command: 'roses', file: 'door-of-roses.html', title: 'Door of roses', asks: 'Why does each part exist: from the need to the code and its check?',
    sources: ['docs/specs', 'docs/requirements', 'docs/architecture'], read: () => traceMap(loadModel()), errors: () => [], notes: (map) => map.notes,
    html: (facts, map) => roses.page({ ...facts, ...map }),
    now: ({ nodes, views }) => [`${many(nodes.length, 'item')} and ${many(views.length, 'drawing')} linked`, 0],
  },
];

/** The start page: every page with what it says today, and what waits for the owner. */
export const startPage = (facts, pages) => questionPage(new URL('./pages/', import.meta.url), {
  ...facts,
  pages: pages.map(({ page: { command, file, title, asks, sources }, now: [says, waits, what = ''] }) => ({ command, file, title, asks, sources, says, waits, what })),
});

function main([first, folder, ...rest]) {
  if (first && (first !== '--out' || !folder || rest.length)) {
    console.error('Usage: npm run pages [-- --out <folder>]');
    process.exit(2);
  }
  const out = first ? resolve(folder) : join(ROOT, 'dist/pages'), facts = state();
  const all = PAGES.map((page) => ({ page, q: page.read(ROOT, CONFIG.app?.owner) }));
  const errors = all.flatMap(({ page, q }) => page.errors(q));
  for (const x of errors) console.error(`FORM ${x}`);
  for (const { page, q } of all) for (const x of page.notes(q)) console.log(`note: ${page.command}: ${x}`);
  if (errors.length) process.exit(1);
  mkdirSync(out, { recursive: true });
  for (const { page, q } of all) writeFileSync(join(out, page.file), page.html({ ...facts, home: 'index.html' }, q));
  writeFileSync(join(out, 'index.html'), startPage(facts, all.map(({ page, q }) => ({ page, now: page.now(q) }))));
  console.log(`Wrote ${out}: index.html, ${PAGES.map((p) => p.file).join(', ')}`);
}

if (isMain(import.meta.url)) main(process.argv.slice(2));
