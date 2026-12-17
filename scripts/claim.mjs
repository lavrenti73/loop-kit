#!/usr/bin/env node
// npm run claim: who works on which requirement or exclusive resource (rules s. 19, docs/team-work.md).
//
//   npm run claim -- status
//   npm run claim -- take <name>... --holder <person>/<thread> [--kind thread|person] [--uses C2.Worker,...]
//                    [--branch <b>] [--pr <n>] [--reclaim] [--settled "<text>"] [--owner-word "<quote, time>"]
//   npm run claim -- bind --holder <h> --pr <n> [--branch <b>]
//   npm run claim -- external <name>... --holder <h> --what "<change outside Git>"     before that change is made
//   npm run claim -- wait | resume --holder <h>
//   npm run claim -- renew --holder <h> --evidence "<link>"
//   npm run claim -- handover [<name>...] --holder <h> --to <h2> [--kind thread|person]
//   npm run claim -- clear <name> --holder <h> --pr <n> --reason "<why>"     a pull request that lost it may merge
//   npm run claim -- release --holder <h> [--settled "<text>"]
//   npm run claim -- verify --pr <n>            the gate on one pull request; the last step before a merge
//   node scripts/claim.mjs verify --event       in the workflow: PR_NUMBER, PR_BODY, BASE_SHA, HEAD_SHA
//
// Store: the branch "claims" of the remote, with one file per claim, claims/<name>.json, and no code. It shares no
// history with main and is never merged. A change is one commit on the state that was read, pushed without force, so
// Git accepts it only while nobody else has written. Otherwise the tool reads again and decides again. Of two people who
// take a claim at the same time one succeeds, and nothing of the other's set is written. A file is never removed: a
// released claim keeps its number. A branch is used because a Claude cloud session may push branches and nothing else.
//
// Exit 0: done, or the gate passes. 1: refused, or a gate finding. 2: usage, Git or network error. 3: the claim was
// taken over, but the old pull request could not be set to draft.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as C from '../checks/claims.mjs';

const REMOTE = 'origin', BRANCH = 'refs/heads/claims', STATE = 'refs/claim-state', DIR = 'claims/';
/** How often a change is decided again after someone else wrote first. */
const ATTEMPTS = 20;
/** Someone else wrote between the read and the push. */
export class Moved extends Error {}
/** Local copy of a branch tip. Encoded, so a branch "a" and a later branch "a/b" do not collide. */
const tipRef = (b) => `refs/claim-tips/${encodeURIComponent(b)}`;
const OPTIONS = ['holder', 'kind', 'uses', 'branch', 'pr', 'settled', 'owner-word', 'what', 'evidence', 'to', 'reason'];
const FLAGS = ['reclaim', 'event'];

/** {command, names, ...options}. */
export function parseArgs(argv) {
  const out = { command: argv[0], names: [] };
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { out.names.push(a); continue; }
    const k = a.slice(2), key = k.replace(/-(\w)/g, (_, c) => c.toUpperCase());
    if (FLAGS.includes(k)) { out[key] = true; continue; }
    if (!OPTIONS.includes(k)) throw new Error(`unknown option "${a}"`);
    const v = argv[++i];
    if (v === undefined || v.startsWith('--')) throw new Error(`${a} needs a value`);
    out[key] = v;
  }
  if (out.pr !== undefined) {
    if (!/^[1-9]\d*$/.test(out.pr)) throw new Error('--pr takes a number');
    out.pr = +out.pr;
  }
  return out;
}

/** The claims of one repository clone. */
export class Store {
  constructor(cwd = process.cwd()) { this.cwd = cwd; }
  git(args, opt = {}) { return execFileSync('git', args, { cwd: this.cwd, encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['pipe', 'pipe', 'pipe'], ...opt }); }

  /** Reads the claims of the remote: {head, claims: name to record}. head is null before the first claim. */
  read() {
    if (!this.git(['ls-remote', REMOTE, BRANCH]).trim()) return { head: null, claims: new Map() };
    this.git(['fetch', '--quiet', '--no-tags', REMOTE, `+${BRANCH}:${STATE}`]);
    const head = this.git(['rev-parse', STATE]).trim(), claims = new Map();
    for (const f of this.git(['ls-tree', '--name-only', head, DIR]).split('\n').filter((x) => x.endsWith('.json'))) {
      const name = f.slice(DIR.length, -5);
      let r = null;
      try { r = JSON.parse(this.git(['show', `${head}:${f}`])); } catch { /* reported below */ }
      if (r?.name !== name || !Number.isInteger(r.number)) throw new Error(`${f} on the branch "claims" holds no readable record; see: git log ${STATE} -- ${f}`);
      claims.set(name, r);
    }
    return { head, claims };
  }

  /** Time of the last commit of each branch that still exists on the remote. */
  tips(branches) {
    const want = [...new Set(branches.filter(Boolean))];
    if (!want.length) return new Map();
    const there = new Set(this.git(['ls-remote', '--heads', REMOTE]).split('\n').filter(Boolean).map((l) => l.split('\t')[1].replace('refs/heads/', '')));
    const have = want.filter((b) => there.has(b));
    if (have.length) this.git(['fetch', '--quiet', '--no-tags', REMOTE, ...have.map((b) => `+refs/heads/${b}:${tipRef(b)}`)]);
    return new Map(have.map((b) => [b, new Date(+this.git(['log', '-1', '--format=%ct', tipRef(b)]) * 1000).toISOString()]));
  }

  /** Writes the records as one commit on top of head. Throws Moved when the branch is no longer at head. */
  write(records, head) {
    const tmp = mkdtempSync(join(tmpdir(), 'claim-'));
    let sha;
    try {
      const who = { GIT_AUTHOR_NAME: records[0].holder, GIT_COMMITTER_NAME: records[0].holder, GIT_AUTHOR_EMAIL: 'claim@localhost', GIT_COMMITTER_EMAIL: 'claim@localhost' };
      const env = { ...process.env, ...who, GIT_INDEX_FILE: join(tmp, 'index') };
      this.git(['read-tree', head || '--empty'], { env });
      for (const r of records) {
        const blob = this.git(['hash-object', '-w', '--stdin'], { input: `${JSON.stringify(r, null, 2)}\n` }).trim();
        this.git(['update-index', '--add', '--cacheinfo', `100644,${blob},${DIR}${r.name}.json`], { env });
      }
      const tree = this.git(['write-tree'], { env }).trim();
      const msg = `${records.map((r) => `${C.tag(r)} ${r.state}`).join(', ')}: ${records[0].holder}\n`;
      sha = this.git(['commit-tree', tree, ...(head ? ['-p', head] : []), '-F', '-'], { input: msg, env }).trim();
    } finally { rmSync(tmp, { recursive: true, force: true }); }
    const p = spawnSync('git', ['push', '--porcelain', '--no-verify', REMOTE, `${sha}:${BRANCH}`], { cwd: this.cwd, encoding: 'utf8', env: { ...process.env, LC_ALL: 'C' } });
    if (p.status === 0) return;
    const text = `${p.stdout}${p.stderr}`;
    if (/non-fast-forward|fetch first|already exists|cannot lock ref|failed to update ref|incorrect old value/i.test(text)) throw new Moved('someone else wrote first');
    throw new Error(`the push to the branch "claims" failed:\n${text.trim()}`);
  }
}

/** Sets a pull request to draft. Returns null, or why it failed. gh uses GraphQL for this, which Claude Code sessions
 *  refuse; they offer a REST route of their own instead. */
function toDraft(gh, pr) {
  let why = null;
  for (const a of [['pr', 'ready', String(pr), '--undo'], ['api', '-X', 'POST', `repos/{owner}/{repo}/pulls/${pr}/ccr/convert_to_draft`]]) {
    try { gh(a); return null; } catch (e) { why = String(e.stderr || e.message).trim().split('\n')[0]; }
  }
  return why;
}

/** The status table. */
export function statusText(claims, { now, tips, cfg }) {
  const live = [...claims.values()].filter((c) => c.state !== 'released').sort((a, b) => (a.holder + a.name < b.holder + b.name ? -1 : 1));
  if (!live.length) return 'No claim is held.';
  return live.map((c) => {
    const l = C.lease(c, { now, tip: tips.get(c.branch), cfg });
    return [
      `${C.tag(c)}  ${c.state}  ${c.holder}${c.pr ? `  PR ${c.pr}` : ''}${c.branch ? `  ${c.branch}` : ''}`,
      `  last work ${l.lastWork}; ${l.expired ? 'expired: the next person may take it with --reclaim' : `${l.left.toFixed(1)} of ${l.limit} working hours left`}`,
      ...(c.uses?.length ? [`  also works on ${c.uses.join(', ')}`] : []),
      ...(c.external ? [`  changed outside Git: ${c.external}`] : []),
      ...(l.long ? [`  held for long (since ${c.since}): the owner splits the slice or gives it to someone else`] : []),
    ].join('\n');
  }).join('\n');
}

/** Body, files and changed requirement rows of a pull request. */
function pullRequest(o, store, gh) {
  let inp;
  if (o.event) inp = { pr: +process.env.PR_NUMBER, body: process.env.PR_BODY || '', base: process.env.BASE_SHA, head: process.env.HEAD_SHA };
  else {
    if (!o.pr) throw new Error('verify takes --pr <number> or --event');
    const p = JSON.parse(gh(['api', `repos/{owner}/{repo}/pulls/${o.pr}`]));
    inp = { pr: o.pr, body: p.body || '', base: p.base.sha, head: p.head.sha };
  }
  if (!inp.pr || !/^[0-9a-f]{40}$/.test(inp.base || '') || !/^[0-9a-f]{40}$/.test(inp.head || '')) throw new Error('no pull request number, base or head commit');
  for (const sha of [inp.base, inp.head]) { try { store.git(['cat-file', '-e', `${sha}^{commit}`]); } catch { store.git(['fetch', '--quiet', '--no-tags', REMOTE, sha]); } }
  const mb = store.git(['merge-base', inp.base, inp.head]).trim();
  const files = store.git(['diff', '--name-only', '--no-renames', '-z', mb, inp.head]).split('\0').filter(Boolean);
  const at = (sha, f) => { try { return store.git(['show', `${sha}:${f}`]); } catch { return ''; } };
  const rows = files.filter((f) => /^docs\/(specs\/.*|requirements\/nfr)\.md$/.test(f)).flatMap((f) => C.changedRows(at(mb, f), at(inp.head, f)));
  return { ...inp, files, rows: [...new Set(rows)] };
}

/** What one command changes, decided on the claims that were just read. */
function decide(o, base, store, tipsOf) {
  let r;
  switch (o.command) {
    case 'take': {
      const here = o.branch || store.git(['rev-parse', '--abbrev-ref', 'HEAD']).trim();
      const branch = ['main', 'HEAD'].includes(here) ? null : here;
      r = C.take({ ...base, names: o.names, kind: o.kind, branch, pr: o.pr, uses: o.uses ? o.uses.split(',').map((x) => x.trim()).filter(Boolean) : [], reclaim: o.reclaim, ownerWord: o.ownerWord, settled: o.settled, tips: tipsOf(o.names.map((n) => base.claims.get(n))) });
      break;
    }
    case 'bind':
      if (!o.pr && !o.branch) throw new Error('bind takes --pr, --branch or both');
      r = C.bind({ ...base, pr: o.pr, branch: o.branch }); break;
    case 'external': r = C.external({ ...base, names: o.names, what: o.what }); break;
    case 'renew': r = C.renew({ ...base, evidence: o.evidence }); break;
    case 'handover': r = C.handover({ ...base, to: o.to, names: o.names, kind: o.kind }); break;
    case 'clear': r = C.clear({ ...base, names: o.names, pr: o.pr, reason: o.reason }); break;
    case 'release': r = C.release({ ...base, settled: o.settled }); break;
    case 'wait': r = C.wait(base); break;
    case 'resume': r = C.resume(base); break;
    default: throw new Error(`unknown command "${o.command ?? ''}"`);
  }
  return r;
}

/** Runs one command. deps: cwd, cfg, now, gh, out; the tests replace them. */
export function main(argv, deps = {}) {
  const out = deps.out || ((s) => console.log(s)), cfg = deps.cfg || C.teamConfig(), now = deps.now || new Date();
  const store = new Store(deps.cwd), gh = deps.gh || ((a) => execFileSync('gh', a, { cwd: deps.cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }));
  try {
    const o = parseArgs(argv);
    if (!cfg.enabled) {
      if (o.command === 'verify') { out('Claims: pass. Team mode is off (team.enabled in loop.config.json).'); return 0; }
      throw new Error('team mode is off: set team.enabled to true in loop.config.json (docs/team-work.md s. 7)');
    }
    const tipsOf = (list) => store.tips(list.filter((c) => c && c.state !== 'released').map((c) => c.branch));
    if (o.command === 'status') {
      const { claims } = store.read();
      out(statusText(claims, { now, cfg, tips: tipsOf([...claims.values()]) }));
      return 0;
    }
    if (o.command === 'verify') {
      const { claims } = store.read(), p = pullRequest(o, store, gh), f = C.gateFindings({ ...p, claims, cfg });
      out(f.length ? `Claims: ${f.length} finding${f.length > 1 ? 's' : ''}\n${f.map((x) => `- ${x}`).join('\n')}` : `Claims: pass (pull request ${p.pr}, ${p.files.length} files)`);
      return f.length ? 1 : 0;
    }

    let r, after;
    for (let attempt = 1; ; attempt++) {
      const { head, claims } = store.read();
      r = decide(o, { claims, holder: o.holder, now, cfg }, store, tipsOf);
      try { store.write(r.records, head); after = new Map([...claims, ...r.records.map((c) => [c.name, c])]); break; } catch (e) {
        if (!(e instanceof Moved)) throw e;
        if (attempt === ATTEMPTS) throw new Error(`someone else wrote first ${ATTEMPTS} times in a row. Try again.`, { cause: e });
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20 + Math.random() * 100 * attempt);
      }
    }
    if (o.command === 'take' && !r.records[0].branch) out('No branch is recorded, so commits do not renew this claim. Create the branch, then run bind --branch <name>.');
    for (const n of r.notices || []) out(`Note: ${n}`);
    const held = [...after.values()].filter((c) => c.state !== 'released' && c.holder === (o.to || o.holder));
    out(held.length ? `${held.some((c) => c.state === 'waiting') ? 'Waiting' : 'Held'} by ${held[0].holder}. Line for the pull request body:\n${C.claimsLine(held)}` : o.command === 'release' ? 'Released.' : `${o.to || o.holder} holds no claim.`);

    if (o.command === 'clear') out(`Pull request ${o.pr} no longer needs ${o.names[0]}. Edit its body, so that the check runs again.`);

    let code = 0;
    for (const pr of r.drafts || []) {
      //: a pull request keeps the green check it got before the claim moved. A draft cannot be merged; marking it ready runs the check again.
      const failed = toDraft(gh, pr);
      if (!failed) { out(`Pull request ${pr} lost a claim and is now a draft.`); continue; }
      out(`NOT BLOCKED: pull request ${pr} lost a claim and could not be set to draft (${failed}). Do it by hand now: gh pr ready ${pr} --undo`);
      code = 3;
    }
    return code;
  } catch (e) {
    if (e instanceof C.Refused) { out(`Refused: ${e.message}`); return 1; }
    out(`claim: ${String(e.stderr || '').trim() || e.message}`);
    return 2;
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) process.exitCode = main(process.argv.slice(2));
