// Stands at checks/prelive-guard.mjs in a project whose build settings still name that path. The guard itself is at
// packages/cloudflare/checks/prelive-guard.mjs. Remove this file once the settings name the new path
// (docs/operations/update-from-kit.md, section 3a).
// It starts the guard as a program of its own: the guard does nothing when another file imports it, and a guard that
// does nothing reads as a pass. It exports nothing, so a file that still imports the old path fails.
//
// The Preview command of a kit before 2026-12-23 copies this file from main to /tmp and runs it there. The guard then
// comes from main as well (FETCH_HEAD, which that command has just fetched), never from the checkout of the branch.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PATH = 'packages/cloudflare/checks/prelive-guard.mjs';
// The guard of the checkout counts only when this file itself runs from checks/ of the checkout. The path in the checkout
// is not resolved: a branch could make its checks/prelive-guard.mjs a link to the copy in /tmp and so pass as "in place".
const inPlace = fileURLToPath(import.meta.url) === join(realpathSync(process.cwd()), 'checks/prelive-guard.mjs');
let guard = join(process.cwd(), PATH), copy = null;
if (!inPlace) {
  copy = mkdtempSync(join(tmpdir(), 'guard-'));
  guard = join(copy, 'prelive-guard.mjs');
  writeFileSync(guard, execFileSync('/usr/bin/git', ['-c', 'safe.bareRepository=explicit', 'show', `FETCH_HEAD:${PATH}`]));
}
const r = spawnSync(process.execPath, [guard, ...process.argv.slice(2)], { stdio: 'inherit' });
if (copy) rmSync(copy, { recursive: true, force: true });
process.exit(r.status ?? 1);
