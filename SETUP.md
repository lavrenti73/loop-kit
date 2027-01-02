# Setting up a new app on the loop

This file brings up a new app on the loop, from an empty GitHub account to the first weekly run. Steps marked **Owner** need a person: billing, sign-in, members, tokens. Every other step can be done by a Claude thread, or by the `bootstrap-loop` skill run by the coordinator.

Each step ends with **Check**: what to look at to know it worked.

Platform facts here were read in December 2026. Cloudflare and GitHub change their pages; if a path is gone, search the provider's documentation for the named feature.

## 0. What you need

| Item | Why | Cost (December 2026, check before) |
|---|---|---|
| GitHub account | The repository, pull requests, issues, Actions | Free plan is enough; Actions in a private repository: machine time worth $12 a month is free, about 2,000 minutes. The daily and nightly workflows use about 330 minutes, plus about 3 per push to a pull request that is not a draft (Claude's estimate, not measured) |
| Cloudflare account on the Workers Paid plan | Workers, D1, R2, Workers Builds, Worker Previews, Access | Workers Paid, about $5 a month; Access free for up to 50 users |
| Claude plan with projects and Claude Code on the web | The coordinator project and its threads | Your plan |
| Anthropic Console account (only if the app calls Claude) | The app's model key and prepaid credits | Prepaid; turn automatic reload off |

These costs stand as rows in `docs/operations/budget.md`, with the date on which each price was read. From set-up on, that file counts and this table does not.

## 1. Owner: secure the accounts (about 10 minutes)

1. Turn on two-factor sign-in on GitHub (Settings, Password and authentication), Cloudflare (My Profile, Authentication) and the Anthropic Console.
2. In the Anthropic Console, billing: turn automatic reload off. The prepaid balance is then the hard spending cap.

**Check:** each provider shows two-factor as on. This closes risk RSK-4 in the register.

## 2. Repository from the template

1. **Owner** (or a thread with GitHub access): on GitHub, open the `loop-kit` repository, choose "Use this template", "Create a new repository". Make it private. Name it as the app's slug.
   With the GitHub CLI: `gh api repos/<owner>/loop-kit/generate -f owner=<owner> -f name=<slug> -F private=true`.
2. In a Claude Code session on the new repository, edit `loop.config.json`: app name, slug, owner's name (as it should appear in the rules), time zone, GitHub owner and repository, the technology packages (`packages`; only Cloudflare and JavaScript exist, and while a README under `packages/` says "Status: Draft", ask the owner whether to use it), Cloudflare names. Leave the database ids and the account id empty for now.
3. Run:
   ```
   npm ci
   npm run init        # fills the placeholders; lists those still open
   rm -f docs/handoffs/2*.md   # the kit's own handoffs; the app starts with none
   npm run trace -- --write   # regenerates the trace matrix with the app name
   npm run check       # lint, Semgrep rules and their tests, all Node tests
   ```
4. Create the labels the loop uses:
   ```
   labels=(finding check "run log" "ops change" refuted unproven "fix: code" "fix: dashboard"
     "severity: critical" "severity: high" "severity: medium" "severity: low" "severity: question" "activity: run"
     "own review: missed" "own review: knew" "own review: not asked")
   for n in $(seq 1 17); do labels+=("activity: A$n"); done
   for l in "${labels[@]}"; do
     gh api repos/<owner>/<slug>/labels -f name="$l" -f color=ededed >/dev/null || true
   done
   gh api --paginate repos/<owner>/<slug>/labels --jq '.[].name'   # read back
   ```
5. Commit to `main`: "Start <app> from the loop kit". This first commit holds code and docs together; from now on they are separate (rules s. 2).

**Check:** `npm run check` passes; `npm run init` prints only `liveDatabaseId` and `preliveDatabaseId` as open; the read back lists all 34 labels, among them `activity: A1` to `activity: A17`, and no label `activity:` or `A1`. `docs/handoffs/` holds only its README.

Sections 3 to 5 belong to the platform package [cloudflare](packages/cloudflare/README.md).

## 3. Cloudflare resources (a thread through the connector, or wrangler)

Create four resources. D1 in Western Europe; R2 in the EU jurisdiction.

| Resource | Name (from `loop.config.json`) | API, through the Cloudflare connector | wrangler |
|---|---|---|---|
| Live database | `cloudflare.liveDatabase` | `POST /accounts/{a}/d1/database` with `name`, `primary_location_hint: "weur"` | `npx wrangler d1 create <name> --location weur` |
| Prelive database | `cloudflare.preliveDatabase` | same | same |
| Live bucket | `cloudflare.liveBucket` | `POST /accounts/{a}/r2/buckets` with header `cf-r2-jurisdiction: eu` | `npx wrangler r2 bucket create <name> --jurisdiction eu` |
| Prelive bucket | `cloudflare.preliveBucket` | same | same |

Then:

1. Write both database ids and the account id into `loop.config.json`; run `npm run init` again. No placeholder should remain.
2. Apply `migrations/` to both databases (rules s. 7: read `d1_migrations` first, record each file's SHA-256).
3. Run `prelive/seed.sql` on the prelive database only.
4. Record each creation in a decision record or an `ops change` issue (rules s. 2).

**Check:** `npm run guard -- --production` passes; `d1_migrations` holds the same rows in both databases; `prelive_marker` exists only in prelive.

## 4. Workers Builds and Worker Previews

1. **Owner:** in Cloudflare, Workers and Pages, create the Worker from the repository ("Import a repository"). This authorises the Cloudflare GitHub app on the one repository; only a person can grant it.
2. A thread sets the build configuration through the connector (`PUT /builds/workers/{tag}/...`), or the owner in Settings, Build:

   | Setting | Value |
   |---|---|
   | Build command, live | `[ "$SKIP_DEPENDENCY_INSTALL" = "1" ] && npm ci --ignore-scripts` (add `&& npm run build` when the app has a page) |
   | Build command, Previews | `[ "$SKIP_DEPENDENCY_INSTALL" = "1" ]`: it installs and builds nothing. The Preview command installs after the guard. It builds a page only when `main` holds `scripts/build-page.mjs` ([prelive.md](packages/cloudflare/prelive.md) s. 5) |
   | Root directory | `/`, for live and Previews: the script runs at the top of the repository |
   | Build variable `SKIP_DEPENDENCY_INSTALL`, live and Previews | `1`: without it, Workers Builds installs first by itself, with install scripts. The build command then fails |
   | Build watch paths, exclude | `docs/operations/progress/*` and `docs/verification/trace-matrix.md`: the daily count then causes no deploy (lesson L008) |
   | Deploy command | `[ "$WORKERS_CI_BRANCH" = "main" ] && node packages/cloudflare/checks/prelive-guard.mjs --production && npx wrangler deploy` |
   | Non-production branch builds | On |
   | Preview command | `/usr/bin/git -c safe.bareRepository=explicit fetch --depth=1 origin refs/heads/main && /usr/bin/git show FETCH_HEAD:packages/cloudflare/scripts/preview-deploy.sh > /tmp/preview-deploy.sh && /bin/sh /tmp/preview-deploy.sh` |
   | Build cache, Previews | Off (`build_caching_enabled` false in `previews_base_config`): `main` and all branches share it |

   A deploy step that fails with no message was not a build of `main`: the first part of the command stopped it. Start a production build through the API with `"branch": "main"`, not with a commit hash alone.

   For a project that already runs: the settings of a kit before 2026-12-23 name other paths. Follow [update-from-kit.md](docs/operations/update-from-kit.md) s. 3a: the merge comes first, because both commands read `main`. Then change the settings, with `?patch_existing_previews=true` so that existing Previews get them too, and read them back with `checkPreviewSettings`. A branch that began before the merge brings `main` in and pushes again.

   Never start a branch build with `POST /builds/workers/{tag}/builds`. That endpoint runs the production command on any branch it is given. Build a Preview again with a push, or with `POST /builds/workers/{tag}/previews/{preview_id}/builds` and a commit hash.
3. If the Worker existed before Previews: `POST /builds/workers/{tag}/migrate_to_previews` once.

**Check:** a push to `main` gives a green "Workers Builds" check on the commit; a push to a test branch builds a Preview whose log shows "prelive guard: passed", then "build inputs (links)" twice, "build inputs (inputs)" and the upload. The line "left out of the search path:" shows what the script removed; it is usually empty. Under "not in git:" stands `node_modules/` and nothing you cannot explain. Then start one build of the test branch, with no unreviewed change on it, through `POST /builds/workers/{tag}/builds`: it must fail, and live must keep its version.

## 5. Access

Attach Access to the Worker itself, not to host names. A wildcard on host names also matches version addresses of the live Worker, so the threads' token would open them. Source: Cloudflare docs, "Cloudflare Access" for Workers, read 2026-12-23.

1. **Owner:** create the service token `<slug>-prelive-threads` (Zero Trust, Access, Service credentials). Only a person creates tokens. Copy its client id and secret once. Its row in `docs/operations/credential-inventory.md` is CR-2; check the other rows there and delete those that the app does not have. Enter the date each value was made under "Last rotated".
2. **Owner:** live. In Workers and Pages, open the Worker, tab Access, "Protect this Worker behind Access", "All traffic" (destination type `worker`). Policy: allow the owner's email. No service token. It covers every address of the Worker.
3. **Owner:** Previews. In Zero Trust, Access, Applications, add a second self-hosted application. Its destination is the same Worker, preview deployments only (destination type `preview_worker`). Two policies: allow the owner's email; service auth for the token of step 1.
4. **Owner:** in the Claude environment that runs this project's threads, allow the host pattern `*.<subdomain>.workers.dev` and add a network secret that sends the headers `CF-Access-Client-Id` and `CF-Access-Client-Secret` to that pattern. The value never goes into the repository or a chat.
5. No application on a host name may cover the Worker or its Previews: it would go before both.

**Check:** `node packages/cloudflare/checks/prelive-bindings.mjs` on the API reads of A17 P1 passes; a thread's `GET /api/health` on a Preview answers `prelive`; a browser without sign-in gets the Access page on the live address and on a version address of live. With the service token's two headers, the live address and the version address still refuse. `npx wrangler versions list` gives the version ids; a version address is `<first 8 characters of the id>-<worker>.<subdomain>.workers.dev`. No version address exists when version URLs are off, or when the Worker has a Durable Object; the check is then met. If one opens with the token, remove the token's policy and tell the owner. The loop then runs with the fallback of `packages/cloudflare/prelive.md` s. 11 until the owner decides. The checks that need a thread or the connector run after steps 6 and 7.

## 6. Connectors for the Claude project

| Connector | Grant | Leave out |
|---|---|---|
| GitHub | **Owner:** connect GitHub at claude.ai; install the Claude GitHub app on this one repository | Other repositories |
| Cloudflare API (connector directory) | Account read; edit of Workers Scripts, Workers Builds, D1, R2; read of Access applications, audit logs, Workers observability | Access edit, API tokens, members, billing. The names on the consent screen may differ: grant the smallest set that covers the list (RSK-14) |

**Check:** a thread lists the account's Workers and reads `d1_migrations` on both databases; a write to an Access application is refused.

## 7. The Claude project

1. **Owner:** create a project. Paste the text of `PROJECT-INSTRUCTIONS.md` below its line into the project instructions.
2. Attach the repository and the connectors of step 6.
3. Ask the coordinator to read `docs/rules.md` and save a memory note with the hard limits and the first week's open choices (step 10).

**Check:** the coordinator answers "Which thread types exist?" from `docs/rules.md` section 5.

## 8. The app's model key (only if the app calls Claude)

1. **Owner:** create an API key in the Anthropic Console, named for the app.
2. **Owner:** `npx wrangler secret put ANTHROPIC_API_KEY` for the production Worker. Never add it to Previews Base: prelive makes no paid call.
3. Set the day and month caps as settings rows (NF-COST1), not as variables.

**Check:** `GET /api/health` on live answers; prelive has no key (A17 P2).

## 9. The weekly run and the daily count

Ask the coordinator to create a scheduled task named "<app> weekly run", every Monday morning in the owner's time zone. Its prompt: "Start a Review thread for the weekly run. Brief: docs/operations/run-process.md; previous run log; open findings." The coordinator starts the thread; the thread opens the run log issue.

**Check:** the first Monday, an issue "Weekly run <yyyy>-W<nn>" appears with label `run log`.

Then the daily count (rules s. 14; `docs/operations/progress/README.md`):

1. Ask the coordinator to create a scheduled task named "<app> daily count", every morning in the owner's time zone. Its prompt: "Run the daily count: docs/operations/progress/README.md. Then post the morning line to the owner." In team mode, only in the owner's project.
2. Ask it to publish the pages for people: `npm run pages`, then all files of `dist/pages/` as one private Claude Artifact, with `index.html` as its first page. Its link goes in `docs/operations/progress/README.md`. Each count publishes the folder again under that link. **Owner:** print the page "When something goes wrong live", or save it on your phone. The link needs Claude's website, and this page is for the day when Claude does not answer.
3. Ask it to open four issues with `severity: high`, of kind `release` in `issue-kinds.csv`. "Answer the testing questions" (`docs/verification/test-questions.md` s. 2). "Decide the six methods of the testing strategy" (`docs/verification/testing-strategy.md` s. 4). "Answer the questions of each role" (`docs/requirements/role-questions.md` s. 2). "Everything before the first live release", with the list of `docs/templates/first-release.md` as its body; it closes last. All must be closed before the first live release with real users (rules s. 8).

**Check:** the next morning `daily.csv` and `figures.csv` have one row each. `open` equals the number of open issues on GitHub without pull requests, the page "Day by day" shows the same number, and the owner got one line. `night_run` is `missing` only when no night run has started since the set-up. The start page opens and leads to each page. A drawing in Door of roses appears as a picture. Each question on the two pages of questions says "Not asked yet", and so does each of the 44 lines of the map of qualities. The page of the risks shows 21 risks, the page of the costs says that no limit is set yet, the page of the outside reviews names seven kinds, and the page of the tools names each supplier. The first weekly run reads each tool itself (R9), and the first monthly account check asks the owner for the rest (L9). The page "When something goes wrong live" names your app, and the owner can find step 3 of its clicks in Cloudflare. The four `release` issues are open.

Then the evening list (rules s. 3). Ask the coordinator to create a scheduled task named "<app> evening list", every evening in the owner's time zone. In team mode, only in the owner's project. Its prompt: "Send the owner the evening list: docs/operations/run-process.md, 'The evening list'. Nothing decided: say '0 decided'."

**Check:** after the first merge that the coordinator decided, that evening's list names it. The line "Merge word" of the pull request says who decided and why.

Option, off by default: the overnight stall check (`docs/operations/overnight-stall-check.md`). After the owner's word, set `options.overnightStallCheck` to `true` by pull request. Then ask the coordinator to create a scheduled task named "<app> stall check", twice in the night in the owner's time zone. Its prompt: "Run the stall check: docs/operations/overnight-stall-check.md section 3." In team mode, each person decides it for their own project.

**Check:** the next morning line says how many threads were nudged, 0 included.

## 10. Choices for the first week

The loop ships with defaults. Each is a card for the owner in the first week; until answered, the default holds.

| Choice | Default | Where |
|---|---|---|
| Norms that apply and their levels (NL1) | Candidates in the register, all "To set" | The page "Which laws and norms apply" of step 9; `docs/requirements/norms.md` s. 3 |
| Seed risks: confirm or close each, accept H and M | RSK-1 to RSK-21, `Proposed` | The page "What can go wrong" of step 9; `docs/risk/risk-register.md` |
| What must never happen: up to ten harms, in the owner's words | Empty list | `docs/verification/must-never-happen.md` s. 1 |
| Testing questions that do not fit the app | All 59 are open, "Not asked yet" | The page of step 9; `docs/verification/test-questions.md` s. 2 |
| Roles that the app does not have, and questions they do not ask | All 8 roles with 62 questions are open, "Not asked yet" | The page of step 9; `docs/requirements/role-questions.md` s. 4 |
| How much may be lost, and how long a restore may take | About one minute; 4 hours from the owner's word (an estimate) | `docs/operations/incidents.md` s. 4 |
| Which qualities the app needs: at most ten questions to the owner, before the first specification | All 44 lines are open, "Not asked yet"; the check fails when a feature reaches M3 | The page of step 9; `docs/requirements/quality-map.md` s. 2 |
| Severity response times | 24 hours, 7, 14, 30 days | `docs/operations/run-process.md` s. 7 |
| Limit on open Medium faults, above which features pause | 10 | `limits.openMediumFaults` in `loop.config.json`; rules s. 8 |
| Reviewer and builder models | `models.review` reviews, `models.build` builds | `loop.config.json`; rules s. 8 |
| Who decides what | The owner decides screens, money, permissions, deletion, spending, access settings and accepted risks. The coordinator decides the other merges after a clean separate review, and lists them the same evening | rules s. 3 |
| What the project may cost each month, and each cost that is `Proposed` | No limit; the Claude plan's price is not known, Cloudflare 5 USD | The page "What it costs" of step 9; `docs/operations/budget.md` s. 2 and 3 |
| Cost bands of the severity scale | $5, $50, $200, $1,000 | `docs/risk/risk-management.md` s. 5.1 |
| Team mode | Off: one person at the gates | Section 12; rules s. 19 |
| Rotation dates of all credentials | 15 January, April, July, October | rules s. 2; `docs/operations/credential-inventory.md` |
| Archive of old records | None needed in the first year; the owner chooses the place before the first record is due | `docs/records/README.md` s. 5 |
| Outside review by a model of another maker | None until the owner names the maker | rules s. 8; `docs/reviews/external/README.md` s. 6 |
| Write protection per operation, for an app with more than one role | Off | `options.writeProtection`; rules s. 9; `checks/write-protection.mjs` |
| Overnight stall check | Off: it uses tokens each night | `options.overnightStallCheck`; step 9 |
| Quarterly review months | January, April, July, October | `docs/improvement/pdca.md` s. 4 |

## 11. What the loop does not set up

- A page (front end). Add one with its own spec; set `pr.pageDir` and `pr.widths` in `loop.config.json` so the PR gates ask for screenshots.
- Gates G9 and G10 (design to code). Port them when the app has its first design diagrams (`docs/verification/vv-method.md` s. 11).
- A copy of the data outside Cloudflare (RSK-8). Shape it as the first feature that stores data worth keeping. Until then a restore reaches back as far as the platform's own history (`docs/operations/incidents.md` s. 4).
- Browser test suites. Add them with the first page, with the visible result tests of rules s. 9.

## 12. Team mode: more than one person

Do this when a second person starts threads on the repository. Method: `docs/team-work.md`.

1. **Owner:** decide it, in words, for a decision record. Team mode makes one check blocking (P6). Review RSK-14, RSK-15 and RSK-16 on the same day.
2. **Owner:** check the GitHub plan. Required checks on a private repository need GitHub Pro, Team or Enterprise. Without one, the gate reports and blocks nothing (RSK-16).
3. **Owner:** invite each person on GitHub, with their own login and two-factor sign-in. Each person creates their own Claude project on the repository (step 7) and reads `docs/team-guide.md`. Decide whether personal Claude accounts are allowed. Cloudflare access is a separate decision (RSK-5).
4. By pull request, copy `docs/templates/claims.yml` to `.github/workflows/claims.yml`, and `docs/templates/reconciler.yml` to `.github/workflows/reconciler.yml` after setting its cron to three times in the project's working hours (the cron is UTC). In the same pull request set `team.enabled` to true in `loop.config.json`, with the time zone, working hours, `team.exclusive`, `team.ownerLogin` and `team.people` (each person to their GitHub login; without them the reconciler's issues notify nobody). Create the reconciler's labels before the merge:
   ```
   for l in reconcile "reconcile log" "reconcile done" "to owner"; do gh api repos/<owner>/<slug>/labels -f name="$l" -f color=fb923c >/dev/null || true; done
   ```
   `npm run check` fails when a copy is missing, or differs from its template. In Workers Builds, exclude the path `claims/*` from the build watch paths, so that claims start no Preview. After the merge, test the store from a Claude thread:
   ```
   npm run claim -- take NF-OPS13 --holder owner/setup
   npm run claim -- status
   npm run claim -- release --holder owner/setup
   ```
   A refused push means that this environment may not write the branch `claims`. Stop and tell the owner: threads there cannot take claims.
5. **Owner**, or a thread with administration rights, requires the check on `main`:
   ```
   gh api -X PUT repos/<owner>/<slug>/branches/main/protection --input - <<'JSON'
   {"required_status_checks": {"strict": false, "contexts": ["Claims"]}, "enforce_admins": false,
    "required_pull_request_reviews": null, "restrictions": null}
   JSON
   ```
   Protect the branch `claims` in the same way, with `"required_status_checks": null`. That forbids a forced push and a deletion, and still allows the tool's pushes.

   On `main` the rule covers direct pushes too. Administrators may still push documents to `main`. Everyone else sends documents by pull request, with `Claims: none, documents only, no row` or with their claims.

6. The Great Reconciler. After the merge of step 4, start one run by hand:
   ```
   gh api -X POST repos/<owner>/<slug>/actions/workflows/reconciler.yml/dispatches -f ref=main
   ```
   **Owner:** in your own Claude project, create the scheduled task "<app> reconciler", a few minutes after each run of the workflow: "Start a Review thread with docs/team-work.md section 10.3."
7. Each person's coordinator syncs from the first day (`docs/team-work.md` section 9). Paste the current `PROJECT-INSTRUCTIONS.md` into each project; its `Instructions version` line is what they compare.

**Check:** two people run `take` on the same requirement; one is refused and sees the other's name. The issue "Reconciler log" exists with one entry, "All is ok" or a list. `npm run reconcile -- changes --since HEAD~1` lists the last commit's files. A pull request whose body carries a wrong claim number shows "Claims" red and cannot be merged by a person without administration rights.
