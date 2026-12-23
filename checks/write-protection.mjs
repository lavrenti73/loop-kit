// Write protection per operation (rules s. 9 and 13; NF-OPS21). An option, off until options.writeProtection is true in
// loop.config.json; meant for an app with more than one role. A limit that exists only in the page protects nothing,
// because anyone signed in can call the route without the page. So the tests made here call the Worker directly.
//
// The app supplies two files when it turns the option on:
//   src/write-routes.js        WRITE_ROUTES: one entry per route that writes,
//                              { method, path, permission, fields: [names], example: { a valid body } }
//                              The Worker reads the same list to route and to refuse, so list and code cannot differ.
//   checks/write-harness.mjs   call({ method, path, body, permissions }) -> { status, wrote }. It runs the Worker's fetch
//                              handler for a signed-in person with these permissions, on a stub or local database.
//                              wrote is true when any write statement reached the database.
//
// Limit: undeclared() reads text, line by line. It sees a comparison with a write method, a list of methods that is
// searched, app.on('POST', ...), and a call such as app.post(...) on an object named app or router.
// It does not see a write behind a GET, a branch "not GET" (that is also how a route refuses a write), a router with
// another name whose path is not on the same line, or whose method is an argument (api.on('POST', ...)), a list searched
// in another way (['POST'].some(...)), a method name built from a variable, or put and delete on a router that is named
// like a store (next lines). Those are for Review (A6).
// A line that only calls out, such as ['GET', 'POST'].includes(init.method), is reported too: write it another way.
// put and delete are also what a bucket, a cache and a key-value store offer. They are left out on env.<name>, on caches
// and on an object whose name ends in cache, bucket, storage or kv. On an object with another name, a key that starts
// with "/" reads as a path and is reported: name the object after what it is.

export const WRITES = ['POST', 'PUT', 'PATCH', 'DELETE'];
export const ROUTES_FILE = 'src/write-routes.js';
export const HARNESS_FILE = 'checks/write-harness.mjs';

const isText = (v) => typeof v === 'string' && v.trim() !== '';
const key = (r) => `${r.method} ${r.path}`;

/** Findings of the list itself, as sentences. */
export function declarationFindings(routes) {
  if (!Array.isArray(routes)) return [`${ROUTES_FILE} exports no list WRITE_ROUTES`];
  const out = [], seen = new Set();
  routes.forEach((r, i) => {
    const at = isText(r?.method) && isText(r?.path) ? key(r) : `entry ${i + 1}`;
    if (!WRITES.includes(r?.method)) out.push(`${at}: method is not one of ${WRITES.join(', ')}`);
    if (!isText(r?.path) || !r.path.startsWith('/')) out.push(`${at}: path does not start with "/"`);
    if (!isText(r?.permission)) out.push(`${at}: no permission is declared`);
    if (!Array.isArray(r?.fields) || !r.fields.every(isText)) out.push(`${at}: fields is not a list of names (use [] for a route without a body)`);
    else {
      const extra = Object.keys(r.example || {}).filter((f) => !r.fields.includes(f));
      if (extra.length) out.push(`${at}: the example holds undeclared fields: ${extra.join(', ')}`);
    }
    if (!r?.example || typeof r.example !== 'object' || Array.isArray(r.example)) out.push(`${at}: no example body`);
    if (seen.has(at)) out.push(`${at}: declared twice`);
    seen.add(at);
  });
  return out;
}

/** Places in the source that handle a write method outside the list. src: { path: text }. */
export function undeclared(src) {
  const m = WRITES.join('|'), q = '[\'"`]';
  // The text before ".put(" or ".delete(" when the object is a store, not a router.
  const store = /(?:\benv(?:\??\.[\w$]+|\[[^\]]*\])|\bcaches\.default|\bcaches\.open\([^()]*\)\)?|(?:cache|bucket|storage|kv))\??$/i;
  const direct = new RegExp(`\\.(${m.toLowerCase()}|all)\\(\\s*${q}/[^'"\`]*${q}\\s*,`, 'g');   // app.post('/x', f), app.all('/x', f)
  const routes = (l) => [...l.matchAll(direct)].some((x) => !(['put', 'delete'].includes(x[1]) && store.test(l.slice(0, x.index))));
  const forms = [
    new RegExp(`(?:[!=]==?|\\bcase)\\s*${q}(?:${m})${q}`),          // method === 'POST', case 'POST'
    new RegExp(`${q}(?:${m})${q}\\s*[!=]==?`),                      // 'POST' === method
    new RegExp(`\\b(?:app|router)\\.(?:${m.toLowerCase()}|all)\\(`), // router.post(path, f), or the path on the next line
    new RegExp(`\\b(?:app|router)\\.on\\(\\s*\\[?[^\\])]*${q}(?:${m})${q}`),            // app.on('POST', '/x', f), app.on(['PUT', 'POST'], ...)
    new RegExp(`\\[[^\\]]*${q}(?:${m})${q}[^\\]]*\\]\\s*\\.(?:includes|indexOf)\\(`), // ['POST', 'PUT'].includes(method)
  ];
  return Object.entries(src).filter(([p]) => p !== ROUTES_FILE).flatMap(([p, text]) => text.split('\n')
    .flatMap((l, i) => (routes(l) || forms.some((re) => re.test(l)) ? [`${p}:${i + 1}: a write method is handled outside ${ROUTES_FILE}`] : [])));
}

/** The calls that show one route's protection: { name, permissions, body, ok }. ok: the call must succeed and write. */
export function cases(route, routes) {
  const others = [...new Set(routes.map((r) => r.permission))].filter((p) => p !== route.permission);
  const undeclaredField = ['extra', 'extra_field'].find((f) => !route.fields.includes(f)) || `not_${route.fields.join('_')}`;
  return [
    { name: 'its permission and its fields: accepted', permissions: [route.permission], body: route.example, ok: true },
    { name: 'no permission: refused', permissions: [], body: route.example, refuse: [401, 403] },
    ...(others.length ? [{ name: 'every other permission: refused', permissions: others, body: route.example, refuse: [401, 403] }] : []),
    { name: 'one undeclared field: refused', permissions: [route.permission], body: { ...route.example, [undeclaredField]: 'x' }, refuse: [400, 422] },
  ];
}

/** Runs every case of every route through the harness. Returns findings, as sentences. */
export async function probe(routes, call) {
  const out = [];
  for (const r of routes) for (const c of cases(r, routes)) {
    const { status, wrote } = await call({ method: r.method, path: r.path, body: c.body, permissions: c.permissions });
    const at = `${key(r)}, ${c.name}`;
    if (typeof wrote !== 'boolean') out.push(`${at}: the harness does not say whether the call wrote`);
    else if (c.ok) { if (status < 200 || status > 299 || !wrote) out.push(`${at}: got ${status}, ${wrote ? 'wrote' : 'wrote nothing'}`); }
    else if (!c.refuse.includes(status) || wrote) out.push(`${at}: got ${status}, ${wrote ? 'and it wrote' : 'wrote nothing'}; expected ${c.refuse.join(' or ')} and no write`);
  }
  return out;
}
