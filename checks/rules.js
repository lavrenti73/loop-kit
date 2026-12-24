// Tests for checks/rules.yaml. Each "ruleid" line must be reported; each "ok" line must not.
// This file is never deployed or scanned by `npm run sast` (see .semgrepignore).

async function sql(env, id, data) {
  // ok: d1-sql-contains-value
  await env.DB.prepare('SELECT * FROM settings WHERE key = ?').bind(id).first();
  // ruleid: d1-sql-contains-value
  await env.DB.prepare(`SELECT * FROM settings WHERE key = '${id}'`).first();
  // ruleid: d1-sql-contains-value
  await env.DB.prepare('SELECT * FROM settings WHERE key = ' + id).first();
  // ruleid: d1-sql-contains-value
  await env.DB.prepare('SELECT * FROM settings WHERE key = '.concat(id)).first();

  const sets = [], args = [];
  // ok: d1-set-fragment-not-fixed
  sets.push('value = ?'); args.push(data.value);
  // ruleid: d1-set-fragment-not-fixed
  sets.push(`value = '${data.value}'`);
  // ok: d1-sql-contains-value
  await env.DB.prepare(`UPDATE settings SET ${sets.join(', ')} WHERE key = ?`).bind(...args, id).run();
}

// ruleid: secret-in-repository
const key = 'sk-ant-api03-EXAMPLEEXAMPLEEXAMPLEEXAMPLE';
// ruleid: secret-in-repository
const pem = '-----BEGIN RSA PRIVATE KEY-----';
// ruleid: secret-in-repository, claude-key-outside-upstream
const cfg = { ANTHROPIC_API_KEY: 'EXAMPLEEXAMPLE' };
// ok: secret-in-repository
// ruleid: claude-key-outside-upstream
const name = 'ANTHROPIC_API_KEY';

// Paid calls and the key only in src/upstream.js (packages/cloudflare/prelive.md).
async function paid(env, body) {
  // ruleid: paid-call-outside-upstream
  const res = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', body });
  // ruleid: paid-call-outside-upstream
  const m1 = await env.AI.run('model', {});
  // ruleid: paid-call-outside-upstream
  const m2 = await env['AI'].run('model', {});
  // ok: paid-call-outside-upstream
  const other = await env.DB.prepare('SELECT 1').first();
  return [res, m1, m2, other, key, pem, cfg, name];
}
