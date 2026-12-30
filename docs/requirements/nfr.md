# {{APP}}: non-functional requirements catalogue

A non-functional requirement says how well, how safely or at what cost the app works, rather than what it does. Each row names its measure, the components it is allocated to (gate G2) and how it is verified. A check that verifies one starts its label with the ID (gate G4). Verification methods: Test, Inspection, Analysis, Demonstration ([vv-method.md](../verification/vv-method.md)).

Rows that a norm requires name it in the "Was" column (`NORM-GDPR Art. 30`), from the NFR loop of [norms.md](norms.md). Areas: NF-SEC (threat rows), NF-OPS (operations and the loop's tools), NF-PRE (prelive), NF-COST, NF-DATA, NF-SAFE, NF-UI, NF-A11Y, NF-PRIV, NF-AI, NF-LIC.

The rows NF-OPS1 to NF-OPS8, NF-OPS13 to NF-OPS34 and NF-PRE1 to NF-PRE5 come with the kit: they hold the loop's own tools to account. Keep them.

## Security: the threat model's rows

`NF-SEC<n>` is row n of `docs/risk/threat-model.md`, section "Threats". The row stays the authority. Allocation follows the row's boundary column:

| Boundary | Components |
|---|---|
| B1 | C1.Access, C2.Worker |
| B2 | C2.Worker, C1.Claude |
| B3 | C2.Worker |
| B5 | C2.D1, C2.R2 |
| B6 | None in the code. Verified by Inspection (A7, A8) |
| B7 | C2.Worker |
| B8 | None in the code. Threads and their connections (C1.Threads); verified by Inspection (A13, weekly run R15) |
| B9 | C2.Preview, C2.D1prelive, C2.R2prelive, C1.WorkersBuilds |

## Principles (rules, section 11)

| ID | Was | Requirement | Measure | Allocated to | Verified by |
|---|---|---|---|---|---|
| NF-OPS9 | P1 | Every value {{OWNER}} may change without a deploy is a setting | Each tunable value has a row in the `settings` table or its defaults, with type, limits and default; a value read from `env` is a finding | C2.Worker, C2.D1 | Inspection (A1) |
| NF-DATA1 | P4 | History is kept: a new run adds a record, never overwrites | No `UPDATE` or `DELETE` of a past run's result rows outside a recorded migration | C2.D1 | Inspection (A10) |
| NF-COST1 | P5 | An estimate before every paid action; every paid call recorded | One ledger row per paid call; each paid route answers an estimate first | C2.Worker | Inspection (A5) |
| NF-OPS10 | P6 | No check blocks a deploy; checks run when started or on a schedule. In team mode one check blocks a merge (NF-OPS14) | The build commands hold no test step; workflows only report, except "Claims" in team mode | C1.WorkersBuilds | Inspection (A8) |
| NF-SAFE1 | P8, P9 | Code checks every model output; outside text enters a prompt only as marked data | Not applicable until the app calls a model | C2.Worker | Inspection (A5) |

## The loop's own tools

| ID | Was | Requirement | Measure | Allocated to | Verified by |
|---|---|---|---|---|---|
| NF-OPS1 | rules s. 13, trace gates | Traced work keeps its links | `npm run check` fails on any finding of gates G1 to G5 and G8 in traced work | C3.checks/trace | Test |
| NF-OPS2 | rules s. 16, lessons | The lessons index matches the lesson files, with fields, sections and working links | `npm run check` fails on any mismatch | C3.checks/lessons.mjs | Test |
| NF-OPS3 | rules s. 9, two-way mutation | The fix of every finding is shown by tests in both directions | `npm run mutate` reports remove and narrow; each must be killed | C3.scripts/mutate.mjs | Test |
| NF-OPS4 | rules s. 14, daily watch (ISO/IEC 27001 A.8.8; SSDF RV.1.1) | A published advisory for a package of `main` is known within one day | The daily workflow ran on each of the last 7 days; each advisory it reported has an issue | C3.workflows/watch.yml, C3.scripts/watch-issue.mjs | Test |
| NF-OPS5 | rules s. 14, nightly test | `main` passes `npm run check` every night | The nightly workflow passed on each of the last 7 nights, or each failure has an issue | C3.workflows/nightly.yml, C3.scripts/watch-issue.mjs | Test |
| NF-OPS6 | rules s. 9, jitter | A test that asserts async order is shown stable under jitter | `npm run check:jitter -- <file>` runs it 15 times and fails when any run fails | C3.checks/jitter.mjs | Test |
| NF-OPS7 | rules s. 7, report gate | Every pull request ready for review carries its stop point, with its boundary card, and its PR report | The workflow "PR gates" fails on a missing answer or heading, and on a missing or empty fact of the boundary card | C3.checks/pr-gates.mjs, C3.workflows/pr-gates.yml | Test |
| NF-OPS8 | rules s. 18, gate G7 | A change of the architecture's shape reaches its register diagram | The workflow "PR gates" fails when a binding, class, cron, added migration, host or route family changes with no diagram change and no reason | C3.checks/pr-gates.mjs | Test |
| NF-OPS11 | rules s. 14, R1 and R2 | Every merge to `main` builds and deploys clean | Weekly: the Workers Builds check is `success` on every merge commit; live code equals `main` | C2.Worker, C1.WorkersBuilds | Inspection (weekly run R1, R2; A9) |
| NF-OPS12 | SETUP.md, step 2 | A new project from the template has no placeholder left once its configuration is complete | `npm run init` fills each known placeholder, keeps and lists each unknown one, and can run again | C3.scripts/init.mjs | Test |
| NF-OPS13 | rules s. 19, claims | In team mode a requirement or an exclusive resource has one holder at a time, and a stalled holder can be replaced | Of two sets taken at the same moment with a common claim, one is written whole and the other not at all; an expired claim is taken with `--reclaim` and a higher number | C3.scripts/claim.mjs, C3.checks/claims.mjs | Test |
| NF-OPS14 | rules s. 19, claim gate | In team mode a holder that lost its claim can neither merge nor apply a change outside Git | The check "Claims" fails on an old claim number, and `external` refuses the holder; `main` requires the check (weekly run R-CLM) | C3.checks/claims.mjs, C3.docs/templates/claims.yml | Test |
| NF-OPS15 | rules s. 19, Great Reconciler | In team mode a stalled claim and a conflict on `main` reach the people concerned within one run, and {{OWNER}} when they stay open | A claim near expiry, expired or held for long, an ID with two rows, a register that disagrees, two pull requests on one row and a branch behind a changed row each open one issue; the issue closes when its cause is gone and goes to the owner after the grace time or at once when serious; each run writes a log entry | C3.scripts/reconcile.mjs, C3.checks/reconcile.mjs, C3.docs/templates/reconciler.yml | Test |
| NF-OPS16 | rules s. 19, sync | In team mode each coordinator can tell which parts changed on `main` since its last sync, and whether its instructions are current | `changes` lists every changed file grouped by who must be told, with changed requirement IDs, and warns when the instructions changed without a new version | C3.scripts/reconcile.mjs, C3.checks/reconcile.mjs | Test |
| NF-OPS17 | rules s. 20, handoff | A successor thread can start from its predecessor's handoff, without the transcript | `npm run check` fails on a file in `docs/handoffs/` that breaks the form. The form: six filled fields, a known reason, a link to each pull request when merged. Then seven sections in order, no template text, a path under "Pointers", at most 600 words | C3.checks/handoffs.mjs | Test |
| NF-OPS18 | rules s. 8 and 14, tickets, limit, daily count | Every finding can be traced to a ticket with its end, and open faults in running code stay within the limit | The weekly run finds equal numbers of findings and tickets, no open review issue older than two days without a batch or a reason, no day missing in `daily.csv`, and no feature build started above the limit | C1.Threads, C1.GitHub | Inspection (weekly run R-FND) |
| NF-OPS19 | rules s. 9, start-up check | A Worker that the real runtime refuses to start is found before the merge | `npm run check` fails when the bundled Worker does not start in workerd or has no fetch handler | C3.checks/startup.mjs, C2.Worker | Test |
| NF-OPS20 | rules s. 8, security checks (SSDF PW.7, RV.1.1) | A broken static rule, a new package advisory and a secret in a commit are reported before the merge | The workflow "PR security" fails on each of the three, and on an audit that gave no result | C3.workflows/pr-security.yml, C3.scripts/new-advisories.mjs | Test |
| NF-OPS21 | rules s. 9, write protection | With `options.writeProtection` on, each write route refuses a call without its permission or with an undeclared field, and then writes nothing | `npm run check` fails on a route that accepts such a call, on a gap in the list, and on a write method handled outside it | C3.checks/write-protection.mjs | Test |
| NF-OPS22 | rules s. 2 and 3, registers | Every provisional choice and every credential has a holder and a date, and none passes its date unseen | The weekly run finds no open row of the provisional register past its date, no credential without a row, and no rotation missed | C1.Threads | Inspection (weekly run R-PRV, L8) |
| NF-OPS23 | rules s. 14, overnight stall check | With `options.overnightStallCheck` on, a thread that stopped after announcing a next step is nudged the same night, at most twice | The morning line names each thread nudged, moving again and still silent; no thread got more than two nudges in a night | C1.Threads | Inspection (coordinator, each morning) |
| NF-OPS24 | rules s. 8, merge of `main` | An unfinished merge is found before the pull request is ready | `npm run check` fails on a line that starts with a conflict marker, in any text file, documents included | C1.GitHub | Test |
| NF-OPS25 | rules s. 2, one writer of the trace matrix | Pull requests do not conflict in a generated file | The workflow "PR gates" fails a pull request that is ready for review and changes `docs/verification/trace-matrix.md` | C3.checks/pr-gates.mjs, C1.GitHub | Test |
| NF-OPS26 | rules s. 14, scheduled jobs | A scheduled job that stopped is noticed on its next due date | Each due date of each job has its line, OK or FAIL; each missing line was named by something other than the job | C1.Threads | Inspection (weekly run R4 for the app's jobs; {{OWNER}}, for the lines of the loop's tasks) |
| NF-OPS27 | rules s. 6, documents and records | An approved version outside git can be shown as it was approved | `npm run check` fails when a stored file is changed, missing or unlisted, or a folder and its row in `docs/records/register.md` do not match; `npm run init`, lint and Git leave stored bytes alone. A change of a file together with its checksum: weekly step R-REC | C3.checks/records.mjs, C3.scripts/init.mjs | Test |
| NF-OPS28 | rules s. 8, closed tickets | No closed review ticket is left out of the second look | `npm run closed-tickets` leaves out a closed issue with label `finding` that no verdict since its last closing calls solved, or passes over a verdict it cannot read; or does not name a waiting ticket about a cloud setting for a read-back | C3.scripts/closed-tickets.mjs | Test |
| NF-OPS29 | packages/README.md; rules s. 12 | The technology packages of the project are named, complete, and separate from the rules | `npm run check` fails on a package without a README, a contract row without mechanism, check or gap, a listed file that is missing, an exception to an unknown standard, or a standard whose number is given twice or cited without a rule; in the template, on a platform's name in `docs/rules.md` or the core standards | C3.checks/packages.mjs | Test |
| NF-OPS30 | vv-method s. 12, Door of roses | {{OWNER}} can follow each requirement from its need to its code on one page | `npm run check` fails when the map leaves out a need, a requirement, an NF or threat row or a component of the catalogues, holds a link that points nowhere, or misses a kind of link on the made-up project of the test | C3.scripts/roses.mjs, C3.checks/trace | Test |
| NF-OPS31 | test-questions.md s. 1 and 4 | {{OWNER}} can read on one page what the checks prove and what they do not, and answer it | `npm run check` and `npm run trace` fail when a question has an unknown answer, no evidence for "Proven", an ID given twice, a harm or risk that does not exist, or says "Proven" while its harm is open; or when the page leaves out a question or a method, or shows a text of the project as code | C3.scripts/questions.mjs, C3.checks/questions.mjs | Test |
| NF-OPS32 | role-questions.md s. 1, 3 and 5 | {{OWNER}} can read on one page which questions of each role the data answers, today and with the approved designs, and take them into a talk | `npm run check` and `npm run trace` fail when a question says "Yes" for today and no running test names it, when a design counts whose feature is not at M3, when an answer lacks its field or its reason, or when a gap or a specification names a question that does not exist; or when the page leaves out a question, a gap or a conflict, shows a text of the project as code, or puts an answer on the interview sheet | C3.scripts/role-questions.mjs, C3.checks/role-questions.mjs | Test |
| NF-OPS33 | external/README.md s. 2 and 7 | {{OWNER}} can read on one page what each outside review answers, and start it with words that name its subject | `npm run check` and `npm run trace` fail when a type has no file, a head row is missing or empty, two types share a letter, or a file belongs to no type; or when the page leaves out a type or a review done, gives words to copy while the subject is missing, or shows a text of the project as code | C3.scripts/outside-reviews.mjs, C3.checks/outside-reviews.mjs | Test |
| NF-OPS34 | phase-gates.md s. 7 | No phase of a feature starts while the phase above is not good enough, unless somebody accepted the open point knowingly | `npm run check` and `npm run trace` fail when a feature went on without its gate; when a gate row lacks a cell or claims more than "Aim", the needs, the qualities or the requirements show; when an open mark or a promise without a time names no accepted uncertainty; or when an uncertainty has no rating, no acceptance, or is past its point | C3.scripts/phase-gates.mjs, C3.checks/phase-gates.mjs | Test |

## Prelive

| ID | Was | Requirement | Measure | Allocated to | Verified by |
|---|---|---|---|---|---|
| NF-PRE1 | packages/cloudflare/prelive.md | A Preview binds prelive resources only | The `previews` block equals `prelive/allow-list.json`; every top-level binding has a counterpart | C3.checks/prelive-guard.mjs, C2.Preview | Test |
| NF-PRE2 | packages/cloudflare/prelive.md | Live never binds a prelive resource, live files stay in the EU, and only `main` deploys to live | `--production` fails on APP_ENV, a prelive database or bucket, a bucket outside the jurisdiction, or a build of another branch; the deploy command tests the branch first | C3.checks/prelive-guard.mjs, C2.R2 | Test |
| NF-PRE3 | packages/cloudflare/prelive.md | A branch cannot weaken the check of its own Preview | The Preview command runs `main`'s script, guard and allow list, and fails when `main` has none; every Preview's build settings equal the base | C3.checks/prelive-bindings.mjs, C1.WorkersBuilds | Test |
| NF-PRE4 | packages/cloudflare/prelive.md | A deployed Preview holds the allow-listed bindings and only the owner and the threads reach it | `packages/cloudflare/checks/prelive-bindings.mjs` passes on the API reads (A17 P1, P2) | C3.checks/prelive-bindings.mjs, C1.Access | Test |
| NF-PRE5 | packages/cloudflare/prelive.md | A Preview build runs no file of its branch and reads files of its checkout only | `packages/cloudflare/scripts/preview-deploy.sh`, run whole on a scratch branch, stops before the upload for a link, an import or a module from outside the checkout, a file of Wrangler's own settings, and a package from git | C3.scripts/preview-deploy.sh, C3.scripts/build-inputs.mjs, C1.WorkersBuilds | Test |
