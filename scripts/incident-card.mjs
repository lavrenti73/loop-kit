#!/usr/bin/env node
// npm run incident-card: writes the owner's card for an incident as one web page (docs/operations/incidents.md s. 8).
// The page holds no script, so it also works from a saved file and on paper. The command reads the repository and Git,
// sends nothing and changes no tracked file.
//
//   npm run incident-card                    writes dist/incident-card.html
//   npm run incident-card -- --out <file>    writes it somewhere else
//   npm run incident-card -- --notes         only lists what to look at; writes nothing
//
// Exit code 1 when a part is missing or the card is too long: a wrong card would do harm, so none is written.
import { isMain } from './is-main.mjs';
import { assemble, writeQuestions } from './page.mjs';
import { FILE, formErrors, neverTried, notes, readCard, wordsOf } from '../checks/incident-card.mjs';

const ENTITY = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (text) => String(text).replace(/[&<>"']/g, (c) => ENTITY[c]);
const inline = (text) => esc(text).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/`([^`]+)`/g, '<code>$1</code>');
const list = (items, tag = 'ul') => (items.length ? `<${tag}>${items.map((x) => `<li>${inline(x)}</li>`).join('')}</${tag}>` : '');

/** Paragraphs and lists with "- ", as HTML. Everything else is shown as text. */
export function blocks(md) {
  return md.split(/\n\s*\n/).map((b) => {
    const lines = b.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.every((l) => l.startsWith('- '))) return list(lines.map((l) => l.slice(2)));
    return `<p>${inline(lines.join(' '))}</p>`;
  }).join('');
}

/** The card as one HTML text, without any script. No text of the project can add a tag to it. */
export function page(facts, q) {
  const by = (who) => list(q.decisions.filter((d) => d.who === who).map((d) => d.words));
  const day = facts.commitDate?.slice(0, 10), at = facts.commit?.slice(0, 7);
  const made = facts.commit ? `Made from the project's files as of ${day} (${at}${facts.changed ? ', with changes that are not saved yet' : ''}).` : "Made from the project's files.";
  return assemble(new URL('./incident-card/', import.meta.url), {}, {
    script: '',
    app: esc(facts.app),
    home: facts.home ? `<p class="home"><a href="${esc(facts.home)}">All pages</a></p>` : '',
    ...Object.fromEntries(Object.entries(q.parts).map(([key, md]) => [key, blocks(md)])),
    steps: list(q.steps, 'ol'),
    tried: neverTried(q) ? '<p class="tried"><strong>Not tried yet.</strong> Nobody has rehearsed these steps so far.</p>' : `<p class="tried">Last rehearsed: ${inline(q.tried)}</p>`,
    thread: by('Thread alone'),
    word: by("Owner's word"),
    only: by('Only the owner'),
    made: esc(`${made} Source: ${FILE} and ${q.recovery}.`),
  });
}

if (isMain(import.meta.url)) {
  writeQuestions(process.argv.slice(2), {
    name: 'incident-card',
    file: 'incident-card.html',
    read: readCard,
    formErrors,
    notes,
    page,
    count: (q) => `${wordsOf(q)} words, ${q.steps.length} steps without Claude`,
  });
}
