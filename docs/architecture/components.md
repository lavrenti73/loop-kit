# {{APP}}: component catalogue (C1, C2, C3)

This file is the authority for component IDs (rules s. 13). A requirement names components from here (gate G2). Every anchor must exist in the code, and every Durable Object class, binding, cron and file of `src/` must have a row (gate G3). Diagrams DG-1 to DG-3 are drawn from this file.

Anchor forms, read by `checks/trace/gates.mjs`: `none`; `file:<path>`; `dir:<path>`; `binding:<name>`, `class:<name>`, `cron:<expr>` (`wrangler.jsonc`); `previews:<name>` (a binding or variable of the `previews` block); `host:<name>` (a host named in `src/`).

The rows below are the kit's starting set: the platform of the loop, the example feature F001 and the loop's own tools. An ID keeps its first path when its file moves; the anchor names the present one. Add the app's rows as it grows; remove a row only with its code.

## C1: people and outside systems

| ID | Duty | Anchor |
|---|---|---|
| C1.Owner | {{OWNER}}: decides at the gates, uses the app, closes `check` issues | `none` |
| C1.App | The software system: everything under C2 | `file:wrangler.jsonc` |
| C1.Access | Cloudflare Access: sign-in in front of the Worker and its Previews | `none` |
| C1.Claude | The model provider's API, when the app calls a model. Anchor becomes `host:api.anthropic.com` once `src/` names it | `none` |
| C1.GitHub | Repository, pull requests, issues, workflows | `none` |
| C1.WorkersBuilds | Workers Builds: `main` to live, other branches to Previews | `none` |
| C1.Threads | The Claude threads of the project: Build, Review, Method and the others (rules s. 5) | `none` |

## C2: containers

| ID | Duty | Anchor |
|---|---|---|
| C2.Worker | The Worker: the API under `/api/` | `file:src/index.js` |
| C2.D1 | The live database | `binding:DB` |
| C2.R2 | The live file bucket, EU jurisdiction | `binding:FILES` |
| C2.Preview | A Worker Preview of a pull request branch, with `APP_ENV` prelive | `previews:APP_ENV` |
| C2.D1prelive | The prelive database, shared by all Previews | `previews:DB` |
| C2.R2prelive | The prelive bucket, EU jurisdiction | `previews:FILES` |

## C3: modules and tools

| ID | Container | Duty | Anchor |
|---|---|---|---|
| C3.src/index.js | C2.Worker | Entry: routes requests; the health route of F001 | `file:src/index.js` |
| C3.checks/prelive-guard.mjs | C1.WorkersBuilds | The prelive guard: the allow list before every Preview, `--production` before every deploy | `file:packages/cloudflare/checks/prelive-guard.mjs` |
| C3.checks/prelive-bindings.mjs | C1.Threads | API reads of a Preview: bindings, Access, build settings | `file:packages/cloudflare/checks/prelive-bindings.mjs` |
| C3.scripts/preview-deploy.sh | C1.WorkersBuilds | The steps of a Preview build, run from `main`: guard, install, page, bundle check, upload | `file:packages/cloudflare/scripts/preview-deploy.sh` |
| C3.scripts/build-inputs.mjs | C1.WorkersBuilds | Which files a Preview build may read: links and bundle inputs inside the checkout | `file:packages/cloudflare/scripts/build-inputs.mjs` |
| C3.checks/trace | C1.GitHub | The trace model, gates and matrix; the data of the trace map | `dir:checks/trace` |
| C3.scripts/roses.mjs | C1.Threads | Writes the page "Door of roses", the clickable trace map; its page parts are in `scripts/roses/` | `file:scripts/roses.mjs` |
| C3.scripts/questions.mjs | C1.Threads | Writes the testing questions and the role of each method as a web page; its page parts are in `scripts/questions/`, the shared ones in `scripts/page/` | `file:scripts/questions.mjs` |
| C3.checks/questions.mjs | C1.Threads | Reads the testing questions, the methods, the recipes, the harms and the risks; says which rows break the form | `file:checks/questions.mjs` |
| C3.scripts/role-questions.mjs | C1.Threads | Writes the questions of each role, the gaps and the conflicting wishes as a web page; its page parts are in `scripts/role-questions/`, the shared ones in `scripts/page/` | `file:scripts/role-questions.mjs` |
| C3.scripts/phase-gates.mjs | C1.Threads | Prints where each feature stands between the phase gates, what the program sees against its next gate, and what each criterion found | `file:scripts/phase-gates.mjs` |
| C3.checks/phase-gates.mjs | C1.Threads | Reads the criteria, the gate rows and the accepted uncertainties; says where a gate is missing or claims more than the documents show | `file:checks/phase-gates.mjs` |
| C3.scripts/failure-walk.mjs | C1.Threads | Prints the failures that each design names, the worst first, and the questions that nobody asked | `file:scripts/failure-walk.mjs` |
| C3.checks/failure-walk.mjs | C1.Threads | Reads the steps of the sequence diagrams and the rows of each failure walk; says which question is missing and which answer claims too much | `file:checks/failure-walk.mjs` |
| C3.scripts/joints.mjs | C1.Threads | Prints the joints of each feature in the order of joining, and the words that no test has tried | `file:scripts/joints.mjs` |
| C3.checks/joints.mjs | C1.Threads | Reads the joints, the messages of the sequence diagrams and the labels of the tests; says which connection has no row and which joint was added too early | `file:checks/joints.mjs` |
| C3.checks/role-questions.mjs | C1.Threads | Reads the questions of each role and compares their answers with the tests, the feature register and the specifications; says which rows break the form | `file:checks/role-questions.mjs` |
| C3.scripts/risks.mjs | C1.Threads | Writes the risk register as a web page; its page parts are in `scripts/risks/`, the shared ones in `scripts/page/` | `file:scripts/risks.mjs` |
| C3.checks/risks.mjs | C1.Threads | Reads the risk register with the scales and the priority table of its method; says which rows break the form | `file:checks/risks.mjs` |
| C3.scripts/budget.mjs | C1.Threads | Writes the budget as a web page; its page parts are in `scripts/budget/`, the shared ones in `scripts/page/` | `file:scripts/budget.mjs` |
| C3.checks/budget.mjs | C1.Threads | Reads the limits, the costs and what was paid, adds them up and compares them with the list of tools; says which rows break the form | `file:checks/budget.mjs` |
| C3.scripts/pages.mjs | C1.Threads | The list of all pages for people; writes them and their start page into one folder; the parts of the start page are in `scripts/pages/` | `file:scripts/pages.mjs` |
| C3.scripts/quality.mjs | C1.Threads | Writes the map of qualities as a web page; its page parts are in `scripts/quality/`, the shared ones in `scripts/page/` | `file:scripts/quality.mjs` |
| C3.checks/quality-map.mjs | C1.Threads | Reads the map of qualities with the requirements, norms, harms and uncertainties it leans on; says which lines break the form or are open past their point | `file:checks/quality-map.mjs` |
| C3.scripts/norms.mjs | C1.Threads | Writes the laws and norms as a web page; its page parts are in `scripts/norms/`, the shared ones in `scripts/page/` | `file:scripts/norms.mjs` |
| C3.checks/norms.mjs | C1.Threads | Reads the register of norms with the clause maps, the requirements that come from them and the qualities they ask for; says which rows the page would miss or show wrongly, and which gaps are late | `file:checks/norms.mjs` |
| C3.scripts/page.mjs | C1.Threads | What the commands that write a web page share: the state of the repository, and the template | `file:scripts/page.mjs` |
| C3.checks/lessons.mjs | C1.GitHub | The lessons index check | `file:checks/lessons.mjs` |
| C3.checks/handoffs.mjs | C1.GitHub | The handoff check: fixed form and word limit of each file in `docs/handoffs/` | `file:checks/handoffs.mjs` |
| C3.checks/records.mjs | C1.GitHub | The records check: stored files against their checksums and the register | `file:checks/records.mjs` |
| C3.scripts/outside-reviews.mjs | C1.Threads | Writes the types of outside review and the words that start them as a web page; its page parts are in `scripts/outside-reviews/`, the shared ones in `scripts/page/` | `file:scripts/outside-reviews.mjs` |
| C3.checks/outside-reviews.mjs | C1.Threads | Reads the types of outside review, their files and the reviews done; says what breaks the form | `file:checks/outside-reviews.mjs` |
| C3.scripts/incident-card.mjs | C1.Threads | Writes {{OWNER}}'s card for an incident as a web page without a script; its page parts are in `scripts/incident-card/` | `file:scripts/incident-card.mjs` |
| C3.checks/incident-card.mjs | C1.GitHub | Reads the card, the steps of the platform and the table of who decides; says what is missing or too long | `file:checks/incident-card.mjs` |
| C3.scripts/release-block.mjs | C1.Threads | Writes the file that stops releases after going back to an earlier version | `file:scripts/release-block.mjs` |
| C3.scripts/rehearsal.mjs | C1.Threads | Leads a thread through going back and restoring on a copy with invented data; keeps the state and the report in `dist/rehearsal/` | `file:packages/cloudflare/scripts/rehearsal.mjs` |
| C3.checks/rehearsal.mjs | C1.Threads | The steps of the rehearsal: the call of each, the check of its answer, the comparison of rows, the measured times | `file:packages/cloudflare/checks/rehearsal.mjs` |
| C3.scripts/ecosystem.mjs | C1.Threads | Writes the tools and suppliers, and what happens without each one, as a web page; its page parts are in `scripts/ecosystem/`, the shared ones in `scripts/page/` | `file:scripts/ecosystem.mjs` |
| C3.checks/ecosystem.mjs | C1.GitHub | Reads the tools and suppliers and compares them with what the repository uses; says which are missing | `file:checks/ecosystem.mjs` |
| C3.scripts/count-figures.mjs | C1.Threads | Adds yesterday's row to `figures.csv`, read from GitHub and the files of the repository | `file:scripts/count-figures.mjs` |
| C3.scripts/figures.mjs | C1.Threads | Writes the figures of each day as a web page; its page parts are in `scripts/figures/`, the shared ones in `scripts/page/` | `file:scripts/figures.mjs` |
| C3.checks/figures.mjs | C1.Threads | Says what each daily figure is read from, which row breaks the form, and what to look at | `file:checks/figures.mjs` |
| C3.scripts/closed-tickets.mjs | C1.Threads | Lists the closed review tickets that no outside review has confirmed | `file:scripts/closed-tickets.mjs` |
| C3.checks/packages.mjs | C1.GitHub | The check of the technology packages: choice, contract answers, files, exceptions to standards | `file:checks/packages.mjs` |
| C3.checks/pr-gates.mjs | C1.GitHub | Report gate and diagram gate G7 | `file:checks/pr-gates.mjs` |
| C3.checks/startup.mjs | C1.Threads | The start-up check: bundles the Worker and starts it in workerd | `file:packages/cloudflare/checks/startup.mjs` |
| C3.checks/write-protection.mjs | C1.Threads | Generated calls that show each write route refuses; an option, off by default | `file:checks/write-protection.mjs` |
| C3.scripts/new-advisories.mjs | C1.GitHub | Compares two package audits: which advisories a pull request adds | `file:scripts/new-advisories.mjs` |
| C3.scripts/init.mjs | C1.Threads | Fills the template's placeholders from `loop.config.json` | `file:scripts/init.mjs` |
| C3.scripts/mutate.mjs | C1.Threads | Two-way mutation runs of a fix | `file:scripts/mutate.mjs` |
| C3.checks/jitter.mjs | C1.Threads | Jitter preload and its runner | `file:checks/jitter.mjs` |
| C3.checks/claims.mjs | C1.GitHub | Decides on claims: leases, numbers, the claim gate | `file:checks/claims.mjs` |
| C3.scripts/claim.mjs | C1.Threads | Stores claims as Git refs; the `claim` command | `file:scripts/claim.mjs` |
| C3.scripts/watch-issue.mjs | C1.GitHub | Opens or updates the daily and nightly issues | `file:scripts/watch-issue.mjs` |
| C3.workflows/pr-gates.yml | C1.GitHub | Workflow "PR gates" | `file:.github/workflows/pr-gates.yml` |
| C3.workflows/pr-security.yml | C1.GitHub | Workflow "PR security": static rules, new advisories, secrets in commits | `file:.github/workflows/pr-security.yml` |
| C3.docs/templates/claims.yml | C1.GitHub | Workflow "Claims", installed and required on `main` in team mode | `file:docs/templates/claims.yml` |
| C3.docs/templates/load-test.js | C1.Threads | Load test and stress test for k6; a project copies it and names its own calls. Refuses any address that does not say it is prelive | `file:docs/templates/load-test.js` |
| C3.checks/reconcile.mjs | C1.GitHub | Decides what the Great Reconciler reports: claim pings, conflicts, the issue plan, the log | `file:checks/reconcile.mjs` |
| C3.scripts/reconcile.mjs | C1.GitHub | The `reconcile` command: one run on GitHub issues, contradiction reports, the sync list of changes | `file:scripts/reconcile.mjs` |
| C3.docs/templates/reconciler.yml | C1.GitHub | Workflow "Reconciler", installed in team mode; three runs per working day | `file:docs/templates/reconciler.yml` |
| C3.workflows/nightly.yml | C1.GitHub | Workflow "Nightly check" | `file:.github/workflows/nightly.yml` |
| C3.workflows/watch.yml | C1.GitHub | Workflow "Daily watch" | `file:.github/workflows/watch.yml` |
