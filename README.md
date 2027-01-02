# Loop kit

A template repository for building an app with a Claude coordinator project and typed threads: "the loop". It holds the way of working and its checks, not an app. The core says what must be true; a technology package says how one platform or language makes it true. The first packages are Cloudflare and JavaScript. It was extracted from the first app built this way, with its features, prompts and data left out.

## What is in it

| Part | Where | What it does |
|---|---|---|
| Rules | `docs/rules.md` | Thread types, gates, the review loop on another model, the stop point, docs to `main` and code by pull request |
| Requirements and V&V | `docs/requirements/`, `docs/verification/` | Feature register, NF catalogue, needs and requirements with "Fails if", trace method and matrix, review activities A1 to A17, list of harms with the proof against each |
| Architecture | `docs/architecture/` | Component catalogue, the five views, diagram register DG-1 to DG-12, starter diagrams, data-flow diagram |
| Risk | `docs/risk/` | FMEA risk method (S, O, D, AIAG-VDA Action Priority), register with 21 seed risks, threat model by boundary |
| Norms | `docs/requirements/norms.md` | Normative framework and the NFR loop NL1 to NL6 |
| Improvement | `docs/improvement/` | PDCA cycle and lessons, with 11 inherited lessons |
| Operations | `docs/operations/` | The weekly run: R1 to R15, registers, V1 to V6, monthly part L. Credential inventory with four rotation dates a year. Option: overnight stall check |
| Incidents and recovery | `docs/operations/incidents.md`, `packages/cloudflare/recovery.md` | Five steps when something goes wrong live, who decides each, how to go back to the previous version and restore data, and the owner's card. After going back, a file stops releases. The steps are read from documentation; `npm run rehearsal` leads through a first try, which nobody has done |
| Outside reviews | `docs/reviews/external/README.md` | Instructions for a reviewer from another maker: seven types with one file each, how closed tickets are checked again, and how the findings are triaged |
| Progress | `docs/operations/progress/` | Daily count of issues opened, closed and open; the limit on open faults reads it |
| Ecosystem | `docs/architecture/ecosystem.md` | Every tool and supplier, what it can reach, and what happens if it closes, gets too expensive or changes its terms; a check compares it with the code |
| Technology packages | `packages/` | The contract of twelve requirements for a platform, and the packages Cloudflare and JavaScript, each with its answers and open gaps |
| Standards | `docs/standards/` | Rules for code, screens and architecture, with a number each; the project's own values, rules and exceptions |
| Prelive (Cloudflare) | `packages/cloudflare/prelive.md`, `prelive/`, `packages/cloudflare/checks/prelive-*.mjs` | Worker Previews bound to prelive D1 and R2 in the EU, guarded from `main` |
| Checks | `checks/`, `scripts/` | Trace gates G1 to G8, PR gates (report and G7 diagram gate), lessons index check, two-way mutation, jitter runner, Semgrep rules, start-up check in Cloudflare's runtime. Option: write protection per operation |
| Door of roses | `scripts/roses.mjs`, `scripts/roses/`, `checks/trace/map.mjs` | A clickable map of every requirement: need, architecture, drawings, code and checks, on one page made from the project's own files |
| Pages for people | `scripts/pages.mjs`, `scripts/figures/`, `scripts/risks/`, `scripts/budget/`, `scripts/questions/`, `scripts/role-questions/`, `scripts/outside-reviews/`, `scripts/ecosystem/`, `scripts/quality/`, `scripts/norms/`, `scripts/incident-card/` | The owner's start page with every page behind it: the figures of each day, what can go wrong, which laws and norms apply, how good the app has to be, what it costs, what each person wants to know, what the checks prove, the outside reviews, what to do when something goes wrong live, the tools and suppliers, Door of roses. Made from the files of `docs/`, never edited by hand |
| Workflows | `.github/workflows/` | Check (by hand), PR gates, PR security, daily advisory watch, nightly check |
| Team mode (off by default) | `docs/team-guide.md`, `docs/team-work.md`, `scripts/claim.mjs`, `checks/claims.mjs`, `docs/templates/claims.yml` | One holder per requirement and per resource that Git cannot merge; stalled claims can be taken over; a holder that lost its claim cannot merge |
| Great Reconciler and sync (team mode) | `docs/team-work.md` s. 9 and 10, `scripts/reconcile.mjs`, `checks/reconcile.mjs`, `docs/templates/reconciler.yml` | Three times per working day: pings holders of stalled claims and reports conflicts in issues, which go to the owner only when the people cannot solve them; tells each coordinator what changed since its last sync |
| Starter app | `src/index.js`, `migrations/`, `wrangler.jsonc` | A health route (F001) and a settings table, enough for every gate to run |

## The loop for a team

![The Loop for a team: engineers 1 to n, GitHub as the authority, the Great Reconciler, and one engineer enlarged](docs/architecture/diagrams/team-loop.svg)

Each engineer has their own Claude project: a coordinator and typed threads, with local copies that can fall behind. GitHub is the only shared state. Claims give one holder per requirement; the Great Reconciler finds stalled claims and conflicts, and sends the owner only what stays open. Method: [docs/team-work.md](docs/team-work.md); guide for each person: [docs/team-guide.md](docs/team-guide.md).

## Starting a new app

You do not share this repository. Each app gets its own copy; `loop-kit` stays the master.

1. **Owner:** on this repository, "Use this template", Private, named as the new app's slug. Threads cannot create repositories.
2. **Owner:** create a new Claude project. Add the new repository, and connect GitHub and Cloudflare.
3. Ask its coordinator: "bootstrap <app name> with the loop". The `bootstrap-loop` skill (saved once on the owner's Claude account, so it works in every project) asks five questions: name, owner, Cloudflare account, whether the app calls Claude, models. It then fills `loop.config.json`, creates the D1 databases and R2 buckets, and sets up builds, Previews, Access and the weekly run.
4. **Owner:** the steps only a person can do, sent as one list with a check each: two-factor sign-in, the Cloudflare GitHub app, the Access service token, the Claude environment's network secret, the model API key if the app needs one.

Every step, with its check, is in [SETUP.md](SETUP.md). The instructions to paste into the project are in [PROJECT-INSTRUCTIONS.md](PROJECT-INSTRUCTIONS.md).

## Improving the loop

Change the loop here first, by pull request. Apps made earlier do not follow on their own: each one takes the change by its own pull request. The kit has no daily count, so a Method thread writes its trace matrix after a merge.

## Commands

| Command | Does |
|---|---|
| `npm run closed-tickets` | Lists the closed review tickets that wait for a second look by an outside review |
| `npm run init` | Fills placeholders from `loop.config.json`; can run again |
| `npm run check` | Lint, Semgrep rules and their tests, all Node tests |
| `npm run trace -- --write` | Regenerates `docs/verification/trace-matrix.md`; the daily count only, and once at set-up |
| `npm run roses` | Writes Door of roses, the clickable trace map, to `dist/door-of-roses.html`; `-- --notes` lists what it cannot place |
| `npm run questions` | Writes the testing questions and the role of each method as a web page, `dist/test-questions.html`; `-- --notes` lists what to look at |
| `npm run outside-reviews` | Writes what each outside review answers, when it was last done, and the words that start it, as a web page, `dist/outside-reviews.html`; `-- --notes` lists the types never done |
| `npm run count-figures` | Adds yesterday's row to `docs/operations/progress/figures.csv`: the night run, its tests and minutes, what our own reviews found and missed, the questions answered; the daily count only |
| `npm run figures` | Writes the figures of each day as a web page with graphs, `dist/figures.html`; `-- --notes` lists what to look at |
| `npm run release-block` | Says whether releases are blocked; with `-- --incident <n> --version <id>` writes the file that blocks them after going back to an earlier version |
| `npm run rehearsal` | Leads through going back and restoring on a copy with invented data, with a clock, and writes a report |
| `npm run incident-card` | Writes what the owner does when something goes wrong live as one page to print, `dist/incident-card.html`; `-- --notes` lists what to look at |
| `npm run ecosystem` | Writes the tools and suppliers, and what happens without each one, as a web page, `dist/ecosystem.html`; `-- --notes` lists what to look at |
| `npm run role-questions` | Writes the questions of each role, and whether the data answers them, as a web page, `dist/role-questions.html`; `-- --notes` lists what to look at |
| `npm run quality` | Writes the map of qualities as a web page, `dist/quality.html`: 40 parts of ISO/IEC 25010:2023 and four more, each needed, not needed or open (`docs/requirements/quality-map.md`); `-- --notes` lists what to look at |
| `npm run norms` | Writes the laws and norms as a web page, `dist/norms.html`: which apply and why, what covers them, what is missing, when to look again; `-- --notes` lists what to look at |
| `npm run budget` | Writes the budget as a web page, `dist/budget.html`; `-- --notes` lists what waits for the owner, old prices and months without a payment |
| `npm run risks` | Writes the risk register as a web page, `dist/risks.html`; `-- --notes` lists what waits for the owner and which reviews are late |
| `npm run pages` | Writes all pages for people, with their start page, to `dist/pages/` |
| `npm run phase-gates` | Prints where each feature stands between business needs, product needs, system requirements, architecture, code and joined parts, and what the program sees against its next gate (`docs/verification/phase-gates.md`); `-- --counts` shows what each criterion found |
| `npm run failure-walk` | Prints how each step of a design can fail, what happens then and how we would notice, the worst first, and what nobody asked yet (`docs/risk/failure-walk.md`) |
| `npm run joints` | Prints the connections between the parts of each feature in the order in which they are joined, and what no test has tried yet (`docs/verification/integration.md`) |
| `npm run pr:gates -- --pr <n>` | Runs the PR gates on one pull request |
| `npm run claim -- status` | Team mode: lists who holds what; `take`, `wait`, `release` and the others are in `docs/team-work.md` section 4 |
| `npm run reconcile -- changes --since <commit>` | Team mode: what changed on `main` since a sync, grouped by who must be told; `run`, `report` and the others are in `docs/team-work.md` section 10 |
| `npm run mutate` | Two-way mutation run of a fix |
| `npm run check:jitter -- <test file>` | Runs a test 15 times under timing jitter |
| `npm run guard` | Prelive guard on `wrangler.jsonc` (`-- --production` for live) |
