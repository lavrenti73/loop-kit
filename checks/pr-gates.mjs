// The pull request gates (NF-OPS7, NF-OPS8), run by scripts/pr-gates.mjs and the workflow .github/workflows/pr-gates.yml.
//
// Report gate (RSK-10 treatment, rules s. 7). The body of every pull request holds the stop point: a heading "Stop point"
// and four answers (truth table; who else calls this; which two mutations should fail; what the comments promise), each
// a heading or a lead line followed by text. Its fifth item is the boundary card: four facts (CARD below), each after
// its name and ".", ":" or "|" (a table row), or "No boundary crossed:" with a reason of at least three words on the same line. The gate sees that
// the card is filled, not whether a boundary was crossed; Review checks that against the diff. A pull request ready for review (not a draft) also holds the PR report
// headings of rules s. 7 (REPORT below); one that changes page code (web/) also holds "Screenshots" naming 1440, 1024
// and 390 px (any section whose heading names screenshots may hold them), or the line "No visible change:" with a reason of at least three words (for example, only a comment
// changed); Review checks that claim. A heading is a Markdown heading (#), a lead line (a line or list item that starts with bold or
// italic text, as rules s. 7 writes the four answers), or a list or numbered item that starts with a short name and
// "." or ":" ("1. Truth table. ...", "- Suites not run: ..."). A "#" heading's text runs to the next "#" heading of
// the same or a higher level. A word in a sentence is not a heading; neither is a line inside a code fence.
//
// A pull request ready for review does not change the trace matrix (NF-OPS25).
//
// Diagram gate G7 (rules s. 18, docs/architecture/diagrams.md section 5). A change between the base and the head of a
// binding, a Durable Object class or a cron of wrangler.jsonc, an added migration, an outside host or a route family of
// src/ needs a change of a matching register file (MATCH below), or a body line "Diagrams not affected:" with a reason
// of at least three words. Added and removed both count. A binding of any kind counts, at the top level and in the
// previews block ("previews.<name>"); a binding that keeps its name but points at another bucket, database or class
// counts as changed. Hosts are the string literals of src/ that start with
// http:// or https://; a host built from a variable is not seen.
import { parseJsonc } from '../packages/cloudflare/checks/prelive-guard.mjs';
import { CONFIG } from './config.mjs';

const h = (name, re) => ({ name, re });
/** The PR report headings of rules s. 7, for a pull request ready for review. */
export const REPORT = [
  h('What changed', /^what changed\b/i),
  h('Tests', /^tests?\b/i),
  h('Suites not run', /\bsuites?\b.*\bnot run\b|^suites not run\b/i),
  h('Migrations', /^migrations?\b/i),
  h('Not in the slice', /\bnot in (?:the|this) slice\b/i),
  h('Choices to confirm', /^choices\b.*\bconfirm\b/i),
  h('Not covered by the tests', /\bnot covered\b|\bdid not cover\b/i),
];
/** The four answers of the stop point (rules s. 7). */
export const ANSWERS = [
  h('Truth table', /truth table/i),
  h('Who else calls this', /who else calls/i),
  h('Which two mutations should fail', /mutations? should fail/i),
  h('What the comments promise', /comments? promise/i),
];
/** The facts of the boundary card, item 5 of the stop point (rules s. 7), for a change across a unit or a contract. */
export const CARD = ['Owner of the rule', 'Expected impact', 'Proof', 'Uncertainty'];
const BOUNDARY = /^boundary card\b/i;
const MARK = '(?:\\*\\*|__|\\*|_)?';
/** "No boundary crossed" and its reason, the rest of the line. */
const NO_BOUNDARY = new RegExp(`No boundary crossed${MARK}(?:[.:]${MARK}|(?=[ \\t]*(?:\\n|$)))[ \\t]*(.*)`, 'i');
const STOP = /^stop point\b/i;
const SHOTS = /\bscreenshots?\b/i;
const WIDTHS = CONFIG.pr?.widths || ['1440', '1024', '390'];
/** The generated trace matrix; the daily count is its only writer (rules s. 2). */
const MATRIX = 'docs/verification/trace-matrix.md';
const PAGE_DIR = CONFIG.pr?.pageDir || 'web/';
const PAGE = new RegExp('^' + PAGE_DIR.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
const NO_CHANGE = /No visible change:[ \t]*(.*)/i;
/** Words of two letters or more. */
const words = (t) => String(t).replace(/\*\*/g, ' ').split(/\s+/).filter((w) => /\p{L}{2,}/u.test(w)).length;

/** The headings of a body, in order: {title, text}. text is what follows the heading up to the next one: for a Markdown
 *  heading, up to the next Markdown heading; for a lead line, its own line after the bold part and the lines up to
 *  the next heading of either kind. */
export function sections(body) {
  const lines = String(body || '').replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let fence = false;
  lines.forEach((l, i) => {
    if (/^\s*(```|~~~)/.test(l)) { fence = !fence; return; }
    if (fence) return;
    let m = l.match(/^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (m) { out.push({ title: clean(m[2]), kind: '#', level: m[1].length, at: i, rest: '' }); return; }
    m = l.match(/^\s{0,3}(?:[-*+]\s+|\d+[.)]\s+)?(\*\*|__|\*|_)(?!\s)(.+?)\1(.*)$/);
    if (m) { out.push({ title: clean(m[2]), kind: '*', at: i, rest: m[3] }); return; }
    //: a list or numbered item that starts with a short name and "." or ":".
    m = l.match(/^\s{0,3}(?:[-*+]\s+|\d+[.)]\s+)([^\s*_`][^.:\n]{1,70}?)[.:](?=\s|$)(.*)$/);
    if (m) out.push({ title: clean(m[1]), kind: 'p', at: i, rest: m[2] });
  });
  //: a "#" section runs to the next "#" heading of the same or a higher level. A lead line runs to the next "#"
  // heading or lead line; a plain item also stops at the next plain item, so list items do not end a lead line.
  const ends = (s, x) => (x.kind === '#' ? s.kind !== '#' || x.level <= s.level : s.kind === '*' ? x.kind === '*' : s.kind === 'p');
  return out.map((s, k) => {
    const next = out.slice(k + 1).find((x) => ends(s, x));
    const text = [s.rest, ...lines.slice(s.at + 1, next ? next.at : lines.length)].join('\n');
    return { title: s.title, text, kind: s.kind, level: s.level, at: s.at, rest: s.rest };
  });
}
const clean = (t) => t.replace(/^\d+[.)]\s*/, '').replace(/[.:]\s*$/, '').trim();
/** Text, once the template's <placeholder> hints and HTML comments are removed. */
const hasText = (t) => /[\p{L}\p{N}|]/u.test(String(t).replace(/<!--[\s\S]*?-->/g, '').replace(/<[^<>\n]*>/g, ''));

/** Findings of one section whose heading names screenshots. */
function shotFindings(x) {
  if (NO_CHANGE.test(x.text)) return words(x.text.match(NO_CHANGE)[1]) < 3 ? ['"No visible change:" in "Screenshots" needs a reason of at least three words'] : [];
  return WIDTHS.filter((w) => !x.text.includes(w)).map((w) => `the "Screenshots" section names no ${w} px width (rules s. 7)`);
}

/** Findings of the boundary card. s: sections() of the body. The card may be one heading with its facts as list items,
 *  lead lines, headings, table rows or sentences below it, so it is read as text. It ends at the next section that is not
 *  one of its facts, and in every form at an answer of the stop point or a heading of the PR report. A plain sub-item of
 *  a fact ("- Tests: 12 of 12") is indented deeper than the card's own items and does not end it. */
function cardFindings(s, body) {
  const k = s.findIndex((x) => BOUNDARY.test(x.title));
  if (k < 0) return ['the stop point has no item "Boundary card" (rules s. 7)'];
  const lines = String(body).replace(/\r\n?/g, '\n').split('\n');
  const card = s[k], later = s.slice(k + 1), isFact = (x) => CARD.some((c) => x.title.toLowerCase().startsWith(c.toLowerCase()));
  const indent = (x) => lines[x.at].search(/\S/);
  // A report heading written as a plain item ends the card when no fact follows it and it is not a sub-item of the last fact.
  const reportItem = (x, i) => [...REPORT, { re: SHOTS }, { re: /^trace\b/i }].some((r) => r.re.test(x.title)) && !later.slice(i + 1).some(isFact)
    && indent(x) <= indent(later.slice(0, i).findLast(isFact) || card);
  const end = later.find((x, i) => !isFact(x)
    && ((x.kind === '#' && (card.kind !== '#' || x.level <= card.level)) || (x.kind === '*' && card.kind !== '#') || ANSWERS.some((a) => a.re.test(x.title)) || reportItem(x, i)));
  const text = [card.rest, ...lines.slice(card.at + 1, end ? end.at : lines.length)].join('\n').replace(/<!--[\s\S]*?-->/g, '').replace(/<[^<>\n]*>/g, '');
  // A fact starts at its name and is followed by ".", ":", "|" or the end of the line; a bold name needs none of them.
  // Inside a sentence only the name with its capital counts, so that "shown by proof." is no fact. At the start of an
  // item, a bold part or a table row it counts in any case. In a table only the first cell of a row is a name.
  // A name in quotes inside a sentence is a citation ('see "Proof".'), unless a colon follows it. And where a fact
  // starts an item, a heading or a table row, or a line with a colon after it, the same name inside a sentence is a
  // citation too, with or without quotes. A line break alone can put a citation at the start of a line.
  const names = [...text.matchAll(new RegExp(`(?:(\\*\\*|__)(${CARD.join('|')})\\1|${MARK}\\b(${CARD.join('|')})["\u201d]?${MARK}(?:[.:]|([ \\t]*\\|)|[ \\t]*$)${MARK})`, 'gim'))]
    .map((m) => {
      const before = text.slice(text.lastIndexOf('\n', m.index - 1) + 1, m.index), quoted = /["\u201c]$/.test(before) || /["\u201d]/.test(m[0]);
      const colon = m[0].includes(':') || text[m.index + m[0].length] === ':'; // the second for **Proof**:
      return { name: m[2] || m[3], bold: !!m[2], cell: !!m[4], at: m.index, end: m.index + m[0].length, cited: quoted && !colon,
        item: /^\s*(?:[-*+]|\d+[.)]|\|)\s*["\u201c]?$/.test(before),
        lead: /^\s*(?:[-*+]|\d+[.)]|\||#{1,6})\s*["\u201c]?$/.test(before) || (colon && /^\s*["\u201c]?$/.test(before)) };
    })
    .filter((m) => m.bold || m.item || (CARD.includes(m.name) && !m.cell && (m.lead || !m.cited)))
    .filter((m, _, all) => m.lead || !all.some((x) => x.lead && x.name.toLowerCase() === m.name.toLowerCase()));
  const none = text.match(NO_BOUNDARY);
  if (none && words(none[1]) >= 3) return [];
  if (none && !names.length) return ['"No boundary crossed:" needs a reason of at least three words on the same line'];
  return CARD.flatMap((c) => {
    const i = names.findIndex((m) => m.name.toLowerCase() === c.toLowerCase());
    if (i < 0) return [`the boundary card has no "${c}" (rules s. 7)`];
    return hasText(text.slice(names[i].end, names[i + 1]?.at).replace(/\|/g, ' ')) ? [] : [`"${c}" of the boundary card is empty`];
  });
}

/** Findings of the report gate, as sentences. files: [{status, path}] of the pull request. */
export function reportFindings({ body, draft, files = [] }) {
  const s = sections(body), out = [];
  const find = (re) => s.find((x) => re.test(x.title));
  if (!find(STOP)) out.push('the body has no "Stop point" heading (rules s. 7)');
  for (const a of ANSWERS) {
    const x = find(a.re);
    if (!x) out.push(`the stop point has no answer "${a.name}" (rules s. 7)`);
    else if (!hasText(x.text)) out.push(`the stop point answer "${a.name}" is empty`);
  }
  out.push(...cardFindings(s, body));
  if (draft) return out;
  for (const r of REPORT) if (!find(r.re)) out.push(`the PR report has no heading "${r.name}" (rules s. 7)`);
  if (files.some((f) => f.path === MATRIX)) out.push(`the pull request changes ${MATRIX}, which only the daily count writes on main (rules s. 2): take main's copy back`);
  if (files.some((f) => PAGE.test(f.path))) {
    //: every section whose heading names screenshots is read; one that holds the widths or "No visible change:"
    // with a reason is enough. Otherwise the findings of the section closest to that are reported.
    const shots = s.filter((x) => SHOTS.test(x.title)).map(shotFindings);
    if (!shots.length) out.push(`the pull request changes page code (${PAGE_DIR}), and the PR report has no heading "Screenshots" (rules s. 7)`);
    else out.push(...shots.reduce((a, b) => (b.length < a.length ? b : a)));
  }
  return out;
}

/* ---------- G7 ---------- */

/** DG id to its path from the repository root, from the register table of docs/architecture/diagrams.md: the first
 *  `path` of the Path cell; a path that does not start with docs/ is relative to docs/architecture/. */
export function registerPaths(md) {
  const out = new Map();
  for (const l of md.split('\n')) {
    const cells = l.split('|').map((c) => c.trim());
    if (!/^DG-\d+$/.test(cells[1] || '')) continue;
    const p = (cells[5] || '').match(/`([^`<>]+\.md)`/);
    if (p && !out.has(cells[1])) out.set(cells[1], p[1].startsWith('docs/') ? p[1] : `docs/architecture/${p[1].replace(/^\.\//, '')}`);
  }
  return out;
}

/** Keys of wrangler.jsonc that hold no binding. */
const NOT_BINDINGS = new Set(['$schema', 'name', 'main', 'compatibility_date', 'compatibility_flags', 'build', 'migrations', 'triggers',
  'vars', 'keep_vars', 'observability', 'previews', 'routes', 'route', 'workers_dev', 'preview_urls', 'limits', 'placement',
  'env', 'define', 'rules', 'tail_consumers', 'logpush', 'upload_source_maps', 'minify', 'no_bundle', 'node_compat', 'dev', 'alias']);
/** Fields of a binding that are not its target: local folders, serving options, the local preview resource. */
const NOT_TARGET = new Set(['migrations_dir', 'directory', 'run_worker_first', 'html_handling', 'not_found_handling', 'preview_id',
  'preview_bucket_name', 'preview_database_id', 'remote', 'experimental_remote']);
/**: every binding of a configuration block, any kind, as name -> its target (the other fields, sorted). A binding
 *  is an object with "binding" or "name" (or a queue consumer's "queue"), alone, in an array, or in an array "bindings"
 *  (Durable Objects) or "producers"/"consumers" (queues). */
function bindingsOf(block, prefix) {
  const out = new Map();
  const add = (kind, b) => {
    if (!b || typeof b !== 'object' || Array.isArray(b)) return;
    const name = b.binding || b.name || b.queue;
    if (typeof name !== 'string') return;
    const target = Object.keys(b).filter((k) => !NOT_TARGET.has(k)).sort().map((k) => `${k}=${JSON.stringify(b[k])}`).join(' ');
    out.set(`${prefix}${name}`, `${kind}: ${target}`);
  };
  for (const [kind, v] of Object.entries(block)) {
    if (NOT_BINDINGS.has(kind) || !v || typeof v !== 'object') continue;
    const list = Array.isArray(v) ? v : [v, ...['bindings', 'producers', 'consumers'].flatMap((k) => (Array.isArray(v[k]) ? v[k] : []))];
    for (const b of list) add(kind, b);
  }
  return out;
}

/** The facts G7 compares, from wrangler.jsonc (parsed) and the text of each file of src/ ({path: text}). */
export function facts({ cfg, src }) {
  const bindings = bindingsOf(cfg, '');
  if (cfg.previews && typeof cfg.previews === 'object') for (const [k, v] of bindingsOf(cfg.previews, 'previews.')) bindings.set(k, v);
  const classes = new Set((cfg.durable_objects?.bindings || []).map((b) => b.class_name).filter(Boolean));
  const crons = new Set(cfg.triggers?.crons || []);
  const hosts = new Set(), routes = new Set();
  for (const [path, text] of Object.entries(src)) {
    for (const m of text.matchAll(/['"`]https?:\/\/([A-Za-z0-9.-]+)/g)) hosts.add(m[1].toLowerCase());
    if (path === 'src/index.js') for (const m of text.matchAll(/pathname\.startsWith\(\s*['"`](\/[\w.-]+\/)['"`]/g)) routes.add(m[1]);
    if (path === 'src/api.js') for (const m of text.matchAll(/\bp\[0\]\s*===\s*['"`]([\w.-]+)['"`]/g)) routes.add(`/api/${m[1]}`);
    if (path === 'src/public.js') {
      for (const m of text.matchAll(/['"`]\/pub\/([\w.-]+)/g)) routes.add(`/pub/${m[1]}`);
      for (const m of text.matchAll(/\\\/pub\\\/([\w.-]+)/g)) routes.add(`/pub/${m[1]}`);
    }
  }
  return { bindings, classes, crons, hosts, routes };
}

/** Which register diagrams satisfy each trigger (docs/architecture/diagrams.md, section 3, "Redraw when"). */
export const MATCH = {
  binding: ['DG-2', 'DG-4'], class: ['DG-2'], cron: ['DG-2'], migration: ['DG-6'], host: ['DG-1', 'DG-5'], route: ['DG-5'],
};
const KIND = { bindings: 'binding', classes: 'class', crons: 'cron', hosts: 'host', routes: 'route family' };
const KEY = { bindings: 'binding', classes: 'class', crons: 'cron', hosts: 'host', routes: 'route' };

/** The reason of a "Diagrams not affected:" line, or null when there is no such line. */
export function notAffected(body) {
  const m = String(body || '').match(/^\s*(?:[-*]\s+)?(?:\*\*)?Diagrams not affected:(?:\*\*)?[ \t]*(.*)$/im);
  return m ? m[1].replace(/\*\*/g, '').trim() : null;
}

/** Findings of G7, as sentences. base, head: facts(); changes: [{status, path}] between them; register: registerPaths(). */
export function diagramFindings({ body, base, head, changes, register }) {
  const triggers = [];
  for (const [n, t] of head.bindings) {
    if (!base.bindings.has(n)) triggers.push({ key: 'binding', what: `binding ${n} added` });
    else if (base.bindings.get(n) !== t) triggers.push({ key: 'binding', what: `binding ${n} changed (${base.bindings.get(n)} -> ${t})` });
  }
  for (const n of base.bindings.keys()) if (!head.bindings.has(n)) triggers.push({ key: 'binding', what: `binding ${n} removed` });
  for (const k of Object.keys(KIND)) {
    if (k === 'bindings') continue;
    const q = (v) => (k === 'crons' ? `"${v}"` : v);
    for (const v of head[k]) if (!base[k].has(v)) triggers.push({ key: KEY[k], what: `${KIND[k]} ${q(v)} added` });
    for (const v of base[k]) if (!head[k].has(v)) triggers.push({ key: KEY[k], what: `${KIND[k]} ${q(v)} removed` });
  }
  for (const c of changes) {
    const m = c.path.match(/^migrations\/([^/]+\.sql)$/);
    if (m && c.status.startsWith('A')) triggers.push({ key: 'migration', what: `migration ${m[1]} added` });
  }
  if (!triggers.length) return [];
  const reason = notAffected(body);
  if (reason !== null) {
    return words(reason) >= 3 ? [] : [`"Diagrams not affected:" needs a reason of at least three words (G7, rules s. 18); it says "${reason}"`];
  }
  const touched = new Set(changes.map((c) => c.path));
  const out = [];
  for (const t of triggers) {
    const ids = MATCH[t.key];
    if (ids.some((id) => register.get(id) && touched.has(register.get(id)))) continue;
    out.push(`${t.what}: change ${ids.map((id) => `${id} (${register.get(id) || 'no path in the register'})`).join(' or ')}, or write a line "Diagrams not affected:" with a reason (G7, rules s. 18)`);
  }
  return out;
}

/** facts() of a tree, given a reader of one file and the list of src/ files. */
export function factsOf(read, srcFiles) {
  const cfg = parseJsonc(read('wrangler.jsonc'));
  const src = Object.fromEntries(srcFiles.filter((p) => /\.(js|mjs|ts)$/.test(p)).map((p) => [p, read(p)]));
  return facts({ cfg, src });
}
