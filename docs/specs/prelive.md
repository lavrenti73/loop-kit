# Prelive environment: the pattern

Every pull request runs in an isolated copy of the app before its merge: a Worker Preview per branch, bound to a prelive database and bucket, with paid services answered by a mock. This file is the pattern that ships with the loop kit. The app's own prelive work (its mock, its seed, its reset route) is specified in this file's last section when it is built.

Rules: [rules.md](../rules.md) s. 8, "Prelive". Check: A17 in [code-checks.md](../verification/code-checks.md). Diagram: DG-4.

## 1. What it delivers

- A push to any branch but `main` builds a Preview of the Worker. A merge to `main` deploys live. Both from Workers Builds.
- The Preview binds only the resources of `prelive/allow-list.json`. `main`'s guard checks that before the Preview deploys, so a branch cannot weaken its own check.
- The live deploy runs the guard with `--production` first: live never binds a prelive resource, and live files stay in the EU jurisdiction.
- Prelive data is test data. A thread may reset it without asking. It holds no copy of live data.
- Prelive makes no paid call. There is no model key in prelive; `APP_ENV` "prelive" makes the code answer from a mock. The one way to a paid service is the broker of section 13, after {{OWNER}}'s word.

## 2. Platform facts this rests on

Cloudflare documentation, `developers.cloudflare.com/workers/previews/` and its sub-pages. Read them again when you set this up, and record the date: the platform changes.

| # | Fact |
|---|---|
| PF1 | Previews do not inherit production settings. `vars`, storage bindings, service bindings and API bindings (`ai`, `browser`) must be declared in the `previews` block. `assets` stay top level |
| PF2 | A Durable Object class keeps its migration at the top level. Each Preview gets its own namespace and storage. Code that reads a namespace needs `previews.durable_objects.bindings`. A binding with `script_name` uses another Worker's deployed namespace |
| PF3 | D1 and R2 are shared by every Preview bound to the same database id or bucket name |
| PF4 | D1 migrations: one shared prelive database; apply a branch's migrations to it before checking its Preview |
| PF5 | A service binding from a Preview calls the bound Worker's deployed version: a production service binding copied into `previews` reads and writes production data |
| PF6 | Cron Triggers and routes target production only |
| PF7 | Secrets: Previews Base holds the secrets of new Previews; a later change reaches only new Previews. The dashboard can import names and values from production: never import the model key |
| PF8 | Preview URLs are public by default. Protect them with an Access application |
| PF9 | A Worker already on Workers Builds needs a one-time switch to Worker Previews (API: `POST /builds/workers/{script}/migrate_to_previews`) |
| PF10 | Paid plan: 500 Previews per Worker; at the limit the least recently deployed Preview is deleted |
| PF11 | Accepted `previews` keys include `kv_namespaces`, `workflows`, `queues.producers`, `tail_consumers`, `logpush`, `services`. Each can reach a production resource, so each must be in the allow list or absent |

## 3. Mechanism

1. **Push.** A thread pushes a commit to a PR branch. Workers Builds runs the Build command, then the Preview command. The Preview command fetches `main` and runs `main`'s script (section 5). Its first step is the guard, with `main`'s allow list, on the branch's `wrangler.jsonc`. A failing guard stops the build; nothing deploys.
2. **Migration.** The PR's migration owner applies its migration to the prelive database first, then reads `d1_migrations`.
3. **Check.** A Review thread runs A17 on the Preview at the PR head, after the branch holds `main`. The result is a PR comment.
4. **Promotion.** The merge. The production Deploy command runs the guard with `--production`, so a merge that would put a prelive resource or `APP_ENV` at the top level does not deploy.

## 4. Requirements

The requirements are catalogue rows, kept in `docs/requirements/nfr.md`; the copies below are for reading.

| ID | Requirement | Kind | Derived from | Allocated to | Verified by | Fails if |
|---|---|---|---|---|---|---|
| NF-PRE1 | A Preview binds prelive resources only | NF | Claude's choice | C3.checks/prelive-guard.mjs, C2.Preview | Test | The guard passes a `previews` block that differs from the allow list |
| NF-PRE2 | Live never binds a prelive resource, live files stay in the EU, and only `main` deploys to live | NF | Claude's choice | C3.checks/prelive-guard.mjs, C2.R2 | Test | `--production` passes with APP_ENV, a prelive resource or a non-EU bucket at the top level, or on a build of another branch |
| NF-PRE3 | A branch cannot weaken the check of its own Preview | NF | Claude's choice | C1.WorkersBuilds | Test | The Preview command deploys with a branch's weakened guard or widened allow list |
| NF-PRE4 | A deployed Preview holds the allow-listed bindings and only the owner and the threads reach it | NF | Claude's choice | C3.checks/prelive-bindings.mjs, C1.Access | Test | `checks/prelive-bindings.mjs` passes API reads that show another binding or a wider policy |
| NF-PRE5 | A Preview build runs no file of its branch and reads files of its checkout only | NF | Claude's choice | C3.scripts/preview-deploy.sh, C3.scripts/build-inputs.mjs, C1.WorkersBuilds | Test | The script uploads a branch that imports a file outside the checkout, or a file of the branch or of its packages runs during the build |

## 5. Configuration

`wrangler.jsonc` holds a `previews` block equal to `prelive/allow-list.json`, field by field. Workers Builds, set by a thread through the Cloudflare API connector (rules s. 2), or by {{OWNER}} at first set-up:

| Setting | Value |
|---|---|
| Build command (live) | `[ "$SKIP_DEPENDENCY_INSTALL" = "1" ] && npm ci --ignore-scripts` (add `&& npm run build` when the app has a page) |
| Build command (Previews) | `[ "$SKIP_DEPENDENCY_INSTALL" = "1" ]` |
| Build variable `SKIP_DEPENDENCY_INSTALL` | `1` |
| Deploy command (production, `main`) | `[ "$WORKERS_CI_BRANCH" = "main" ] && node checks/prelive-guard.mjs --production && npx wrangler deploy` |
| Preview command (other branches) | `/usr/bin/git -c safe.bareRepository=explicit fetch --depth=1 origin refs/heads/main && /usr/bin/git show FETCH_HEAD:scripts/preview-deploy.sh > /tmp/preview-deploy.sh && /bin/sh /tmp/preview-deploy.sh` |
| Build cache (Previews) | Off |
| Root directory | `/` |
| Non-production branch builds | On |

The Preview command is the constant `PREVIEW_DEPLOY` of `checks/prelive-bindings.mjs`, and `checkPreviewSettings` compares every Preview's settings with it (weekly R13).

Workers Builds also installs packages by itself before the build command, with their scripts. The variable turns that off, and both build commands fail without it (Cloudflare docs, "Build image", read 2026-12-23). Wrangler needs no install script: its bundler and runtime ship as ready packages.

### What the Preview command does

A Preview build runs before any review, and the build holds a deploy credential. So `main`'s copy of `scripts/preview-deploy.sh` does every step, and no step runs a file of the branch (NF-PRE5):

1. `main`'s guard compares `wrangler.jsonc` with `main`'s allow list, and the Worker's name with the one on `main`. It refuses a key that runs a command or changes what the bundle reads, and files that Wrangler reads for its own settings.
2. No symbolic link may lead out of the checkout.
3. `main`'s tools are installed from `main`'s lockfile, apart from the branch.
4. The branch's packages are installed: from the npm registry only, scripts off, without the branch's `.npmrc`, by an npm of a fixed version and checksum. The links are checked again.
5. `main`'s page builder runs, when there is one (below). The guard then runs once more, on what the folder now holds.
6. A trial bundle lists the files it read. One outside the checkout stops the Preview.
7. `main`'s version of Wrangler uploads the Preview.

What follows for a branch:

- A new version of Wrangler, or a changed step of the script, has effect on Previews after its merge.
- A package from git, from a web address or from a folder does not install in a Preview.
- The code cannot import a `.txt`, `.html`, `.sql`, `.bin` or `.wasm` file as a module: the list of step 6 does not name where such a file came from. JSON works.
- A framework that writes `.wrangler/deploy/config.json`, such as the Cloudflare Vite plugin, does not deploy, to live either. That file replaces `wrangler.jsonc`, so the guard would check a file that is not used.
- A new name for the Worker goes to `main` first.
- A top-level key of `wrangler.jsonc` that the guard does not know is refused. Add it to `PREVIEW_KEYS` on `main` first.

**A page that needs a build.** Live runs `npm run build`. A Preview must not, because that command is the branch's own. The app adds `scripts/build-page.mjs` on `main` first. It gets the checkout's folder as `PAGE_ROOT` and an empty environment. It builds the page from the branch's sources and runs none of them: no plugin, configuration or script file of the branch. It passes the list of files it read to `assertInside` of `scripts/build-inputs.mjs`. The result goes to the folder that `assets.directory` names. Let `npm run build` call the same file.

Changing the allow list: a change of `prelive/allow-list.json` on `main`, by pull request, reviewed under A1. The guard itself changes the same way.

## 6. Access on Previews

- Access is attached to the Worker itself, never to a host name. A wildcard such as `*-<worker>.<subdomain>.workers.dev` also matches the version addresses of the live Worker, and an application on a host name goes before one on the Worker (Cloudflare docs, "Cloudflare Access", read 2026-12-23).
- One self-hosted application has the destination `preview_worker` with the Worker's id, and two policies: allow {{OWNER}}'s email; service auth for one service token, `<slug>-prelive-threads`.
- The cloud environment of the Claude project allows the host pattern and adds the service token's two headers to requests there (an environment network secret), so threads reach every Preview with no per-PR step.
- The application of live has the destination `worker`: it covers every address of the Worker. It admits no service token. `checkAccess` of `checks/prelive-bindings.mjs` fails otherwise.
- Cloudflare's page does not say which of the two applications covers a version address, nor how `worker` and `preview_worker` rank. The checks of SETUP.md step 5 show both, and weekly step R11 repeats them.
- Access on a Worker refuses WebSocket connections. An app that needs them asks for a decision first, because an application on a host name brings the wildcard back.

## 7. Migrations on two databases

One migration owner at a time, the Build thread of the PR (rules s. 4).

| Step | Owner does | Record |
|---|---|---|
| 1 | Reads `d1_migrations` on prelive and on live | Counts in the PR report |
| 2 | Applies the file to prelive: its statements plus `INSERT INTO d1_migrations (name)` | File, SHA-256, time, count after |
| 3 | Asks the Review thread for A17 on the Preview | A17 comment |
| 4 | Applies the same file to live under the rules of s. 7 | Same fields |
| 5 | Merge of the cleared commit id, deploy check, A9 | As in rules s. 7 |

- A deleting migration may be applied to prelive without asking. On live it needs {{OWNER}}'s word for that one change.
- A PR closed unmerged leaves its migration in prelive. Its owner resets prelive before the next migration owner starts.
- Prelive and live differ only by migrations of open PRs. The weekly run reports any other difference (R10).

## 8. Seed and reset

- `prelive/seed.sql`: public, made-up rows only, with fixed ids so checks can name them. It creates `prelive_marker`, a table no migration creates, so live never has it.
- Reset: check that `prelive_marker` exists; drop triggers, views and tables except `d1_migrations`; empty `d1_migrations`; apply every migration of `main`; run the seed. The reset refuses a database without the marker and refuses the live database id.
- If the API connector cannot import into D1, run the same steps inside the Worker: a signed-in `POST /api/prelive/reset` that answers 404 unless `APP_ENV` is prelive. Specify it when the app needs it.

## 9. The prelive check (A17)

Run by a Review thread that did not build the slice, on the PR head, after the branch holds `main`, before the merge request. All steps are free.

- P0 Build: the Preview build at the head is green; its log shows `main`'s guard passing, the three "build inputs" lines, and no unexplained file under "not in git:"; every Preview's build settings equal the base.
- P1 Access, by API read: `node checks/prelive-bindings.mjs worker.json deployment.json live.json apps.json` passes.
- P2 Bindings: the same command; `GET /api/health` on the Preview says prelive; prelive `d1_migrations` count equals the repository's at the head.
- P3 Smoke: the app's main pages and routes on the Preview, with the seed.
- P4 Mocked run: one paid flow end to end on the mock; prelive's ledger holds its rows at cost 0; live holds none.

## 10. Owner's steps (once)

Listed with clicks in SETUP.md, step 5: create the prelive database and bucket (or let a thread do it), the Access application and its service token, the environment's network secret.

## 11. Fallback

When Previews fail for a platform reason, the loop runs as before prelive: the coordinator may skip the check (rules s. 3). The line "Prelive check" of the pull request says "skipped", by whom and why, and the evening list names it. The same code is tested on the live app right after the merge. A check that ran and failed is not this case.

## 12. Cost

Claude's estimate, not measured: Previews are included in the Workers paid plan; prelive D1 and R2 stay inside the free allowances for test data; no model calls.

## 13. Unreviewed code is untrusted

Threat model rows 9, 10 and 12 (boundary B9). A Preview runs a branch's code before anyone has read it. Code on any branch but `main` may be hostile, whoever pushed it: a thread can be steered by text it read, and a package can change. So the question for each thing a Preview gets is what the worst code could do with it.

| A Preview gets | The worst that code can do | The bound |
|---|---|---|
| Prelive D1 and R2 | Read, change and delete everything in them, for all Previews at once | Made-up rows only, never a copy of live data; reset without asking (section 8) |
| Storage and requests on the account | Fill the bucket, use up the plan's allowance, slow other Previews | R12 and R13 list the use each week. No hard limit is set here: Cloudflare bills use above the plan |
| The network | Send what it holds to any address | It holds test data and no key |
| Requests of threads, with the headers of the service token | Possibly read the token: Cloudflare's page on service tokens does not say whether they are removed before the code runs (read 2026-12-23) | The token opens Previews only. Live refuses it (R11). It rotates (CR-2) |
| The sign-in of {{OWNER}} on a Preview | Act as {{OWNER}} on that Preview; show a false page | Preview data only. Never type a secret into a Preview |
| The build, before the Preview runs | Use or copy the build token, which can deploy | No file of the branch runs, and the bundle holds files of the checkout only (section 5, NF-PRE5). The rest is risk RSK-3 |

- **A new binding, variable or secret** for Previews gets a row here in the pull request that changes `prelive/allow-list.json`. A thing without a bound is not given.
- **Paid services go through a broker.** The key never enters a Preview. When a check needs a real paid answer, a small Worker, deployed from `main`, holds the key. It accepts a fixed list of calls, counts them, and refuses above a day cap in its own store. The Preview reaches it by a service binding, which calls the deployed version (PF5), so a branch cannot change it.
- **The broker is a feature of its own:** a specification, a review, a row in the allow list, and {{OWNER}}'s word on the cap (rules s. 3). The kit ships none. A Preview must not be able to raise the cap or to name another model than the list holds.

## 14. The app's own prelive parts

To be specified by the app's Architecture thread when it first needs them: the mock of each paid service (and its refusal and empty answers), the seed rows, the reset route.
