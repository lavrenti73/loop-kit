// Reads loop.config.json at the repository root: the app's names, used by the checks, scripts and generated documents.
// Plain data only; no secret belongs in that file.
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('../', import.meta.url));
const path = fileURLToPath(new URL('../loop.config.json', import.meta.url));

/** The configuration, or the defaults when the file is missing (a fresh copy before `npm run init`). */
export const CONFIG = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : { app: { name: 'My App', slug: 'myapp' } };
export const APP = CONFIG.app?.name || 'My App';
