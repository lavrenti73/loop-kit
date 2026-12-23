// Says whether a module is the script that Node was started with, for the scripts that are also imported by tests.
//
//   if (isMain(import.meta.url)) ...
//
// It compares real paths: a space in the path is written %20 in import.meta.url, and a link has another name than its
// target. A script that compares the texts does nothing in both cases and exits 0, which reads as a pass.
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** True when the module at url is the script `started`. A first argument that is no file, such as the pattern of
 *  `node --test --experimental-test-isolation=none "checks/*.test.mjs"`, means that no script was started. */
export function isMain(url, started = process.argv[1]) {
  if (!started) return false;
  try { return realpathSync(started) === realpathSync(fileURLToPath(url)); } catch { return false; }
}
