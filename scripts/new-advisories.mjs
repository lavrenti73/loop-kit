#!/usr/bin/env node
// Which package advisories a pull request adds (NF-OPS20; workflow "PR security").
//
//   node scripts/new-advisories.mjs <base.json> <head.json>    two outputs of `npm audit --package-lock-only --json`
//
// An advisory that the base has too is listed and does not fail: the daily watch reports it (NF-OPS4), and otherwise
// one advisory on main would turn every pull request red. Exit 0: none is new. Exit 1: at least one is new.
// Exit 3: an audit gave no result, so nothing is known. Exit 2: usage.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { auditState } from './watch-issue.mjs';

/** The advisories of one audit: key (package and advisory) to a line of text. A package that is vulnerable only
 *  through another one names that package, not an advisory, and is left to it. */
export function advisories(audit) {
  const out = new Map();
  for (const v of Object.values(audit?.vulnerabilities || {})) for (const a of v.via || []) {
    if (typeof a !== 'object') continue;
    const id = a.url || a.source || a.title;
    out.set(`${a.name || v.name} ${id}`, `${a.name || v.name}: ${a.severity || v.severity}, ${a.title || 'advisory'} (${id})`);
  }
  return out;
}

/** { code, text } of the comparison. */
export function compare(base, head) {
  for (const [name, audit] of [['base', base], ['pull request', head]]) {
    if (auditState(audit) === 'error') return { code: 3, text: `npm audit of the ${name} did not run: ${audit?.error?.summary || audit?.message || 'no result'}` };
  }
  const old = advisories(base), now = advisories(head);
  const added = [...now].filter(([k]) => !old.has(k)), kept = [...now].filter(([k]) => old.has(k));
  const list = (l) => l.map(([, t]) => `- ${t}`);
  return {
    code: added.length ? 1 : 0,
    text: [`${added.length} new advisories in this pull request.`, ...list(added), ...(kept.length ? [`${kept.length} already on the base, for the daily watch:`, ...list(kept)] : [])].join('\n'),
  };
}

const read = (file) => { try { return JSON.parse(readFileSync(file, 'utf8')); } catch { return null; } };

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [base, head] = process.argv.slice(2);
  if (!base || !head) { console.error('usage: new-advisories.mjs <base.json> <head.json>'); process.exit(2); }
  const { code, text } = compare(read(base), read(head));
  console.log(text);
  process.exitCode = code;
}
