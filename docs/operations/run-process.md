# {{APP}}: weekly run (Operate phase)

Rules: [../rules.md](../rules.md), section 14. Phases before it: rules section 8, "Build and Release".

## 1. What the run is

- The weekly run is the Operate phase. Build ends at the merge word; Release ends when a feature is done; Operate checks the live app between releases.
- One run has two parts. Part R checks the infrastructure: Worker, D1, R2, Durable Objects, cron, builds, cost and usage, plus the registers (R-RSK, R-NRM, R-DGM, R-LSN), the finding tickets (R-FND), provisional choices and credentials (R-PRV) and, in team mode, the claims (R-CLM). Part V checks for technical vulnerabilities: packages, static rules, secrets, Access and edge.
- Every check is read-only. A run changes no setting, no data and no code. It makes no paid call in the app.
- A failed check becomes a GitHub issue (section 6). The fix goes through the Build and Release loop like any other slice.
- Each check names the NF and component IDs it verifies. A run result is verification evidence for those NFRs in operation (rules s. 13).

The weekly run replaces no activity of `docs/verification/code-checks.md`. Week by week, it is a short subset of A7, A8, A9 and A15, plus the operational checks no activity covers.

## 2. Who does what

| Who | Does | Never |
|---|---|---|
| Run thread (type Review) | Parts R and V; the run log issue; one issue per failed check | Fix a finding; change a setting or data |
| Coordinator | Starts the run thread each week; routes findings to a Build thread; tells {{OWNER}} about critical and high findings at once | Run the checks itself |
| Build thread | Fixes a finding as a slice, through the review loop | Review its own fix |
| {{OWNER}} | Part L once a month (section 5); closes the `check` issue; decides questions | |

## 3. Part R: infrastructure (weekly)

"Since the last run" means since the `at` time of the previous run log issue. Queries run through the Cloudflare connector, one SELECT each. D1 refuses long compound SELECTs, so queries use scalar subqueries (lesson L001).

| ID | Check | How | Passes when | Verifies |
|---|---|---|---|---|
| R1 | Builds | `gh api repos/{{GITHUB_REPO}}/commits/main/check-runs`, and the same for each merge since the last run. Per merged pull request: `gh api repos/{{GITHUB_REPO}}/pulls/<n> --jq .head.sha` against the id in its last clear review comment | "Workers Builds" is `success` on every merge commit, or a later successful build contains it: quick merges share one build. Every commit on `main` that touches a file outside `docs/` is a PR merge (`gh api repos/{{GITHUB_REPO}}/commits/<sha>/pulls`); any other is a critical finding (RSK-4 detection). Each merged head equals the cleared id; a difference is a finding (rules s. 8, step 5) | C2.Worker |
| R2 | Live code is `main` | After a merge: A9 on the newest merge (dry-run bundle compared with the deployed code). Otherwise: the Worker's `modified_on` is not later than the last deploy | Bundle identical; no deploy that no merge explains. Every push to `main` redeploys, docs commits included: compare content before reporting an unknown deploy. Live code that an open incident record names as the version gone back to is explained ([incidents.md](incidents.md) s. 5). `docs/operations/release-block.json` on `main` without an open incident record is a finding; only {{OWNER}}'s word ends it (incidents.md, step 2) | C2.Worker |
| R3 | Migrations | `SELECT count(*) FROM d1_migrations` against the files in `migrations/` | Counts and names equal | NF-DATA1, C2.D1 |
| R4 | Stuck jobs | Query Q1 (below) | All counts 0, and each job left its line for every date it was due (section 4b) | The job components |
| R5 | Failed jobs | Query Q1, `*_failed_7d` columns; each failed row read with its error | Each failure has a known cause or an issue | The job components |
| R6 | Spending | Query Q2: spend per day and per kind for 7 days | No day above 80 % of the day cap; no unpriced row; no kind more than 2 times its 4-week mean | NF-COST1 |
| R7 | Settings changes | `SELECT at, key, old_value, new_value FROM settings_changes WHERE at > ?` | Each change listed; {{OWNER}} made it or a thread recorded it | NF-OPS9, C2.D1 |
| R8 | Storage | `size_after` from the meta of any D1 answer; R2 object counts | Growth listed; D1 growth under 2 times the previous week | C2.D1, C2.R2 |
| R9 | Inventory | Workers, R2 buckets, D1 databases listed through the connector, against `wrangler.jsonc` and `loop.config.json`. The same list, with the Access applications and the build settings, against the Cloudflare rows of [ecosystem.md](../architecture/ecosystem.md). Then `npm run ecosystem -- --notes`: read each row it names as not read, or read too long ago, against the settings, the workflows or the supplier's own pages | Nothing unknown; each unknown item is a question to {{OWNER}}. List accepted exceptions (other apps on the account) here. A tool in use without a row is a finding. A row that was read gets its date. One that only {{OWNER}} can read (connections, grants, GitHub apps) goes to L9 and keeps its old date | C1.App |
| R10 | Prelive migrations | `d1_migrations` count on the prelive database (read its name first) against live's | Equal, or prelive ahead only by migrations of open PRs | C2.D1prelive |
| R11 | Prelive Access and bindings | `packages/cloudflare/checks/prelive-bindings.mjs` with the API reads of A17 P1 and P2, on the newest Preview. Then one request with the service token to the live address, and one to a version address of live | Passes; both requests are refused. No version address exists when version URLs are off or the Worker has a Durable Object: that half is then met | NF-PRE4, C1.Access, C2.Preview |
| R12 | Prelive usage | Usage rows on prelive since the last run | Listed. All rows are mocked calls; their cost is not money spent | C2.D1prelive |
| R13 | Preview count and settings | Previews of the Worker through the API; `checkPreviewSettings` of `packages/cloudflare/checks/prelive-bindings.mjs` on the base and each Preview's build settings. The production deploy command is read and compared with `PRODUCTION_DEPLOY` | Under 400 of the cap of 500; every Preview's settings equal the base; the production command is equal | C2.Preview |
| R14 | Stored files against rows | List every object of the live bucket (header `cf-r2-jurisdiction: eu`, following `cursor`). Read the keys the rows name (query Q3, written when the app first stores files). Compare both ways. Read only | 0 objects that no row names; 0 rows whose key is not in the bucket. A file with no row is a finding (its deletion needs {{OWNER}}'s word) | NF-DATA1, C2.R2, C2.D1 |
| R15 | Cloud change log | Read the Cloudflare audit log since the last run; sort every non-read entry into four classes; match each thread change to a record. Section 3a | Every thread change has a record; every live deployment has a build of a commit on `main`; no entry from an unknown actor | RSK-14, C2.D1, C2.R2, C2.Worker |
| R-RSK | Risk register (rules s. 17) | Each row whose "Next review" has passed, whose trigger fired, or that is `Proposed` and older than 14 days. Trigger sources: merged PRs; R1 to R15; the Cloudflare changelog; the Anthropic models and deprecations pages. Measure each done treatment's check once. For each C row: its stop, alarm and runbook exist | One line per row: "RSK-n: unchanged" or what changed. A move to Critical or High goes to {{OWNER}} the same day. A live part with a C row that lacks one of the three is a Critical finding. Docs-only commit for dates and ratings; never "Accepted by" | The rows' IDs |
| R-NRM | Norms (rules s. 15) | Rows of `docs/requirements/norms.md` past "Next review" or with a fired trigger; `Gap` lines past their deadline (`npm run norms -- --notes` lists the dates and the gaps); the open lines and their dates that `npm run quality -- --notes` lists | One line per row; a change of "Applies" or "Level" is a question to {{OWNER}}; each overdue gap is a finding; an open line whose date falls before the next run goes to the coordinator | The rows' NF areas |
| R-DGM | Diagrams (rules s. 18) | For each diagram in `docs/architecture/diagrams.md`: `git log <checked commit>..main` for a change matching its "Redraw when" trigger | One line per diagram. Out of date for more than 14 days: a low finding | RSK-13 |
| R-LSN | Lessons (rules s. 16) | Each `Open` lesson with its age; each newly `Adopted` lesson's effect check measured | In the first run of a month the list goes to the coordinator, which starts the monthly Method round. A failed effect check is a T4 lesson | Process |
| R-FND | Finding tickets and the daily count (rules s. 8 and 14) | One finished review of the week: its findings against its tickets and rows. Three dismissed tickets, read. Open issues with label `finding` older than two days. `docs/operations/progress/daily.csv`: the week's rows, and the newest row against GitHub's number of open issues. Each feature pull request of the week: the first commit of its branch against the row, or the count on GitHub, that its line "Open faults" names | Both numbers of the review are equal; each dismissed ticket gives reason, evidence and who decided; each old issue has a batch or a reason; no day is missing; `open` was right at `counted_at`; `findings_without_issue` is 0; no feature build started above the limit | NF-OPS18 |
| R-PRV | Provisional choices and credentials (rules s. 2 and 3) | Open rows of `docs/decisions/provisional-register.md` past "By when". `docs/operations/credential-inventory.md` against what the connector lists by name: Worker secrets, Access service tokens, build tokens. "Last rotated" against the last rotation date | One line per overdue row, to the coordinator, which asks again that day. A credential with no row, or one not rotated within 14 days of the date, or one in use with an empty "Last rotated", is a finding. A value made after the last rotation date is in order | NF-OPS22 |
| R-DEL | Deletions that repeat (rules s. 2) | Each row of `docs/operations/recurring-deletions.md` against its job's lines of the week, or against the platform rule read back through the connector. Lifecycle rules and jobs that delete, listed from the code and the connector, against the rows | Every deletion has a row, and does what the row says. A deletion without a row is a High finding | NF-DATA1 |
| R-REC | Records and approvals (rules s. 6) | `checks/records.test.mjs` on `main`. `git log -m --diff-filter=MDR --name-only <main commit that the last run log names>..main -- docs/records/pages docs/records/documents`; the first run reads the whole history, `main` alone. Each approval by {{OWNER}} written since the last run, against `docs/records/register.md`. The week's changes of test methods, operating instructions and lessons, read as their separate reviewer. In a quarter's first run: the records due for the archive | The check passes, and `git log` names no file, except of a row in state `Cleaned` or `Archived`: a changed record is a Medium finding. Each approval has its row or its dated file (records README s. 3); a missing one is a Low finding. Each change that was read is approved in one line of the run log, or is a finding. The run log line names the `main` commit that was read | NF-OPS27 |
| R-CLM | Claims and the reconciler (rules s. 19), in team mode only | `npm run claim -- status`; `gh api repos/{{GITHUB_REPO}}/branches/main/protection/required_status_checks`; the comments of the issue "Reconciler log" this week; the closed issues that still carry the label `reconcile` (closed by hand: the tool swaps it for `reconcile done`) | `main` requires the check "Claims"; each claim held for long, or with a change outside Git and no work for a week, is listed to the coordinator; one script entry per scheduled run and one reading per script run (a missing one is a low finding); each issue the reconciler had to reopen, and each run that could not read a pull request, is listed | NF-OPS13 to NF-OPS16, RSK-16, RSK-17 |

Q1, stuck and failed jobs. Write it when the app has its first background job. Form (one scalar subquery per job table; thresholds are the job's longest normal run plus slack):

```sql
SELECT
 (SELECT count(*) FROM <jobs> WHERE status='running' AND started_at < strftime('%s','now')*1000-3600000) <job>_stuck,
 (SELECT count(*) FROM <jobs> WHERE status='failed' AND started_at > strftime('%s','now')*1000-604800000) <job>_failed_7d,
 (SELECT count(*) FROM usage WHERE cost_usd IS NULL AND at > strftime('%s','now')*1000-604800000) unpriced_7d
```

Q2, spending per day (UTC days; say so when the app's day is another time zone):

```sql
SELECT date(at/1000,'unixepoch') d, kind, round(sum(cost_usd),2) usd, count(*) n
FROM usage WHERE at > (strftime('%s','now')-7*86400)*1000 GROUP BY d, kind ORDER BY d, kind
```

Until the app has jobs, files or a usage ledger, R4, R5, R6, R14 report "not applicable" with the reason.

## 3a. R15: the cloud change log, in detail

Why: threads hold a Cloudflare connection that can write live data and settings (RSK-14). A thread records its own changes (rules s. 2). Cloudflare's audit log records every API and dashboard call with actor and time. R15 compares the two each week.

**1. Read.** `GET /accounts/{a}/logs/audit?since=<at of the last run log>&before=<now>&limit=1000`, following `result_info.cursor` until a page comes back empty. Keep entries whose `action.type` is not `view`. Some entries lack `raw`: use optional chaining. Sort and count inside one `execute` call, or the output floods.

**2. Sort by actor.**

| Class | Actor | What it holds | Treatment |
|---|---|---|---|
| B, builds | `actor.token.name` = the Workers Builds token (user agent `wrangler`) | Upload Version, Create Worker Deployment, script settings, Previews | Each `Create Worker Deployment` of the live Worker falls in the run window of a build from `GET /builds/workers/{tag}/builds` triggered by a push to `main`, or a manual build that a PR report names |
| T, threads | `actor.context` = `oauth`, user agent of the API connector | Every change a thread makes | Matched to a record (step 3). Not a change: D1 `query` or `raw` entries whose `resource.response[].meta` shows `rows_written` 0 and `changed_db` false; log queries |
| L, {{OWNER}} | `actor.context` = `dash`, and `SSO_LOGIN` | Dashboard work: Access, tokens, billing, set-up | Listed by action and count, with sign-in times and addresses; {{OWNER}} confirms in part L. An entry not theirs is critical |
| S, Cloudflare | `actor.type` = `system` | DNS records, certificates, zone settings | Counted only |

Any other actor (another token name, another e-mail, another OAuth client) is critical at once.

**3. Match each T change to a record.** Times in the audit log are UTC. A record is one of:

- **A migration.** `SELECT name, applied_at FROM d1_migrations` (UTC text). A live write within 5 minutes before `applied_at` is its snapshot; within 5 minutes after, the migration.
- **A settings row.** `settings_changes` (milliseconds); the same minute matches.
- **A PR report, a PR or issue comment, or an `ops change` issue** naming the resource and a time inside the window.
- **The record of an incident** that names the change ([incidents.md](incidents.md) s. 5).
- **A decision record or validation record** in `docs/` that names the change.

Writes to prelive data are counted only. Prelive settings need a record like live ones.

**4. Report.** One R15 line per class: entries, changes, matched, unmatched. Each unmatched change is listed with time, actor, action and resource.

**5. Rate.** Counter-analysis first (section 6).

| Case | Severity |
|---|---|
| Entry from an unknown actor; an L entry {{OWNER}} did not make | Critical |
| A live deployment with no build of `main`, and no incident record that names it | High |
| A T change to live data or a live setting with no record | Medium; R-RSK reviews RSK-14 in the same run |
| A T change to a prelive setting with no record; a live change whose record lacks the before value or the read-back | Low |

**Limits.** The audit log keeps no SQL text, only `rows_written`, `changed_db` and the database id. Writes the Worker makes through its own binding do not appear; R7 and the app's tables cover those.

## 4. Part V: technical vulnerabilities (weekly)

Run on a fresh clone of `main`.

| ID | Check | How | Passes when | Verifies |
|---|---|---|---|---|
| V1 | Known vulnerable packages | `npm audit --package-lock-only`, with and without `--omit=dev` | 0 advisories; or each has an issue, rated by section 7 | C2.Worker |
| V2 | Package age | `npm outdated`; `wrangler` and `compatibility_date` | Each major version behind is listed; `wrangler` at most 2 months behind | C2.Worker |
| V3 | Static rules | `npm run sast` and `npm run check:rules` | Exit 0 | NF-SAFE1 |
| V4 | Secrets in the week's commits. The workflow "PR security" searches pull requests only; this step also covers commits straight to `main` | Cloud clones are shallow: `git fetch --unshallow` first. `git log -p` of the commits since the last run, searched for key patterns (`sk-ant-`, `-----BEGIN`, `Bearer `, 32+ hex or base64 runs) | Nothing found | C1.App |
| V5 | Workflow and pins | When `.github/workflows/` or `package.json` changed: A8 | No unpinned action; every package from `registry.npmjs.org` with integrity | |
| V6 | Access and edge, from outside | Without a session: `/api/` refused or sent to the Access sign-in; response headers hold the CSP and `X-Frame-Options: DENY` | Both hold | C1.Access, C2.Worker |

V6 needs a browser outside Access. A cloud session signs every request with the service token, so V6 runs on {{OWNER}}'s linked computer, signed out, or is listed in part L.

## 4a. Between runs: daily watch and nightly test

Two scheduled GitHub workflows on `main` (`.github/workflows/watch.yml`, `.github/workflows/nightly.yml`). They read and report; they never fix, merge or deploy, and never block a deploy.

| ID | When (UTC) | Does | On failure | Verifies |
|---|---|---|---|---|
| D1 | Daily, 05:17 | `npm audit --package-lock-only`, with and without dev packages | Opens or updates one issue "Daily watch: npm advisories" | NF-OPS4 |
| D2 | Nightly, 02:33 | `npm ci` and `npm run check` on `main` | Opens or updates one issue "Nightly check of main failed" | NF-OPS5 |

- Both issues carry labels `finding`, `activity: run` and `unproven`. The coordinator starts counter-analysis and rating the same day, in the next free thread. A repeat failure comments on the open issue.
- The weekly run reads the week's workflow runs: a day with no run is a finding.

## 4b. Every scheduled job says OK or FAIL

A job that stops cannot report that it stopped. So silence counts as a failure, and something other than the job looks for it.

- **Each run leaves one line:** the job, the time, OK or FAIL, and its counts. A run with nothing to do says OK with 0. An app keeps the line in a table of its jobs, which Q1 reads.
- **A second thing looks for the line.** It has its own schedule and names each job whose line is missing or late. For an app whose users depend on a job, a small Worker sends one message a day, OK or FAIL, on every date. {{OWNER}} then notices a day without a message.
- **A new job** gets its line, its expected time and its watcher in the same pull request. Its specification names them.

| Job of the loop | Its line | Who sees that it is missing |
|---|---|---|
| Daily count | The morning line to {{OWNER}}, and the row in `daily.csv` | {{OWNER}}; each coordinator, when the row is older than 24 hours (rules s. 8) |
| D1, D2 | The workflow run, green or red | The weekly run: a day with no run is a finding |
| Weekly run | The run log issue | The daily count: from Tuesday on it adds "weekly run missing" to the morning line |
| Evening list | The list to {{OWNER}}, every evening, "0 decided" included | {{OWNER}} |
| Overnight stall check, when on | The number of nudges in the morning line, 0 included | The person who gets that line |
| Reconciler, in team mode | An entry in the issue "Reconciler log" | Each coordinator, daily; the weekly run, R-CLM |

### The evening list

{{OWNER}} sees here what was decided without a card (rules s. 3).

- **Source: GitHub, not a chat.** First, the pull requests merged since the last list whose line "Merge word" names a coordinator, or whose line "Prelive check" says "skipped". Second, the changes of the rules and the method files on `main`. In team mode this shows the decisions of every person's coordinator. Only {{OWNER}}'s coordinator writes the list.
- **One line each:** what changed, in plain words; the link; whether the prelive check was skipped, and why; the pull request's "Choices to confirm". {{OWNER}} may turn back any of them.
- A pull request merged since the last list without the line "Merge word" is named as such.
- **The way back.** One line for each release since the last list, whoever decided its merge: the time, what changed, and "can go back: yes" or "no, ask first". It says yes only when the release holds no migration and changes no setting, no store and nothing that the app writes to one ([incidents.md](incidents.md), step 2). {{OWNER}} needs this line when Claude cannot be reached ([incidents.md](incidents.md) s. 8).

## 5. Part L: {{OWNER}}'s account checks (monthly)

Threads read and change Cloudflare settings through the connector. Part L keeps only what no tool reaches. The run thread opens one `check` issue on the first run of each month, titled "Monthly account check, <month>", with the steps below. Each takes under 2 minutes.

| ID | Where | Look for |
|---|---|---|
| L1 | Cloudflare, Zero Trust, Access, Applications (read by the run through the connector when it can) | Policies admit only the intended people; session duration unchanged |
| L2 | Cloudflare, Manage Account, Members | Only the expected members; two-factor status |
| L3 | Cloudflare, API Tokens (user and account) | Only the build token and tokens {{OWNER}} knows; last-used dates plausible |
| L4 | The month's run logs, line R15, class L | Every entry is {{OWNER}}'s |
| L5 | Anthropic Console: billing and API keys | Automatic reload off; balance; only expected keys. The amount spent in the last month, for `budget.md` |
| L6 | Cloudflare, billing and usage | Usage in line with R6. The amount of the last bill, and whether a spending limit is on: both go in `budget.md` |
| L7 | GitHub, Settings, Password and authentication | Two-factor sign-in on (RSK-4) |
| L8 | Rotation, four times a year. An issue of its own, opened by the first run on or after 15 January, 15 April, 15 July and 15 October | One line per credential of `docs/operations/credential-inventory.md` with "Rotates: yes", its steps and its check. This one takes longer than 2 minutes |
| L9 | claude.ai, the project's settings, connectors: each one and what it was granted. GitHub, Settings, Applications: installed and authorized apps, and the repositories each may reach | The same as the rows of `docs/architecture/ecosystem.md`, which the issue lists. The run thread writes each difference and the date into that file |

The run thread compares the answers with the previous month's issue. A change {{OWNER}} did not expect becomes a finding.

## 6. Where findings go

- **Run log.** One issue per run, label `run log`, titled "Weekly run <yyyy>-W<nn>". Its body is one table: check ID, result, measure, issue link. Closed when every failed check has its own issue.
- **Findings.** One issue per failed check, labels `finding`, one `severity: …`, `activity: run`, and `fix: code` or `fix: dashboard`. Title starts with the check ID. Body: the finding form of `docs/verification/code-checks.md`.
- **Counter-analysis.** Before filing, the run thread measures a failed check once more. A failure that does not repeat is written in the run log as "did not repeat", with both measures, and measured again at the next run. The run log gives the counts: failed checks, refuted, filed.
- **Repeat.** A finding still open at the next run gets a comment with the new measure.
- **Settings fixes.** A `fix: dashboard` finding is fixed through the connector by the thread the coordinator names, and recorded. Only billing, sign-in, members, tokens, secret values or the Anthropic Console go to {{OWNER}}, with steps and a way to check.
- **Trend.** The run log table carries the measures (spend, D1 size, counts). A later run reads the last four logs for the 4-week means.

## 7. Severity and response times

Severity uses the scale of `docs/verification/code-checks.md`. The clock starts when the issue is opened. Confirm the times with {{OWNER}} in the first week.

| Severity | Run examples | First response | Resolved by |
|---|---|---|---|
| Critical | Access refuses nobody (V6); a secret in a commit (V4); spend with no bound (R6); data lost now; an unknown actor (R15) | Coordinator tells {{OWNER}} in the same hour, with the containment steps that are theirs | Contained within 24 hours; fix merged within 3 days |
| High | Advisory high or critical on a run-time path; a build red on `main` (R1); live code not equal to `main` (R2); a day that passed its spend ceiling | Coordinator tells {{OWNER}} the same day | Fix merged within 7 days |
| Medium | Advisory on a build-only package; a job stuck or failing again (R4, R5); a migration mismatch (R3); a day above 80 % of a ceiling | In the next coordinator status | Within 14 days |
| Low | Advisory on a dev-only package; a major version behind (V2); storage growth to watch (R8) | Listed in the run log | Within 30 days |
| Question | An unknown Worker, bucket or token (R9, L3); an unrecorded settings change (R7) | Coordinator asks {{OWNER}} | Their answer |

- **Contained** means that the harm has stopped: the affected part is in its safe state, or a version without the fault is live. When somebody is being harmed now, [incidents.md](incidents.md) says who does what, and it starts at once.
- Containment that deletes data still needs {{OWNER}}'s confirmation of that one change (rules s. 2).
- A missed time is reported in the next run log, with the reason. The time is a target, not a gate.

## 8. When the run happens

- Every Monday morning, the scheduled task "{{APP}} weekly run" wakes the coordinator, which starts a run thread with a brief that points to this file. Set-up: SETUP.md, step 9.
- The run thread counts toward the limit of 3 threads. If 3 run, the coordinator starts it when the first slot frees, the same day.
- An event can start a run between Mondays: a public advisory for a package in use, a red build, or {{OWNER}}'s word.

## 9. Baseline

The first run records here the measures later runs compare with: build state, migration count, job counts, spend per day, D1 size, audit-log entry counts by class.
