// The steps of the rehearsal (packages/cloudflare/recovery.md, section 7): going back to a version and restoring data, on a
// Worker and a database made for it and filled with invented rows. This file reaches no network. It gives the call of each
// step, checks the answer, and measures the time between the answers. The command is scripts/rehearsal.mjs of this package.

/** Seconds between the last good row and the damage: Time Travel is asked for the moment in the middle. */
export const GAP = 60;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** The invented data: three groups, 24 rows, and two entries made after the damage. */
export const GROUPS = [{ id: 1, name: 'Invented group A' }, { id: 2, name: 'Invented group B' }, { id: 3, name: "Łódź, group 'C'" }];
export const ROWS = Array.from({ length: 24 }, (_, i) => ({ id: i + 1, group_id: (i % 3) + 1, note: `invented note ${i + 1}`, amount: (i + 1) * 7 }));
const LATER = [{ id: 101, group_id: 1, note: 'entered after the damage', amount: 5 }, { id: 102, group_id: 2, note: 'entered after the damage', amount: 6 }];
const GOOD = { groups: GROUPS, rows: ROWS };
/** The damage: group 3 with its rows, and row 1. */
const kept = (r) => r.group_id !== 3 && r.id !== 1;
const DAMAGED = { groups: GROUPS.filter((g) => g.id !== 3), rows: [...ROWS.filter(kept), ...LATER] };
const REPAIRED = { groups: GROUPS, rows: [...ROWS, ...LATER] };

/** What differs between the data expected and the data read, one line for each row. Order does not matter. */
export function compare(expected, actual) {
  const out = [];
  for (const [table, want] of Object.entries(expected)) {
    const got = actual?.[table];
    if (!Array.isArray(got)) { out.push(`${table}: the answer holds no list`); continue; }
    if (new Set(got.map((r) => r?.id)).size !== got.length) out.push(`${table}: an id comes twice`);
    const byId = new Map(got.map((r) => [r?.id, r]));
    for (const w of want) {
      const g = byId.get(w.id);
      if (!g) out.push(`${table} ${w.id} is missing`);
      else if (Object.keys(w).some((k) => g[k] !== w[k]) || Object.keys(g).length !== Object.keys(w).length) out.push(`${table} ${w.id} differs: ${JSON.stringify(g)}`);
      byId.delete(w.id);
    }
    for (const id of byId.keys()) out.push(`${table} ${id} should not be there`);
  }
  return out;
}

const insert = (table, r) => ({ sql: `INSERT INTO ${table} (${Object.keys(r).join(', ')}) VALUES (${Object.keys(r).map(() => '?').join(', ')})`, params: Object.values(r).map(String) });
const inserts = (d) => [...d.groups.map((g) => insert('rehearsal_groups', g)), ...d.rows.map((r) => insert('rehearsal_rows', r))];
const READ = [{ sql: 'SELECT id, name FROM rehearsal_groups ORDER BY id' }, { sql: 'SELECT id, group_id, note, amount FROM rehearsal_rows ORDER BY id' }];

// The calls, as code for the tool `execute` of the Cloudflare connector. J writes a value as code.
const J = (v) => JSON.stringify(v);
const code = (...lines) => ['async () => {', '  const a = `/accounts/${accountId}`;', '  const call = async (method, path, body, query) => (await cloudflare.request({ method, path: a + path, body, query })).result;', ...lines.map((l) => '  ' + l), '}'].join('\n');
const db = (s) => `/d1/database/${s.data.db}`;
const worker = (s) => `/workers/scripts/${s.name}`;
const batch = (s, list) => `await call('POST', ${J(db(s) + '/query')}, ${J({ batch: list })});`;
const read = (s) => [`const r = await call('POST', ${J(db(s) + '/query')}, ${J({ batch: READ })});`, 'return { groups: r[0].results, rows: r[1].results };'];
const deployments = (s) => `return { deployments: (await call('GET', ${J(worker(s) + '/deployments')})).deployments.map((d) => ({ created_on: d.created_on, versions: d.versions })) };`;
const listed = (s) => [
  `const w = (await call('GET', '/workers/scripts')).filter((x) => x.id === ${J(s.name)}).map((x) => x.id);`,
  `const d = (await call('GET', '/d1/database', undefined, { name: ${J(s.name)}, per_page: 100 })).filter((x) => x.name === ${J(s.name)}).map((x) => x.uuid);`,
  'return { workers: w, databases: d };'];
const upload = (s, text) => [
  'form = new FormData();',
  `form.append('metadata', new Blob([${J(J({ main_module: 'w.js', compatibility_date: '2026-12-01' }))}], { type: 'application/json' }));`,
  `form.append('w.js', new Blob([${J(`export default { fetch() { return new Response(${J(text)}); } };`)}], { type: 'application/javascript+module' }), 'w.js');`,
  `await call('PUT', ${J(worker(s))}, form);`];

const nothingLeft = (a) => (Array.isArray(a.workers) && Array.isArray(a.databases) ? [...a.workers.map((w) => `the Worker ${w} exists`), ...a.databases.map((d) => `the database ${d} exists`)] : ['the answer holds no two lists']);
/** The one version of a deployment that takes all requests, or null. */
const only = (d) => (d?.versions?.length === 1 && d.versions[0].percentage === 100 ? d.versions[0].version_id : null);
const newestFirst = (a) => [...(a.deployments ?? [])].sort((x, y) => Date.parse(y.created_on) - Date.parse(x.created_on));
const bookmark = (v) => (typeof v === 'string' && v ? [] : ['the answer names no bookmark']);

/** The steps in order. call(state): the code to run. check(answer, state): what is wrong; it may keep facts in state.data. */
export const STEPS = [
  { id: 'free', title: 'Nothing of this name exists yet', call: (s) => code(...listed(s)), check: nothingLeft },
  { id: 'database', title: 'Make the rehearsal database',
    call: (s) => code(`const d = await call('POST', '/d1/database', ${J({ name: s.name, ...(s.jurisdiction && { jurisdiction: s.jurisdiction }) })});`, 'return { uuid: d.uuid, name: d.name };'),
    check: (a, s) => {
      if (!UUID.test(a.uuid ?? '') || a.name !== s.name) return [`the answer names no new database ${s.name}`];
      if (s.taken.includes(a.uuid)) return ['this database belongs to live or prelive: stop here'];
      s.data.db = a.uuid; return [];
    } },
  { id: 'faulty', title: 'Release a good version, then a faulty one',
    call: (s) => code('let form;', ...upload(s, 'good'), ...upload(s, 'faulty'), deployments(s)),
    check: (a, s) => {
      const [bad, good] = newestFirst(a).map(only);
      if (!bad || !good || bad === good) return ['the answer does not show two releases, each with one version for all requests'];
      Object.assign(s.data, { bad, good }); return [];
    } },
  { id: 'versions', title: 'Find the last good version', call: (s) => code(`return { versions: (await call('GET', ${J(worker(s) + '/versions')}, undefined, { deployable: true })).items.map((v) => v.id) };`),
    check: (a, s) => (a.versions?.includes(s.data.good) ? [] : [`the good version ${s.data.good} is not among those that can go live`]) },
  { id: 'back', title: 'Go back to it', call: (s) => code(`const d = await call('POST', ${J(worker(s) + '/deployments')}, ${J({ strategy: 'percentage', versions: [{ version_id: s.data.good, percentage: 100 }] })});`, 'return { id: d.id };'),
    check: (a) => (a.id ? [] : ['the answer names no deployment']) },
  { id: 'back-read', title: 'Read back which version is live', call: (s) => code(deployments(s)),
    check: (a, s) => { const live = only(newestFirst(a)[0]); return live === s.data.good ? [] : [`live is ${live}, not the good version ${s.data.good}`]; } },
  { id: 'rows', title: 'Fill the database with invented rows',
    call: (s) => code(batch(s, [{ sql: 'CREATE TABLE rehearsal_groups (id INTEGER PRIMARY KEY, name TEXT NOT NULL)' }, { sql: 'CREATE TABLE rehearsal_rows (id INTEGER PRIMARY KEY, group_id INTEGER NOT NULL REFERENCES rehearsal_groups(id), note TEXT NOT NULL, amount INTEGER NOT NULL)' }, ...inserts(GOOD)]), ...read(s)),
    check: (a, s, now) => { const e = compare(GOOD, a); if (!e.length) s.data.moment = new Date(now + GAP / 2 * 1000).toISOString(); return e; } },
  { id: 'damage', title: 'Do the damage, and enter two new rows after it', wait: GAP,
    call: (s) => code(batch(s, [{ sql: 'DELETE FROM rehearsal_rows WHERE group_id = 3 OR id = 1' }, { sql: 'DELETE FROM rehearsal_groups WHERE id = 3' }, ...inserts({ groups: [], rows: LATER })]), ...read(s)),
    check: (a) => compare(DAMAGED, a) },
  { id: 'now', title: 'Write down the present position', call: (s) => code(`return { bookmark: (await call('GET', ${J(db(s) + '/time_travel/bookmark')})).bookmark };`),
    check: (a, s) => { s.data.now = a.bookmark; return bookmark(a.bookmark); } },
  { id: 'restore', title: 'Restore everything to the moment before the damage',
    call: (s) => code(`const r = await call('POST', ${J(db(s) + '/time_travel/restore')}, undefined, ${J({ timestamp: s.data.moment })});`, 'return { bookmark: r.bookmark, previous_bookmark: r.previous_bookmark };'),
    check: (a) => bookmark(a.previous_bookmark) },
  { id: 'restore-read', title: 'Compare every row with its old state', call: (s) => code(...read(s)),
    check: (a, s) => {
      const e = compare(GOOD, a);
      if (e.length) return [...e, `the moment came from this machine's clock (${s.data.moment}): compare it with the platform's`];
      s.data.old = { groups: a.groups, rows: a.rows }; return e;
    } },
  { id: 'undo', title: 'Undo the restore: back to the present position',
    call: (s) => code(`const r = await call('POST', ${J(db(s) + '/time_travel/restore')}, undefined, ${J({ bookmark: s.data.now })});`, 'return { bookmark: r.bookmark, previous_bookmark: r.previous_bookmark };'),
    check: (a) => bookmark(a.previous_bookmark) },
  { id: 'undo-read', title: 'Compare: the damage and the new rows are there again', call: (s) => code(...read(s)),
    check: (a, s) => {
      const e = compare(DAMAGED, a);
      if (!e.length) { const has = (list, x) => list.some((y) => y.id === x.id); s.data.missing = { groups: s.data.old.groups.filter((g) => !has(a.groups, g)), rows: s.data.old.rows.filter((r) => !has(a.rows, r)) }; }
      return e;
    } },
  { id: 'missing', title: 'Put back only what is missing', call: (s) => code(batch(s, inserts(s.data.missing)), ...read(s)), check: (a) => compare(REPAIRED, a) },
  { id: 'clean', title: 'Delete the rehearsal Worker and database',
    call: (s) => code(`if ((await call('GET', '/workers/scripts')).some((x) => x.id === ${J(s.name)})) await cloudflare.request({ method: 'DELETE', path: a + ${J(worker(s))} });`,
      ...(s.data.db && !s.taken.includes(s.data.db) ? [`if ((await call('GET', '/d1/database', undefined, { name: ${J(s.name)}, per_page: 100 })).some((x) => x.uuid === ${J(s.data.db)})) await cloudflare.request({ method: 'DELETE', path: a + ${J(db(s))} });`] : []), ...listed(s)),
    check: nothingLeft },
];

/** The three measured times: from the end of one step to the end of another. */
export const TIMES = [
  ['Going back to the previous version, read back', 'faulty', 'back-read'],
  ['Restoring everything, each row compared', 'damage', 'restore-read'],
  ['Restoring only what was missing, each row compared', 'damage', 'missing'],
];

/** A new rehearsal. cfg is wrangler.jsonc, allow is prelive/allow-list.json. */
export function start(cfg, allow, now) {
  const name = `${cfg.name}-rehearsal`;
  if (!/^[a-z0-9][a-z0-9-]{0,62}$/.test(name)) throw new Error(`${JSON.stringify(name)} is no name for a Worker. Fill the template first (npm run init), or shorten the app's name.`);
  const dbs = [...(cfg.d1_databases ?? []), ...(allow.previews?.d1_databases ?? [])].flatMap((d) => [d.database_name, d.database_id]);
  if (dbs.includes(name)) throw new Error(`live or prelive already has a database ${name}`);
  return { name, taken: dbs, jurisdiction: allow.requireJurisdiction ?? null, started: now, step: 0, done: {}, tries: {}, wrong: [], stopped: null, data: {} };
}

/** The step that waits for an answer, or null at the end. */
export const current = (s) => STEPS[s.step] ?? null;
/** Seconds until the current step may run. */
export const waitFor = (s, now) => { const st = current(s); return st?.wait ? Math.max(0, Math.ceil(st.wait - (now - s.done[STEPS[s.step - 1].id]) / 1000)) : 0; };

/** Takes the answer of the current step. Returns what is wrong; an empty list moves on to the next step. */
export function answer(s, a, now) {
  const st = current(s);
  if (!st) return ['the rehearsal is over'];
  if (waitFor(s, now)) return [`too early: this step may run in ${waitFor(s, now)} seconds`];
  s.tries[st.id] = (s.tries[st.id] ?? 0) + 1;
  const errors = a && typeof a === 'object' && !Array.isArray(a) ? st.check(a, s, now) : ['the answer is no JSON object'];
  if (errors.length) s.wrong.push({ step: st.id, at: now, errors });
  else { s.done[st.id] = now; s.step++; }
  return errors;
}

/** Ends a rehearsal that cannot go on. What it made is still deleted. Before the first step has passed, a Worker or database
 *  of this name is somebody else's, so nothing is deleted then. */
export function stop(s, reason) {
  if (!current(s) || s.stopped) return false;
  s.stopped = { step: current(s).id, reason };
  s.step = s.done.free ? STEPS.length - 1 : STEPS.length;
  return true;
}

const length = (ms) => { const t = Math.round(ms / 1000); return t < 60 ? `${t} s` : `${Math.floor(t / 60)} min ${t % 60} s`; };
export const passed = (s) => !current(s) && !s.stopped;

/** The report, for the record of the cloud changes. */
export function report(s) {
  const verdict = passed(s) ? (s.wrong.length ? `Passed, after ${s.wrong.length} wrong answer(s).` : 'Passed.') : s.stopped ? `NOT passed. Stopped at "${STEPS.find((x) => x.id === s.stopped.step).title}": ${s.stopped.reason}` : `Not finished. Next step: ${current(s).title}.`;
  let last = s.started;
  const rows = STEPS.map((st) => {
    const at = s.done[st.id];
    if (!at) return `| ${st.title} | - | - | ${s.tries[st.id] ?? 0} |`;
    const line = `| ${st.title} | ${new Date(at).toISOString()} | ${length(at - last)} | ${s.tries[st.id]} |`;
    last = at; return line;
  });
  return [`# Rehearsal of going back and restoring, ${new Date(s.started).toISOString().slice(0, 10)}`, '', `**${verdict}**`, '',
    `Worker and database: \`${s.name}\`, made for this rehearsal. Invented data only: ${GROUPS.length} groups, ${ROWS.length} rows.`, '',
    '| Measured | Time |', '|---|---|',
    ...TIMES.map(([what, from, to]) => `| ${what} | ${s.done[from] && s.done[to] ? length(s.done[to] - s.done[from]) : 'not reached'} |`), '',
    'Each time runs from one answer to another. It holds the work of the thread between the calls. It does not hold the time to notice a fault, to ask the owner or to look for the damage, and it says nothing about a large database.', '',
    '| Step | Ended | Took | Answers |', '|---|---|---|---|', ...rows,
    ...(s.wrong.length ? ['', '## Wrong answers', '', ...s.wrong.map((w) => `- ${new Date(w.at).toISOString()}, ${STEPS.find((x) => x.id === w.step).title}: ${w.errors.join('; ')}`)] : []),
    ...(passed(s) ? ['', `Line for packages/cloudflare/recovery.md: \`Last tried: ${new Date(last).toISOString().slice(0, 10)}, on a rehearsal copy with invented data\``] : []), ''].join('\n');
}
