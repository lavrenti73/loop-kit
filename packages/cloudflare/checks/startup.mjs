// The start-up check (rules s. 9; NF-OPS19): bundles the Worker with wrangler and starts it in workerd, the runtime of
// Cloudflare Workers, on this machine. Node accepts code that workerd refuses, such as a random number or a request at
// the top level of a module. The unit tests run in Node, so they pass on such code, and the deploy then fails.
//
// It signs in nowhere and reaches no Cloudflare account: databases and buckets are local and empty. Workers AI and
// bindings marked "remote" exist only on Cloudflare, so they are left out here; the Preview is their first real run (A17).
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fill, values } from '../../../scripts/init.mjs';
import { parseJsonc } from './prelive-guard.mjs';
import { ROOT, CONFIG } from '../../../checks/config.mjs';

// Set before wrangler loads: no usage report, and no request for a sample of Request.cf.
process.env.WRANGLER_SEND_METRICS = 'false';
process.env.CLOUDFLARE_CF_FETCH_ENABLED = 'false';
const { createTestHarness } = await import('wrangler');

/** wrangler.jsonc as an object that wrangler accepts. A raw template still holds placeholders, which wrangler refuses:
 *  known ones get their value, the others a stand-in. The previews block is left out, because only Cloudflare reads it. */
export function startConfig(text, { root = ROOT, config = CONFIG } = {}) {
  const filled = parseJsonc(fill(text, values(config)).out.replace(/\{\{\w+\}\}/g, 'stand-in'));
  const cfg = JSON.parse(JSON.stringify(filled, (k, v) => (k === 'remote' ? undefined : v)));
  for (const k of ['previews', 'ai', '$schema']) delete cfg[k];
  cfg.main = resolve(root, cfg.main);
  // The page is built by another command. Its files do not decide whether the Worker starts.
  if (cfg.assets?.directory) {
    cfg.assets.directory = resolve(root, cfg.assets.directory);
    if (!existsSync(cfg.assets.directory)) delete cfg.assets;
  }
  return cfg;
}

/** The error of a Worker that started without a fetch handler: a plain object, or a class. The words are wrangler's, so a
 *  test holds them: with a new wording this check would pass such a Worker in silence. */
export const NO_FETCH = /does not (?:export|define) a fetch\b/;

/** Starts the Worker of a configuration and sends one GET. Throws when the Worker does not start. Returns { status, body },
 *  or { error } when it started and its handler threw: the local database has no tables, so a route that reads one throws
 *  here and works once its migrations are applied. That is for the tests of the route, not for this check. */
export async function start(cfg, path = '/') {
  // The folder of a wrangler configuration also receives its local state, so it is a new one outside the repository.
  const dir = mkdtempSync(join(tmpdir(), 'startup-')), file = join(dir, 'wrangler.json');
  let server;
  try {
    writeFileSync(file, JSON.stringify(cfg));
    server = createTestHarness({ root: dir, workers: [{ configPath: file }] });
    await server.listen();
    try {
      const res = await server.fetch(path);
      return { status: res.status, body: await res.text() };
    } catch (e) { return { error: String(e?.message || e) }; }
  } finally {
    await server?.close().catch(() => {});
    rmSync(dir, { recursive: true, force: true });
  }
}

/** The configuration of this repository's Worker. */
export const workerConfig = () => startConfig(readFileSync(join(ROOT, 'wrangler.jsonc'), 'utf8'));
