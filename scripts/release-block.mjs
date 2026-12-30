#!/usr/bin/env node
// npm run release-block: writes the file that stops releases after going back to an earlier version
// (docs/operations/incidents.md, step 2). The deploy command of live refuses while the file is on main.
//
//   npm run release-block                                       says whether releases are blocked here
//   npm run release-block -- --incident 12 --version <id>       writes the file; it blocks once it is on main
//
// It pushes nothing, and it does not remove the file: the pull request of the correction does, or a commit on the owner's word.
// Exit code 0: not blocked, or the file was written. 1: blocked already. 2: a wrong call.
import { lstatSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './is-main.mjs';

/** The same path as RELEASE_BLOCK in the guard of the platform package; a test compares both. */
export const FILE = 'docs/operations/release-block.json';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const USAGE = 'usage: npm run release-block [-- --incident <issue number> --version <id of the version that is live now>]';

/** The options of a call, or null when it is wrong. */
export function parse(args) {
  if (!args.length) return {};
  const o = {};
  for (let i = 0; i < args.length; i += 2) {
    const key = { '--incident': 'incident', '--version': 'version' }[args[i]];
    if (!key || key in o) return null;
    o[key] = args[i + 1];
  }
  return /^#?[1-9]\d*$/.test(o.incident ?? '') && /^[\w.-]+$/.test(o.version ?? '') && !o.version.startsWith('--') ? { incident: `#${o.incident.replace('#', '')}`, version: o.version } : null;
}

if (isMain(import.meta.url)) {
  const o = parse(process.argv.slice(2)), file = join(ROOT, FILE);
  if (!o) { console.error(USAGE); process.exit(2); }
  let there = true;
  try { lstatSync(file); } catch (e) { if (e.code !== 'ENOENT') throw e; there = false; }
  if (there) {
    let text; try { text = readFileSync(file, 'utf8').trim(); } catch { text = '(unreadable)'; }
    console.error(`Releases are blocked by ${FILE}:\n${text}`);
    process.exit(1);
  }
  if (!o.incident) console.log(`Releases are not blocked in this checkout: there is no ${FILE}.`);
  else {
    writeFileSync(file, JSON.stringify({ incident: o.incident, version: o.version, since: new Date().toISOString() }, null, 2) + '\n', { flag: 'wx' });
    console.log(`Wrote ${FILE}. It blocks once it is on main: push this one file, then read that its build was refused.`);
  }
}
