# Loop kit

A template repository for building an app on Cloudflare with a Claude coordinator project and typed threads: "the loop". It holds the way of working and its checks, not an app. It was extracted from the first app built this way, with its features, prompts and data left out.

## What is in it

| Part | Where | What it does |
|---|---|---|
| Rules | `docs/rules.md` | Thread types, gates, the review loop on another model, the stop point, docs to `main` and code by pull request |
| Requirements and V&V | `docs/requirements/`, `docs/verification/` | Feature register, NF catalogue, needs and requirements with "Fails if", trace method and matrix, review activities A1 to A17 |
| Architecture | `docs/architecture/` | Component catalogue, diagram register DG-1 to DG-10, starter diagrams, data-flow diagram |
| Risk | `docs/risk/` | FMEA risk method (S, O, D, AIAG-VDA Action Priority), register with 14 seed risks, threat model by boundary |
| Norms | `docs/requirements/norms.md` | Normative framework and the NFR loop NL1 to NL6 |
| Improvement | `docs/improvement/` | PDCA cycle and lessons, with 11 inherited lessons |
| Operations | `docs/operations/run-process.md` | The weekly run: R1 to R15, registers, V1 to V6, monthly part L |
| Prelive | `docs/specs/prelive.md`, `prelive/`, `checks/prelive-*.mjs` | Worker Previews bound to prelive D1 and R2 in the EU, guarded from `main` |
| Checks | `checks/`, `scripts/` | Trace gates G1 to G8, PR gates (report and G7 diagram gate), lessons index check, two-way mutation, jitter runner, Semgrep rules |
| Workflows | `.github/workflows/` | Check (by hand), PR gates, daily advisory watch, nightly check |
| Starter app | `src/index.js`, `migrations/`, `wrangler.jsonc` | A health route (F001) and a settings table, enough for every gate to run |

## Start

Read [SETUP.md](SETUP.md). In short: make a private repository from this template, fill `loop.config.json`, run `npm ci && npm run init && npm run check`, create the Cloudflare resources, connect Workers Builds and Access, paste [PROJECT-INSTRUCTIONS.md](PROJECT-INSTRUCTIONS.md) into a new Claude project, and schedule the weekly run.

A Claude skill, `bootstrap-loop`, walks a coordinator through the same steps.

## Commands

| Command | Does |
|---|---|
| `npm run init` | Fills placeholders from `loop.config.json`; can run again |
| `npm run check` | Lint, Semgrep rules and their tests, all Node tests |
| `npm run trace -- --write` | Regenerates `docs/verification/trace-matrix.md` |
| `npm run pr:gates -- --pr <n>` | Runs the PR gates on one pull request |
| `npm run mutate` | Two-way mutation run of a fix |
| `npm run check:jitter -- <test file>` | Runs a test 15 times under timing jitter |
| `npm run guard` | Prelive guard on `wrangler.jsonc` (`-- --production` for live) |
