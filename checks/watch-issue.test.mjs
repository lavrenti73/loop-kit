// NF-OPS4 and NF-OPS5: the issue text of the daily watch and the nightly check (docs/operations/run-process.md section 4a).
// The network part (REST calls) runs only in GitHub Actions; these tests cover what it writes and which issue it picks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { auditBody, auditState, checkBody, findOpen, run, LABELS } from '../scripts/watch-issue.mjs';

const AUDIT = {
  metadata: { vulnerabilities: { info: 0, low: 0, moderate: 1, high: 1, critical: 0, total: 2 } },
  vulnerabilities: {
    esbuild: { name: 'esbuild', severity: 'moderate', isDirect: false, via: [{ title: 'dev server | reads files', url: 'https://github.com/advisories/GHSA-x' }], fixAvailable: true },
    vite: { name: 'vite', severity: 'high', isDirect: true, via: ['esbuild'], fixAvailable: false },
  },
};

test('NF-OPS4 the audit issue lists each package, its npm severity, the advisory link and the prod-only result', () => {
  const b = auditBody(AUDIT, '0', 'https://run/1', 'abc1234');
  assert.match(b, /at abc1234 reports 2 vulnerable package\(s\): 1 moderate, 1 high\./);
  assert.match(b, /\| esbuild \| moderate \| transitive \| dev server \/ reads files \(https:\/\/github\.com\/advisories\/GHSA-x\) \| yes \|/);
  assert.match(b, /\| vite \| high \| direct \| through esbuild \| no \|/);
  assert.match(b, /Without dev packages: none/);
  assert.match(b, /Run: https:\/\/run\/1/);
  assert.match(auditBody(AUDIT, '1', '', ''), /Without dev packages: some remain/);
});

test('NF-OPS5 the nightly issue holds the last 80 lines of the output, or says the run failed before the check', () => {
  const out = Array.from({ length: 200 }, (_, i) => `line ${i}`).join('\n');
  const b = checkBody(out, 'https://run/2', 'def5678');
  assert.match(b, /failed on `main` at def5678/);
  assert.ok(b.includes('line 199') && b.includes('line 120') && !b.includes('line 119\n'));
  assert.match(checkBody(null, '', ''), /failed before `npm run check`/);
});

test('NF-OPS4 NF-OPS5 one issue per report: an open issue with the same title is reused; labels mark it unproven', () => {
  const issues = [
    { number: 1, title: 'Daily watch: npm advisories', state: 'closed' },
    { number: 2, title: 'Daily watch: npm advisories', state: 'open', pull_request: {} },
    { number: 3, title: 'Daily watch: npm advisories', state: 'open' },
    { number: 4, title: 'Nightly check of main failed', state: 'open' },
  ];
  assert.equal(findOpen(issues, 'Daily watch: npm advisories').number, 3);
  assert.equal(findOpen(issues, 'Nightly check of main failed').number, 4);
  assert.equal(findOpen(issues.slice(0, 2), 'Daily watch: npm advisories'), null);
  assert.deepEqual(LABELS, ['finding', 'activity: run', 'unproven']);
});

test('NF-OPS4 an audit that could not run opens no advisory issue and fails as "audit did not run"', () => {
  const failed = { message: 'request to https://registry.npmjs.org/-/npm/v1/security/advisories/bulk failed', error: { code: 'ECONNREFUSED' } };
  assert.equal(auditState(failed), 'error');
  assert.equal(auditState({ metadata: {} }), 'error');
  assert.equal(auditState({ metadata: { vulnerabilities: { low: 0, total: 0 } }, vulnerabilities: {} }), 'clean');
  assert.equal(auditState(AUDIT), 'advisories');
});

test('NF-OPS4 the audit issue body stays under the 60,000 character cap', () => {
  const many = { metadata: AUDIT.metadata, vulnerabilities: {} };
  for (let i = 0; i < 2000; i++) many.vulnerabilities[`p${i}`] = { name: `p${i}`, severity: 'low', via: [{ title: 'x'.repeat(60), url: 'https://e.invalid/' + i }] };
  assert.ok(auditBody(many, '0', 'r', 's').length <= 60000);
});

/** A fake GitHub API: records calls, answers the issue list. */
function fakeApi(openIssues) {
  const calls = [];
  const fetch = async (url, init = {}) => {
    calls.push({ url, method: init.method || 'GET', body: init.body ? JSON.parse(init.body) : null });
    const json = init.method === 'POST' ? { number: 99 } : openIssues;
    return { ok: true, status: 200, json: async () => json, text: async () => '' };
  };
  return { calls, fetch };
}
const ENV = { GH_TOKEN: 't', GITHUB_REPOSITORY: 'o/r', RUN_URL: 'https://run/3', GITHUB_SHA: 'abcdef123' };
const files = (m) => (name) => (name in m ? m[name] : null);

test('NF-OPS4 NF-OPS5 run: an open issue with the title gets a comment; otherwise a new issue with the three labels', async () => {
  const title = 'Nightly check of main failed';
  const a = fakeApi([{ number: 7, title, state: 'open' }]);
  assert.equal(await run(title, 'check', { fetch: a.fetch, env: ENV, read: files({ 'check.txt': 'boom' }) }), 1);
  assert.equal(a.calls.at(-1).method, 'POST');
  assert.match(a.calls.at(-1).url, /\/repos\/o\/r\/issues\/7\/comments$/);
  assert.match(a.calls.at(-1).body.body, /boom/);
  const b = fakeApi([]);
  assert.equal(await run(title, 'check', { fetch: b.fetch, env: ENV, read: files({}) }), 1);
  assert.match(b.calls.at(-1).url, /\/repos\/o\/r\/issues$/);
  assert.deepEqual(b.calls.at(-1).body.labels, ['finding', 'activity: run', 'unproven']);
  assert.equal(b.calls.at(-1).body.title, title);
});

test('NF-OPS4 run: no advisories means no API call and exit 0; a failed audit means no API call and exit 3', async () => {
  const clean = JSON.stringify({ metadata: { vulnerabilities: { total: 0 } }, vulnerabilities: {} });
  const a = fakeApi([]);
  assert.equal(await run('Daily watch: npm advisories', 'audit', { fetch: a.fetch, env: ENV, read: files({ 'all.json': clean, 'prod.json': clean }) }), 0);
  assert.equal(a.calls.length, 0);
  const b = fakeApi([]);
  assert.equal(await run('Daily watch: npm advisories', 'audit', { fetch: b.fetch, env: ENV, read: files({ 'all.json': '{"error":{"code":"E"}}', 'prod.json': clean }) }), 3);
  assert.equal(b.calls.length, 0);
  const c = fakeApi([]);
  assert.equal(await run('Daily watch: npm advisories', 'audit', { fetch: c.fetch, env: ENV, read: files({ 'all.json': JSON.stringify(AUDIT), 'prod.json': clean }) }), 1);
  assert.match(c.calls.at(-1).body.body, /Without dev packages: none/);
});

test('NF-OPS4 run: a production audit that failed reads "unknown", not "some remain"', async () => {
  const a = fakeApi([]);
  assert.equal(await run('Daily watch: npm advisories', 'audit', { fetch: a.fetch, env: ENV, read: files({ 'all.json': JSON.stringify(AUDIT), 'prod.json': '{"error":{"code":"E"}}' }) }), 1);
  assert.match(a.calls.at(-1).body.body, /Without dev packages: unknown/);
});
