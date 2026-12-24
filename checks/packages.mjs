// The technology packages (packages/README.md; NF-OPS29): the choice in loop.config.json, the answers of each platform
// package to the contract, the files a package names, and the exceptions in docs/standards/project.md.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { tables, col } from './trace/model.mjs';

export const PROJECT = 'docs/standards/project.md';
export const KINDS = ['platform', 'language'];
/** Where a standards file defines a rule: the first cell of a table row, or a list item that starts with the ID in bold.
 *  IDs: STD-C1 (code), STD-S1 (screens), STD-A1 (architecture), or a package's own, as JS-1. */
const DEFINED = /^\s*(?:\|\s*(?:\*\*)?|[-*]\s+\*\*)((?:STD-[A-Z]|[A-Z]{2,}-)\d+)\b/gm;
/** Names of platforms. The rules of the template name none: they say what must be true, and the package says how.
 *  D1 and R2 alone do not count: the daily and weekly runs have steps of these names. */
export const PLATFORM_NAMES = /cloudflare|\bwrangler\b|\bworkers?\b|\bworkerd\b|\bd1_|\b(?:D1|R2) (?:databases?|buckets?|bindings?|time travel)\b|\bdurable objects?\b|\bpreviews?\b|\bAWS\b|\bAzure\b/i;

const text = (root, p) => (existsSync(join(root, p)) ? readFileSync(join(root, p), 'utf8') : null);
/** The text with its fenced blocks emptied, so that an example is no table and the line numbers stay. */
const unfenced = (md) => { let on = false; return md.split('\n').map((l) => { const f = /^\s*(```|~~~)/.test(l); if (f) on = !on; return on || f ? '' : l; }).join('\n'); };
const cellsOf = (md, first) => tables(unfenced(md)).filter((t) => col(t, first) === 0);
const plain = (s) => String(s ?? '').replace(/[`*]/g, '').trim();
/** A cell that holds no answer: empty, or a stand-in for one. */
const blank = (s) => /^(?:[-\u2013\u2014?.\u2026\s]*|(?:tbd|tbc|todo|n\/a)\.?)$/i.test(plain(s));
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s);

/** The folders of packages/, each with its README's kind. */
export function packagesOf(root) {
  const dir = join(root, 'packages');
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort().map((name) => {
    const readme = text(root, `packages/${name}/README.md`);
    return { name, readme, kind: readme?.match(/^Kind: (\S+)$/m)?.[1] ?? null, status: readme?.match(/^Status: (.+)$/m)?.[1].trim() ?? null };
  });
}

/** Findings of the choice in loop.config.json. `required` false accepts a configuration without the entry: a project
 *  that is just being updated from an older kit (scripts/init.mjs). */
export function choiceFindings(root, config, { required = true } = {}) {
  const chosen = config.packages, all = packagesOf(root), out = [];
  if (!chosen) return required ? ['loop.config.json has no entry "packages" (packages/README.md s. 1)'] : [];
  for (const kind of KINDS) {
    const p = all.find((x) => x.name === chosen[kind]);
    if (!chosen[kind]) out.push(`loop.config.json: packages.${kind} is empty`);
    else if (!p?.readme) out.push(`loop.config.json: packages.${kind} is "${chosen[kind]}", and packages/${chosen[kind]}/README.md does not exist`);
    else if (p.kind !== kind) out.push(`loop.config.json: packages.${kind} is "${chosen[kind]}", whose README says "Kind: ${p.kind}"`);
  }
  return out;
}

/** The IDs of the contract, from packages/README.md. */
export const contractIds = (root) => cellsOf(text(root, 'packages/README.md') ?? '', 'ID').flatMap((t) => t.rows.map((r) => plain(r.cells[0]))).filter((id) => /^PK\d+$/.test(id));

/** Findings of every package folder: kind, status, answers to the contract, files named outside the folder. */
export function packageFindings(root) {
  const ids = contractIds(root), out = [];
  if (!ids.length) out.push('packages/README.md holds no contract row (PK1 and on)');
  for (const p of packagesOf(root)) {
    const at = `packages/${p.name}/README.md`;
    if (!p.readme) { out.push(`${at} does not exist`); continue; }
    if (!KINDS.includes(p.kind)) out.push(`${at}: no line "Kind: platform" or "Kind: language"`);
    if (!['Draft', 'Proven'].includes(p.status)) out.push(`${at}: no line "Status: Draft" or "Status: Proven"`);
    if (p.kind === 'platform') {
      const rows = cellsOf(p.readme, 'ID').flatMap((t) => t.rows.map((r) => ({ id: plain(r.cells[0]), line: r.line,
        empty: ['Mechanism', 'Check', 'Open gap'].filter((h) => blank(r.cells[col(t, h)])) })));
      for (const id of ids) {
        const n = rows.filter((r) => r.id === id).length;
        if (n !== 1) out.push(`${at}: ${id} of the contract has ${n} answers, not one`);
      }
      for (const r of rows) {
        if (!ids.includes(r.id)) out.push(`${at}:${r.line}: ${r.id} is not in the contract`);
        for (const h of r.empty) out.push(`${at}:${r.line}: ${r.id} has no "${h}"`);
      }
    }
    const list = unfenced(p.readme).split(/^## /m).find((s) => s.startsWith('Files outside this folder'));
    if (list === undefined) out.push(`${at}: no section "Files outside this folder"`);
    for (const [, item] of (list ?? '').matchAll(/^\s*[-*+]\s+(.*)$/gm)) {
      const file = item.match(/^`([^`]+)`/)?.[1];
      if (!file) out.push(`${at}: "${item}" does not start with a path in backticks`);
      else if (!existsSync(join(root, file))) out.push(`${at}: ${file} does not exist`);
    }
  }
  return out;
}

/** The rule IDs that the standards define: the core, and the packages the project chose. */
export function ruleIds(root, config) {
  const files = [...coreStandards(root), ...KINDS.map((k) => `packages/${config.packages?.[k]}/standards.md`)];
  return new Set(files.flatMap((f) => [...unfenced(text(root, f) ?? '').matchAll(DEFINED)].map((m) => m[1])));
}

/** Findings of the project's own standards: the form of its rules and of each exception. */
export function projectFindings(root, config) {
  const md = text(root, PROJECT);
  if (md === null) return [`${PROJECT} does not exist`];
  const out = [], known = ruleIds(root, config), seen = new Set();
  const own = cellsOf(md, 'ID'), exceptions = cellsOf(md, 'Rule');
  if (!own.length) out.push(`${PROJECT}: no table of own rules (ID, Rule, How it is checked)`);
  if (!exceptions.length) out.push(`${PROJECT}: no table of exceptions (Rule, Where it applies, Reason, Allowed by, Review on)`);
  for (const t of own) for (const r of t.rows) {
    const id = plain(r.cells[0]);
    if (!/^APP-\d+$/.test(id)) out.push(`${PROJECT}:${r.line}: "${id}" is not an ID of the form APP-1`);
    else if (seen.has(id)) out.push(`${PROJECT}:${r.line}: ${id} is given twice`);
    seen.add(id);
    for (const h of ['Rule', 'How it is checked']) if (blank(r.cells[col(t, h)])) out.push(`${PROJECT}:${r.line}: ${id} has no "${h}"`);
  }
  for (const t of exceptions) for (const r of t.rows) {
    const id = plain(r.cells[0]);
    if (!known.has(id)) out.push(`${PROJECT}:${r.line}: the exception names "${id}", which no standard of the core or of a chosen package defines`);
    for (const h of ['Where it applies', 'Reason', 'Allowed by']) if (blank(r.cells[col(t, h)])) out.push(`${PROJECT}:${r.line}: the exception to ${id} has no "${h}"`);
    if (!isDate(plain(r.cells[col(t, 'Review on')]))) out.push(`${PROJECT}:${r.line}: the exception to ${id} has no date under "Review on"`);
  }
  return out;
}

/** The files of the core standards, without the project's own. */
export function coreStandards(root) {
  const dir = join(root, 'docs/standards');
  return existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.md') && f !== 'project.md').sort().map((f) => `docs/standards/${f}`) : [];
}

/** Findings of the standards of the core and of every package: a number given twice, a number cited that no rule has. */
export function standardFindings(root) {
  const files = [...coreStandards(root), ...packagesOf(root).map((p) => `packages/${p.name}/standards.md`)];
  const texts = files.map((f) => ({ f, md: unfenced(text(root, f) ?? '') })), home = new Map(), out = [];
  for (const { f, md } of texts) for (const [, id] of md.matchAll(DEFINED)) {
    if (home.has(id)) out.push(`${f}: ${id} is given twice, first in ${home.get(id)}`);
    else home.set(id, f);
  }
  // Only the prefixes of rules count, so that the name of a norm, such as ISA-101, is no citation.
  const prefixes = new Set(['STD-[A-Z]', ...[...home.keys()].map((id) => id.replace(/\d+$/, ''))]);
  const cited = new RegExp(`\\b(?:${[...prefixes].join('|')})\\d+\\b`, 'g');
  for (const { f, md } of [...texts, { f: PROJECT, md: (text(root, PROJECT) ?? '').split(/^## Exceptions$/m)[0] }])
    for (const id of new Set(md.match(cited))) if (!home.has(id)) out.push(`${f}: ${id} is cited, and no standard defines it`);
  return out;
}

/** Lines of a core text that name a platform. For the template only: a project may write its own facts into its rules. */
export const platformLines = (md, file = 'docs/rules.md') => md.split('\n').flatMap((l, i) => (PLATFORM_NAMES.test(l.replace(/\]\([^)]*\)/g, ']')) ? [`${file}:${i + 1}: names a platform: ${l.match(PLATFORM_NAMES)[0]}`] : []));
