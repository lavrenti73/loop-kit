// The Great Reconciler (docs/team-work.md s. 10, rules s. 19; NF-OPS15, NF-OPS16): the pure part. It finds claims that
// need a word from their holder and conflicts in the shared documents, and plans what to do with the GitHub issues.
// It decides nothing about the work itself: it never removes a claim, merges, or chooses between two texts.
// scripts/reconcile.mjs reads GitHub and Git, and carries out the plan.
import { createHash } from 'node:crypto';
import { lease, tag, isRequirement, workingHours, parseClaimsLine, changedRows } from './claims.mjs';

export const LABEL = 'reconcile', LOG_LABEL = 'reconcile log', OWNER_LABEL = 'to owner', DONE_LABEL = 'reconcile done';
/** Kinds of conflict that go to the owner at once (decision 2026-12-17-great-reconciler, point 4). */
export const SERIOUS = ['money', 'security', 'live-data', 'owner-decision'];
export const LOG_TITLE = 'Reconciler log';

/** The hidden line that ties an issue to its finding. */
export const marker = (key) => `<!-- reconcile:${key} -->`;
export const keyOf = (body) => String(body || '').match(/<!-- reconcile:(\S+) -->/)?.[1] ?? null;
const h = (n) => `${Math.round(n * 10) / 10} h`;

/* ---------- People ---------- */

/** "marta/build-f003" gives "marta". */
export const personOf = (holder) => String(holder).split('/')[0];
/** How a person is named in an issue: an @-mention when team.people has the login. */
export const mention = (person, cfg) => (cfg.people[person] ? `@${cfg.people[person]}` : `${person} (no GitHub login in team.people)`);
const mentionLogin = (login) => `@${login}`;
/** The tool's own words with text from elsewhere in them (a proposal, a Git error): no @-mention notifies anyone.
 *  An "@" inside a word, as in an e-mail address, is no mention and stays. Quoted text goes into fence() instead. */
export const quiet = (text) => String(text ?? '').replace(/(^|[^A-Za-z0-9_])@(?=[A-Za-z0-9])/g, '$1@\u200b');
/** Text quoted word for word: a fenced block, where GitHub notifies nobody and changes nothing. The fence is longer
 *  than any run of tildes in the text, so the text cannot close it. */
export const fence = (text, indent = '  ') => {
  const t = String(text ?? ''), n = Math.max(3, ...[...t.matchAll(/~+/g)].map((m) => m[0].length + 1));
  return [`${'~'.repeat(n)}text`, ...t.split(/\r?\n/), '~'.repeat(n)].map((l) => `${indent}${l}`).join('\n');
};
/** How the owner is named in text that must not notify: only the escalation comment mentions the owner. */
const ownerName = (cfg) => (cfg.ownerLogin ? `the owner (${cfg.ownerLogin})` : 'the owner (no login in team.ownerLogin)');
/** Run times wander by some minutes, so a grace of 4 h counts as reached from 3.5 h on: the first run after it. */
export const RUN_SLACK = 0.5;
/** Working hours after which an open issue goes to the owner: the grace time less the slack, and never less than
 *  seven eighths of it, so a short grace time does not send everything at the first run. */
export const grace = (cfg) => cfg.reconcile.graceHours - Math.min(RUN_SLACK, cfg.reconcile.graceHours / 8);

/* ---------- Claims ---------- */

/** One finding per holder and state: near its end, expired, held for long. tips: branch to time of its last commit. */
export function claimFindings(claims, { now, tips = new Map(), cfg }) {
  const groups = new Map();
  for (const c of claims.values()) {
    if (c.state === 'released') continue;
    const l = lease(c, { now, tip: tips.get(c.branch), cfg }), states = [];
    if (l.long) states.push('long');
    if (l.expired) states.push('expired');
    else if (l.left <= cfg.reconcile.nearHours) states.push('near');
    for (const s of states) {
      const k = `${c.holder}|${s}`;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push({ c, l });
    }
  }
  return [...groups.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, list]) => {
    const [holder, state] = k.split('|'), tags = list.map((x) => tag(x.c)).sort().join(', '), who = mention(personOf(holder), cfg);
    const l = list.reduce((a, x) => (x.l.left < a.left ? x.l : a), list[0].l), ext = list.filter((x) => x.c.external).map((x) => `${tag(x.c)}, as recorded:\n${fence(x.c.external)}`);
    const text = {
      near: { title: `Claim ending soon: ${holder} (${tags})`, what: `No work for ${h(l.silent)} of ${h(l.limit)} working hours. After ${h(l.left)} more without a commit or evidence, another person may take it over.`, proposal: 'Push the work in progress: a commit on the branch renews the claim. Otherwise run `renew`, `handover` or `release`.' },
      expired: { title: `Claim expired: ${holder} (${tags})`, what: `No work for ${h(l.silent)} working hours; the lease is ${h(l.limit)}. The holder keeps it until someone takes it with \`take --reclaim\`.`, proposal: 'Renew it with a commit or `renew`, hand it over, or release it. Nobody removes a claim that nobody wants.' },
      long: { title: `Claim held for long: ${holder} (${tags})`, what: `Held since ${list[0].c.since}, more than ${cfg.longHoldLeases} leases. Work goes on, but the slice may be too large.`, proposal: 'The owner splits the slice, or gives it to someone else (docs/team-work.md s. 5).' },
    }[state];
    return {
      key: `claim:${holder}:${state}`, kind: 'claim', title: text.title, people: [who], serious: state === 'long' ? 'owner-decision' : null,
      what: text.what, evidence: [...list.map((x) => `\`npm run claim -- status\`: ${tag(x.c)}, last work ${x.l.lastWork}, ${h(x.l.silent)} silent of ${h(x.l.limit)}.`), ...ext.map((x) => `Changed outside Git, so a new holder reads that state first: ${x}`)],
      proposal: text.proposal,
    };
  });
}

/* ---------- Documents ---------- */

/** Every requirement row of each file, in order: [{id, file, line}]. */
function rowsOf(files) {
  const out = [];
  for (const [file, text] of files) {
    if (!/^docs\/(specs\/.*|requirements\/nfr)\.md$/.test(file)) continue;
    let fence = false;
    String(text).split('\n').forEach((l, i) => {
      if (/^\s*(```|~~~)/.test(l)) fence = !fence;
      if (fence) return;
      const m = l.match(/^\|\s*([A-Z][A-Za-z0-9-]*)\s*\|/);
      if (m && isRequirement(m[1])) out.push({ id: m[1], file, line: i + 1, text: l.trim() });
    });
  }
  return out;
}
const at = (r) => `${r.file}#L${r.line}`;

/** Conflicts a script can prove in the documents of main. files: path to text. */
export function docFindings(files) {
  const out = [], rows = rowsOf(files), byId = new Map();
  for (const r of rows) byId.set(r.id, [...(byId.get(r.id) || []), r]);
  for (const [id, all] of byId) {
    // One NF row of nfr.md that names, in its "Was" column, the one specification holding the same ID, with the same
    // requirement text, is one row shown in two places (the kit's NF-PRE rows), not a second definition. Any other
    // pair, or a different text, is a finding.
    const nfr = all.filter((r) => r.file === 'docs/requirements/nfr.md'), specs = all.filter((r) => r.file !== 'docs/requirements/nfr.md');
    const cell = (r, i) => (r.text.split('|')[i] || '').trim();
    const mirror = all.length === 2 && nfr.length === 1 && specs.length === 1 && cell(nfr[0], 2).includes(specs[0].file.replace(/^docs\//, '')) && cell(nfr[0], 3) === cell(specs[0], 2);
    const list = mirror ? [] : all;
    if (list.length < 2) continue;
    out.push({ key: `dup-id:${id}`, kind: 'document', title: `Requirement ID defined twice: ${id}`, people: [], serious: null,
      what: `${id} has ${list.length} rows. Two texts for one ID mean two behaviours under one name.`,
      evidence: list.map((r) => `\`${at(r)}\`:\n${fence(r.text)}`),
      proposal: `The holder of the claim on ${id} keeps one row. The other row gets the next free number of its feature.` });
  }
  const reg = String(files.get('docs/requirements/feature-register.md') || '');
  const feats = new Map();
  reg.split('\n').forEach((l, i) => {
    const m = l.match(/^\|\s*(F\d{3}[a-z]?)\s*\|(.*)$/);
    if (!m) return;
    const cells = l.split('|').slice(1, -1).map((x) => x.trim());
    feats.set(m[1], [...(feats.get(m[1]) || []), { line: i + 1, maturity: cells[3] || '', spec: cells[5] || '' }]);
  });
  for (const [f, list] of feats) {
    if (list.length > 1) out.push({ key: `register:${f}:twice`, kind: 'document', title: `Feature number used twice in the register: ${f}`, people: [], serious: null,
      what: `${f} has ${list.length} rows in the feature register. Numbers are given once (rules s. 6).`, evidence: list.map((x) => `\`docs/requirements/feature-register.md#L${x.line}\``),
      proposal: 'The later row takes the next free number; its specification and claims are renamed with it.' });
    for (const x of list) {
      const link = x.spec.match(/\]\(\.\.\/specs\/([^)#\s]+)\)/)?.[1];
      if (link && !files.has(`docs/specs/${link}`)) out.push({ key: `register:${f}:spec`, kind: 'document', title: `Register links a missing specification: ${f}`, people: [], serious: null,
        what: `The register row of ${f} links a specification that is not on main (quoted below).`, evidence: [`\`docs/requirements/feature-register.md#L${x.line}\`:\n${fence(x.spec)}`],
        proposal: 'Correct the link, or push the specification if it exists only on a branch or in a chat.' });
      const m = x.maturity.match(/^M[34]\b/)?.[0];
      if (m && !link) out.push({ key: `register:${f}:nospec`, kind: 'document', title: `Feature at ${m} with no specification: ${f}`, people: [], serious: null,
        what: `${f} is at ${m}, which needs a specification, and its row links none.`, evidence: [`\`docs/requirements/feature-register.md#L${x.line}\``],
        proposal: 'Link the specification, or set the maturity back to M2.' });
    }
  }
  const specFeats = new Map();
  for (const r of rows) {
    const f = r.id.match(/^(F\d{3}[a-z]?)-/)?.[1];
    if (f && !feats.has(f) && !specFeats.has(f)) specFeats.set(f, r);
  }
  for (const [f, r] of specFeats) out.push({ key: `register:${f}:missing`, kind: 'document', title: `Requirements of a feature missing from the register: ${f}`, people: [], serious: null,
    what: `A specification defines requirements of ${f}, and the feature register has no row for it.`, evidence: [`\`${at(r)}\`:\n${fence(r.text)}`],
    proposal: `Add the row of ${f} to the register, or renumber the requirements to the feature they belong to.` });
  return out;
}

/* ---------- Pull requests ---------- */

/** Overlaps and stale branches. prs: [{number, author, rows: IDs it changes, claims: IDs on its line,
 *  movedOnMain: IDs whose row changed on main since the branch left it}]. */
export function prFindings(prs) {
  const out = [], byId = new Map();
  for (const p of prs) for (const id of p.rows) byId.set(id, [...(byId.get(id) || []), p]);
  for (const [id, list] of [...byId].sort(([a], [b]) => (a < b ? -1 : 1))) {
    if (list.length < 2) continue;
    out.push({ key: `overlap:${id}`, kind: 'pull request', title: `Open pull requests change one requirement: ${id}`, people: [...new Set(list.map((p) => mentionLogin(p.author)))], serious: null,
      what: `${list.length} open pull requests change the row of ${id}. Only one of them can hold its claim; the check "Claims" refuses the others at the merge.`,
      evidence: list.map((p) => `Pull request #${p.number} by ${p.author}${p.draft ? ' (draft)' : ''}${p.claims.includes(id) ? ', with the claim' : ', without the claim'}`),
      proposal: `The pull request that holds the claim on ${id} keeps the change. The other removes it, or waits and takes the claim after.` });
  }
  for (const p of prs) {
    const stale = [...new Set([...p.rows, ...p.claims])].filter((id) => p.movedOnMain.includes(id)).sort();
    if (!stale.length) continue;
    out.push({ key: `behind:${p.number}`, kind: 'pull request', title: `Pull request #${p.number} works on an older text of ${stale.join(', ')}`, people: [mentionLogin(p.author)], serious: null,
      what: `The row of ${stale.join(', ')} changed on main after this branch left it. The work may follow a requirement that no longer holds.`,
      evidence: [`\`git log <merge base>..main -- docs/specs docs/requirements/nfr.md\` shows the change of ${stale.join(', ')}.`],
      proposal: 'Bring main into the branch, read the new row, and test again (sync point 4).' });
  }
  return out;
}

/** The IDs of the "Claims:" line that are requirements; an unreadable line gives none. */
export const claimedIds = (body) => parseClaimsLine(body).entries.map((e) => e.name).filter(isRequirement);
/** Requirement rows changed between two texts of each file. pairs: [[before, after]]. */
export const rowsChanged = (pairs) => [...new Set(pairs.flatMap(([a, b]) => changedRows(a, b)))];

/* ---------- Contradictions found by reading ---------- */

/** A contradiction that a Claude reconciler thread found by reading. Both passages are quoted, or it is not filed. */
export function contradiction({ a, b, quoteA, quoteB, people = [], proposal, serious = null, cfg }) {
  const ref = /^[\w./-]+(#L\d+(-L?\d+)?)?$/;
  for (const [r, n] of [[a, '--a'], [b, '--b']]) if (!ref.test(r || '')) throw new Error(`${n} takes <path>#L<line>, for example docs/specs/orders.md#L14; got "${r ?? ''}"`);
  if (a === b) throw new Error('--a and --b name the same passage');
  for (const [q, n] of [[quoteA, '--quote-a'], [quoteB, '--quote-b']]) if (!/\S{3,}/.test(q || '')) throw new Error(`${n} quotes the passage word for word; a contradiction without both texts is not filed`);
  if (!/\S{3,}/.test(proposal || '')) throw new Error('--proposal says how to solve it');
  if (serious && !SERIOUS.includes(serious)) throw new Error(`--serious is one of ${SERIOUS.join(', ')}`);
  // The key holds the files and the quoted texts, not the line numbers: the same contradiction after a line shift is
  // the same issue.
  const side = (r, q) => `${r.replace(/#.*$/, '')}\n${q.trim()}`;
  const key = `contradiction:${createHash('sha256').update([side(a, quoteA), side(b, quoteB)].sort().join('\n\n')).digest('hex').slice(0, 12)}`;
  return { key, kind: 'contradiction', title: `Contradiction: ${a} and ${b}`, people: people.map((p) => (p.startsWith('@') ? p : mention(p, cfg))), serious,
    what: 'Two passages on main say different things. Neither side merges the disputed point until they agree.', evidence: [`\`${a}\`:\n${fence(quoteA)}`, `\`${b}\`:\n${fence(quoteB)}`], proposal: quiet(proposal) };
}

/* ---------- Issues ---------- */

/** Title, body and labels of a new issue for a finding. */
export function issueFor(f, { cfg }) {
  // Only a serious finding mentions the owner in the issue itself: it goes to the owner at once.
  const owner = f.serious && cfg.ownerLogin ? `@${cfg.ownerLogin}` : ownerName(cfg);
  const next = f.serious ? `This is ${f.serious.replace('-', ' ')}: it goes to ${owner} now. The people concerned are mentioned so that they can stop work on it.`
    : `Solve it here. The next reconciler run checks the documents or claims themselves, not this thread, and closes the issue when the cause is gone. Still open after ${cfg.reconcile.graceHours} working hours, it goes to ${owner}.`;
  return {
    title: f.title,
    labels: [LABEL, ...(f.serious ? [OWNER_LABEL] : [])],
    body: [marker(f.key), `**What:** ${f.what}`, '', '**Evidence:**', ...f.evidence.map((e) => `- ${e}`), '',
      `**People concerned:** ${f.people.length ? f.people.join(' ') : 'whoever holds the claim on it; nobody named yet'}`, '', `**Proposal:** ${f.proposal}`, '', `**Next:** ${next}`,
      '', '_The reconciler never decides: it removes no claim, merges nothing and picks no text (docs/team-work.md s. 10)._'].join('\n'),
  };
}

/** What to do with the issues. findings: this run's; issues: open issues with label LABEL; closed: closed issues that
 *  still carry LABEL, which only a person closes (the tool swaps it for DONE_LABEL). Both as
 *  {number, title, body, createdAt, labels: [names]}. Contradictions are found by reading, so the script keeps them
 *  open; the reading thread closes them with the evidence. */
export function plan({ findings, issues, closed = [], lastRun = null, unknown = () => false, now, cfg }) {
  const found = new Map(findings.map((f) => [f.key, f])), seen = new Map(), out = { open: [], reopen: [], escalate: [], close: [], keep: [] };
  // Oldest first, whatever order GitHub lists them in: of two issues for one finding, the older one keeps its age,
  // its labels and its discussion.
  for (const i of [...issues].sort((a, b) => a.number - b.number)) {
    const key = keyOf(i.body);
    if (!key) continue;
    if (seen.has(key)) { out.close.push({ issue: i, reason: `a second issue for the same finding as #${seen.get(key)}` }); continue; }
    seen.set(key, i.number);
    const f = found.get(key), manual = key.startsWith('contradiction:');
    // A key this run could not check (a pull request it could not read) stays as it is.
    if (!f && !manual && !unknown(key)) { out.close.push({ issue: i, reason: 'the cause is gone: the documents or claims no longer show it' }); continue; }
    out.keep.push(i);
    const waited = workingHours(i.createdAt, now, cfg);
    if (!i.labels.includes(OWNER_LABEL) && (f?.serious || waited >= grace(cfg))) out.escalate.push({ issue: i, waited, serious: f?.serious || null });
  }
  // A finding closed by hand since the last run, while its cause is still there, is reopened with its age and labels:
  // closing it does not restart the clock towards the owner. One closed before the last run ended its incident; the
  // same key found again later is a new incident and gets a new issue.
  const shut = new Map();
  for (const i of closed) { const k = keyOf(i.body); if (k && !shut.has(k) && lastRun && i.closedAt && +new Date(i.closedAt) > +new Date(lastRun)) shut.set(k, i); }
  for (const f of found.values()) {
    if (seen.has(f.key)) continue;
    seen.set(f.key, 0);
    const i = shut.get(f.key);
    if (!i) { out.open.push(f); continue; }
    out.reopen.push({ issue: i, finding: f });
    const waited = workingHours(i.createdAt, now, cfg);
    if (!i.labels.includes(OWNER_LABEL) && (f.serious || waited >= grace(cfg))) out.escalate.push({ issue: i, waited, serious: f.serious || null });
  }
  return out;
}

/** The comment that sends an issue to the owner. */
export function escalation({ waited, serious }, { cfg }) {
  const owner = cfg.ownerLogin ? `@${cfg.ownerLogin}` : 'Owner (no login in team.ownerLogin, so nobody was notified)';
  return `${owner}: ${serious ? `this is ${serious.replace('-', ' ')}, so it comes to you at once` : `still open after ${h(waited)} working hours`}. Both positions and the proposal are above. Please decide in writing in this issue; every coordinator reads it at the next sync.`;
}

/** One dated entry of the log. Silence must be visible, so a run with nothing open still writes "All is ok". */
export function logEntry({ now, sha, open, opened, closed, escalated, skipped = [], cfg }) {
  const head = `Run ${new Date(now).toISOString()} on main ${String(sha).slice(0, 12)}.`;
  const mark = `<!-- run:${sha} -->`;
  const skip = skipped.map((x) => `Not read: ${x}. The run checked everything else.`);
  if (!open.length && !skip.length) return `${mark}\n${head} **All is ok.**${closed.length ? ` Closed: ${closed.map((n) => `#${n}`).join(', ')}.` : ''}`;
  if (!open.length) return [mark, `${head} Nothing open, but not all was read.`, ...skip, ...(closed.length ? [`Closed: ${closed.map((n) => `#${n}`).join(', ')}.`] : [])].join('\n');
  const owner = escalated.length && cfg.ownerLogin ? `@${cfg.ownerLogin} ` : '';
  return [mark, `${head} ${open.length} open.`, ...open.map((i) => `- #${i.number} ${i.title}${i.labels?.includes(OWNER_LABEL) || escalated.includes(i.number) ? ' (to owner)' : ''}`),
    ...(opened.length ? [`New: ${opened.map((n) => `#${n}`).join(', ')}.`] : []), ...(closed.length ? [`Closed: ${closed.map((n) => `#${n}`).join(', ')}.`] : []),
    ...(escalated.length ? [`${owner}Now with you: ${escalated.map((n) => `#${n}`).join(', ')}.`] : []), ...skip].join('\n');
}

/* ---------- Sync: what changed since a commit ---------- */

/** The version of the project instructions: the line "Instructions version: N". */
export const instructionsVersion = (text) => Number(String(text || '').match(/^Instructions version:\s*(\d+)\s*$/m)?.[1]) || null;

/** What a coordinator tells its threads. files: changed paths; rows: path to changed requirement IDs;
 *  versions: [before, after] of the instructions. */
export function changesText({ from, to, files, rows, versions }) {
  if (!files.length) return `Nothing changed on main between ${from.slice(0, 12)} and ${to.slice(0, 12)}.`;
  const groups = [
    ['Rules and instructions: tell every open thread (rules s. 4, point 8)', (f) => f === 'docs/rules.md' || f === 'PROJECT-INSTRUCTIONS.md' || f === 'CLAUDE.md'],
    ['Specifications and requirements: tell each thread that claims or uses these IDs', (f) => /^docs\/(specs\/|requirements\/nfr\.md)/.test(f)],
    ['Decisions', (f) => f.startsWith('docs/decisions/')],
    ['Register', (f) => f === 'docs/requirements/feature-register.md'],
    ['Handoffs: give each to the successor of its thread, in the brief; a snapshot, not an authority (docs/handoffs/README.md)', (f) => f.startsWith('docs/handoffs/')],
    ['Code and other files', () => true],
  ];
  const left = new Set(files), out = [`Changes on main from ${from.slice(0, 12)} to ${to.slice(0, 12)}:`];
  for (const [name, test] of groups) {
    const list = [...left].filter(test).sort();
    if (!list.length) continue;
    list.forEach((f) => left.delete(f));
    out.push(`${name}:`, ...list.map((f) => `- ${f}${rows[f]?.length ? `: ${rows[f].join(', ')}` : ''}`));
  }
  const [v0, v1] = versions;
  if (files.includes('PROJECT-INSTRUCTIONS.md')) out.push(v0 === v1 ? `WARNING: PROJECT-INSTRUCTIONS.md changed and its version stayed ${v1}. The Method thread raises it; until then nobody can tell old from new.` : `Instructions version ${v0} to ${v1}: each person pastes the new text into their Claude project.`);
  return out.join('\n');
}

