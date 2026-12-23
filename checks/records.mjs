// Records check (rules s. 6, docs/records/README.md; NF-OPS27). An approved page is copied to docs/records/pages/<id>/
// or docs/records/documents/<id>/ with its checksums in SHA256SUMS, and has a row in docs/records/register.md. The check
// reads the bytes: a changed, missing or unlisted file is a finding, and so is a folder without a row, a row whose
// folder is gone while its state is not "Archived", or an id that stands twice. It cannot see an approval that nobody
// wrote down, nor a record that was changed together with its checksums. The weekly step R-REC looks for both.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

export const KINDS = ['pages', 'documents'];
const SUMS = 'SHA256SUMS';
const posix = (p) => p.split(sep).join('/');

/** Rows of the register: {id, folder, state}. The first cell is `id`, or [`id`](pages/id/) when its files are here. */
export function rows(md) {
  const out = [];
  for (const line of md.split('\n')) {
    const cells = line.split('|').map((c) => c.trim());
    const m = (cells[1] || '').match(/^\[?`(\d{4}-\d{2}-\d{2}-[a-z0-9-]+)`(?:\]\(([^)]+)\))?$/);
    if (m) out.push({ id: m[1], folder: m[2]?.replace(/\/$/, '') || null, state: cells.at(-2) || '' });
  }
  return out;
}

/** Findings of one records folder, as sentences. */
export function findings(dir) {
  const out = [], register = rows(readFileSync(join(dir, 'register.md'), 'utf8')), folders = [];
  for (const kind of KINDS) {
    if (!existsSync(join(dir, kind))) continue;
    for (const e of readdirSync(join(dir, kind), { withFileTypes: true })) {
      if (e.isDirectory()) folders.push(`${kind}/${e.name}`);
      else out.push(`${kind}/${e.name}: a file outside a record's folder`);
    }
  }
  for (const e of readdirSync(dir, { withFileTypes: true })) if (e.isDirectory() && !KINDS.includes(e.name)) out.push(`${e.name}: records lie in ${KINDS.join(' or ')} only`);
  for (const f of folders) {
    if (!register.some((r) => r.folder === f)) out.push(`${f}: no row in register.md`);
    if (!existsSync(join(dir, f, SUMS))) { out.push(`${f}: no ${SUMS}`); continue; }
    const listed = new Map();
    for (const l of readFileSync(join(dir, f, SUMS), 'utf8').split('\n').filter(Boolean)) {
      const m = l.match(/^([0-9a-f]{64}) [ *](?:\.\/)?(.+)$/);
      if (m) listed.set(m[2], m[1]); else out.push(`${f}/${SUMS}: a line that is no checksum: ${l.slice(0, 60)}`);
    }
    const found = readdirSync(join(dir, f), { recursive: true, withFileTypes: true }).filter((e) => !e.isDirectory())
      .map((e) => posix(relative(join(dir, f), join(e.parentPath, e.name)))).filter((n) => n !== SUMS);
    if (!found.length) out.push(`${f}: no stored file`);
    for (const n of found) {
      if (!listed.has(n)) out.push(`${f}/${n}: not in ${SUMS}`);
      else if (createHash('sha256').update(readFileSync(join(dir, f, n))).digest('hex') !== listed.get(n)) out.push(`${f}/${n}: changed after it was stored`);
    }
    for (const n of listed.keys()) if (!found.includes(n)) out.push(`${f}/${n}: missing`);
  }
  const seen = new Set();
  for (const r of register) {
    if (seen.has(r.id)) out.push(`register.md: ${r.id} stands twice`);
    seen.add(r.id);
    if (r.folder && r.folder.split('/').at(-1) !== r.id) out.push(`register.md: ${r.id} links the folder of another record, ${r.folder}`);
    if (r.folder && !folders.includes(r.folder) && !/^Archived\b/.test(r.state)) out.push(`register.md: ${r.id} names ${r.folder}, which is not here`);
  }
  return out;
}
