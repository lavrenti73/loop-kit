# Technology packages

The core of the loop says what must be true. A technology package says how one platform or one language makes it true, and how that is checked.

| Kind | Answers | Today |
|---|---|---|
| Platform | The contract below: deploy, test copies, sign-in, data, records of change | [cloudflare](cloudflare/README.md) |
| Language | Which tools check the code: lint, tests, static rules, package audit | [javascript](javascript/README.md) |

Platform and language are two packages because each can change without the other. The loop's own tools (`checks/`, `scripts/`) run on Node, whatever the app is written in. They belong to the core.

## 1. Which package a project uses

`packages` in `loop.config.json` names one platform and one language. `npm run init` stops on a name without a folder here. `checks/packages.test.mjs` (NF-OPS29) checks the choice, the answers and the files.

A package holds what the kit owns. What an app fills or changes stays at the root, also when only one platform reads it: `wrangler.jsonc`, `prelive/`, `migrations/`, `src/`.

Files of a package change by pull request, its documents included. They are not under `docs/`.

## 2. The contract of a platform package

The README of a platform package answers every row: the mechanism, the check, and the gap that stays open. An empty gap is written "None known".

| ID | What must be true |
|---|---|
| PK1 | Unreviewed code never reaches the credential that deploys |
| PK2 | Live is always a build of `main`, and this can be shown |
| PK3 | A branch cannot weaken the deploy check that judges it |
| PK4 | Each pull request runs in a prelive copy that shares no data, key or storage with live |
| PK5 | Sign-in protects live and the prelive copies, and the threads' credential opens prelive copies only |
| PK6 | Code that the real runtime refuses is found before the merge |
| PK7 | Live data stays in the region that {{OWNER}} chose |
| PK8 | Lost or damaged live data can be restored, within a stated time |
| PK9 | Database changes run in order, on prelive first, and are recorded |
| PK10 | Every cloud change leaves a log entry that its author cannot edit |
| PK11 | Threads hold the smallest permission that works, and the steps only a person can do are listed |
| PK12 | Resources and their use can be listed, so that an unknown one is noticed |

A row states a result, never a mechanism of one platform.

## 3. Status

- **Draft:** written, and no real project has passed all twelve checks.
- **Proven:** one real project has passed all twelve. The README names the date and where the evidence is, without the project's private facts.

A new project takes a Draft package only on {{OWNER}}'s word. A change of the mechanism of a row sets the package back to Draft until the check of that row has passed again.

## 4. Standards

Rules for code, screens and architecture have three layers: the core in `docs/standards/`, a package in `packages/<name>/standards.md`, the project in [docs/standards/project.md](../docs/standards/project.md). A project adds or tightens rules there. An exception to a rule of the core or a package needs a row there.

## 5. A new package

Write one when a real project needs it, not before: the safeguards come from use. Copy the headings of an existing README, answer every row, and list the gaps. Then move into the core only what both platforms share.

Core scripts that still read Cloudflare's configuration or names directly, and need an interface at that point: `checks/trace/gates.mjs` (G3), `checks/pr-gates.mjs` (G7), `checks/trace/ops.mjs`, `checks/trace/recorder.mjs`, `scripts/init.mjs`. So do the Cloudflare parts of `SETUP.md`, `PROJECT-INSTRUCTIONS.md`, `docs/operations/run-process.md`, `docs/verification/code-checks.md`, the risk register and the threat model.
