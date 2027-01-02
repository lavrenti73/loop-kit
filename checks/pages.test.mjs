// All pages for people and their start page (docs/README.md, "Files for threads, pages for people"; NF-OPS36).
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Script, createContext, runInContext } from 'node:vm';
import { ROOT } from './config.mjs';
import { FILE as RISKS } from './risks.mjs';
import { PAGES, startPage } from '../scripts/pages.mjs';

const { scripts } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
const FACTS = { app: 'Shop', repo: 'https://github.com/o/r', commit: 'a'.repeat(40), commitDate: '2026-01-03T00:00:00Z', changed: false };

test('NF-OPS36: every folder of scripts/ with a page has a row, and every row names what exists', () => {
  const own = readdirSync(join(ROOT, 'scripts')).filter((x) => x !== 'pages' && existsSync(join(ROOT, 'scripts', x, 'page.html')));
  assert.deepEqual(PAGES.map((p) => p.command).sort(), own.sort());
  const guide = readFileSync(join(ROOT, 'docs/README.md'), 'utf8');
  for (const p of PAGES) {
    assert.ok(scripts[p.command], `npm run ${p.command}`);
    for (const x of p.sources) assert.ok(existsSync(join(ROOT, x)), x);
    assert.ok(guide.includes(`| \`npm run ${p.command}\` |`), `${p.command} stands in the table of docs/README.md`);
  }
  assert.equal(new Set(PAGES.map((p) => p.file)).size, PAGES.length);
});

/** The HTML that a page draws when it opens, on a stand-in for the browser that answers every call with itself. */
function drawn(html) {
  if (!html.includes('<script')) return html; // the card for an incident draws nothing: it also works on paper
  const out = [], parts = new Map();
  const any = (own = {}) => new Proxy(function () {}, {
    get: (_, key) => (key in own ? own[key] : key === Symbol.toPrimitive ? () => '' : key === Symbol.iterator ? [][Symbol.iterator].bind([]) : key === 'length' ? 0 : any()),
    set: (_, key, value) => { if (key === 'innerHTML') out.push(value); own[key] = value; return true; },
    apply: () => any(),
    construct: () => any(),
  });
  const element = () => any({ innerHTML: '', value: '', textContent: '', dataset: {}, insertAdjacentHTML: (_, x) => out.push(x) });
  const find = (s) => parts.get(s) ?? parts.set(s, element()).get(s);
  find('#data').textContent = html.match(/id="data">([\s\S]*?)<\/script>/)[1];
  const document = any({ querySelector: find, getElementById: (id) => find(`#${id}`), querySelectorAll: () => [], addEventListener() {} });
  const world = { document, window: any({ claude: undefined, addEventListener() {} }), navigator: any(), location: { hash: '', search: '', href: 'https://x/' }, history: any(), localStorage: { getItem: () => null, setItem() {} }, matchMedia: () => any(), addEventListener() {}, URL, URLSearchParams, setTimeout() {}, requestAnimationFrame() {}, mermaid: any() };
  runInContext(html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>')), createContext(world));
  return out.join('\n');
}

test('NF-OPS36: one command writes all pages; each leads back; a broken file stops them all', () => {
  const root = mkdtempSync(join(tmpdir(), 'pages-')), out = join(root, 'out'), kit = join(root, 'kit');
  try {
    cpSync(ROOT, kit, { recursive: true, filter: (x) => !/(^|[/\\])(node_modules|\.git|dist)$/.test(x) });
    cpSync(join(ROOT, 'node_modules/@mermaid-js/tiny'), join(kit, 'node_modules/@mermaid-js/tiny'), { recursive: true });
    const run = () => spawnSync(process.execPath, [join(kit, 'scripts/pages.mjs'), '--out', out], { encoding: 'utf8' });
    const made = run();
    assert.equal(made.status, 0, made.stderr);
    assert.deepEqual(readdirSync(out).sort(), ['index.html', ...PAGES.map((p) => p.file)].sort());
    for (const p of PAGES) assert.match(drawn(readFileSync(join(out, p.file), 'utf8')), /<a href="index\.html">All pages<\/a>/, `${p.file} leads back`);
    assert.match(made.stdout, /^note: risks: \d+ wait for the owner's decision/m, 'what to look at is printed for each page');
    rmSync(out, { recursive: true });
    const file = join(kit, RISKS);
    writeFileSync(file, readFileSync(file, 'utf8').replaceAll('| Proposed |', '| Perhaps |').replaceAll('| Treating |', '| Perhaps |').replaceAll('| Accepted |', '| Perhaps |'));
    const broken = run();
    assert.equal(broken.status, 1);
    assert.match(broken.stderr, /FORM docs\/risk\/risk-register\.md:\d+ RSK-\d+ has the state "Perhaps"/);
    assert.ok(!existsSync(out), 'nothing is written');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

/** Runs the start page's code on a stand-in for the browser's document, and gives its parts. */
function open(pages, { facts = FACTS } = {}) {
  const parts = new Map(), find = (s) => parts.get(s) ?? parts.set(s, { textContent: '', innerHTML: '' }).get(s);
  const html = startPage(facts, pages), code = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
  assert.doesNotMatch(html, /<!--PART:|<link|@import|<script[^>]*\ssrc=/);
  assert.equal(html.match(/<script/g).length, 2, 'the data and the code, nothing else');
  assert.doesNotThrow(() => new Script(code));
  find('#data').textContent = html.match(/id="data">([\s\S]*?)<\/script>/)[1];
  runInContext(code, createContext({ document: { querySelector: find }, URL }));
  return { text: (s) => find(s).textContent, html: (s) => find(s).innerHTML, all: () => [...parts.values()].map((x) => x.innerHTML).join('\n') };
}
const entry = (n, ...now) => ({ page: { command: `c${n}`, file: `f${n}.html`, title: `Title ${n}`, asks: `Asks ${n}`, sources: [`docs/s${n}.md`] }, now });

test('NF-OPS36: the start page links every page, counts what waits, and puts that first', () => {
  const at = open([entry(1, 'All well', 0), entry(2, '9 open', 2, 'risk'), entry(3, '5 asked', 1, 'gap or conflict')]);
  assert.equal(at.text('#title'), '3 points wait for your decision');
  assert.equal(at.text('#lead'), 'They stand on 2 pages, listed first.');
  assert.deepEqual([...at.html('#pages').matchAll(/href="(\w+\.html)"/g)].map((x) => x[1]), ['f2.html', 'f3.html', 'f1.html']);
  assert.match(at.html('#pages'), /2 risks to decide.*9 open[\s\S]*1 gap or conflict to decide[\s\S]*All well/);
  for (const n of [1, 2, 3]) assert.ok(at.html('#files').includes(`docs/s${n}.md`));
  assert.equal(open([entry(1, 'All well', 0)]).text('#title'), 'Nothing on these pages waits for you');
  assert.equal(open([entry(1, 'x', 1, 'risk')]).text('#title'), '1 point waits for your decision');
  assert.equal(open([entry(1, 'x', 0)], { facts: { ...FACTS, repo: '', commit: '' } }).html('#links'), '', 'no repository: no dead link');
});

test('NF-OPS36: each page of this project says how it stands, and counts only what is open', () => {
  for (const p of PAGES) {
    const [says, waits, what] = p.now(p.read(ROOT));
    assert.ok(says && Number.isInteger(waits) && (!waits || what), p.command);
  }
  const now = (command, q) => PAGES.find((p) => p.command === command).now(q);
  assert.deepEqual(now('risks', { risks: [{ state: 'Closed' }, { state: 'Proposed', waits: true }, { state: 'Treating' }] }), ['2 open risks', 1, 'risk']);
  assert.deepEqual(now('figures', { figures: { columns: ['date', 'night_run'], rows: [{ date: '2026-01-02', night_run: 'green' }] }, daily: { columns: ['date', 'open'], rows: [{ date: '2026-01-02', open: '3' }] } }), ['2026-01-02: 3 open issues, night run green', 0]);
  assert.deepEqual(now('figures', { figures: { columns: [], rows: [] }, daily: { columns: [], rows: [] } }), ['No day is counted yet', 0]);
  const topics = [{ questions: [{ today: 'Yes', answer: 'Proven' }, { today: 'Not asked yet', answer: 'Not asked yet' }] }];
  assert.deepEqual(now('role-questions', { topics, gaps: [{ decision: '' }, { decision: 'No' }], wishes: [{ decision: '' }] }), ['1 of 2 questions answered, 1 not asked yet', 2, 'gap or conflict']);
  const lines = [{ questions: ['Needed', 'Needed', 'Not needed', 'Open', 'Not asked yet'].map((answer) => ({ answer })) }];
  assert.deepEqual(now('quality', { topics: lines }), ['2 of 5 qualities needed, 1 not asked yet', 1, 'open quality line']);
  const norm = (applies, ...states) => ({ applies, clauses: states.map((state) => ({ state })) });
  assert.deepEqual(now('norms', { norms: [norm('yes', 'Gap', 'Covered'), norm('no', 'Gap'), norm('open')] }), ['1 of 3 apply, 1 gap in their clauses', 1, 'law or norm']);
  assert.deepEqual(now('questions', { topics }), ['1 of 2 questions proven, 1 not asked yet', 0]);
});

test('NF-OPS36: every text of the start page is escaped', () => {
  const evil = `"'<evil>`, page = { command: evil, file: evil, title: evil, asks: evil, sources: [evil] };
  const html = open([{ page, now: [evil, 2, evil] }], { facts: { ...FACTS, app: evil, commit: evil, commitDate: evil } }).all();
  assert.ok(html.split('&#60;evil').length > 8);
  assert.doesNotMatch(html, /<evil|'&#60;evil|"(?:'|&#39;)&#60;evil/);
});
