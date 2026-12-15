// The lessons check (rules s. 16, docs/improvement/pdca.md s. 10; NF-OPS2). It reads docs/improvement/lessons/ and its index and
// returns findings: one string per mismatch. Pure over a { files, index } input, so the tests can break a copy.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, normalize } from 'node:path';

export const TRIGGERS = ['T1', 'T2', 'T3', 'T4'];
export const STATUSES = ['Open', 'Adopted', 'Knowledge', 'Withdrawn'];
export const FIELDS = ['Status', 'Found', 'Trigger', 'Area', 'Effect check'];
export const SECTIONS = ['Measured fact', 'Failure mode', 'Root cause', 'Step that avoids it'];
const NAME = /^(L\d{3})-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;
const START = '<!-- index: start -->', END = '<!-- index: end -->';

/** Reads the lesson files and the index from the repository. Paths are relative to the repository root. */
export function load(root, dir = 'docs/improvement/lessons') {
  const abs = join(root, dir);
  const files = {};
  for (const f of readdirSync(abs).sort()) if (f.endsWith('.md') && f !== 'README.md') files[f] = readFileSync(join(abs, f), 'utf8');
  return { dir, files, index: readFileSync(join(abs, 'README.md'), 'utf8'), exists: (p) => isFile(join(root, p)) };
}

/** True only for a regular file: a status link to a directory is not a decision record. */
export function isFile(p) {
  try { return statSync(p).isFile(); } catch { return false; }
}

/** Parses one lesson file: heading ID and title, the fields of the list under it, and the sections with their text. */
export function parseLesson(text) {
  const lines = text.split('\n');
  const h = /^# (L\d{3}): (.+)$/.exec(lines[0] ?? '');
  const fields = {}, sections = {};
  let current = null;
  for (const line of lines.slice(1)) {
    const f = /^- ([A-Za-z ]+): (.*)$/.exec(line);
    const s = /^## (.+)$/.exec(line);
    if (s) { current = s[1].trim(); sections[current] = ''; continue; }
    if (current) { sections[current] += line + '\n'; continue; }
    if (f) fields[f[1].trim()] = f[2].trim();
  }
  return { id: h?.[1] ?? null, title: h?.[2].trim() ?? null, fields, sections };
}

/** Parses the index table between the markers: one row per lesson, { id, link, title, trigger, status }. */
export function parseIndex(text) {
  const a = text.indexOf(START), b = text.indexOf(END);
  if (a < 0 || b < a) return null;
  const rows = [];
  for (const line of text.slice(a + START.length, b).split('\n')) {
    const t = line.trim();
    if (!/^\| \[?L\d/.test(t)) continue;
    // Exactly four cells: ID link, title, trigger, status. A title may not hold " | ".
    const cells = t.endsWith(' |') ? t.slice(2, -2).split(' | ') : [];
    const id = /^\[(L\d{3})\]\(([^)\s]+)\)$/.exec(cells[0] ?? '');
    if (cells.length === 4 && id && /^\S+$/.test(cells[2]) && /^\S+$/.test(cells[3]) && cells[1].trim())
      rows.push({ id: id[1], link: id[2], title: cells[1].trim(), trigger: cells[2], status: cells[3] });
    else rows.push({ malformed: t });
  }
  return rows;
}

/** Returns the findings of the check; an empty list means the index and the files agree. */
export function findings({ dir, files, index, exists }) {
  const out = [];
  const rows = parseIndex(index);
  if (!rows) return [`${dir}/README.md: the markers ${START} and ${END} are missing`];
  const byId = new Map();
  for (const r of rows) {
    if (r.malformed) { out.push(`index: malformed row: ${r.malformed}`); continue; }
    if (byId.has(r.id)) out.push(`index: ${r.id} has two rows`);
    byId.set(r.id, r);
  }
  const seen = new Set();
  for (const [name, text] of Object.entries(files)) {
    const n = NAME.exec(name);
    if (!n) { out.push(`${name}: the name is not L<nnn>-<slug>.md`); continue; }
    const id = n[1];
    if (seen.has(id)) out.push(`${name}: ${id} is given to two files`);
    seen.add(id);
    const L = parseLesson(text);
    if (L.id !== id) out.push(`${name}: the heading is not "# ${id}: <title>"`);
    for (const f of FIELDS) if (!L.fields[f]) out.push(`${name}: field "${f}" is missing or empty`);
    for (const s of SECTIONS) if (!(L.sections[s] ?? '').trim()) out.push(`${name}: section "${s}" is missing or empty`);
    const status = (L.fields.Status ?? '').split(/\s/)[0];
    if (L.fields.Status && !STATUSES.includes(status)) out.push(`${name}: status "${status}" is not one of ${STATUSES.join(', ')}`);
    if (L.fields.Trigger && !TRIGGERS.includes(L.fields.Trigger)) out.push(`${name}: trigger "${L.fields.Trigger}" is not one of ${TRIGGERS.join(', ')}`);
    if (status && status !== 'Open') {
      const links = [...(L.fields.Status ?? '').matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)].map((m) => m[1]);
      if (!links.length) out.push(`${name}: status ${status} has no link to its decision record or rule`);
      for (const l of links) if (!/^https?:/.test(l) && !exists(normalize(join(dir, l)))) out.push(`${name}: status link ${l} points to no file (a directory does not count)`);
    }
    const r = byId.get(id);
    if (!r) { out.push(`${name}: no row in the index`); continue; }
    if (r.link !== name) out.push(`index: ${id} links to ${r.link}, the file is ${name}`);
    if (r.title !== L.title) out.push(`index: ${id} title "${r.title}" differs from the file's "${L.title}"`);
    if (r.trigger !== L.fields.Trigger) out.push(`index: ${id} trigger ${r.trigger} differs from the file's ${L.fields.Trigger}`);
    if (r.status !== status) out.push(`index: ${id} status ${r.status} differs from the file's ${status}`);
  }
  for (const id of byId.keys()) if (!seen.has(id)) out.push(`index: ${id} has no file in ${dir}`);
  return out;
}

export const ROOT = normalize(join(dirname(new URL(import.meta.url).pathname), '..'));
