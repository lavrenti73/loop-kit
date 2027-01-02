# {{APP}}: code review and static analysis

Catalogue of review activities A1 to A17, the finding form, and the rhythm. Rules: [rules.md](../rules.md), sections 8 and 9. Threat model: [risk/threat-model.md](../risk/threat-model.md).

## Working method

- **Review finds and tracks; Build fixes.** Each finding gets a ticket: an issue, or a numbered row in one (rules s. 8, "One ticket per finding"). A Review thread never fixes a finding. It changes only the check set-up: workflow, lint configuration, static rules and their tests.
- **Handover label.** Each open finding carries `fix: code` (Build fixes it by pull request) or `fix: dashboard` (a thread changes a cloud setting through the connector).
- **Two reviews per slice.** (1) When the pull request is ready: A1, with A2, A16 and A17, and A5, A6, A10 for the areas it touches. (2) After the merge and the deploy check: A9 on the merge commit and A1 on the fix commits made after the first review. A finding in (2) opens a new correction slice.
- **Result of a run.** The comment on the pull request, the issues, and one comment on the run log issue (label `activity: run`).

## What shapes the list

Write here, once, the facts that make some activities matter more than others. Examples:

1. Where hostile input enters: what the Worker fetches, model output, cross-site requests from the owner's browser.
2. Spending is an asset. A defect that repeats a paid call costs money without any attacker.
3. Third-party code reaches production only through the build chain: wrangler and its packages, run by Workers Builds.
4. What `npm run check` runs: ESLint, Semgrep with `checks/rules.yaml` and its tests, Node tests in `checks/`.

## How the layers divide the work

| Layer | Finds | Does not find |
|---|---|---|
| Pattern rules (static analysis: Semgrep, ESLint) | Known defect classes at known sinks; the same result on every run | Logic errors; classes nobody wrote a rule for |
| Type analysis (optional) | Wrong property or binding names, unawaited promises | What a value means for security |
| Review by Claude | Logic errors, broken invariants across files, design-rule violations | Repeatability: recall varies between runs; false positives occur |
| Tests (regression testing) | Regressions in the cases that exist | Paths without a test |

Rule: a confirmed finding whose class can recur becomes a rule or a test (A3). The fix of a finding gets two mutation runs (rules s. 9): the fix removed, a test must fail; the fix narrowed to the triggering input, a test must fail. `npm run mutate` runs both. The first shows that the test sees the fix, the second that the tests cover the class of input. Basis: mutation analysis (DeMillo, Lipton and Sayward, 1978); overfitting fixes (Smith et al., 2015).

## Findings

- Every finding states a failure scenario: the input or state, then the wrong result. A concern without one is reported as a question.
- Each finding names the file and line, the mechanism and a fix.
- Each finding is a falsifiable claim. Its ticket opens with three lines (a row of a review issue carries the same three facts):
  - **Claim.** One sentence that a single observation could contradict.
  - **Evidence.** File and line at a named commit SHA, or a reproduction: the command, test or query and its output. Level R (reproduced by running) or F (read in the file, not run).
  - **Refuted if.** The observation that would show the claim false.

### Counter-analysis

Every candidate finding is presumed false until this step fails to refute it. Basis: Popper's test of a claim, which must name an observation that could refute it; IEEE 1012 and IEEE 1028 for the anomaly record. What happens to survivors and refuted candidates: "Tickets" below.

- **Layer 1, the Review thread, before filing.** A separate pass after all candidates are listed. It starts from the claim and the file at the PR head SHA, not from the reasoning that produced the claim. For each candidate:
  1. Does the file at that SHA say what the claim says? Quote the lines.
  2. Can the scenario's input or state reach this code? Who calls it; what guards stand before it?
  3. Does a guard after it, a database constraint or an existing test already prevent the wrong result?
  4. Is the behaviour intended? A decision record or specification that asks for it makes the candidate a question.
  5. Can it be reproduced? The smallest failing test, command or query, locally or on prelive.
  6. Does the "Refuted if" observation occur? If yes, the candidate is refuted.
- **Refuted candidates get their row**, closed at once: the claim in one line and the observation that refuted it. The review comment links the issue. The run log comment gives three counts: candidates, refuted, filed.
- **Layer 2, the Build thread, before fixing.** Build makes the finding fail in running code first: its new test fails on the unfixed code, and the PR report quotes the failing line. If it cannot, Build posts a refutation on the ticket and does not fix.
- **Ruling.** Review rules on a refutation in the next fix round. The finding stands only if Review shows a reproduction. Otherwise: refuted, closed as not planned, label `refuted`; not reproduced by either side, label `unproven`, closed; if it would rate high or critical when true, it becomes a question for {{OWNER}}.
- **Independence.** Build tests Review's claims; Review judges Build's refutations. No thread reviews its own work.

### Severity

- Critical: bypasses Access, exposes a secret, or lets spending run without a bound.
- High: script runs in the page from fetched content; stored data is lost or corrupted; spending passes a configured cap.
- Medium: harm needs a second condition, such as spending close to a ceiling without passing it; a background job stops and stays stopped; data goes to a third party without need.
- Low: a hardening gap with no current path to harm; a rule without a test; maintainability.
- Question: needs {{OWNER}}'s decision.
- A rating of medium or above needs {{OWNER}}'s word. Until then the label shows the severity that Review proposes, and it counts (rules s. 8).

### Tickets

Rule: rules s. 8, "One ticket per finding".

1. **Which ticket.**
   - *Outside reviews:* one issue per finding, with the reviewer's id. Findings about the same fault share one issue, which names each id. An outside review is made by a reviewer outside the loop's threads; its file is in `docs/reviews/external/`.
   - *The loop's own reviews* (pull request, design, deployment, and the other records of `docs/reviews/`): one issue per pull request, specification or record, with one numbered row per finding. A finding of Medium or higher that is still in the code gets its own issue.
   - *Weekly run:* one issue per failed check. A failure that did not repeat stays in the run log, which is itself an issue.
2. **The four ends.** Each end carries the reason, the evidence and who decided, with the date.

   | End | State | The ticket says |
   |---|---|---|
   | Fixed | Closed | The pull request or commit, and the test |
   | Planned | Open | Its batch, or what it waits for |
   | Accepted as it is | Closed as not planned | Why the fault may stay, and what would reopen it |
   | Dismissed | Closed as not planned, label `refuted` or `unproven` where it applies | The observation that refutes it, or why it does not apply |

3. **Search before filing.** A review searches closed tickets too and cites them. A dismissed one reopens only on new evidence.
4. **The numbers must match.** The daily count compares the findings in the review files with those that have a ticket. The difference must be 0.
5. **Batch or reason.** The issue names its fix batch or its reason to wait, or the issue that lists the batch names its number.

### Register

GitHub issues with the labels `finding`, one `severity: …`, one `activity: A1` to `activity: A17` (or `activity: run`), one `fix: code` or `fix: dashboard`. A finding closed by counter-analysis carries `refuted` or `unproven`. The fixing pull request closes them ("Fixes #n").

The issue of one of the loop's own reviews is titled "Review findings: PR <n>", or "Review findings: <specification or record>". Its body is one table: number, claim, evidence, "Refuted if", severity, end, reason, who decided and when. Its `severity:` label is the highest among its open rows. In a row, `refuted` or `unproven` is written in the cell "End". The issue closes when every row has an end other than Planned. "Still in the code" means present on `main`, or left in the pull request when it merges.

## Activities

### A1 Pull request review

- Examines: the diff, each touched function in full, and its callers.
- Checks the invariants of the project docs (list them in rules s. 11 as the app grows): tunable values from one settings module, never from `env`; every paid call through one upstream module; SQL with bound values; additive migrations applied before the merge, destructive ones only after {{OWNER}} confirms; each specified rule held by a test.
- Reads changed code against the [coding standard](../standards/code.md), the [architecture standard](../standards/architecture.md), and `standards.md` of each chosen package. The reviewer judges what no tool checks. An exception without a row in [project.md](../standards/project.md) is a finding.
- How: read the diff; `npm run check` on the branch; add A5, A6 or A10 for the areas touched. On the fix commit of a finding: the two mutation runs. Round 1 also checks the stop point's five answers against the diff (rules s. 7): the gate sees that the boundary card is filled, only Review sees that a "No boundary crossed" is true. Round 1 also checks that the real counterpart and visible result tests of rules s. 9 exist and are named in the PR report; a missing one is a finding. The four rules for proof ([vv-method.md](vv-method.md) s. 13) are checked the same way: the reviewer removes at least one protection of the diff itself and names the test that fails, or checks that the diff changes none. A job, lifecycle rule or time-to-live that deletes live data is read beside its row in [recurring-deletions.md](../operations/recurring-deletions.md); a missing or wider condition is a finding. A part with a Critical risk has its stop, alarm and runbook (risk-management.md s. 5.4). The review comment names the model it ran on, and a clear one names the full commit id it cleared (rules s. 8, step 5). Before filing: counter-analysis, layer 1.
- After a clear review, any later commit gets another look, and the comment names the new id. For a merge of `main`, compare the pull request's own changes before and after (`git range-diff`, or the two diffs against their merge bases).
- For a page change, the screen check by a Design thread is part of this activity (rules s. 8, "Screen check"). It reads each changed state against the [screen standard](../standards/design.md) too. Its findings carry the label `activity: A1`.
- When: once when the pull request is ready; on the fix commits in the review of the deployment.

### A2 Check run and triage

- `npm run check`; the result of the workflow "PR security" on the head, each red step explained; then report-only Semgrep community rules (javascript, generic/secrets, yaml/github-actions, html). Each result: fix; suppress with the reason; or accept with the reason, as a numbered row in the run log issue.
- When: with A1 on the branch; monthly on `main`.

### A3 Rule from a finding

- For a confirmed finding whose class can recur: a Semgrep or ESLint rule, or a test, with a failing and a passing case. Specified in the issue; Build adds it with the fix.

### A4 Untrusted content paths

- Every path from an outside source (fetched pages, APIs, model output, uploads) to a sink (prompts, D1, the page, files), with its controls and the line that applies each. Parser memory and CPU on large and malformed inputs.
- When: quarterly; when a new source or fetch target is added.

### A5 Claude integration: prompts, tools, outputs, spending

- Every prompt that carries fetched or user text; model tools; the code check on each model output; limits on tokens, rounds and retries; the monthly cap. Reference: OWASP Top 10 for LLM Applications.
- When: when a prompt, tool or model setting changes; quarterly.

### A6 Access and HTTP surface

- The Access check in code; each route (method, input checks, paid or not); cross-site checks; cookie SameSite; response headers; framing.
- With `options.writeProtection` on: a write that the generated tests cannot see, such as one behind a GET. With it off and more than one role in the app: propose the option.
- When: when a route changes; quarterly; before a second user.

### A7 Secrets and configuration

- Git history of all branches; `.gitignore`; where each secret can be sent; production variables (no test hooks); spending limits; the build token; the credential inventory with its rotation dates (`docs/operations/credential-inventory.md`).
- When: monthly; after a change to configuration.

### A8 Supply and build chain

- `npm audit`; lockfile hosts and integrity; install scripts; wrangler version and `compatibility_date`; zizmor on the workflows; pinned action hashes; the Semgrep pin. What the check of the tools cannot see ([ecosystem.md](../architecture/ecosystem.md) s. 5): a program fetched in another way, an address in `scripts/`.
- When: monthly; when `package.json` or a workflow changes.

### A9 Deploy verification

- Bundle the commit with the locked wrangler (`wrangler deploy --dry-run --outdir`); read the deployed code through the Cloudflare connector; compare. Compare `d1_migrations` with `migrations/`.
- Read the lines "Merge word" and "Prelive check" of the pull request, and open the link. A missing line, or a merge that was {{OWNER}}'s to decide (rules s. 3), is a finding.
- When: after each merge to `main`.

### A10 Data and state integrity

- Migrations; SQL views; Durable Object alarm handlers; crons. The live schema compared with a replay of the migrations (`node:sqlite`). An alarm runs at least once and is retried after an exception, so a paid call whose result is not stored is paid again.
- When: when a migration or a Durable Object changes; quarterly.

### A11 Code health report

- Complexity, duplication (jscpd), unused code (knip), size and change frequency per file. Ten candidates with the tests that must exist first.
- When: monthly, or before a large build step.

### A12 Privacy and data flows

- Which personal data goes to which processor, where it is stored and for how long; what remains after a deletion. Keeps the clause map of NORM-GDPR (rules s. 15).
- When: quarterly; before a second user.

### A13 Threat model

- Per trust boundary, threats by STRIDE, the control, and what verifies it. Keeps the clause map of NORM-ASVS; each ASVS gap becomes a threat row. Output: `docs/risk/threat-model.md`.
- When: quarterly; before a second user.

### A14 Prompt-injection suite

- Node tests in `checks/`, run by `npm run check`, with Claude mocked. Planted instructions in fetched or stored text reach every prompt that carries outside text. Each test asserts that code refuses what the plant asks for.
- When: every new prompt or tool adds its cases.

### A15 Access and edge configuration

- The Access applications of the host, their paths, policies, session duration and cookie settings, read through the Cloudflare connector; from outside, unauthenticated: TLS, redirects, response headers.
- When: quarterly; after a change to Access or the host; before a second user.

### A16 Trace review

- Defined in [vv-method.md](vv-method.md), section 5. Round 1 of each PR, beside A1.
- For each requirement the PR touches: would its named checks fail if the requirement broke? Each new requirement has a "Fails if" cell naming an observation a named check can make; each need a "Not met if" cell.
- Where does the expected value of each new test come from? A value taken from the code under test is a finding.
- For a harm of [must-never-happen.md](must-never-happen.md) that the PR touches: does the PR report give the new text of its row?

### A17 Prelive check

- Spec: [prelive.md](../../packages/cloudflare/prelive.md). Run by a Review thread that did not build the slice, on the PR head, after the branch holds `main`, before the merge request. All steps are free: paid services are mocked in prelive.
- P0 Build: the Preview build at the head is green; its log shows `main`'s guard passing, the three "build inputs" lines, and no unexplained file under "not in git:"; every Preview's build settings equal the base (`checkPreviewSettings`).
- P1 Access, by API read: `node packages/cloudflare/checks/prelive-bindings.mjs worker.json deployment.json live-settings.json apps.json` passes.
- P2 Bindings: the same command; `GET /api/health` on the Preview answers `prelive`; prelive `d1_migrations` count equals the repository's at the head.
- P3 Smoke: the app's main pages on the Preview, with the seeded data. List them in the spec when the app has pages.
- P4 Mocked paid flow: one run of each paid flow against the mock; prelive holds its rows; live holds none.
- Result: a PR comment by the Review thread, with the full commit id it checked. After a later commit A17 runs again, because its id must equal the cleared one (rules s. 8, step 5). A failed P check is a finding on the PR.
- Prelive data may be reset without asking.

### Outside review by a model of another maker

- Instructions, form and triage: [reviews/external/README.md](../reviews/external/README.md). At {{OWNER}}'s word (rules s. 8).

### Attack test by a person from outside (penetration testing)

- Before the first live release with real users, then yearly, and after a new way to sign in. Steps, limits and who may do it: [test-recipes.md](test-recipes.md) s. 5.
- **Second user and real users mean the same day.** Real users are all people except {{OWNER}}, so the second user is the first of them. Somebody who only tries a prelive copy with made-up data is no user in this sense.

## Rhythm

| When | Activities |
|---|---|
| Pull request ready (first review, once) | A1 with A2 on the branch; A16; A17, again after each later commit; A5 if prompts or tools change; A6 if routes change; A10 if a migration or a Durable Object changes |
| After the merge (review of the deployment) | A9 on the merge commit; A1 on the fix commits made after the first review |
| After a confirmed finding | A3 (specified in the issue) |
| Daily and nightly (scheduled workflows, run-process s. 4a) | D1 advisory watch; D2 `npm run check` on `main`; report-only issues |
| Weekly (run-process) | Parts R and V: short subsets of A7, A8, A9, A15, plus job, spend and storage checks; part L monthly by {{OWNER}} |
| Monthly | A2 on `main`, A7, A8, A11 |
| Quarterly | A4, A5, A6, A10, A12, A13, A15 |
| Yearly, once real people use the app | Attack test, forced fault, restore rehearsal ([testing-strategy.md](testing-strategy.md) s. 4). The monthly Method round names what is due |
| On events | new dependency: A8; new fetch target: A4; new prompt or tool: A5 and A14 cases; new route: A6; Access or host change: A15; second user: A6, A12, A13, A15, attack test; new way to sign in: attack test |

## Tools

In the repository: ESLint, Semgrep 1.188.0 (through `uv`), Node tests, the start-up check in workerd, GitHub Actions "Check", "PR gates" and "PR security" (gitleaks 8.30.1), the mutation runner, the jitter runner. Used by Review threads: Semgrep community rules, zizmor, `npm audit`, wrangler dry-run builds, the Cloudflare connector, `node:sqlite`.

## Sources

- Cloudflare, Durable Objects alarms: https://developers.cloudflare.com/durable-objects/api/alarms/
- OWASP Top 10 for LLM Applications: https://genai.owasp.org/llm-top-10/
- OWASP ASVS 5.0.0: https://github.com/OWASP/ASVS
