// Claims for team work (rules s. 19, docs/team-work.md; NF-OPS13, NF-OPS14): the pure part. It decides; it reads no
// repository and calls nothing. scripts/claim.mjs stores the result as Git refs and runs the gate.
//
// A claim is a lease on one requirement or one exclusive resource. It carries a number that rises by one each time
// the claim gets a new holder. Expiry never frees a claim by itself: it only lets the next person take it. The number
// makes that safe, because the gate refuses a pull request that carries an old one.
import { CONFIG } from './config.mjs';
import { RE } from './trace/model.mjs';

/** A refusal the caller can act on. Anything else thrown is a defect or a Git error. */
export class Refused extends Error {}
const refuse = (msg) => { throw new Refused(msg); };

/* ---------- Configuration ---------- */

/** The team block of loop.config.json with its defaults. Hours count inside the working hours only. */
export function teamConfig(c = CONFIG) {
  const t = c.team || {};
  return {
    enabled: t.enabled === true,
    timeZone: c.app?.timeZone || 'UTC',
    workingDays: t.workingDays || [1, 2, 3, 4, 5],
    workingHours: t.workingHours || ['08:00', '20:00'],
    leaseHours: { thread: 4, person: 12, waiting: 36, ...t.leaseHours },
    longHoldLeases: t.longHoldLeases || 4,
    exclusive: t.exclusive || { migrations: ['migrations/'], 'prelive-allow-list': ['prelive/allow-list.json'] },
    // The Great Reconciler (docs/team-work.md s. 10): person to GitHub login, the owner's login, and its times.
    people: t.people || {},
    ownerLogin: t.ownerLogin || c.github?.owner || '',
    reconcile: { graceHours: 4, nearHours: 1, ...t.reconcile },
  };
}

const HOLDER = /^[a-z0-9][a-z0-9._-]*\/[a-z0-9][a-z0-9._-]*$/;
const RESOURCE = /^[a-z][a-z0-9-]*$/;
const KINDS = ['thread', 'person'];
/** True for a requirement ID (F001-R1, NF-OPS1); these are the claims that survive a wait. */
export const isRequirement = (name) => RE.req.test(name) || RE.nf.test(name);

function checkName(name, cfg) {
  if (isRequirement(name)) return;
  if (RESOURCE.test(name) && Object.hasOwn(cfg.exclusive, name)) return;
  refuse(`"${name}" is neither a requirement ID nor an exclusive resource of loop.config.json (${Object.keys(cfg.exclusive).join(', ')}). Name a component with --uses: components are shown, not locked.`);
}
function checkHolder(h) {
  if (!HOLDER.test(h || '')) refuse(`--holder takes <person>/<thread> in lower case, for example marta/build-f003; got "${h ?? ''}"`);
}

/* ---------- Working time ---------- */

const HOUR = 3600000;
/** Milliseconds to add to UTC to get the wall clock of tz at t. */
function offset(t, tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
  }).formatToParts(t).map((x) => [x.type, x.value]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(t / 1000) * 1000;
}
/** The instant of a wall clock time of tz, given as if it were UTC. Two passes cover a change of summer time. */
const fromWall = (wall, tz) => { const g = wall - offset(wall, tz); return wall - offset(g, tz); };

/** Working hours between two instants, in the project's time zone. */
export function workingHours(from, to, cfg) {
  const a = +new Date(from), b = +new Date(to);
  if (!(b > a)) return 0;
  const tz = cfg.timeZone, min = (s) => { const [h, m] = s.split(':').map(Number); return (h * 60 + m) * 60000; };
  const [open, close] = cfg.workingHours.map(min), DAY = 24 * HOUR;
  if (!(close > open)) throw new Error(`team.workingHours must run from an earlier to a later time, up to 24:00; got ${cfg.workingHours.join(' to ')}`);
  let sum = 0;
  for (let day = Math.floor((a + offset(a, tz)) / DAY) * DAY; day <= b + offset(b, tz); day += DAY) {
    if (!cfg.workingDays.includes(new Date(day).getUTCDay() || 7)) continue;
    sum += Math.max(0, Math.min(b, fromWall(day + close, tz)) - Math.max(a, fromWall(day + open, tz)));
  }
  return sum / HOUR;
}

/* ---------- Lease ---------- */

/** How far ahead of now a commit date may lie before it stops counting as work: clocks differ by minutes, not hours. */
const CLOCK_SLACK = 10 * 60000;
/** The state of a lease at `now`. tip: time of the last commit on the holder's branch, when known. Work renews a
 *  lease: the last commit or the last recorded evidence, whichever is later. A commit dated well ahead of now is
 *  ignored; otherwise one wrong clock would keep a claim for ever. */
export function lease(claim, { now, tip = null, cfg }) {
  const t = +new Date(now), commit = tip ? +new Date(tip) : 0;
  const at = Math.min(t, Math.max(+new Date(claim.at), commit <= t + CLOCK_SLACK ? commit : 0));
  const limit = cfg.leaseHours[claim.state === 'waiting' ? 'waiting' : claim.kind];
  const silent = workingHours(at, now, cfg), held = workingHours(claim.since, now, cfg);
  return { lastWork: new Date(at).toISOString(), limit, silent, left: Math.max(0, limit - silent), expired: silent >= limit, long: held > cfg.longHoldLeases * cfg.leaseHours[claim.kind] };
}

const live = (c) => !!c && c.state !== 'released';
const ofHolder = (claims, holder) => [...claims.values()].filter((c) => live(c) && c.holder === holder);
const h = (n) => `${Math.round(n * 10) / 10} h`;
const iso = (t) => new Date(t).toISOString();
/** "F003-R12#3": a claim with its number, as a pull request carries it. */
export const tag = (c) => `${c.name}#${c.number}`;
/** The line a pull request body carries. */
export const claimsLine = (list) => `Claims: ${[...list].sort((a, b) => (a.name < b.name ? -1 : 1)).map(tag).join(', ')}`;

/** Pull requests that lost a claim, carried from the old record to the next. pr: the pull request of the new holder.
 *  taken: the old holder lost the claim now. A holder that released it gave it up, and its pull request is not marked. */
const lost = (old, pr, taken) => {
  const l = [...new Set([...(old?.displaced || []), ...(taken && old?.pr ? [old.pr] : [])])].filter((x) => x !== pr);
  return l.length ? { displaced: l } : {};
};

/** The pull requests of some claims, without the one that goes on. */
const prsOf = (list, pr) => [...new Set(list.map((c) => c.pr).filter((x) => x && x !== pr))];
/** Claims of other holders that wait and gave back one of these resources. Their pull requests may still show a green
 *  check from before, so they become drafts when someone takes the resource. */
const waitingFor = (claims, names, holder) => [...claims.values()].filter((c) => c.state === 'waiting' && c.holder !== holder && c.freed?.some((n) => names.includes(n)));

/* ---------- Changes. Each returns the records to write, all or none ---------- */

/** Takes a whole set at once. A holder that already holds a claim is refused: holding some and waiting for others is
 *  how two people block each other. reclaim: expired claims may be taken. ownerWord: the owner's words, which also
 *  allow a claim that has not expired. settled: what was found about a change outside Git. */
export function take({ claims, names, holder, kind = 'thread', branch = null, pr = null, uses = [], now, tips = new Map(), reclaim = false, ownerWord = '', settled = '', cfg }) {
  checkHolder(holder);
  if (!KINDS.includes(kind)) refuse('--kind is thread or person');
  if (!names.length) refuse('name at least one requirement or exclusive resource');
  const want = [...new Set(names)];
  want.forEach((n) => checkName(n, cfg));
  for (const u of uses) if (!RE.comp.test(u)) refuse(`--uses takes component IDs, for example C2.Worker; got "${u}"`);
  const mine = ofHolder(claims, holder);
  if (mine.length) refuse(`${holder} already holds ${mine.map(tag).join(', ')}. Release them, then take the whole set at once.`);
  const problems = [], evicted = [];
  for (const n of want) {
    const c = claims.get(n);
    if (!live(c)) continue;
    const l = lease(c, { now, tip: tips.get(c.branch), cfg });
    const who = `${tag(c)} is ${c.state} by ${c.holder}, last work ${l.lastWork}`;
    if (!l.expired && !ownerWord) problems.push(`${who}; it can be taken after ${h(l.left)} more working time without work`);
    else if (!reclaim) problems.push(`${who}; ${l.expired ? `it has expired (${h(l.silent)} of ${h(l.limit)})` : 'the owner\'s word is given'}. Add --reclaim to take it over`);
    else if (c.external && !settled) problems.push(`${who}; it changed something outside Git: "${c.external}". Read that state first, then add --settled "<what you found and did>"`);
    else evicted.push(c);
  }
  if (problems.length) refuse(`nothing was taken:\n${problems.map((x) => `- ${x}`).join('\n')}`);
  const t = iso(now);
  const records = want.map((name) => ({
    name, number: (claims.get(name)?.number || 0) + 1, state: 'held', holder, kind, branch, pr, uses, external: null, at: t, since: t, ...lost(claims.get(name), pr, evicted.some((c) => c.name === name)),
    ...(evicted.some((c) => c.name === name) ? { takenFrom: claims.get(name).holder, ...(ownerWord && { ownerWord }), ...(settled && claims.get(name).external && { settled }) } : {}),
  }));
  const shared = [...claims.values()].filter((c) => live(c) && c.holder !== holder && c.uses?.some((u) => uses.includes(u)));
  const drafts = prsOf([...evicted, ...waitingFor(claims, want, holder)], pr);
  return { records, drafts, notices: shared.map((c) => `${c.holder} also works on ${c.uses.filter((u) => uses.includes(u)).join(', ')} (${tag(c)})`) };
}

function mineOrRefuse(claims, holder) {
  checkHolder(holder);
  const mine = ofHolder(claims, holder);
  if (!mine.length) refuse(`${holder} holds no claim. If it held one, someone has taken it over: run status.`);
  return mine;
}

/** Records the pull request or branch of a holder's claims. One set of claims belongs to one pull request. */
export function bind({ claims, holder, pr, branch, now }) {
  return { records: mineOrRefuse(claims, holder).map((c) => {
    const { displaced, ...rest } = c, left = (displaced || []).filter((x) => x !== (pr ?? c.pr));
    return { ...rest, pr: pr ?? c.pr, branch: branch ?? c.branch, at: iso(now), ...(left.length && { displaced: left }) };
  }) };
}

/** Records work that left no commit, such as a refutation posted on an issue. A commit on the branch needs no renewal. */
export function renew({ claims, holder, evidence, now }) {
  if (!/\S{3,}/.test(evidence || '')) refuse('--evidence names the work: a link to the comment, issue or run. A clock is not evidence.');
  return { records: mineOrRefuse(claims, holder).map((c) => ({ ...c, at: iso(now), evidence })) };
}

/** Run before a change outside Git (a migration, a cloud setting). It refuses a holder whose claim was taken over,
 *  and marks the claim, so that nobody takes it later without reading the outside state. */
export function external({ claims, names, holder, what, now }) {
  const mine = mineOrRefuse(claims, holder);
  if (!/\S{3,}/.test(what || '')) refuse('--what names the change, for example "0004_orders.sql on prelive"');
  if (!names.length) refuse('name the claim that covers the change');
  return { records: names.map((n) => {
    const c = mine.find((x) => x.name === n);
    if (!c || c.state !== 'held') refuse(`${holder} does not hold ${n}. Do not make the change.`);
    return { ...c, at: iso(now), external: c.external ? `${c.external}; ${what}` : what };
  }) };
}

/** The work waits for someone else: the owner's word or a review. Requirements stay claimed. Exclusive resources are
 *  freed, except one whose change already reached something outside Git. */
export function wait({ claims, holder, now }) {
  const mine = mineOrRefuse(claims, holder);
  const kept = mine.filter((c) => isRequirement(c.name)), res = mine.filter((c) => !isRequirement(c.name));
  if (!kept.length) refuse(`${holder} holds no requirement, so nothing would stay claimed. Release the resources, or keep them.`);
  if (kept.every((c) => c.state === 'waiting')) refuse(`${holder} is already waiting`);
  const free = res.filter((c) => !c.external), t = iso(now);
  return { records: [
    ...kept.map((c) => ({ ...c, state: 'waiting', at: t, freed: free.map((x) => x.name) })),
    ...free.map((c) => ({ ...c, state: 'released', at: t })),
  ] };
}

/** Work goes on: requirements are held again, and the freed resources are taken back with a new number, or nothing is. */
export function resume({ claims, holder, now }) {
  const mine = mineOrRefuse(claims, holder), t = iso(now), back = mine.filter((c) => c.state === 'waiting');
  if (!back.length) refuse(`${holder} is not waiting`);
  const freed = [...new Set(back.flatMap((c) => c.freed || []))];
  const busy = freed.map((n) => claims.get(n)).filter(live);
  if (busy.length) refuse(`nothing was resumed: ${busy.map((c) => `${tag(c)} is ${c.state} by ${c.holder}`).join('; ')}`);
  const { kind, branch, pr, uses } = back[0];
  return { drafts: prsOf(waitingFor(claims, freed, holder), pr), records: [
    ...back.map(({ freed: _, ...c }) => ({ ...c, state: 'held', at: t })),
    ...freed.map((name) => ({ name, number: (claims.get(name)?.number || 0) + 1, state: 'held', holder, kind, branch, pr, uses, external: null, at: t, since: t })),
  ] };
}

/** Gives claims to another holder, with new numbers: all of them, or the named ones. A receiver that holds nothing and
 *  gets everything goes on with the same branch and pull request. Otherwise the claims join the receiver's own pull
 *  request, and the giver's loses them. Giving is not waiting, so a receiver that holds claims closes no circle. */
export function handover({ claims, holder, to, names = [], kind, now }) {
  const all = mineOrRefuse(claims, holder);
  checkHolder(to);
  if (to === holder) refuse('--to names the same holder');
  if (kind && !KINDS.includes(kind)) refuse('--kind is thread or person');
  const foreign = names.filter((n) => !all.some((c) => c.name === n));
  if (foreign.length) refuse(`${holder} does not hold ${foreign.join(', ')}`);
  const given = names.length ? all.filter((c) => names.includes(c.name)) : all, t = iso(now);
  const own = ofHolder(claims, to)[0], same = !own && given.length === all.length;
  if (own?.state === 'waiting' && given.some((c) => !isRequirement(c.name))) refuse(`${to} is waiting and cannot hold an exclusive resource. Instead: ${holder} runs release, ${to} runs resume, then ${holder} takes its other claims again.`);
  const pr = same ? all[0].pr : own?.pr ?? null, branch = same ? all[0].branch : own?.branch ?? null;
  return {
    records: given.map(({ freed, ...c }) => ({
      ...c, displaced: undefined, holder: to, kind: own?.kind || kind || c.kind, number: c.number + 1, state: own ? own.state : c.state, branch, pr, at: t, since: t, takenFrom: holder,
      ...(same && freed ? { freed } : {}), ...lost(c, pr, true),
    })),
    drafts: same ? [] : prsOf(given, pr),
  };
}

/** Lets a pull request merge again that lost a claim, after its work on that requirement was removed or both agreed.
 *  Only the holder of the claim says so, or its last holder when the claim is free. */
export function clear({ claims, names, holder, pr, reason }) {
  checkHolder(holder);
  if (names.length !== 1 || !pr) refuse('clear takes one claim and --pr, the pull request that lost it');
  if (!/\S{3,}/.test(reason || '')) refuse('--reason says why, for example "the work on it was removed in <commit link>"');
  const c = claims.get(names[0]);
  if (c?.holder !== holder) refuse(`only ${c?.holder || 'its holder'} may clear ${names[0]}`);
  if (!c.displaced?.includes(pr)) refuse(`pull request ${pr} did not lose ${names[0]}`);
  const left = c.displaced.filter((x) => x !== pr);
  return { records: [{ ...c, displaced: left.length ? left : undefined, cleared: `pull request ${pr}: ${reason}` }] };
}

/** Ends every claim of a holder. The number stays in the record, so the next holder gets a higher one. */
export function release({ claims, holder, settled = '', now }) {
  const mine = mineOrRefuse(claims, holder), open = mine.filter((c) => c.external);
  if (open.length && !settled) refuse(`${open.map((c) => `${tag(c)} changed something outside Git: "${c.external}"`).join('; ')}. Add --settled "<merged in PR n, or undone>"`);
  return { records: mine.map(({ freed: _, ...c }) => ({ ...c, state: 'released', at: iso(now), external: null, ...(c.external && { settled }) })) };
}

/* ---------- The gate ---------- */

/** {entries: [{name, number}], none: reason or null, errors} of the "Claims:" line of a pull request body. */
export function parseClaimsLine(body) {
  const text = String(body || '').replace(/\r\n?/g, '\n').replace(/<!--[\s\S]*?-->/g, '');
  const found = [...text.matchAll(/^\s*(?:[-*]\s+)?(?:\*\*)?Claims:(?:\*\*)?[ \t]*(.*)$/gim)].map((m) => m[1].trim());
  if (found.length !== 1) return { entries: [], none: null, errors: [found.length ? 'the body has more than one "Claims:" line' : 'the body has no "Claims:" line (rules s. 19); each claim command prints it'] };
  const none = found[0].match(/^none\b[\s,;:.]*(.*)$/i);
  if (none) return { entries: [], none: none[1], errors: none[1].split(/\s+/).filter((w) => /\p{L}{2,}/u.test(w)).length >= 3 ? [] : ['"Claims: none" needs a reason of at least three words'] };
  const entries = [], errors = [];
  for (const part of found[0].split(',').map((x) => x.replace(/[`*]/g, '').trim()).filter(Boolean)) {
    const m = part.match(/^([A-Za-z0-9-]+)#([1-9]\d*)$/);
    if (m) entries.push({ name: m[1], number: +m[2] });
    else errors.push(`"${part}" is not a claim with its number, such as F003-R12#3`);
  }
  if (!entries.length && !errors.length) errors.push('the "Claims:" line is empty');
  return { entries, none: null, errors };
}

/** Requirement rows of a document: ID to row text. */
export function requirementRows(text) {
  const out = new Map();
  for (const l of String(text).split('\n')) {
    const m = l.match(/^\|\s*([A-Z][A-Za-z0-9-]*)\s*\|/);
    if (m && isRequirement(m[1])) out.set(m[1], l.trim());
  }
  return out;
}
/** IDs whose row was added, removed or changed between two texts. */
export function changedRows(base, head) {
  const a = requirementRows(base), b = requirementRows(head);
  return [...new Set([...a.keys(), ...b.keys()])].filter((k) => a.get(k) !== b.get(k));
}

/** Exclusive resources whose files a pull request changes. A path that ends in "/" covers the folder. */
export const touchedResources = (files, cfg) => Object.entries(cfg.exclusive)
  .filter(([, paths]) => files.some((f) => paths.some((p) => (p.endsWith('/') ? f.startsWith(p) : f === p)))).map(([n]) => n);

/** Findings of the claim gate, as sentences. claims: name to record; files: changed paths; rows: changed requirement IDs. */
export function gateFindings({ body, pr, files, rows, claims, cfg }) {
  const { entries, errors } = parseClaimsLine(body), out = [...errors];
  const carried = new Set(entries.map((e) => e.name));
  for (const e of entries) {
    const c = claims.get(e.name), t = `${e.name}#${e.number}`;
    if (!c) { out.push(`${t}: this claim was never taken`); continue; }
    if (c.number !== e.number) { out.push(`${t}: the claim is now ${tag(c)}, ${c.state} by ${c.holder}. This pull request lost it and must not merge`); continue; }
    if (!live(c)) { out.push(`${t}: the claim is released. Take it again before the merge`); continue; }
    if (c.pr !== pr) out.push(`${t}: the claim names ${c.pr ? `pull request ${c.pr}` : 'no pull request'}, not ${pr}. Run: npm run claim -- bind --holder ${c.holder} --pr ${pr}`);
  }
  const holders = new Set(entries.map((e) => claims.get(e.name)).filter((c, i) => c && c.number === entries[i].number).map((c) => c.holder));
  if (holders.size > 1) out.push(`the claims belong to ${holders.size} holders: ${[...holders].join(', ')}`);
  for (const c of claims.values()) {
    if (carried.has(c.name) || !isRequirement(c.name)) continue;
    if (c.displaced?.includes(pr)) out.push(`this pull request lost ${c.name}, now ${tag(c)} (${c.state}, ${c.holder}). It must not merge without that claim`);
    else if (live(c) && c.pr === pr) out.push(`${tag(c)} is bound to this pull request and missing from its "Claims:" line`);
  }
  for (const n of touchedResources(files, cfg)) if (!carried.has(n)) out.push(`the pull request changes ${cfg.exclusive[n].join(', ')} and carries no claim on ${n}`);
  for (const id of rows) if (!carried.has(id)) out.push(`the pull request changes the row of ${id} and carries no claim on it`);
  return out;
}
