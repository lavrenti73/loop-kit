#!/usr/bin/env node
// npm run rehearsal: leads a thread through going back and restoring, with a clock (packages/cloudflare/recovery.md s. 7).
// The command reaches no network and holds no credential. It prints one call at a time. The thread runs it with the
// Cloudflare connector, saves the answer as a file, and gives the file back.
//
//   npm run rehearsal                       shows the current step
//   npm run rehearsal -- --start            begins a rehearsal
//   npm run rehearsal -- --answer <file>    checks the answer, stops the clock of the step, shows the next one
//   npm run rehearsal -- --stop "<reason>"  gives up; the last step still deletes what was made
//   npm run rehearsal -- --report           prints the report; it is also written after each step
//
// Exit code 0: go on. 1: the answer is wrong, or the rehearsal did not pass. 2: a wrong call.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from '../../../scripts/is-main.mjs';
import { loadAllow, parseJsonc } from '../checks/prelive-guard.mjs';
import { answer, current, passed, report, start, STEPS, stop, waitFor } from '../checks/rehearsal.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const DIR = join(ROOT, 'dist', 'rehearsal'), STATE = join(DIR, 'state.json'), REPORT = join(DIR, 'report.md');
const USAGE = 'usage: npm run rehearsal [-- --start | --answer <file> | --stop "<reason>" | --report]';

function show(s) {
  const st = current(s);
  if (!st) return console.log(`The rehearsal is over: ${passed(s) ? 'passed' : 'NOT passed'}. Report: ${REPORT}`);
  const wait = waitFor(s, Date.now());
  console.log(`Step ${s.step + 1} of ${STEPS.length}: ${st.title}`);
  if (wait) return console.log(`Wait ${wait} seconds, then call npm run rehearsal again. The restore needs a clear moment before the damage.`);
  console.log(`\nRun this with the tool "execute" of the Cloudflare connector, and save the answer as JSON in a file:\n\n${st.call(s)}\n`);
}

function main(args) {
  const [what, value, ...rest] = args;
  const withValue = ['--answer', '--stop'].includes(what);
  if (rest.length || (what && !withValue && !['--start', '--report'].includes(what)) || withValue !== Boolean(value)) { console.error(USAGE); return 2; }
  const save = (s) => { mkdirSync(DIR, { recursive: true }); writeFileSync(STATE, JSON.stringify(s, null, 2)); writeFileSync(REPORT, report(s)); };
  let s = existsSync(STATE) ? JSON.parse(readFileSync(STATE, 'utf8')) : null;
  if (what === '--start') {
    if (s && current(s)) { console.error('A rehearsal is running. End it with --stop "<reason>" and its last step, so that nothing it made stays behind.'); return 1; }
    try { s = start(parseJsonc(readFileSync(join(ROOT, 'wrangler.jsonc'), 'utf8')), loadAllow(), Date.now()); } catch (e) { console.error(e.message); return 1; }
    save(s); show(s); return 0;
  }
  if (!s) { console.log('No rehearsal has begun in this checkout. Start one with npm run rehearsal -- --start'); return what ? 1 : 0; }
  if (what === '--report') { console.log(report(s)); return 0; }
  if (what === '--stop') {
    if (!stop(s, value)) { console.error('There is nothing to stop.'); return 1; }
    save(s); show(s); return 0;
  }
  if (what === '--answer') {
    let a;
    try { a = JSON.parse(readFileSync(value, 'utf8')); } catch (e) { console.error(`${value} is no JSON file: ${e.message}`); return 2; }
    const errors = answer(s, a, Date.now());
    save(s);
    if (errors.length) { console.error(`Wrong answer:\n${errors.map((e) => '  - ' + e).join('\n')}\nThe step stays open and the clock runs. Repeat it, or give up with --stop "<reason>".`); return 1; }
  }
  show(s);
  return !current(s) && !passed(s) ? 1 : 0;
}

if (isMain(import.meta.url)) process.exitCode = main(process.argv.slice(2));
