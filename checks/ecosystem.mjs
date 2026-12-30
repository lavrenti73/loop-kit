// The tools and suppliers of the project (docs/architecture/ecosystem.md), read from the file and compared with what the
// repository uses. `readEcosystem` parses, `formErrors` says what breaks the file or is missing from it (these fail
// `npm run check` and `npm run trace`), `notes` says what a person may want to look at (these fail nothing). NF-OPS38.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { factsOf } from './pr-gates.mjs';
import { tables } from './trace/model.mjs';

export const FILE = 'docs/architecture/ecosystem.md';
export const STATES = ['In use', 'On trial', 'Planned', 'Ended'];
/** The columns of each table, in order, and their names in the data. */
export const TOOL = { ID: 'id', Tool: 'name', Supplier: 'supplier', State: 'state', 'What for': 'why', 'Can change live': 'live', 'What it can reach': 'reach', 'Data it sees, and where it lies': 'data', Credentials: 'credentials', Risks: 'risks', 'Found as': 'found', Read: 'read' };
export const SUPPLIER = { Supplier: 'name', 'If it closes': 'closes', 'If it gets too expensive': 'price', 'If it changes its terms': 'terms', 'What we keep outside it': 'outside', 'Way out': 'exit', Tried: 'tried' };
export const NEWS = { 'Date read': 'date', Supplier: 'supplier', 'What happened': 'what', 'What we do': 'answer', Source: 'source' };
/** The table of section 5, which the check does not read. */
const KEPT = { When: 1, Who: 1, What: 1 };
const INVENTORY = 'docs/operations/credential-inventory.md', RISKS = 'docs/risk/risk-register.md';
const FORMS = /^(package|action|uvx|npx|download|binding|host):\S+$/;
/** An amount of money, with a common sign, code or name: prices do not stand in this file. */
const MONEY = /[€$£]\s?\d|\d\s?(?:[€$£]|zł)|\b(?:EUR|USD|PLN|GBP|CHF|CZK|SEK|NOK|DKK|JPY)\s?\d|\d\s?(?:EUR|USD|PLN|GBP|CHF|CZK|SEK|NOK|DKK|JPY|euros?|dollars?|pounds?|francs?|zloty)\b/i;
/** Days after which a row is read again (section 5). */
const OLD = 180;

/** Addresses in the code that are no outside service: the own machine, and names that SVG code and JSON-LD carry. */
const NO_SERVICE = new Set(['localhost', '127.0.0.1', 'www.w3.org', 'schema.org']);

/** A whole tag <a …> with nothing but attributes in it: the target of a link is not called. Other code never looks so. */
const LINK = /<a(?:\s+[\w:@.-]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|\{[^{}]*\}|[^\s"'<>{}]+))?)*\s*>/gi;

/** True for a day that exists and is not in the future (one day of grace for the time zone). */
export const isDay = (text) => /^\d{4}-\d\d-\d\d$/.test(text) && new Date(`${text}T00:00:00Z`).toJSON()?.slice(0, 10) === text && Date.parse(text) <= Date.now() + 864e5;

/** True for a tool that the project works with today. */
export const active = (tool) => tool.state === 'In use' || tool.state === 'On trial';

/** What the repository uses, as signs such as `package:eslint`: sign -> the file that names it. */
export function used(root) {
  const out = new Map(), add = (sign, file) => { if (!out.has(sign)) out.set(sign, file); };
  const read = (path) => (existsSync(join(root, path)) ? readFileSync(join(root, path), 'utf8') : '');
  const files = (dir) => (existsSync(join(root, dir)) ? readdirSync(join(root, dir), { recursive: true }).map((f) => `${dir}/${String(f).replaceAll('\\', '/')}`).sort() : []);
  const pkg = JSON.parse(read('package.json') || '{}');
  for (const kind of ['dependencies', 'devDependencies', 'optionalDependencies']) for (const name of Object.keys(pkg[kind] ?? {})) add(`package:${name}`, 'package.json');
  /** Programs that a command fetches and starts; one that is an installed package has its sign already. */
  const commands = (text, file) => {
    for (const [, runner, name] of text.matchAll(/\b(uvx|npx)\s+(?:-\S+\s+)*((?:@[\w.-]+\/)?[\w.-]+)/g)) if (!out.has(`package:${name}`)) add(`${runner}:${name}`, file);
  };
  for (const text of Object.values(pkg.scripts ?? {})) commands(text, 'package.json');
  for (const file of files('.github/workflows').filter((f) => /\.ya?ml$/.test(f))) {
    const text = read(file).replace(/^\s*#.*$/gm, '');
    for (const [, name] of text.matchAll(/^\s*(?:-\s+)?uses:\s*['"]?([^\s@'"]+)@/gm)) add(`action:${name.split('/').slice(0, 2).join('/')}`, file);
    for (const [, name] of text.matchAll(/github\.com\/([\w.-]+\/[\w.-]+)\/releases\//g)) add(`download:${name}`, file);
    commands(text, file);
  }
  if (existsSync(join(root, 'wrangler.jsonc'))) {
    const { bindings } = factsOf(read, []);
    for (const target of bindings.values()) add(`binding:${target.split(':')[0]}`, 'wrangler.jsonc');
  }
  const pages = (JSON.parse(read('loop.config.json') || '{}').pr?.pageDir || 'web/').replace(/\/+$/, '');
  for (const file of new Set([...files('src'), ...files(pages)])) {
    if (!/\.(?:[cm]?[jt]sx?|html?|css|vue|svelte|svg|webmanifest)$/.test(file) || /(^|\/)(node_modules|dist)\//.test(file)) continue;
    const text = read(file).replace(LINK, '').replace(/\sxmlns(?::\w+)?\s*=\s*(["']).*?\1/g, '')
      .replace(/\bsrcset\s*=\s*(["']).*?\1/gis, (set) => set.replace(/,\s*/g, ',"')); // each picture of a set starts a text of its own
    for (const [, name] of text.matchAll(/(?:['"`]|url\(\s*|=\s*)(?:https?:|wss?:)?\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)+|localhost)/gi)) if (!NO_SERVICE.has(name.toLowerCase())) add(`host:${name.toLowerCase()}`, file);
  }
  return out;
}

/** Everything the page and the checks need. `owner` replaces the placeholder that `npm run init` fills. */
export function readEcosystem(root, owner = '') {
  const read = (path) => {
    const file = join(root, path), text = existsSync(file) ? readFileSync(file, 'utf8') : '';
    return owner ? text.replaceAll('{{' + 'OWNER}}', owner) : text;
  };
  const text = read(FILE), all = tables(text), lines = text.split('\n');
  /** The rows of each table with exactly these columns. `use` is the heading above the table, without its number. */
  const rows = (columns) => all.filter((t) => t.headers.join('|') === Object.keys(columns).join('|')).flatMap((t) => t.rows.map(({ cells, line }) => ({
    ...Object.fromEntries(Object.values(columns).map((key, i) => [key, (cells[i] ?? '').trim()])),
    line,
    use: lines.slice(0, line).findLast((l) => l.startsWith('#'))?.replace(/^#+\s*[\d.]*\s*/, '') ?? '',
  })));
  const ids = (path, form) => [...read(path).matchAll(form)].map((m) => m[1]);
  const list = (cell) => (cell === 'None' ? [] : cell.replaceAll('`', '').split(',').map((x) => x.trim()).filter(Boolean));
  return {
    tools: rows(TOOL).map((t) => ({ ...t, credentials: list(t.credentials), risks: list(t.risks), found: t.found === '`none`' ? [] : list(t.found), empty: Object.entries(TOOL).filter(([, key]) => !t[key]).map(([name]) => name) })),
    suppliers: rows(SUPPLIER),
    news: rows(NEWS),
    odd: all.filter((t) => ![TOOL, SUPPLIER, NEWS, KEPT].some((c) => t.headers.join('|') === Object.keys(c).join('|'))).map((t) => ({ line: t.line, head: t.headers.join(', ') })),
    hasNews: all.some((t) => t.headers.join('|') === Object.keys(NEWS).join('|')),
    named: list(text.match(/^- \*\*Named, but no tool:\*\* (.*?)\. /m)?.[1].replace(/^none$/, 'None') ?? 'None'),
    used: [...used(root)].map(([sign, file]) => ({ sign, file })),
    credentials: ids(INVENTORY, /^\| (CR-\d+) \|/gm),
    risks: ids(RISKS, /^\| (RSK-\d+) \|/gm),
  };
}

/** What breaks the file, or is missing from it: one sentence each. An empty list is a pass. */
export function formErrors(q) {
  const out = [], say = (line, text) => out.push(`${FILE}:${line} ${text}`);
  if (!q.tools.length) say(1, `no table with the columns ${Object.keys(TOOL).join(', ')}`);
  if (!q.suppliers.length) say(1, `no table with the columns ${Object.keys(SUPPLIER).join(', ')}`);
  if (!q.hasNews) say(1, `no table with the columns ${Object.keys(NEWS).join(', ')}`);
  for (const t of q.odd) say(t.line, `the table with the columns ${t.head} has none of the heads that this file knows`);
  const ids = new Set(), signs = new Map(), names = new Set(), present = new Set(q.used.map((u) => u.sign));
  for (const t of q.tools) {
    if (!/^TOOL-\d+$/.test(t.id)) say(t.line, `"${t.id}" is no ID such as TOOL-1`);
    if (ids.has(t.id)) say(t.line, `the ID ${t.id} is given twice`);
    ids.add(t.id);
    for (const name of t.empty) say(t.line, `${t.id} has no text under "${name}"`);
    if (!STATES.includes(t.state)) say(t.line, `${t.id} has the state "${t.state}", which is none of ${STATES.join(', ')}`);
    if (!/^(Yes|No)$/.test(t.live)) say(t.line, `${t.id} does not say Yes or No under "Can change live"`);
    if (!isDay(t.read) && t.read !== 'Not read yet') say(t.line, `${t.id} has neither a date nor "Not read yet" under "Read"`);
    for (const x of t.credentials) if (!q.credentials.includes(x)) say(t.line, `${t.id} names the credential ${x}, which ${INVENTORY} does not list`);
    for (const x of t.risks) if (!q.risks.includes(x)) say(t.line, `${t.id} names the risk ${x}, which ${RISKS} does not list`);
    for (const sign of t.found) {
      if (!FORMS.test(sign)) say(t.line, `${t.id} is found as "${sign}", which is no known form (section 1)`);
      else if (active(t) && !present.has(sign)) say(t.line, `${t.id} is ${t.state.toLowerCase()} and found as ${sign}, which the repository no longer uses: set its state to Ended, or correct the row`);
      if (!active(t)) continue;
      if (signs.has(sign)) say(t.line, `${t.id} and ${signs.get(sign)} are both found as ${sign}`);
      signs.set(sign, t.id);
    }
  }
  for (const { sign, file } of q.used) if (!signs.has(sign) && !(sign.startsWith('host:') && q.named.includes(sign))) say(1, `no tool in use is found as ${sign}, which ${file} uses: add its row (section 1)`);
  const needed = new Map(q.tools.filter(active).map((t) => [t.supplier, t]));
  for (const s of q.suppliers) {
    if (names.has(s.name)) say(s.line, `the supplier "${s.name}" is given twice`);
    names.add(s.name);
    for (const [name, key] of Object.entries(SUPPLIER)) if (!s[key]) say(s.line, `the supplier "${s.name}" has no text under "${name}"`);
    if (!isDay(s.tried) && s.tried !== 'Never') say(s.line, `the supplier "${s.name}" has neither a date nor "Never" under "Tried"`);
    if (!q.tools.some((t) => t.supplier === s.name)) say(s.line, `the supplier "${s.name}" delivers no tool of section 2`);
  }
  for (const [name, t] of needed) if (name && !names.has(name)) say(t.line, `the supplier "${name}" of ${t.id} has no row in section 3`);
  for (const n of q.news) {
    if (!isDay(n.date)) say(n.line, 'a piece of news has no date');
    if (!n.what || !n.answer || !n.source) say(n.line, 'a piece of news lacks what happened, what we do or its source');
    if (!q.tools.some((t) => t.supplier === n.supplier)) say(n.line, `news about "${n.supplier}", which delivers no tool of section 2`);
  }
  for (const r of [...q.tools, ...q.suppliers, ...q.news]) if (Object.values(r).some((x) => typeof x === 'string' && MONEY.test(x))) say(r.line, 'holds an amount of money: prices stand only in the budget');
  return out;
}

/** What a person may want to look at. It fails nothing. */
export function notes(q, today = Date.now()) {
  const now = q.tools.filter(active), out = [], tell = (text, list) => { if (list.length) out.push(`${text}: ${list.join(', ')}`); };
  tell('in use and not read yet', now.filter((t) => t.read === 'Not read yet').map((t) => t.id));
  tell(`read more than ${OLD} days ago`, now.filter((t) => today - Date.parse(t.read) > OLD * 864e5).map((t) => t.id));
  tell('on trial or planned', q.tools.filter((t) => /^(On trial|Planned)$/.test(t.state)).map((t) => t.id));
  tell('way out never tried', q.suppliers.filter((s) => s.tried === 'Never').map((s) => s.name));
  tell('named, but no tool', q.named);
  return out;
}
