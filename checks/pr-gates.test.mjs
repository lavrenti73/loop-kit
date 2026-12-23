// NF-OPS7 NF-OPS8: the pull request gates (RSK-10 treatment; rules s. 7 and s. 18, gate G7). Each test is one row of
// the truth table in the stop point of the pull request that added checks/pr-gates.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './trace/model.mjs';
import { reportFindings, diagramFindings, registerPaths, facts, notAffected, REPORT, ANSWERS } from './pr-gates.mjs';
import { parseJsonc } from '../packages/cloudflare/checks/prelive-guard.mjs';

const STOP = `## Stop point (rules s. 7)
### 1. Truth table
| a | b |
|---|---|
| 1 | 2 |
### 2. Who else calls this
scripts/x.mjs calls it.
### 3. Which two mutations should fail
Remove the guard; narrow it to one value.
### 4. What the comments promise
The header of x.mjs.
### 5. Boundary card
No boundary crossed: the change stays inside one script.
`;
const REST = `## What changed
A gate.
## Tests
12 of 12 pass.
## Suites not run
All browser suites: no page code.
## Migrations
None.
## Not in the slice
The rules update.
## Choices beyond the decisions, to confirm
One.
## Not covered by the tests
The workflow run itself.
`;
const FULL = `${REST.split('## Tests')[0]}${STOP}## Tests${REST.split('## Tests')[1]}`;
const SHOTS = '\n## Screenshots\n1440 px, 1024 px and 390 px, before and after, below.\n';
const SRC = [{ status: 'M', path: 'src/api.js' }];
const PAGE = [{ status: 'M', path: 'web/src/App.tsx' }];

test('NF-OPS7 row 1: a draft without a stop point fails', () => {
  const r = reportFindings({ body: REST, draft: true, files: SRC });
  assert.ok(r.some((x) => /stop point/i.test(x)), r.join('\n'));
});

test('NF-OPS7 row 2: a draft whose stop point misses one answer, or leaves it empty, fails and names it', () => {
  for (const a of ANSWERS) {
    const gone = STOP.split('\n').filter((l) => !a.re.test(l)).join('\n');
    assert.ok(reportFindings({ body: gone, draft: true, files: SRC }).some((x) => x.includes(a.name)), `missing ${a.name}`);
  }
  const empty = STOP.replace('scripts/x.mjs calls it.\n', '');
  const r = reportFindings({ body: empty, draft: true, files: SRC });
  assert.equal(r.length, 1, r.join('\n'));
  assert.match(r[0], /Who else calls this/);
  assert.match(r[0], /empty/);
});

test('NF-OPS7 row 3: a draft with the complete stop point and no report passes', () => {
  assert.deepEqual(reportFindings({ body: STOP, draft: true, files: SRC }), []);
});

test('NF-OPS7 row 4: a pull request ready for review fails for each missing report heading, by name', () => {
  assert.equal(REPORT.length, 7);
  for (const h of REPORT) {
    const body = FULL.split('\n').filter((l) => !(/^#+ /.test(l) && h.re.test(l.replace(/^#+\s*/, '')))).join('\n');
    const r = reportFindings({ body, draft: false, files: SRC });
    assert.ok(r.some((x) => x.includes(`"${h.name}"`)), `no finding for ${h.name}: ${r.join(' | ')}`);
  }
});

test('NF-OPS7 row 5: a pull request ready for review with the stop point and every heading passes', () => {
  assert.deepEqual(reportFindings({ body: FULL, draft: false, files: SRC }), []);
});

test('NF-OPS7 row 6 and 7: a page change needs screenshots at 1440, 1024 and 390 px', () => {
  assert.ok(reportFindings({ body: FULL, draft: false, files: PAGE }).some((x) => /Screenshots/.test(x)));
  const two = reportFindings({ body: FULL + SHOTS.replace(' and 390 px', ''), draft: false, files: PAGE });
  assert.ok(two.some((x) => /390/.test(x)), two.join('\n'));
  assert.deepEqual(reportFindings({ body: FULL + SHOTS, draft: false, files: PAGE }), []);
  assert.deepEqual(reportFindings({ body: FULL + SHOTS, draft: false, files: [{ status: 'A', path: 'web/public/x.css' }] }), []);
  assert.ok(reportFindings({ body: FULL, draft: false, files: [{ status: 'A', path: 'web/public/x.css' }] }).length > 0);
});

test('NF-OPS25: a pull request ready for review that changes the trace matrix fails; a draft and any other file of its folder pass', () => {
  const at = (path, status = 'M') => [...SRC, { status, path }];
  const MATRIX = 'docs/verification/trace-matrix.md';
  for (const status of ['M', 'A', 'D']) {
    const r = reportFindings({ body: FULL, draft: false, files: at(MATRIX, status) });
    assert.equal(r.length, 1, `${status}: ${r.join(' | ')}`);
    assert.match(r[0], /trace-matrix\.md, which only the daily count writes/);
  }
  assert.equal(reportFindings({ body: FULL, draft: false, files: [{ status: 'M', path: MATRIX }] }).length, 1, 'the matrix alone');
  assert.equal(reportFindings({ body: FULL, draft: false, files: [...at('docs/a.md'), ...at(MATRIX), ...at('docs/b.md')] }).length, 1, 'one among several');
  assert.deepEqual(reportFindings({ body: STOP, draft: true, files: at(MATRIX) }), []);
  for (const other of ['docs/verification/vv-method.md', 'checks/trace/matrix.mjs', `x/${MATRIX}`]) {
    assert.deepEqual(reportFindings({ body: FULL, draft: false, files: at(other) }), [], other);
  }
});

test('NF-OPS7 row 7b: "No visible change:" with a reason stands for the screenshots; without a reason it fails', () => {
  const ok = FULL + '\n## Screenshots\nNo visible change: only a comment in pdf.tsx names the new path.\n';
  assert.deepEqual(reportFindings({ body: ok, draft: false, files: PAGE }), []);
  for (const bad of ['No visible change:', 'No visible change: none.']) {
    const r = reportFindings({ body: `${FULL}\n## Screenshots\n${bad}\n`, draft: false, files: PAGE });
    assert.equal(r.length, 1, r.join(' | '));
    assert.match(r[0], /reason/);
  }
});

test('NF-OPS7 row 8: without a page change no screenshots are needed, and a draft never needs them', () => {
  assert.deepEqual(reportFindings({ body: FULL, draft: false, files: [{ status: 'M', path: 'docs/x.md' }] }), []);
  assert.deepEqual(reportFindings({ body: STOP, draft: true, files: PAGE }), []);
});

test('NF-OPS7 row 9: bold lead lines count as headings', () => {
  const bold = FULL.replace(/^#+ (.+)$/gm, '**$1.**');
  assert.deepEqual(reportFindings({ body: bold, draft: false, files: SRC }), []);
  const inline = STOP.replace('### 2. Who else calls this\nscripts/x.mjs calls it.', '**Who else calls this.** scripts/x.mjs calls it.');
  assert.deepEqual(reportFindings({ body: inline, draft: true, files: SRC }), []);
  const bare = STOP.replace('### 2. Who else calls this\nscripts/x.mjs calls it.', '**Who else calls this.**');
  assert.ok(reportFindings({ body: bare, draft: true, files: SRC }).some((x) => /Who else calls this.*empty/.test(x)));
});

test('NF-OPS7 row 9b: numbered items with an italic lead count, as rules s. 7 writes them', () => {
  const it = `## Stop point
1. *Truth table.* Each reader finds its file or the test fails.
2. *Who else calls this.* model.mjs and gates.mjs.
3. *Which two mutations should fail.* Remove: the old path. Narrow: one default.
4. *What the comments promise.* Every comment names the new path.
5. *Boundary card.* No boundary crossed: one module only.
`;
  assert.deepEqual(reportFindings({ body: it, draft: true, files: SRC }), []);
  assert.ok(reportFindings({ body: it.replace(' model.mjs and gates.mjs.', ''), draft: true, files: SRC }).some((x) => /Who else calls this.*empty/.test(x)));
  const prose = it.replace('1. *Truth table.* Each reader finds its file or the test fails.', 'The truth table is below, in prose.');
  assert.ok(reportFindings({ body: prose, draft: true, files: SRC }).some((x) => /no answer "Truth table"/.test(x)), 'a sentence that names the answer is prose');
});

test('NF-OPS7 row 10: an empty or missing body fails for the stop point and, when ready, for every heading', () => {
  assert.ok(reportFindings({ body: '', draft: true, files: SRC }).length >= 1);
  assert.ok(reportFindings({ body: null, draft: false, files: SRC }).length >= 1 + REPORT.length);
});

test('NF-OPS7 a heading word inside prose does not count as the heading', () => {
  const prose = FULL.replace('## Migrations\nNone.\n', 'No migrations in this slice.\n');
  assert.ok(reportFindings({ body: prose, draft: false, files: SRC }).some((x) => x.includes('"Migrations"')));
});

test('NF-OPS7 the report headings follow the PR report list of rules s. 7', () => {
  const s7 = readFileSync(join(ROOT, 'docs/rules.md'), 'utf8').match(/\*\*PR report:\*\*([^\n]+)/)[1].toLowerCase();
  for (const w of ['what changed', 'the stop point', 'tests run', 'suites not run', 'migrations', 'not in the slice', 'choices to confirm', 'did not cover', 'screenshots']) {
    assert.ok(s7.includes(w), `rules s. 7 no longer names "${w}"; update REPORT in checks/pr-gates.mjs`);
  }
});

/* ---------- G7 ---------- */

const REGISTER = registerPaths(readFileSync(join(ROOT, 'docs/architecture/diagrams.md'), 'utf8'));
const CFG = {
  d1_databases: [{ binding: 'DB' }], r2_buckets: [{ binding: 'AUDIO' }], ai: { binding: 'AI' },
  durable_objects: { bindings: [{ name: 'SCANNER', class_name: 'Scanner' }] }, triggers: { crons: ['0 * * * *'] },
  vars: { APP_ENV: 'live' }
};
const SRCS = {
  'src/index.js': "if (url.pathname.startsWith('/pub/')) x(); if (!url.pathname.startsWith('/api/')) y();",
  'src/api.js': "if (p[0] === 'state' && m === 'GET') a(); if (p[0] === 'ideas') b(); if (p[0] === 'ideas' && p[1]) c();",
  'src/public.js': "if (p === '/pub/share.css') a(); let x = /^\\/pub\\/share\\/([^/]+)$/.exec(p);",
  'src/claude.js': "const URL = 'https://api.anthropic.com/v1/messages';"
};
const BASE = facts({ cfg: CFG, src: SRCS });
const clone = (o) => JSON.parse(JSON.stringify(o));
const G7 = (head, changes, body = 'x') => diagramFindings({ body, base: BASE, head, changes, register: REGISTER });
const dg = (id) => ({ status: 'M', path: REGISTER.get(id) });

test('NF-OPS8 the register gives a path for DG-1, DG-2, DG-4, DG-5 and DG-6', () => {
  for (const id of ['DG-1', 'DG-2', 'DG-4', 'DG-5', 'DG-6']) assert.match(REGISTER.get(id) || '', /^docs\/architecture\/.+\.md$/, id);
  assert.equal(REGISTER.get('DG-5'), 'docs/architecture/dfd.md');
  assert.equal(REGISTER.get('DG-6'), 'docs/architecture/diagrams/DG-6-data.md');
});

test('NF-OPS8 a register path is read from the repository root or relative to docs/architecture/, as the table has both', () => {
  const t = (cell) => registerPaths(`| ID | a | b | c | Path |\n|---|---|---|---|---|\n| DG-6 | x | y | z | ${cell} | o | r |\n`).get('DG-6');
  assert.equal(t('`docs/architecture/diagrams/DG-6-data.md`'), 'docs/architecture/diagrams/DG-6-data.md');
  assert.equal(t('[`diagrams/DG-6-data.md`](diagrams/DG-6-data.md)'), 'docs/architecture/diagrams/DG-6-data.md');
  assert.equal(t('[`./diagrams/DG-6-data.md`](diagrams/DG-6-data.md)'), 'docs/architecture/diagrams/DG-6-data.md');
});

test('NF-OPS8 the facts read bindings, classes, crons, outside hosts and route families', () => {
  assert.deepEqual([...BASE.bindings.keys()].sort(), ['AI', 'AUDIO', 'DB', 'SCANNER']);
  assert.deepEqual([...BASE.classes], ['Scanner']);
  assert.deepEqual([...BASE.crons], ['0 * * * *']);
  assert.deepEqual([...BASE.hosts], ['api.anthropic.com']);
  assert.deepEqual([...BASE.routes].sort(), ['/api/', '/api/ideas', '/api/state', '/pub/', '/pub/share', '/pub/share.css']);
});

test('NF-OPS8 no trigger: a change of code, variables or comments passes without a diagram', () => {
  const c = clone(CFG); c.vars.APP_ENV = 'x'; c.compatibility_date = '2027-01-01';
  assert.deepEqual(G7(facts({ cfg: c, src: { ...SRCS, 'src/api.js': SRCS['src/api.js'] + ' // https in a comment' } }), SRC), []);
});

test('NF-OPS8 a binding added or removed needs DG-2 or DG-4', () => {
  const add = clone(CFG); add.kv_namespaces = [{ binding: 'KV' }];
  const head = facts({ cfg: add, src: SRCS });
  assert.match(G7(head, SRC).join('\n'), /binding KV added.*DG-2/);
  assert.deepEqual(G7(head, [...SRC, dg('DG-2')]), []);
  assert.deepEqual(G7(head, [...SRC, { status: 'A', path: REGISTER.get('DG-4') }]), []);
  const rm = clone(CFG); rm.r2_buckets = [];
  assert.match(G7(facts({ cfg: rm, src: SRCS }), SRC).join('\n'), /binding AUDIO removed/);
});

test('NF-OPS8 a Durable Object class or a cron changed needs DG-2', () => {
  const c = clone(CFG); c.durable_objects.bindings.push({ name: 'NEW', class_name: 'Newer' });
  const r = G7(facts({ cfg: c, src: SRCS }), SRC).join('\n');
  assert.match(r, /class Newer added/);
  assert.deepEqual(G7(facts({ cfg: c, src: SRCS }), [dg('DG-2')]), []);
  const k = clone(CFG); k.triggers.crons = ['5 * * * *'];
  assert.match(G7(facts({ cfg: k, src: SRCS }), SRC).join('\n'), /cron "5 \* \* \* \*" added/);
  const k4 = G7(facts({ cfg: k, src: SRCS }), [dg('DG-4')]);
  assert.equal(k4.length, 2, 'DG-4 covers neither the added nor the removed cron');
  assert.match(k4[1], /cron "0 \* \* \* \*" removed/);
});

test('NF-OPS8 an added migration needs DG-6, whatever its number', () => {
  for (const n of ['0033', '0034', '0100']) {
    const ch = [{ status: 'A', path: `migrations/${n}_x.sql` }];
    assert.match(G7(BASE, ch).join('\n'), new RegExp(`migration ${n}_x\\.sql.*DG-6`));
    assert.deepEqual(G7(BASE, [...ch, dg('DG-6')]), []);
  }
  assert.deepEqual(G7(BASE, [{ status: 'M', path: 'migrations/README.md' }]), []);
});

test('NF-OPS8 an outside host added or removed in src/ needs DG-1 or DG-5', () => {
  for (const h of ['api.example.org', 'export.arxiv.org']) {
    const head = facts({ cfg: CFG, src: { ...SRCS, 'src/new.js': `fetch('https://${h}/x')` } });
    assert.match(G7(head, SRC).join('\n'), new RegExp(`host ${h.replace(/\./g, '\\.')} added`));
    assert.deepEqual(G7(head, [dg('DG-5')]), []);
    assert.deepEqual(G7(head, [dg('DG-1')]), []);
  }
  const gone = { ...SRCS }; delete gone['src/claude.js'];
  assert.match(G7(facts({ cfg: CFG, src: gone }), SRC).join('\n'), /host api\.anthropic\.com removed/);
});

test('NF-OPS8 a route family added or removed needs DG-5', () => {
  const head = facts({ cfg: CFG, src: { ...SRCS, 'src/api.js': SRCS['src/api.js'] + " if (p[0] === 'exports') d();" } });
  assert.match(G7(head, SRC).join('\n'), /route family \/api\/exports added.*DG-5/);
  assert.deepEqual(G7(head, [dg('DG-5')]), []);
  assert.equal(G7(head, [dg('DG-2')]).length, 1, 'DG-2 does not cover a route family');
  const pub = facts({ cfg: CFG, src: { ...SRCS, 'src/public.js': SRCS['src/public.js'] + ' x = /^\\/pub\\/feed\\/([^/]+)$/.exec(p);' } });
  assert.match(G7(pub, SRC).join('\n'), /route family \/pub\/feed added/);
});

test('NF-OPS8 "Diagrams not affected:" with a reason passes every trigger; without a reason it fails', () => {
  const c = clone(CFG); c.kv_namespaces = [{ binding: 'KV' }];
  const head = facts({ cfg: c, src: SRCS });
  const ch = [...SRC, { status: 'A', path: 'migrations/0033_x.sql' }];
  assert.deepEqual(G7(head, ch, 'text\nDiagrams not affected: the binding is a test double that no diagram shows.\n'), []);
  assert.deepEqual(G7(head, ch, '- **Diagrams not affected:** the new table holds only a cache of public data.'), []);
  for (const b of ['Diagrams not affected:', 'Diagrams not affected: none', 'Diagrams not affected: n/a.']) {
    const r = G7(head, ch, b);
    assert.ok(r.length >= 1 && r.some((x) => /reason/.test(x)), `${b}: ${r.join(' | ')}`);
  }
  assert.equal(notAffected('Diagrams not affected: only a comment changed in wrangler.jsonc'), 'only a comment changed in wrangler.jsonc');
  assert.equal(notAffected('no line here'), null);
});

test('NF-OPS8 a register file of the wrong diagram does not satisfy the trigger', () => {
  const r = G7(BASE, [{ status: 'A', path: 'migrations/0033_x.sql' }, dg('DG-2'), dg('DG-5')]);
  assert.equal(r.length, 1);
  assert.match(r[0], /DG-6/);
});

/* ---------- the script and the workflow ---------- */

test('NF-OPS7 NF-OPS8 the script reads the trees from git: a migration fails G7 until DG-6 changes or a reason is given', async () => {
  const { mkdtempSync, writeFileSync, mkdirSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { spawnSync, execFileSync } = await import('node:child_process');
  const dir = mkdtempSync(join(tmpdir(), 'pr-gates-'));
  const g = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: dir, encoding: 'utf8' });
  const put = (p, t) => { mkdirSync(join(dir, p, '..'), { recursive: true }); writeFileSync(join(dir, p), t); };
  const run = (body, ...a) => {
    put('../body.md', body);
    return spawnSync(process.execPath, [join(ROOT, 'scripts/pr-gates.mjs'), '--body-file', join(dir, '../body.md'), '--base', 'base', ...a], { cwd: dir, encoding: 'utf8' });
  };
  try {
    g('init', '-q', '-b', 'main');
    put('wrangler.jsonc', '// c\n{ "d1_databases": [{ "binding": "DB" }] }\n');
    put('src/index.js', "export default {};\n");
    g('add', '-A'); g('commit', '-q', '-m', 'old'); g('tag', 'old');
    put('docs/architecture/diagrams.md', readFileSync(join(ROOT, 'docs/architecture/diagrams.md'), 'utf8'));
    g('add', '-A'); g('commit', '-q', '-m', 'base'); g('tag', 'base');
    g('checkout', '-q', '-b', 'early', 'old'); put('src/a.js', "fetch('https://api.example.org/');\n"); g('add', '-A'); g('commit', '-q', '-m', 'early');
    let r = run(FULL);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /host api\.example\.org added: change DG-1 \(docs\/architecture\/diagrams\/DG-1-context\.md\)/, 'a branch older than the register reads the base\'s register');
    g('checkout', '-q', 'main');
    put('migrations/0033_x.sql', 'CREATE TABLE x (id INTEGER);\n');
    g('add', '-A'); g('commit', '-q', '-m', 'head');
    r = run(FULL);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /Report gate \(ready: stop point and report\): pass/);
    assert.match(r.stdout, /migration 0033_x\.sql added.*DG-6/);
    r = run(`${FULL}\nDiagrams not affected: the table is a cache that no diagram shows.\n`);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    r = run(STOP, '--draft');
    assert.equal(r.status, 1);
    assert.match(r.stdout, /Report gate \(draft: stop point only\): pass/);
    put('docs/architecture/diagrams/DG-6-data.md', '# DG-6\n');
    g('add', '-A'); g('commit', '-q', '-m', 'dg6');
    r = run(STOP, '--draft');
    assert.equal(r.status, 0, r.stdout + r.stderr);
    r = run('', '--draft');
    assert.equal(r.status, 1);
    assert.match(r.stdout, /no "Stop point" heading/);
    assert.equal(spawnSync(process.execPath, [join(ROOT, 'scripts/pr-gates.mjs'), '--pr', '1', '--event'], { cwd: dir }).status, 2);
    const bad = run(FULL, '--base', 'no-such-ref');
    assert.equal(bad.status, 2);
    assert.match(bad.stderr, /^pr:gates: /);
    assert.doesNotMatch(bad.stderr, /at .*\(node:/, 'no stack trace');
  } finally { rmSync(dir, { recursive: true, force: true }); rmSync(join(dir, '../body.md'), { force: true }); }
});

test('NF-OPS7 NF-OPS8 the workflow runs on each pull request event and body edit, reads only, and passes the body by environment', () => {
  const w = readFileSync(join(ROOT, '.github/workflows/pr-gates.yml'), 'utf8');
  assert.match(w, /pull_request:\n\s+types: \[opened, edited, synchronize, reopened, ready_for_review\]\n/);
  assert.doesNotMatch(w, /pull_request_target/);
  assert.match(w, /permissions:\n\s+contents: read\n/);
  assert.doesNotMatch(w, /: write/);
  assert.match(w, /PR_BODY: \$\{\{ github\.event\.pull_request\.body \}\}/);
  assert.match(w, /fetch-depth: 0/);
  const run = w.slice(w.indexOf('run: |'));
  assert.doesNotMatch(run, /\$\{\{/, 'no expression inside the run text');
  assert.match(run, /node scripts\/pr-gates\.mjs --event/);
});

/* ---------- review round 1 ---------- */

test('NF-OPS7: a "#" section runs to the next heading of the same or a higher level', () => {
  const shots = `${FULL}\n## Screenshots\n### Before, 1440 px\n![a](x)\n### 1024 px\n![b](y)\n### 390 px\n![c](z)\n`;
  assert.deepEqual(reportFindings({ body: shots, draft: false, files: PAGE }), []);
  const sub = STOP.replace('### 1. Truth table\n', '### 1. Truth table\n#### Report gate\n');
  assert.deepEqual(reportFindings({ body: sub, draft: true, files: SRC }), []);
  const next = STOP.replace('scripts/x.mjs calls it.\n', '');
  assert.ok(reportFindings({ body: next, draft: true, files: SRC }).some((x) => /Who else calls this.*empty/.test(x)), 'a heading of the same level right after is still empty');
  const higher = STOP.replace('scripts/x.mjs calls it.\n', '').replace('### 3. Which', '## 3. Which');
  assert.ok(reportFindings({ body: higher, draft: true, files: SRC }).some((x) => /Who else calls this.*empty/.test(x)), 'a higher heading right after is still empty');
});

test('NF-OPS7: a list or numbered item that starts with the name and "." or ":" counts; "Screenshots" anywhere in a heading', () => {
  const plain = `## Stop point
1. Truth table. Watch: runs, exit codes.
2. Who else calls this: none, new files.
3. Which two mutations should fail. Remove the guard; narrow it.
4. What the comments promise: the header.
5. Boundary card. No boundary crossed: one module only.
`;
  assert.deepEqual(reportFindings({ body: plain, draft: true, files: SRC }), [], 'plain item form');
  const suites = FULL.replace('## Suites not run\nAll browser suites: no page code.\n', '- Suites not run: the other 35. No page code.\n');
  assert.deepEqual(reportFindings({ body: suites, draft: false, files: SRC }), [], 'suites item form');
  const before = `${FULL}\n## Before and after screenshots\n1440, 1024 and 390 px below.\n`;
  assert.deepEqual(reportFindings({ body: before, draft: false, files: PAGE }), []);
  assert.ok(reportFindings({ body: FULL.replace('## Migrations\nNone.\n', '- There are no migrations: none.\n'), draft: false, files: SRC }).some((x) => x.includes('"Migrations"')), 'an item that does not start with the name is prose');
});

test('NF-OPS7: each missing width is named, 1440 and 1024 too', () => {
  for (const w of ['1440', '1024', '390']) {
    const r = reportFindings({ body: `${FULL}\n## Screenshots\n${['1440', '1024', '390'].filter((x) => x !== w).join(' px, ')} px.\n`, draft: false, files: PAGE });
    assert.equal(r.length, 1, `${w}: ${r.join(' | ')}`);
    assert.match(r[0], new RegExp(`no ${w} px`));
  }
});

test('NF-OPS7 NF-OPS8: a reason needs three words: two fail, three pass, for both lines', () => {
  const c = clone(CFG); c.kv_namespaces = [{ binding: 'KV' }];
  const head = facts({ cfg: c, src: SRCS });
  assert.equal(G7(head, SRC, 'Diagrams not affected: test double').length, 1);
  assert.deepEqual(G7(head, SRC, 'Diagrams not affected: a test double only'), []);
  const two = reportFindings({ body: `${FULL}\n## Screenshots\nNo visible change: comment only\n`, draft: false, files: PAGE });
  assert.equal(two.length, 1);
  assert.deepEqual(reportFindings({ body: `${FULL}\n## Screenshots\nNo visible change: comment only changed\n`, draft: false, files: PAGE }), []);
});

test('NF-OPS7: a heading inside a code fence does not count', () => {
  const fenced = FULL.replace('## Migrations\nNone.\n', '```\n## Migrations\nNone.\n```\n');
  assert.ok(reportFindings({ body: fenced, draft: false, files: SRC }).some((x) => x.includes('"Migrations"')));
});

test('NF-OPS7: list-item bold leads and underscore leads count', () => {
  const forms = [['- **', '**'], ['__', '__'], ['_', '_'], ['* *', '*']];
  for (const [a, b] of forms) {
    const body = `## Stop point\n${a}Truth table.${b} rows.\n${a}Who else calls this.${b} none.\n${a}Which two mutations should fail.${b} two.\n${a}What the comments promise.${b} header.\n${a}Boundary card.${b} No boundary crossed: one module only.\n`;
    assert.deepEqual(reportFindings({ body, draft: true, files: SRC }), [], `${a}...${b}`);
  }
});

test('NF-OPS8: a Durable Object class needs DG-2; DG-4 does not count', () => {
  const c = clone(CFG); c.durable_objects.bindings.push({ name: 'NEW', class_name: 'Newer' });
  const r = G7(facts({ cfg: c, src: SRCS }), [dg('DG-4')]);
  assert.equal(r.length, 1, r.join(' | '));
  assert.match(r[0], /class Newer added: change DG-2 /);
});

test('NF-OPS8: a modified or deleted migration is not a trigger; an added one is', () => {
  assert.deepEqual(G7(BASE, [{ status: 'M', path: 'migrations/0032_x.sql' }]), []);
  assert.deepEqual(G7(BASE, [{ status: 'D', path: 'migrations/0032_x.sql' }]), []);
  assert.equal(G7(BASE, [{ status: 'A', path: 'migrations/0032_x.sql' }]).length, 1);
});

test('NF-OPS8: a binding pointed at another resource, a previews binding and any binding kind are seen', () => {
  const FULL = {
    name: 'app', compatibility_date: '2026-12-01', observability: { enabled: true },
    d1_databases: [{ binding: 'DB', database_name: 'app', database_id: '11111111-1111-1111-1111-111111111111', migrations_dir: 'migrations' }],
    r2_buckets: [{ binding: 'AUDIO', bucket_name: 'app-files-eu', jurisdiction: 'eu' }],
    durable_objects: { bindings: [{ name: 'SCANNER', class_name: 'Scanner' }] },
    vars: { APP_ENV: 'live' },
    previews: { vars: { APP_ENV: 'prelive' }, d1_databases: [{ binding: 'DB', database_name: 'app-prelive', database_id: '2' }] }
  };
  const real = facts({ cfg: FULL, src: SRCS });
  const g = (mut) => { const c = clone(FULL); mut(c); return diagramFindings({ body: '', base: real, head: facts({ cfg: c, src: SRCS }), changes: SRC, register: REGISTER }); };
  assert.match(g((c) => { c.r2_buckets[0].bucket_name = 'other-bucket-eu'; }).join('\n'), /binding AUDIO changed.*DG-2/);
  assert.match(g((c) => { c.d1_databases[0].database_id = '00000000-0000-0000-0000-000000000000'; }).join('\n'), /binding DB changed/);
  assert.match(g((c) => { c.previews.kv_namespaces = [{ binding: 'KV', id: 'x' }]; }).join('\n'), /binding previews\.KV added/);
  assert.match(g((c) => { c.previews.d1_databases[0].database_name = 'other'; }).join('\n'), /binding previews\.DB changed/);
  assert.match(g((c) => { c.send_email = [{ name: 'MAIL' }]; }).join('\n'), /binding MAIL added/);
  assert.match(g((c) => { c.durable_objects.bindings[0].class_name = 'Other'; }).join('\n'), /binding SCANNER changed/);
  assert.deepEqual(g((c) => { c.vars.AI_GATEWAY = 'x'; c.compatibility_date = '2027-01-01'; c.observability.enabled = false; }), []);
  assert.deepEqual(g((c) => { c.d1_databases[0].migrations_dir = 'migrations2'; }), [], 'the migrations folder is not a target');
});

test('NF-OPS7 NF-OPS8: --event reads PR_BODY, PR_DRAFT, BASE_SHA and HEAD_SHA, and the base tree is the merge base', async () => {
  const { mkdtempSync, writeFileSync, mkdirSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { spawnSync, execFileSync } = await import('node:child_process');
  const dir = mkdtempSync(join(tmpdir(), 'pr-gates-ev-'));
  const g = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: dir, encoding: 'utf8' }).trim();
  const put = (p, t) => { mkdirSync(join(dir, p, '..'), { recursive: true }); writeFileSync(join(dir, p), t); };
  const ev = (env) => spawnSync(process.execPath, [join(ROOT, 'scripts/pr-gates.mjs'), '--event'], { cwd: dir, encoding: 'utf8', env: { ...process.env, PR_BODY: '', PR_DRAFT: '', BASE_SHA: '', HEAD_SHA: '', ...env } });
  try {
    g('init', '-q', '-b', 'main');
    put('wrangler.jsonc', '{ "d1_databases": [{ "binding": "DB" }] }\n');
    put('src/index.js', 'export default {};\n');
    put('docs/architecture/diagrams.md', readFileSync(join(ROOT, 'docs/architecture/diagrams.md'), 'utf8'));
    g('add', '-A'); g('commit', '-q', '-m', 'root');
    g('checkout', '-q', '-b', 'pr');
    put('migrations/0033_x.sql', 'CREATE TABLE x (id INTEGER);\n'); g('add', '-A'); g('commit', '-q', '-m', 'pr');
    const head = g('rev-parse', 'HEAD');
    g('checkout', '-q', 'main');
    put('migrations/0034_y.sql', 'CREATE TABLE y (id INTEGER);\n'); g('add', '-A'); g('commit', '-q', '-m', 'main moves on');
    const base = g('rev-parse', 'HEAD');
    // HEAD is main here: the head must come from HEAD_SHA, the base side from the merge base (0034 is not the PR's).
    let r = ev({ PR_BODY: STOP, PR_DRAFT: 'true', BASE_SHA: base, HEAD_SHA: head });
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /Report gate \(draft: stop point only\): pass/);
    assert.match(r.stdout, /migration 0033_x\.sql added/);
    assert.doesNotMatch(r.stdout, /0034/);
    assert.match(r.stdout, /1 files changed/);
    r = ev({ PR_BODY: `${STOP}\nDiagrams not affected: the table is a scratch cache.\n`, PR_DRAFT: 'false', BASE_SHA: base, HEAD_SHA: head });
    assert.equal(r.status, 1);
    assert.match(r.stdout, /Report gate \(ready: stop point and report\): \d+ findings/);
    assert.match(r.stdout, /Diagram gate G7: pass/);
    r = ev({ PR_BODY: `${FULL}\nDiagrams not affected: the table is a scratch cache.\n`, PR_DRAFT: 'false', BASE_SHA: base, HEAD_SHA: head });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.equal(ev({ PR_BODY: FULL, PR_DRAFT: 'false', BASE_SHA: base }).status, 2, 'no head');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('NF-OPS7 NF-OPS8: the workflow passes the draft flag and both commits, and keeps no credentials', () => {
  const w = readFileSync(join(ROOT, '.github/workflows/pr-gates.yml'), 'utf8');
  assert.match(w, /PR_DRAFT: \$\{\{ github\.event\.pull_request\.draft \}\}/);
  assert.match(w, /BASE_SHA: \$\{\{ github\.event\.pull_request\.base\.sha \}\}/);
  assert.match(w, /HEAD_SHA: \$\{\{ github\.event\.pull_request\.head\.sha \}\}/);
  assert.match(w, /persist-credentials: false/);
});

test('NF-OPS7: an earlier line that names screenshots does not hide the real "Screenshots" section', () => {
  const real = '\n## Screenshots\n1440 px, 1024 px and 390 px, before and after.\n';
  const item = FULL.replace('## What changed\nA gate.\n', '## What changed\nA gate.\n- Screenshots: the new button, see below.\n') + real;
  assert.deepEqual(reportFindings({ body: item, draft: false, files: PAGE }), [], 'a list item under "What changed"');
  const bold = FULL.replace('## What changed\nA gate.\n', '## What changed\n**Screenshots of the old page** are in an older pull request.\n') + real;
  assert.deepEqual(reportFindings({ body: bold, draft: false, files: PAGE }), [], 'a bold lead');
  const page = `${FULL}\n## Page screenshots\n1440, 1024 and 390 px.\n`;
  assert.deepEqual(reportFindings({ body: page, draft: false, files: PAGE }), [], 'a second form of the class');
  const first = `${FULL}\n## Screenshots\n1440, 1024 and 390 px.\n\n- Screenshots: see above.\n`;
  assert.deepEqual(reportFindings({ body: first, draft: false, files: PAGE }), [], 'the complete section first, a later item');
  const none = `${FULL}\n- Screenshots: later.\n## Screenshots\n1440 and 1024 px.\n`;
  const r = reportFindings({ body: none, draft: false, files: PAGE });
  assert.equal(r.length, 1, `the closest section is reported: ${r.join(' | ')}`);
  assert.match(r[0], /no 390 px/);
});

test('NF-OPS7 NF-OPS8 the workflow saves Actions minutes: no run on a draft or on an edit that leaves the body as it was, an older run on the same PR is cancelled', () => {
  const w = readFileSync(join(ROOT, '.github/workflows/pr-gates.yml'), 'utf8');
  const types = w.match(/types: \[([^\]]+)\]/)[1].split(/,\s*/);
  assert.deepEqual(types.sort(), ['edited', 'opened', 'ready_for_review', 'reopened', 'synchronize']);
  const cond = w.match(/^\s{4}if: \$\{\{ (.+) \}\}$/m)?.[1];
  assert.ok(cond, 'the job has an if: condition');
  assert.match(cond, /!github\.event\.pull_request\.draft/);
  assert.match(cond, /github\.event\.action != 'edited' \|\| github\.event\.changes\.body != null/);
  assert.match(w, /concurrency:\n\s+group: pr-gates-\$\{\{ github\.event\.pull_request\.number \}\}\n\s+cancel-in-progress: true/);
  // The condition, read as JavaScript over the event fields it names, runs for each case of the truth table.
  const run = (ev) => new Function('github', `return ${cond};`)({ event: ev });
  const pr = (draft) => ({ pull_request: { draft } });
  assert.equal(run({ action: 'opened', ...pr(false) }), true);
  assert.equal(run({ action: 'opened', ...pr(true) }), false, 'a draft is skipped');
  assert.equal(run({ action: 'synchronize', ...pr(true) }), false);
  assert.equal(run({ action: 'ready_for_review', ...pr(false) }), true);
  assert.equal(run({ action: 'edited', changes: { body: { from: 'x' } }, ...pr(false) }), true, 'body edited');
  assert.equal(run({ action: 'edited', changes: { title: { from: 'x' } }, ...pr(false) }), false, 'title only');
  assert.equal(run({ action: 'edited', changes: { body: { from: 'x' } }, ...pr(true) }), false, 'a draft body edit is skipped');
});

test('NF-OPS7: the unfilled pull request template fails the stop point; a filled answer passes', () => {
  const tpl = readFileSync(join(ROOT, '.github/pull_request_template.md'), 'utf8');
  const r = reportFindings({ body: tpl, draft: true });
  assert.ok(r.some((x) => /"Truth table" is empty/.test(x)), r.join(' | '));
  const filled = tpl.replace('1. Truth table. <each input condition, each combination that matters, the expected result>', '1. Truth table. Empty input gives 400; valid input gives 200.');
  assert.ok(!reportFindings({ body: filled, draft: true }).some((x) => /Truth table/.test(x)));
});

/* ---------- Boundary card, item 5 of the stop point ---------- */

const NO_CARD = STOP.slice(0, STOP.indexOf('### 5.'));
const FACTS = { 'Owner of the rule': 'rules s. 8, kept by Method.', 'Expected impact': 'The route answers 409. Its fields stay the same.', Proof: 'F003-R2 and its test.', Uncertainty: 'Old clients were not checked.' };
/** The stop point with a card in one of the forms people write. */
const carded = (form, facts = FACTS) => NO_CARD + form(Object.entries(facts));
const FORMS = {
  'headings below a heading': (f) => `### 5. Boundary card\n${f.map(([k, v]) => `#### ${k}\n${v}\n`).join('')}`,
  'list items': (f) => `### 5. Boundary card\n${f.map(([k, v]) => `- ${k}: ${v}\n`).join('')}`,
  'indented items below a numbered item': (f) => `5. Boundary card.\n${f.map(([k, v]) => `   - ${k}: ${v}\n`).join('')}`,
  'bold leads': (f) => `**Boundary card.**\n${f.map(([k, v]) => `- **${k}:** ${v}\n`).join('')}`,
  'a table': (f) => `### 5. Boundary card\n| Fact | Text |\n|---|---|\n${f.map(([k, v]) => `| ${k} | ${v} |\n`).join('')}`,
  'names in quotes': (f) => `### 5. Boundary card\n${f.map(([k, v]) => `- "${k}": ${v}\n`).join('')}`,
  'lower-case names in a table': (f) => `### 5. Boundary card\n${f.map(([k, v]) => `| ${k.toLowerCase()} | ${v} |\n`).join('')}`,
  'lower-case names': (f) => `### 5. Boundary card\n${f.map(([k, v]) => `- ${k.toLowerCase()}: ${v}\n`).join('')}`,
  'bold names without a colon': (f) => `### 5. Boundary card\n${f.map(([k, v]) => `- **${k}** ${v}\n`).join('')}`,
  'bold lines, the colon after the bold part': (f) => `### 5. Boundary card\n\n${f.map(([k, v]) => `**${k}**: ${v}\n`).join('')}`,
  'bold lines, the colon in the bold part': (f) => `### 5. Boundary card\n\n${f.map(([k, v]) => `**${k}:** ${v}\n`).join('')}`,
  'plain lines': (f) => `### 5. Boundary card\n\n${f.map(([k, v]) => `${k}: ${v}\n`).join('')}`,
  'one paragraph': (f) => `5. *Boundary card.* ${f.map(([k, v]) => `${k}: ${v}`).join(' ')}\n`,
};

test('NF-OPS7: the boundary card is required, also on a draft, and a card with its four facts passes in every form', () => {
  assert.deepEqual(reportFindings({ body: NO_CARD, draft: true, files: SRC }), ['the stop point has no item "Boundary card" (rules s. 7)']);
  for (const [name, form] of Object.entries(FORMS)) {
    assert.deepEqual(reportFindings({ body: carded(form), draft: true, files: SRC }), [], name);
    assert.deepEqual(reportFindings({ body: `${carded(form)}${REST}`, draft: false, files: SRC }), [], `${name}, before the report`);
  }
});

test('NF-OPS7: each missing or empty fact of the boundary card is named, in every form', () => {
  for (const [name, form] of Object.entries(FORMS)) for (const k of Object.keys(FACTS)) {
    const { [k]: _, ...rest } = FACTS;
    assert.deepEqual(reportFindings({ body: `${carded(form, rest)}${REST}`, draft: false, files: SRC }), [`the boundary card has no "${k}" (rules s. 7)`], `${name}, no ${k}`);
    assert.deepEqual(reportFindings({ body: `${carded(form, { ...FACTS, [k]: '' })}${REST}`, draft: false, files: SRC }), [`"${k}" of the boundary card is empty`], `${name}, empty ${k}`);
  }
});

test('NF-OPS7: "No boundary crossed:" needs three words; a fact named inside a sentence, or a list under a fact, misleads nothing', () => {
  const card = (t) => reportFindings({ body: `${NO_CARD}5. Boundary card. ${t}\n`, draft: true, files: SRC });
  const NO_REASON = '"No boundary crossed:" needs a reason of at least three words on the same line';
  assert.deepEqual(card('No boundary crossed: one file'), [NO_REASON]);
  assert.deepEqual(card('**No boundary crossed:** only one file'), []);
  for (const t of ['No boundary crossed:', 'No boundary crossed', 'No boundary crossed.\nDiagrams not affected: the table is a cache.', 'No boundary crossed.\n6. Deploy order. Migration first, then the code.', 'No boundary crossed:\n   only one file changes']) assert.deepEqual(card(t), [NO_REASON], t);
  for (const t of ['No boundary crossed. Only one file changes.', 'No boundary crossed: one file changes: `checks/x.mjs`.']) assert.deepEqual(card(t), [], t);
  assert.deepEqual(card('Owner of the rule: s. 8. Expected impact: none, as shown by proof. Proof: a test. Uncertainty: none.'), []);
  assert.deepEqual(card('Owner of the rule: s. 8. Expected impact: none.\n   - Proof:\n     - Tests: 12 of 12.\n   - Uncertainty: none.'), []);
});

test('NF-OPS7: the card ends where the report starts, so a report item fills no fact and gives no reason', () => {
  const report = '- What changed: a rule.\n- Tests: 12 of 12.\n- Choices to confirm: No boundary crossed: only one file.\n';
  const f = (body) => reportFindings({ body: NO_CARD + body, draft: true, files: SRC });
  const facts = (l) => Object.entries({ ...FACTS, ...l }).map(([k, v]) => `- ${k}: ${v}\n`).join('');
  assert.deepEqual(f(`### 5. Boundary card\n${facts({ Uncertainty: '' })}${report}`), ['"Uncertainty" of the boundary card is empty']);
  assert.equal(f(`5. Boundary card.\n${report}`).length, 4, 'an empty card');
  for (const next of ['- Screenshots: 1440.\n', '- Trace: F001-R1.\n']) assert.deepEqual(f(`### 5. Boundary card\n${facts({ Uncertainty: '' })}${next}`), ['"Uncertainty" of the boundary card is empty'], next);
  // Flat items: "Tests" before the last fact does not end the card.
  assert.deepEqual(f(`### 5. Boundary card\n${facts({ Proof: '\n- Tests: 12 of 12.' })}`), []);
  // Facts beside "No boundary crossed" without a reason are read as facts.
  assert.deepEqual(f(`### 5. Boundary card\nNo boundary crossed:\n${facts({ Uncertainty: '' })}`), ['"Uncertainty" of the boundary card is empty']);
  // A fact named at the end of a table cell is text.
  assert.deepEqual(f('### 5. Boundary card\n| Owner of the rule | s. 8 |\n| Expected impact | none; see Proof |\n| Proof | a test |\n| Uncertainty | none |\n'), []);
  // A fact cited inside an earlier one is text, in quotes or not, and does not hide that the fact itself is missing.
  for (const cite of ['none; see "Proof".', 'none; see \u201cProof.\u201d', 'none; see Proof. It names both sides.', 'none; see **Proof**.', 'none.\n  It is in "Uncertainty". See "Proof".']) {
    for (const [name, form] of Object.entries(FORMS)) {
      if (name === 'one paragraph' && !/["\u201c]/.test(cite)) continue; // there, only quotes tell a citation from a fact
      const g = (l) => reportFindings({ body: carded(form, { ...FACTS, 'Expected impact': cite, ...l }), draft: true, files: SRC });
      assert.deepEqual(g({}), [], `${name}: ${cite}`);
      assert.deepEqual(g({ Proof: '' }), ['"Proof" of the boundary card is empty'], `${name}, empty: ${cite}`);
    }
  }
  assert.deepEqual(f('### 5. Boundary card\n- Owner of the rule: s. 8.\n- Expected impact: see "Proof". It is new.\n- Uncertainty: none.\n'), ['the boundary card has no "Proof" (rules s. 7)']);
  assert.deepEqual(f('5. Boundary card. "Owner of the rule": s. 8. "Expected impact": none. "Proof": a test. "Uncertainty": none.\n'), []);
  // A citation that a line break puts at the start of a line does not stand in for the fact, in a paragraph or a quoted block.
  assert.deepEqual(f('5. Boundary card. Owner of the rule: s. 7. Expected impact: none; see\nProof. Proof: Uncertainty: none.\n'), ['"Proof" of the boundary card is empty']);
  assert.deepEqual(f('5. Boundary card. Owner of the rule: s. 7. Expected impact: none. Proof: a test. Uncertainty: none; see\nProof.\n'), []);
  assert.deepEqual(f('5. Boundary card.\n> Owner of the rule: s. 7.\n> Expected impact: none.\n> Proof: a test.\n> Uncertainty: none; see\nProof.\n'), []);
  // A sub-item with the name of a report heading belongs to its fact.
  assert.deepEqual(f(`### 5. Boundary card\n${facts({ Proof: '\n  - Tests: 12 of 12.' })}${report}`), []);
  assert.deepEqual(f(`### 5. Boundary card\n${facts({ Uncertainty: '\n  - Tests: none on a phone.' })}${report}`), []);
  // The card also ends at the next answer, at a bold lead and at a heading of its level, but not at a deeper heading.
  const open = `5. Boundary card.\n${facts({ Uncertainty: '' })}`;
  for (const next of ['6. Truth table. Two rows.\n', '**Notes.** Some text.\n', '## Notes\nSome text.\n']) assert.deepEqual(f(open + next), ['"Uncertainty" of the boundary card is empty'], next);
  assert.deepEqual(f(`### 5. Boundary card\n#### Notes\nSome text.\n${facts({})}`), []);
});

test('NF-OPS7: in the unfilled pull request template all four facts of the boundary card are empty', () => {
  const r = reportFindings({ body: readFileSync(join(ROOT, '.github/pull_request_template.md'), 'utf8'), draft: true });
  for (const k of Object.keys(FACTS)) assert.ok(r.includes(`"${k}" of the boundary card is empty`), `${k}: ${r.join(' | ')}`);
});
