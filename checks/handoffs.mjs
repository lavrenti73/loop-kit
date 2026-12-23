// The handoff check (rules s. 20, docs/handoffs/README.md; NF-OPS17). It reads docs/handoffs/ and returns findings:
// one string per breach of the fixed form. Pure over a { files, template } input, so the tests can break a copy.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, normalize } from 'node:path';

export const FIELDS = ['Thread', 'Holder', 'Ended', 'Reason', 'Pull request', 'Next'];
export const SECTIONS = ['Goal', 'What changed', 'Decisions and why', 'Options rejected', 'Open items', 'Risks', 'Pointers'];
// merged: every pull request of the thread is merged. done: the deliverable is on main without a merge (a record, a specification,
// a review). checkpoint: the context budget was reached first. stopped: the owner stopped the thread, or it ended
// without a handoff and its successor wrote this one.
export const REASONS = ['merged', 'done', 'checkpoint', 'stopped'];
// About 800 tokens of English text. A handoff longer than this starts to carry the transcript it replaces.
export const MAX_WORDS = 600;
export const TEMPLATE = 'docs/templates/handoff.md';
const NAME = /^(\d{4}-\d{2}-\d{2})-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;
// One pull request, or each one of a feature slice, separated by commas (rules s. 20).
const PR = /^\[[^\]]+\]\(https:\/\/github\.com\/[^/\s]+\/[^/\s]+\/pull\/\d+\)$|^https:\/\/github\.com\/[^/\s]+\/[^/\s]+\/pull\/\d+$/;
const ENDED = /^(\d{4})-(\d{2})-(\d{2}) ([01]\d|2[0-3]):[0-5]\d \S.*$/;
const PLACEHOLDER = /<[^>]+>/;

/** Reads the handoff files and the template from the repository. A missing folder is an empty one. */
export function load(root, dir = 'docs/handoffs') {
  const abs = join(root, dir);
  const files = {};
  if (existsSync(abs)) for (const f of readdirSync(abs).sort()) if (f.endsWith('.md') && f !== 'README.md') files[f] = readFileSync(join(abs, f), 'utf8');
  return { files, template: readFileSync(join(root, TEMPLATE), 'utf8') };
}

/** Parses one handoff: heading title, the fields of the list under it, the sections in their order with their text,
 *  fields given twice, and extra top-level headings. Lines inside a code fence are text, not structure. */
export function parseHandoff(text) {
  const lines = String(text).replace(/^\uFEFF/, '').split(/\r?\n/);
  const h = /^# Handoff: (.+)$/.exec(lines[0] ?? '');
  const fields = {}, sections = {}, order = [], twice = [], extra = [];
  let current = null, fence = false;
  for (const line of lines.slice(1)) {
    if (/^\s*(```|~~~)/.test(line)) fence = !fence;
    const s = !fence && /^## (.+)$/.exec(line);
    if (s) { current = s[1].trim(); order.push(current); sections[current] = ''; continue; }
    if (!fence && /^# /.test(line)) extra.push(line.trim());
    if (current) { sections[current] += line + '\n'; continue; }
    const f = /^- ([A-Za-z ]+): (.*)$/.exec(line);
    if (f) { const k = f[1].trim(); if (k in fields) twice.push(k); fields[k] = f[2].trim(); }
  }
  return { title: h?.[1].trim() ?? null, fields, sections, order, twice, extra };
}

/** Words of a text, counted as runs of non-space characters. */
export const words = (text) => (String(text).match(/\S+/g) ?? []).length;

const norm = (t) => String(t).replace(/\s+/g, ' ').trim();
const realDate = (y, m, d) => { const t = new Date(Date.UTC(+y, +m - 1, +d)); return t.getUTCFullYear() === +y && t.getUTCMonth() === +m - 1 && t.getUTCDate() === +d; };

/** Returns the findings of the check; an empty list means every handoff has the fixed form. */
export function findings({ files, template }) {
  const out = [];
  const T = template ? parseHandoff(template) : null;
  for (const [name, text] of Object.entries(files)) {
    const n = NAME.exec(name);
    if (!n) { out.push(`${name}: the name is not <yyyy-mm-dd>-<slug>.md`); continue; }
    const H = parseHandoff(text);
    if (!H.title) out.push(`${name}: the first line is not "# Handoff: <thread title>"`);
    else if (PLACEHOLDER.test(H.title)) out.push(`${name}: the title still holds a placeholder of the template`);
    for (const f of FIELDS) {
      if (!H.fields[f]) out.push(`${name}: field "${f}" is missing or empty`);
      else if (PLACEHOLDER.test(H.fields[f])) out.push(`${name}: field "${f}" still holds a placeholder of the template`);
    }
    for (const f of H.twice) out.push(`${name}: field "${f}" is given twice`);
    const filled = (f) => H.fields[f] && !PLACEHOLDER.test(H.fields[f]);
    const reason = H.fields.Reason, pr = H.fields['Pull request'], ended = H.fields.Ended;
    if (filled('Reason') && !REASONS.includes(reason)) out.push(`${name}: reason "${reason}" is not one of ${REASONS.join(', ')}`);
    if (filled('Pull request') && pr !== 'none' && !pr.split(/,\s*(?=\[|https?:)/).every((x) => PR.test(x))) out.push(`${name}: "Pull request" is neither a link to a GitHub pull request, or several separated by commas, nor "none"`);
    if (reason === 'merged' && pr === 'none') out.push(`${name}: reason "merged" needs the link of each merged pull request`);
    if (filled('Ended')) {
      const e = ENDED.exec(ended);
      if (!e || !realDate(e[1], e[2], e[3])) out.push(`${name}: "Ended" is not a real date and time, yyyy-mm-dd hh:mm and a zone (${ended})`);
      else if (!ended.startsWith(n[1])) out.push(`${name}: the date of the name differs from "Ended" (${ended})`);
    }
    for (const s of SECTIONS) {
      if (!(H.sections[s] ?? '').trim()) out.push(`${name}: section "${s}" is missing or empty (write "None." when there is nothing)`);
      else if (T && norm(H.sections[s]) === norm(T.sections[s] ?? '')) out.push(`${name}: section "${s}" still holds the template's text`);
    }
    const known = H.order.filter((s) => SECTIONS.includes(s));
    if (known.join('|') !== SECTIONS.filter((s) => known.includes(s)).join('|')) out.push(`${name}: the sections are not in the order ${SECTIONS.join(', ')}`);
    for (const s of H.order) if (!SECTIONS.includes(s)) out.push(`${name}: section "${s}" is not part of the form`);
    for (const x of H.extra) out.push(`${name}: heading "${x}" is not part of the form`);
    const ptr = H.sections.Pointers ?? '';
    if (ptr.trim() && !/`[^`]+`|\]\([^)]+\)|https?:\/\//.test(ptr)) out.push(`${name}: "Pointers" names no path or link`);
    const w = words(text);
    if (w > MAX_WORDS) out.push(`${name}: ${w} words, more than ${MAX_WORDS}: point to files and records instead of copying them`);
  }
  return out;
}

export const ROOT = normalize(join(dirname(new URL(import.meta.url).pathname), '..'));
