// Door of roses (vv-method s. 12, NF-OPS30): the trace map and its page. The first tests read this repository; the
// others read a small made-up project in a temporary folder, so they hold whatever this project's documents say.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { Script, createContext, runInContext } from 'node:vm';
import { loadModel } from './trace/model.mjs';
import { traceMap } from './trace/map.mjs';
import { g1 } from './trace/gates.mjs';
import { loadSources } from './trace/sources.mjs';
import { blocks, entities, lineValue, realisesIds, stateDiagram, steps } from './trace/drawings.mjs';
import { library, page } from '../scripts/roses.mjs';
import { repoUrl } from '../scripts/page.mjs';

const FENCE = '```';
const drawing = (...lines) => [`${FENCE}mermaid`, ...lines, FENCE].join('\n');
const PROJECT = {
  'docs/requirements/feature-register.md': '| F | Title | Priority | Maturity |\n|---|---|---|---|\n| F002 | Orders | High | M4 |\n| F003 | Letters | Dropped on 1 May | M1 |\n',
  'docs/decisions/2026-01-01-orders.md': '# Orders\n\n## Decisions\n\n1. Orders are stored.\n2. **The log is open** to the owner.\n\n## Choices beyond the decisions\n\n3. A choice.\n\n## Norms and risks touched\n\nNF-KEEP3 (new).\n\n## Needs\n\n| ID | Need | Acceptance criterion |\n|---|---|---|\n| F002-N1 | A customer can order | An order is stored |\n',
  'docs/specs/orders.md': `# Orders\n\n## Requirements\n\n| ID | Requirement | Kind | Derived from | Allocated to | Verified by | Fails if |\n|---|---|---|---|---|---|---|
| F002-R1 | An order is stored | F | F002-N1; NORM-PRIV Art. 5; MN-M1 | C2.Shop, C3.src/orders.js | Test | none is stored |
| F002-R2 | The owner reads the log | F | decision 2 | C1.Owner | Inspection | the log is empty |
| F002-R3 | Orders last ten years | F | F002-N1 | C2.Store | Test | one is gone |\n
### F002-S1: a customer orders\n\nRealises: F002-R1\n\n${drawing('sequenceDiagram', '  participant O as C1.Owner', '  participant S as C2.Shop', '  O->>S: http.post /orders', '  S->>S: store.update orders status open')}\n`,
  'docs/requirements/norms.md': '| ID | Norm, version | Kind | Applies | Level or scope |\n|---|---|---|---|---|\n| NORM-PRIV | Privacy law | Law | Yes | Art. 5 |\n| NORM-WEB | Web standard | Standard | To set | |\n| NORM-SHIP | Shipping law | Law | No | |\n| NORM-BARE | Bare law | Law | Yes | |\n| NORM-CODE | Code standard | Standard | Yes | |\n| NORM-LIC | Licence | Terms | Yes | |\n',
  'docs/requirements/norms/NORM-PRIV.md': '| Clause | What it asks of this app | Existing cover | State | Deadline |\n|---|---|---|---|---|\n| Art. 5 | Only needed data | F002-R1 | Covered | |\n| Art. 5(1)(c) | Little data | NF-KEEP1 | Gap: no limit | 1 June |\n| Art. 50 | Transfers | F002-R99 | Unsure | |\n',
  'docs/verification/must-never-happen.md': '| ID | Must never happen |\n|---|---|\n| MN-M1 | A customer pays twice |\n',
  'docs/risk/risk-register.md': '| ID | Risk: cause, event, effect |\n|---|---|\n| RSK-1 | The shop is closed |\n',
  'docs/requirements/nfr.md': 'Decision record: [Orders](../decisions/2026-01-01-orders.md)\n\n| ID | Was | Requirement | Allocated to | Verified by |\n|---|---|---|---|---|\n| NF-KEEP1 | rules s. 4 | Data is kept short | C2.Store | Inspection |\n| NF-KEEP2 | NORM-WEB; RSK-1 | Pages are readable | C2.Shop | Inspection |\n| NF-KEEP3 | rules s. 4 | Backups work | C2.Store | Inspection |\n| NF-KEEP4 | | Someone wanted it | C2.Shop | Inspection |\n\n| Boundary | Components |\n|---|---|\n| B1 | C2.Shop |\n| B6 | None in the code. Verified by Inspection |\n',
  'docs/risk/threat-model.md': '| # | B | Threat | Verified by |\n|---|---|---|---|\n| 1 | B1 | A stranger orders | A6 |\n| 2 | B6 | A package is replaced | A8 |\n',
  'docs/architecture/components.md': '| ID | Container | Duty | Anchor |\n|---|---|---|---|\n| C1.Owner | | Owns | `none` |\n| C1.App | | The system | `none` |\n| C2.Shop | | Sells | `none` |\n| C2.Store | | Keeps | `file:src/store.js` |\n| C3.src/orders.js | C2.Shop | Orders | `file:src/orders.js` |\n',
  'docs/architecture/dfd.md': `# DG-5: Flows\n\nZooms in on: C1.App\n\n${drawing('flowchart LR', '  a["E1 Owner"] --> b["P1 Shop"]')}\n\n| DFD element | Catalogue ID |\n|---|---|\n| E1 | C1.Owner |\n| P1 | C2.Shop |\n`,
  'docs/architecture/diagrams/DG-1-context.md': `# DG-1: Context\n\n${drawing('flowchart LR', '  a["C1.Owner"] --> b["C1.App"]')}\n`,
  'docs/architecture/diagrams/DG-2-containers.md': `# DG-2: Containers\n\nZooms in on: C1.App\n\n${drawing('flowchart LR', '  a["C2.Shop"]')}\n`,
  'docs/architecture/diagrams/DG-6-data.md': `# DG-6: Data\n\nZooms in on: C2.Store\n\n${drawing('erDiagram', '  orders {', '    TEXT id PK', '  }', '  orders ||--o{ lines : "has"')}\n`,
  'docs/architecture/diagrams/DG-7-pay.md': `# DG-7: Pay\n\nRealises: F002\n\n## DG-7-pay-1: a payment\n\n${drawing('sequenceDiagram', '  participant S as C2.Shop', '  participant X as C2.Nowhere', '  S->>X: http.post /pay')}\n`,
  'docs/architecture/diagrams/DG-8-states.md': `# DG-8: States\n\nRealises: F002 (order); F003 (letter)\n\n## 1. Order (\`orders.status\`)\n\nID: DG-8-order\n\n${drawing('stateDiagram-v2', '  [*] --> open: placed', '  open --> paid: money arrived')}\n`,
  'docs/architecture/diagrams/DG-9-close.md': `# DG-9: Close the day\n\n${drawing('flowchart TB', '  A["count: add up<br/>the orders"] -->|"none: stop"| B["send: write to the owner"]')}\n`,
  'src/orders.js': 'export {};\n',
  'src/loose.js': 'export {};\n',
  'src/store.js': 'export {};\n',
  'checks/orders.test.mjs': "test('F002-R1 F002-S1: an order is stored', () => {});\n",
};

const TMP = mkdtempSync(join(tmpdir(), 'roses-'));
for (const [path, text] of Object.entries(PROJECT)) {
  mkdirSync(dirname(join(TMP, path)), { recursive: true });
  writeFileSync(join(TMP, path), text);
}
test.after(() => rmSync(TMP, { recursive: true, force: true }));

const MAP = traceMap(loadModel(`${TMP}/`));
const NODE = new Map(MAP.nodes.map((n) => [n.id, n]));
const has = (from, type, to) => MAP.links.some((l) => l.from === from && l.type === type && l.to === to);
const linked = (...triple) => assert.ok(has(...triple), `expected the link ${triple.join(' ')}`);

/* ---------- this repository ---------- */
test('NF-OPS30: the map holds every need, requirement, NF row, threat row and component, once, and no link points nowhere', (t) => {
  const m = loadModel(), map = traceMap(m), ids = new Set(map.nodes.map((n) => n.id));
  assert.equal(ids.size, map.nodes.length);
  assert.equal(new Set(map.nodes.map((n) => n.slug)).size, map.nodes.length, 'each address is given once');
  const withdrawn = new Set([...m.requirements.values()].filter((r) => r.withdrawn).map((r) => r.id));
  const wanted = [m.needs, m.requirements, m.nfrs, m.threats, m.components].flatMap((x) => [...x.keys()]);
  assert.deepEqual(wanted.filter((id) => !ids.has(id) && !withdrawn.has(id)), []);
  assert.deepEqual(map.links.filter((l) => !ids.has(l.from) || !ids.has(l.to)), []);
  assert.deepEqual(map.nodes.flatMap((n) => n.views ?? []).sort(), map.views.map((v) => v.id).sort());
  for (const x of map.notes) t.diagnostic(`report ${x}`);
});

/* ---------- the made-up project: each step of the chain ---------- */
test('NF-OPS30: a requirement leads to its feature, need, components, drawing, code and check', () => {
  linked('F002-R1', 'zoom_out', 'F002');
  linked('F002-R1', 'derives_from', 'F002-N1');
  linked('F002-R1', 'allocated_to', 'C3.src/orders.js');
  linked('F002-S1', 'realises', 'F002-R1');
  linked('code:src/orders.js', 'implements', 'C3.src/orders.js');
  linked('check:checks/orders.test.mjs', 'verifies', 'F002-R1');
  assert.ok(NODE.has('code:src/loose.js'), 'code that no component names is on the map too');
});

test('NF-OPS30: each row says how far its chain reaches', () => {
  const reach = (id) => NODE.get(id).chain;
  assert.equal(reach('F002-R1'), 'full');
  assert.equal(reach('F002-R2'), 'person');
  assert.equal(reach('F002-R3'), 'container');
  assert.equal(reach('NF-SEC1'), 'none');
  assert.equal(reach('NF-SEC2'), 'person', 'a boundary outside the code is verified by a person');
});

test('NF-OPS30: "Zooms in on:" places a drawing, and a container lies in the component that DG-2 opens', () => {
  linked('C1.App', 'refined_by', 'DG-2');
  linked('C2.Store', 'refined_by', 'DG-6');
  linked('C2.Shop', 'zoom_out', 'C1.App');
  linked('table:lines', 'zoom_out', 'DG-6');
  assert.deepEqual(MAP.flow, { E1: 'C1.Owner', P1: 'C2.Shop' });
});

test('NF-OPS30: sequences, state machines and activities are elements of their own', () => {
  linked('DG-7-pay-1', 'realises', 'F002');
  linked('DG-8-order', 'realises', 'F002');
  assert.ok(!has('DG-8-order', 'realises', 'F003'), 'the part of the line for another machine is not taken');
  linked('DG-8-order', 'describes', 'table:orders');
  linked('F002-S1', 'moves', 'DG-8-order');
  linked('DG-9-close/count', 'zoom_out', 'DG-9-close');
  assert.equal(NODE.get('DG-9-close/count').title, 'add up the orders');
  assert.ok(!NODE.has('DG-9-close/none'), 'the label of an arrow is no step');
});

test('NF-OPS30: what the map cannot place is named, with its file', () => {
  assert.equal(MAP.notes.length, 7, MAP.notes.join('\n'));
  assert.match(MAP.notes.join('\n'), /NORM-BARE applies and has no clause map/);
  assert.match(MAP.notes.join('\n'), /NORM-PRIV\.md:5 Art\. 50 has the state "Unsure"/);
  assert.match(MAP.notes.join('\n'), /NORM-PRIV Art\. 50 is covered by F002-R99, which no document defines/);
  assert.match(MAP.notes.join('\n'), /DG-9-close\.md:1 DG-9-close has no line "Zooms in on:"/);
  assert.match(MAP.notes.join('\n'), /DG-7-pay\.md:\d+ DG-7-pay-1 names C2\.Nowhere, which is not in the catalogue/);
});

test('NF-OPS30: a feature that ended says so, whatever its maturity', () => {
  assert.equal(NODE.get('F002').state, 'M4');
  assert.equal(NODE.get('F003').state, 'Dropped on 1 May');
});

/* ---------- the parsers ---------- */
test('NF-OPS30: the readers of Mermaid text find blocks, lines, states, tables and steps', () => {
  const text = `# A\n\nRealises: F002\n\n## B\n\nRealises: F003\n\n${drawing('flowchart LR')}\n`;
  assert.deepEqual(blocks(text), [{ title: 'B', line: 10, source: 'flowchart LR' }]);
  assert.equal(lineValue(text, 'Realises'), 'F002');
  assert.equal(lineValue(text, 'Realises', 5), 'F003');
  assert.deepEqual(realisesIds('F002, F003-R1 to R3, NF-OPS1'), ['F003-R1', 'F003-R2', 'F003-R3', 'NF-OPS1', 'F002']);
  assert.deepEqual(stateDiagram('  [*] --> a\n  a --> b: go').states, ['a', 'b']);
  assert.deepEqual(entities('  a }o--|| b : "x"'), ['a', 'b']);
  assert.deepEqual(steps('A(["go: now"])'), [{ name: 'go', title: 'now' }]);
});

test('NF-OPS30: only a box is a step: not the label of an arrow in either form, nor the title of a subgraph', () => {
  const names = (source) => steps(source).map((x) => x.name);
  assert.deepEqual(names('A["count: up"] -- "none: stop" --> B["send: it"]\n subgraph L["lane: the owner"]\n end'), ['count', 'send']);
  assert.deepEqual(names('A[count: up] -->|none: stop| B{"ask: ok?"} -->|"(no: stop)"| C("end: x (or: y)") -- "f(no: stop)" --> D'), ['count', 'ask', 'end']);
});

/* ---------- the page ---------- */
const dataOf = (html) => html.match(/<script type="application\/json" id="data">([\s\S]*?)<\/script>/)[1];

test('NF-OPS30: the page is one file, and no text of the project can end its script or change its frame', () => {
  const evil = "</script><script>alert(1)</script> $& $' <!--PART:script-->";
  const html = page({ app: evil, ...MAP });
  assert.equal(JSON.parse(dataOf(html)).app, evil);
  assert.equal(html.match(/<script/g).length, 3, 'the data, the library and the code, nothing else');
  assert.doesNotMatch(html, /<!--PART:/);
  const code = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
  assert.doesNotThrow(() => new Script(code));
});

test('NF-OPS30: the page carries the drawing library, whole and with its licence, and loads no script', () => {
  const html = page({ ...MAP });
  const text = html.match(/<script type="text\/plain" id="library">([\s\S]*?)<\/script>/)[1];
  assert.equal(text, library(), 'nothing in the library ends its own tag');
  assert.match(text, /^\/\*\nThe MIT License/);
  const notices = readFileSync(new URL('../node_modules/@mermaid-js/tiny/THIRD_PARTY_NOTICES', import.meta.url), 'utf8');
  assert.ok(text.includes(notices), 'the notices of the code inside the library');
  assert.doesNotThrow(() => new Script(text));
  assert.doesNotMatch(html, /<script[^>]*\ssrc=/);
});

test('NF-OPS30: the page asks no other address, and lets no drawing ask one', () => {
  const html = page({ ...MAP }), head = html.slice(0, html.indexOf('</head>'));
  assert.doesNotMatch(head, /<link|@import|url\(/);
  const policy = head.match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/)?.[1] ?? '';
  const rules = new Map(policy.split(';').map((x) => x.trim().split(' ')).map(([name, ...from]) => [name, from.join(' ')]));
  for (const name of ['img-src', 'font-src']) assert.equal(rules.get(name), 'data:');
  for (const name of ['media-src', 'object-src', 'frame-src']) assert.equal(rules.get(name), "'none'");
  assert.equal(rules.get('style-src'), "'unsafe-inline'");
});

/* ---------- the page's own code, on a stand-in for the browser's document ---------- */
const STATE = { app: 'Shop', repo: 'https://github.com/o/r', commit: 'a'.repeat(40), commitDate: '2026-01-01', changed: false };

/** Runs page.js on a map. `at(hash)` goes to an address and returns the HTML of each part of the page. */
function open(map, render = async () => ({ svg: '<svg></svg>' })) {
  const parts = new Map(), listeners = {};
  const element = (textContent = '') => ({
    textContent, innerHTML: '', value: '', style: {}, dataset: {}, offsetTop: 0,
    classList: { add() {}, remove() {}, contains: () => false },
    addEventListener() {}, setAttribute() {}, focus() {}, querySelectorAll: () => [], querySelector: () => element(),
  });
  parts.set('#data', element(JSON.stringify({ ...STATE, ...map })));
  const find = (s) => {
    if (s.includes('>')) return null;
    if (!parts.has(s)) parts.set(s, element());
    return parts.get(s);
  };
  const location = { hash: '' };
  const window = { scrollY: 0, scrollTo() {}, addEventListener: (name, f) => (listeners[name] = f), mermaid: { render } };
  const document = { querySelector: find, querySelectorAll: () => [], addEventListener: (name, f) => (listeners[name] = f) };
  const code = readFileSync(new URL('../scripts/roses/page.js', import.meta.url), 'utf8');
  runInContext(code, createContext({ document, window, location }));
  const at = async (hash) => {
    location.hash = `#${hash}`;
    listeners.hashchange();
    await new Promise(setImmediate);
    return Object.fromEntries([...parts].map(([s, x]) => [s, x.innerHTML]));
  };
  at.click = (dataset) => {
    const target = { dataset, closest: (s) => (s === 'a[href]' ? null : target) };
    listeners.click({ target });
    return find('#detail').innerHTML;
  };
  return at;
}

/** The matrix: the row's ID to its cells need, architecture, drawings, code, checks and chain. */
async function matrixOf(map) {
  const { '#detail': html } = await open(map)('matrix');
  const rows = html.match(/<tr data-go[\s\S]*?<\/tr>/g).map((r) => r.match(/<td[\s\S]*?<\/td>/g).map((c) => c.replace(/<[^>]*>/g, '')));
  return new Map(rows.map(([id, , , ...cells]) => [id, cells]));
}

test('NF-OPS30: the page escapes every text of the project, on every page, in the list and beside a drawing', async () => {
  const evil = `"'<evil>`, keep = new Set(['kind', 'chain', 'class', 'slug', 'type', 'reasons', 'applies']);
  const plant = (x, key) => {
    if (typeof x === 'string') return keep.has(key) ? x : x + evil;
    if (Array.isArray(x)) return x.map((y) => plant(y, key));
    return x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, plant(y, k)])) : x;
  };
  const map = plant({ ...STATE, ...MAP });
  for (const n of map.nodes.filter((x) => x.kind === 'clause')) n.state = n.state.replace(evil, '');
  const fail = async () => { throw new Error(evil); };
  const pages = [];
  for (const at of [open(map), open(map, fail)]) {
    for (const { slug } of map.nodes) pages.push(await at(slug), await at(`d-${slug}`));
    pages.push(await at('matrix'), await at('norms'));
    const { '#detail': first } = await at('overview');
    for (const [, list] of first.matchAll(/href="#(list\/[^"]*)"/g)) pages.push(await at(list.replace(/&#39;/g, "'").replace(/&amp;/g, '&')));
  }
  const html = pages.flatMap((x) => Object.values(x)).join('\n');
  assert.ok(html.split('&quot;&#39;&lt;evil&gt;').length > 1000, 'the planted text is on the pages');
  assert.deepEqual([...new Set(html.match(/.{0,30}(?:["']&lt;|<)evil/g))], []);
});

test('NF-OPS30: the matrix counts what each stop of a row holds', async () => {
  const rows = await matrixOf(MAP);
  assert.deepEqual(rows.get('F002-R1'), ['3', '2', '1', '1', '1', 'full']);
  assert.deepEqual(rows.get('F002-R3'), ['1', '1', '0', '0', '0', 'container']);
});

test('NF-OPS30: a button of the matrix keeps only the rows that break at one stop, and says how many', async () => {
  const at = open(MAP), all = (await at('matrix'))['#detail'];
  const ids = (html) => [...html.matchAll(/<tr data-go.*?<b>(.*?)<\/b>/g)].map((x) => x[1]);
  assert.equal(ids(all).length, 9);
  const heads = [...all.matchAll(/<th>(.*?)<\/th>/g)].map((x) => x[1]).slice(2);
  assert.deepEqual(heads.filter((x) => !all.includes(`<dt>${x}</dt>`)), [], 'the page explains each column');
  assert.match(all, /data-only="Code" aria-pressed="false">Red in Code \(4\)</);
  assert.deepEqual(ids(at.click({ only: 'Code' })), ['F002-R3', 'NF-KEEP1', 'NF-KEEP3', 'NF-SEC1']);
  assert.deepEqual(ids(at.click({ only: '' })), ids(all));
});

test('NF-OPS30: a row counts code exactly when its chain reaches code; the file of a container is named as weaker', async () => {
  for (const map of [MAP, traceMap(loadModel())]) {
    const wrong = [...(await matrixOf(map))].filter(([, c]) => /^[1-9]/.test(c[3]) !== ['full', 'code'].includes(c[5]));
    assert.deepEqual(wrong, []);
  }
  const { '#detail': html } = await open(MAP)(NODE.get('F002-R3').slug);
  assert.match(html, /<h4>Code<small>0<\/small><\/h4>.*No code reached.*The file of its container \(weaker\):.*src\/store\.js/s);
});

test('NF-OPS30: a requirement leads to its norm, clause, harm, risk and decision, and its reasons follow from them', () => {
  linked('F002-R1', 'derives_from', 'NORM-PRIV Art. 5');
  assert.ok(!has('F002-R1', 'derives_from', 'NORM-PRIV Art. 5(1)(c)') && !has('F002-R1', 'derives_from', 'NORM-PRIV Art. 50'), 'a longer clause number is another clause');
  linked('F002-R1', 'derives_from', 'MN-M1');
  linked('NF-KEEP1', 'derives_from', 'NORM-PRIV Art. 5(1)(c)');
  linked('NF-KEEP2', 'derives_from', 'NORM-WEB');
  linked('NF-KEEP2', 'derives_from', 'RSK-1');
  linked('NORM-PRIV Art. 5', 'zoom_out', 'NORM-PRIV');
  linked('F002-R2', 'decided_in', 'decision:2026-01-01-orders');
  linked('F002-N1', 'decided_in', 'decision:2026-01-01-orders');
  linked('NF-KEEP3', 'touched_by', 'decision:2026-01-01-orders');
  assert.ok(!has('NF-KEEP3', 'decided_in', 'decision:2026-01-01-orders'), 'a record that only touches a row is not its source');
  const reasons = (id) => NODE.get(id).reasons;
  assert.deepEqual(reasons('F002-R1'), ['business', 'legal', 'quality']);
  assert.deepEqual(reasons('F002-R2'), ['business']);
  assert.deepEqual(reasons('NF-KEEP1'), ['legal'], 'the clause map names the row, so its rule is not its only source');
  assert.deepEqual(reasons('NF-KEEP2'), ['quality'], 'its norm is not decided');
  assert.deepEqual(reasons('NF-KEEP3'), ['quality'], 'a rule of the loop');
  assert.deepEqual(reasons('NF-KEEP4'), [], 'a row without a source has no reason');
  assert.deepEqual(reasons('NF-SEC1'), ['quality']);
  assert.deepEqual(['NORM-PRIV', 'NORM-WEB', 'NORM-SHIP'].map((x) => NODE.get(x).applies), ['yes', 'open', 'no']);
  assert.deepEqual(NODE.get('decision:2026-01-01-orders').decisions.map((d) => [d.n, d.text]), [[1, 'Orders are stored.'], [2, 'The log is open to the owner.']]);
});

test('NF-OPS30: a source is given with its file and line; a decision outside a specification needs its record', () => {
  const m = loadModel(`${TMP}/`);
  const origin = (id, change = {}) => {
    const nfrs = new Map(m.nfrs);
    if (nfrs.has(id)) nfrs.set(id, { ...nfrs.get(id), ...change });
    return loadSources({ ...m, nfrs }).origins.get(id);
  };
  assert.deepEqual(origin('F002-R2').sources, [{ kind: 'decision', id: 'decision:2026-01-01-orders', file: 'docs/decisions/2026-01-01-orders.md', line: 6, named: true }]);
  assert.deepEqual(origin('F002-R1').sources.map((x) => x.kind), ['need', 'clause', 'harm']);
  assert.deepEqual(origin('NF-KEEP4', { was: 'decision 2' }), { sources: [], unknown: ['a decision without its record'], reasons: [] });
  assert.deepEqual(origin('NF-KEEP4', { was: '2026-01-01-orders decision 2' }).sources[0].line, 6);
  const reasons = (was) => origin('NF-KEEP4', { was }).reasons;
  assert.deepEqual([reasons('NORM-LIC'), reasons('NORM-CODE'), reasons('NORM-PRIV Art. 5')], [['legal'], ['normative'], ['legal']]);
  assert.deepEqual([reasons('NORM-SHIP'), reasons('NORM-WEB')], [[], []], 'a norm with "No" or "To set" gives no reason');
  const clauses = (was) => [origin('NF-KEEP4', { was }).sources.map((x) => x.id), origin('NF-KEEP4', { was }).unknown];
  assert.deepEqual(clauses('NORM-PRIV Art. 99'), [['NORM-PRIV'], ['NORM-PRIV Art. 99']]);
  assert.deepEqual(clauses('NORM-PRIV Art. 5, Art. 99; decision'), [['NORM-PRIV Art. 5'], ['NORM-PRIV Art. 99']]);
  assert.deepEqual(clauses('NORM-PRIV Art. 5(1)(c)'), [['NORM-PRIV Art. 5(1)(c)'], []]);
  assert.deepEqual(clauses('NORM-PRIV Art. 5.1'), [['NORM-PRIV'], ['NORM-PRIV Art. 5.1']]);
  assert.deepEqual(clauses('NORM-PRIV XArt. 5'), [['NORM-PRIV'], ['NORM-PRIV XArt. 5']]);
  assert.deepEqual(clauses('NORM-PRIV Art. 5, Art. 5 and MN-M1, rules s. 4, NF-SEC1, F002-N1'), [['NORM-PRIV Art. 5', 'MN-M1'], []], 'another source is no clause');
  assert.deepEqual(clauses('NORM-PRIV (Art. 5), 2026-01-01-orders decision 2, docs/decisions/2026-01-01-orders.md')[1], []);
  assert.deepEqual(clauses('NORM-PRIV RSK-9')[1], ['RSK-9'], 'named once');
  for (const x of ['F-3', 'FIA-99', 'P9', 'Annex B', 'NF-GONE1', 'other.md']) assert.deepEqual(clauses(`NORM-PRIV ${x}`), [['NORM-PRIV'], [`NORM-PRIV ${x}`]]);
  assert.deepEqual(clauses('NORM-PRIV Art. 5, annex s. 99'), [['NORM-PRIV Art. 5'], ['NORM-PRIV annex s. 99']]);
  assert.deepEqual(clauses('NORM-BARE Art. 7'), [['NORM-BARE'], []], 'no map, no clause to compare with');
  assert.deepEqual(origin('NF-KEEP4', { was: 'NORM-X; RSK-9' }).unknown, ['NORM-X', 'RSK-9']);
});

test('NF-OPS30: the page opens with the overview, and each number on a page opens a list of that length', async () => {
  for (const map of [MAP, traceMap(loadModel())]) {
    const at = open(map), pages = ['', 'overview', 'matrix', 'norms'];
    assert.equal((await at(''))['#detail'], (await at('overview'))['#detail']);
    let numbers = 0;
    for (const page of pages) {
      const { '#detail': html } = await at(page);
      for (const [, address, count] of html.matchAll(/<a class="num" href="#([^"]*)">(\d+)<\/a>/g)) {
        const { '#detail': list } = await at(address.replace(/&#39;/g, "'").replace(/&amp;/g, '&'));
        assert.match(list, new RegExp(`<p class="title">${count} items?\\.`), `${page}: ${address}`);
        numbers++;
      }
    }
    assert.ok(numbers > 20, 'the pages hold numbers');
  }
});

test('NF-OPS30: a harm or a risk leads to the rows that guard against it, and is no requirement itself', async () => {
  const at = open(MAP);
  for (const [id, row] of [['MN-M1', 'F002-R1'], ['RSK-1', 'NF-KEEP2']]) {
    const { '#detail': html } = await at(NODE.get(id).slug);
    const stop = (name) => html.match(new RegExp(`<h4>${name}<small>\\d+</small></h4>.*?(?=<h4>|$)`, 's'))[0];
    assert.match(stop('Need'), new RegExp(`>${id}</a>`));
    assert.match(stop('Requirement'), new RegExp(`>${row}</a>`));
    assert.doesNotMatch(stop('Requirement'), new RegExp(`>${id}</a>`));
  }
  assert.match((await at(NODE.get('NF-KEEP3').slug))['#detail'], /Touched by/, 'the page of a row names the records that touch it');
});

test('NF-OPS30: the page of a row says that a norm it names is not decided, or does not apply', async () => {
  const page = async (applies) => {
    const nodes = MAP.nodes.map((n) => (n.id === 'NORM-WEB' ? { ...n, applies } : n));
    return (await open({ ...MAP, nodes })(NODE.get('NF-KEEP2').slug))['#detail'];
  };
  assert.match(await page('open'), /NORM-WEB: not decided/);
  assert.match(await page('no'), /NORM-WEB: does not apply/);
  assert.doesNotMatch(await page('yes'), /NORM-WEB: /);
});

test('NF-OPS30: a decision stands under Need exactly where it gives a reason', () => {
  for (const { nodes, links } of [MAP, traceMap(loadModel())]) {
    const of = new Map(nodes.map((n) => [n.id, n]));
    const wrong = links.filter((l) => l.type === 'decided_in' && of.get(l.from).reasons && !of.get(l.from).reasons.includes('business'));
    assert.deepEqual(wrong, []);
  }
});

test('NF-OPS1: G1 fails for a row that names nothing, also when a clause map lists it, and for an unknown clause', () => {
  const findings = (derived) => {
    const m = loadModel(`${TMP}/`);
    for (const s of m.specs) for (const r of s.requirements) if (r.id === 'F002-R1') r.derived = derived;
    return g1(m, { specs: new Set() }).map((x) => x.msg).filter((x) => x.startsWith('F002-R1'));
  };
  assert.deepEqual(findings('NORM-PRIV Art. 5'), []);
  assert.match(findings('nothing').join(), /^F002-R1 names no need/);
  assert.match(findings('NORM-PRIV F-3').join(), /^F002-R1 derives from NORM-PRIV F-3, which no document defines$/);
});

test('NF-OPS30: the head names the commit, and leaves it out where there is none', async () => {
  assert.match((await open(MAP)(''))['#meta'], / · built from <a [^>]*>aaaaaaa, 2026-01-01<\/a>$/);
  assert.match((await open({ ...MAP, repo: '', commit: '', commitDate: '' })(''))['#meta'], /requirements reach code$/);
});

test('NF-OPS30: the overview counts reach, reasons, norms and parts; an unknown address shows it too', async () => {
  const at = open(MAP), { '#detail': html } = await at('overview');
  const text = html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  assert.match(text, /Code 1 of 5, 4 missing/);
  assert.match(text, /Legal .{0,60} 2 /);
  assert.match(text, /To settle .{0,90} 1 /);
  assert.match(text, /It applies: 4 To decide: 1 It does not apply: 1/);
  assert.match(text, /Non-functional, area KEEP 4 n\/a complete n\/a 2 missing n\/a/);
  for (const hash of ['list/nothing/x', 'list/reason/x', 'list/%', 'list/__proto__', '__proto__', 'constructor', 'list/norms/constructor', 'list/reason/toString', 'list/clauses/x', 'list/stop/Code/x', 'list/part/F002 requirements/x']) assert.equal((await at(hash))['#detail'], html, hash);
});

test('NF-OPS30: the page of laws and norms shows each clause with its state and what answers it', async () => {
  const at = open(MAP), { '#detail': html } = await at('norms');
  const text = html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  assert.match(text, /NORM-PRIV Privacy law Legal Yes 3 2/);
  assert.match(text, /NORM-PRIV Art\. 5\(1\)\(c\) Little data Gap: no limit NF-KEEP1 1 June 1/);
  const record = (await at(NODE.get('decision:2026-01-01-orders').slug))['#detail'];
  assert.match(record, /<td>2<\/td><td>The log is open to the owner\.<\/td>/);
});

test('NF-OPS30: a drawing opens as a picture; one with an error names the error and folds its text away', async () => {
  const slug = `d-${NODE.get('DG-2').slug}`;
  assert.equal((await open(MAP)(slug))['#canvas'], '<svg></svg>');
  const fail = async () => { throw new Error('line 2 is wrong'); };
  const { '#canvas': html } = await open(MAP, fail)(slug);
  assert.match(html, /cannot be shown as a picture: line 2 is wrong/);
  assert.match(html, /<details><summary>Text of the drawing<\/summary><pre>flowchart LR/);
});

test('NF-OPS30: links go to the GitHub repository of the remote, else of the configuration, else nowhere', () => {
  const url = 'https://github.com/o/r', other = { owner: 'a', repo: 'b' };
  for (const remote of ['https://github.com/o/r.git', 'git@github.com:o/r.git', 'https://github.com/o/r']) {
    assert.equal(repoUrl(remote, other), url);
  }
  assert.equal(repoUrl('', other), 'https://github.com/a/b');
  assert.equal(repoUrl('', undefined), '');
});
