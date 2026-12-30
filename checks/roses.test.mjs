// Door of roses (vv-method s. 12, NF-OPS30): the trace map and its page. The first tests read this repository; the
// others read a small made-up project in a temporary folder, so they hold whatever this project's documents say.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { Script } from 'node:vm';
import { loadModel } from './trace/model.mjs';
import { traceMap } from './trace/map.mjs';
import { blocks, entities, lineValue, realisesIds, stateDiagram, steps } from './trace/drawings.mjs';
import { library, page, repoUrl } from '../scripts/roses.mjs';

const FENCE = '```';
const drawing = (...lines) => [`${FENCE}mermaid`, ...lines, FENCE].join('\n');
const PROJECT = {
  'docs/requirements/feature-register.md': '| F | Title | Priority | Maturity |\n|---|---|---|---|\n| F002 | Orders | High | M4 |\n| F003 | Letters | Dropped on 1 May | M1 |\n',
  'docs/decisions/2026-01-01-orders.md': '# Orders\n\n## Needs\n\n| ID | Need | Acceptance criterion |\n|---|---|---|\n| F002-N1 | A customer can order | An order is stored |\n',
  'docs/specs/orders.md': `# Orders\n\n## Requirements\n\n| ID | Requirement | Kind | Derived from | Allocated to | Verified by | Fails if |\n|---|---|---|---|---|---|---|
| F002-R1 | An order is stored | F | F002-N1 | C2.Shop, C3.src/orders.js | Test | none is stored |
| F002-R2 | The owner reads the log | F | F002-N1 | C1.Owner | Inspection | the log is empty |
| F002-R3 | Orders last ten years | F | F002-N1 | C2.Store | Test | one is gone |\n
### F002-S1: a customer orders\n\nRealises: F002-R1\n\n${drawing('sequenceDiagram', '  participant O as C1.Owner', '  participant S as C2.Shop', '  O->>S: http.post /orders', '  S->>S: store.update orders status open')}\n`,
  'docs/requirements/nfr.md': '| Boundary | Components |\n|---|---|\n| B1 | C2.Shop |\n| B6 | None in the code. Verified by Inspection |\n',
  'docs/risk/threat-model.md': '| # | B | Threat | Verified by |\n|---|---|---|---|\n| 1 | B1 | A stranger orders | A6 |\n| 2 | B6 | A package is replaced | A8 |\n',
  'docs/architecture/components.md': '| ID | Container | Duty | Anchor |\n|---|---|---|---|\n| C1.Owner | | Owns | `none` |\n| C1.App | | The system | `none` |\n| C2.Shop | | Sells | `none` |\n| C2.Store | | Keeps | `binding:DB` |\n| C3.src/orders.js | C2.Shop | Orders | `file:src/orders.js` |\n',
  'docs/architecture/dfd.md': `# DG-5: Flows\n\nZooms in on: C1.App\n\n${drawing('flowchart LR', '  a["E1 Owner"] --> b["P1 Shop"]')}\n\n| DFD element | Catalogue ID |\n|---|---|\n| E1 | C1.Owner |\n| P1 | C2.Shop |\n`,
  'docs/architecture/diagrams/DG-1-context.md': `# DG-1: Context\n\n${drawing('flowchart LR', '  a["C1.Owner"] --> b["C1.App"]')}\n`,
  'docs/architecture/diagrams/DG-2-containers.md': `# DG-2: Containers\n\nZooms in on: C1.App\n\n${drawing('flowchart LR', '  a["C2.Shop"]')}\n`,
  'docs/architecture/diagrams/DG-6-data.md': `# DG-6: Data\n\nZooms in on: C2.Store\n\n${drawing('erDiagram', '  orders {', '    TEXT id PK', '  }', '  orders ||--o{ lines : "has"')}\n`,
  'docs/architecture/diagrams/DG-7-pay.md': `# DG-7: Pay\n\nRealises: F002\n\n## DG-7-pay-1: a payment\n\n${drawing('sequenceDiagram', '  participant S as C2.Shop', '  participant X as C2.Nowhere', '  S->>X: http.post /pay')}\n`,
  'docs/architecture/diagrams/DG-8-states.md': `# DG-8: States\n\nRealises: F002 (order); F003 (letter)\n\n## 1. Order (\`orders.status\`)\n\nID: DG-8-order\n\n${drawing('stateDiagram-v2', '  [*] --> open: placed', '  open --> paid: money arrived')}\n`,
  'docs/architecture/diagrams/DG-9-close.md': `# DG-9: Close the day\n\n${drawing('flowchart TB', '  A["count: add up<br/>the orders"] -->|"none: stop"| B["send: write to the owner"]')}\n`,
  'src/orders.js': 'export {};\n',
  'src/loose.js': 'export {};\n',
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
  assert.equal(MAP.notes.length, 2, MAP.notes.join('\n'));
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
  assert.doesNotThrow(() => new Script(text));
  assert.doesNotMatch(html, /<script[^>]*\ssrc=/);
});

test('NF-OPS30: links go to the GitHub repository of the remote, else of the configuration, else nowhere', () => {
  const url = 'https://github.com/o/r', other = { owner: 'a', repo: 'b' };
  for (const remote of ['https://github.com/o/r.git', 'git@github.com:o/r.git', 'https://github.com/o/r']) {
    assert.equal(repoUrl(remote, other), url);
  }
  assert.equal(repoUrl('', other), 'https://github.com/a/b');
  assert.equal(repoUrl('', undefined), '');
});
