# Update this project from the loop kit

This file is an instruction to Claude. It brings a project that was built from the loop kit up to the kit's newest state. It names no version, so the same text serves every later update.

**The line the owner pastes into any project built from the kit:**

> Execute the newest version of https://github.com/lavrenti73/loop-kit/blob/main/docs/operations/update-from-kit.md in this project. If you cannot read that repository, add lavrenti73/loop-kit to your session, read only, or tell me how to give you access.

The owner's line allows everything below up to an open pull request. It does not allow the merge, a cloud change that only the owner may make, or a deletion of data.

## 1. Where you are

1. If you are the coordinator, start one Method thread with this file as its brief. It does the whole update in one pull request. Start no feature build until that pull request is merged or closed.
2. Work in the project's own repository, on a clean and current `main` with full history (`git fetch --unshallow` if the clone is shallow).
3. Stop and tell the owner when one of these holds:
   - The repository is `loop-kit` itself, or an app on the mini loop.
   - `docs/rules.md` or `loop.config.json` is missing. The project was then not built from this kit.
4. Read this file from the kit's `main`. A copy inside the project may be old.
5. Change only the project's repository. The kit is read, never written.
6. Run `npm ci` and `npm run check` before you change anything. Note what fails already, so that it is not blamed on the update.

This pull request holds code and documents together. That is an exception to rules s. 2, because the kit's checks and documents refer to each other.

## 2. Bring the changes in

The script compares two states of the kit: the one this project came from, and the newest. It fills both with the project's own values. Git then merges only the difference, so the project's own work stays. A file that the kit moved takes the project's changes along; 30% likeness is enough for Git to follow it. Run it with Bash from the root of the project's repository:

```bash
set -eu
W=$(mktemp -d); KIT="$W/kit"
git clone -q https://github.com/lavrenti73/loop-kit "$KIT"
NEW=${NEW:-$(git -C "$KIT" rev-parse origin/main)}
# The kit commit this project came from: recorded by the last update, or the one with the same files as the first commit.
BASE=${BASE:-$(node -p 'JSON.parse(require("fs").readFileSync("loop.config.json","utf8")).kit?.commit ?? ""')}
if [ -z "$BASE" ]; then
  for r in $(git rev-list --max-parents=0 HEAD); do
    t=$(git rev-parse "$r^{tree}")
    BASE=$(git -C "$KIT" log --format='%T %H' "$NEW" | awk -v t="$t" '$1==t && !f {print $2; f=1}')
    if [ -n "$BASE" ]; then break; fi
  done
fi
if [ -z "$BASE" ]; then echo "No starting point found: see 'No starting point'"; exit 1; fi
if [ "$(git -C "$KIT" rev-parse "$BASE")" = "$(git -C "$KIT" rev-parse "$NEW")" ]; then echo "Already up to date"; exit 0; fi
snap() {  # the kit at commit $1, filled with this project's values, stored as a tree in this repository
  mkdir "$W/$1"; git -C "$KIT" archive "$1" | tar -x -C "$W/$1"
  cp "$W/$1/loop.config.json" "$W/kit-config.json"; cp loop.config.json "$W/$1/"
  node "$W/$1/scripts/init.mjs" >&2
  cp "$W/kit-config.json" "$W/$1/loop.config.json"
  rm -f "$W/$1"/docs/handoffs/2*.md "$W/$1/docs/verification/trace-matrix.md"  # the kit's own handoffs; a generated file
  GIT_INDEX_FILE="$W/$1.index" git --work-tree="$W/$1" add -A -f .
  GIT_INDEX_FILE="$W/$1.index" git write-tree
}
T1=$(snap "$BASE"); T2=$(snap "$NEW")
OLD_KIT=$(git commit-tree -m "Loop kit $BASE" "$T1")
NEW_KIT=$(git commit-tree -m "Loop kit $NEW" -p "$OLD_KIT" "$T2")
git switch -c "kit-update-$(git -C "$KIT" rev-parse --short "$NEW")"
git cherry-pick --no-commit -X find-renames=30% "$NEW_KIT" || true
echo "Kit: from $BASE to $NEW"
echo "Read the difference with: git diff $OLD_KIT $NEW_KIT"
echo "In conflict:"; git diff --name-only --diff-filter=U
```

**No starting point.** The first commit was changed before it was made, or the project is older than the kit. For each kit commit, count the files that are identical to those in the project's first commit. Take the commit with the most, and run the script again with `BASE=<commit>` set. If fewer than half of the kit's files are identical, do not merge. Give the owner a table of what the kit has and the project lacks, and ask which rows to bring over.

## 3. Settle what the script cannot

1. **Conflicts.** Read both texts of each one. A decision of this project's owner wins over the kit's text. Everything else takes the kit's text, with the project's own facts kept.
2. **The same rule twice.** The project may already hold a kit rule in its own words, and Git does not see that. For each rule that the update adds or changes, search the project's documents for its subject. Keep one text. Where the two differ in meaning, the owner's decision stays, and the difference goes in the report.
3. **Numbers.** The update may bring an ID (NF, RSK, F, L or a check) that the project already uses for something else. The project's ID stays. Give the kit's row the next free number everywhere in the update, its tests included, and list the pair in the decision record.
4. **Files the project deleted or replaced.** Git reports them as conflicts. Leave them out, unless another changed file needs them.
5. **Settings.** Keep every value in `loop.config.json` that the project set. New options keep the kit's default. Team mode stays as it is. If it is on, copy `docs/templates/claims.yml` and `docs/templates/reconciler.yml` over their copies in `.github/workflows/`, and keep the project's cron.
6. **Moved files.** Follow section 3a.
7. **Record the state.** Set `"kit": { "commit": "<the full id after 'to' in the script's output>" }` at the top level of `loop.config.json`. The next update starts there.
8. **Door of roses.** Add the kit's exact version of `@mermaid-js/tiny` to the development dependencies and run `npm install`. Then run `npm run roses -- --notes`. Give each drawing it names the line `Zooms in on:` ([diagrams.md](../architecture/diagrams.md) s. 2). A norm that applies and has no clause map is work for step NL2 of `norms.md`, not for the update. Gate G1 also fails for a norm, harm or risk that a specification names and no document defines. Correct the name, or add the row.
9. **Testing questions.** An update keeps the project's answers and brings new questions of the kit as "Not asked yet". Run `npm run questions`; it names each row that breaks the form. If the project has no page yet, publish it (SETUP.md, step 9). If its first two issues of kind `release` do not exist, open them as that step says: one for the questions, one for the six methods of testing-strategy.md s. 4. An older issue names four: add the stress test, and split "Forced fault and restore" into its two rows. A decision already made stays. An app that already has real users has passed the date that starts both. There the coordinator asks {{OWNER}} for a date for each, one card per issue, and writes it in the issue. The work starts at the latest on that date.
10. **Role questions.** The same holds for `docs/requirements/role-questions.md`, with `npm run role-questions`, its page and its issue "Answer the questions of each role". An app that already has real users gets a date for that issue in the same way. Specifications that are approved already need no line "Questions". The next one has it.
11. **Outside reviews.** Reviews that are done keep their files and ids. A file in `docs/reviews/external/` must be a type, or start with a date and a type. `npm run outside-reviews` names each one that does not. A project with a type of its own gives it a row and a file with the head (README s. 7 there). The next review then starts with a read-back for the tickets about cloud settings (README s. 6, step 3).
12. **Phase gates.** Fill the line "Passed before these gates:" of `docs/verification/phase-gates.md` once, in the update. A feature at M2 stands there as `F004 A`, one at M3 as `F005 D`, one at M4, or with its code begun, as `F006 E`; F001 as `F001 E`, if the project kept it. A line from an older kit says `C`: change it to `D` or `E` in the same way. A feature that passed A to C by its own rows before this update goes on the line too, as `D` or `E`, and its rows stay. Each feature still passes the gates after its letter. One at M3 gets the table "Joints" ([integration.md](../verification/integration.md)) before it reaches M4. Then `npm run phase-gates` names no feature that is already specified.
13. **Tools and suppliers.** `docs/architecture/ecosystem.md` arrives with the kit's own tools. Run `npm run ecosystem`: it names each package, action, binding and address of this project that has no row. Add these rows, and those of the services that no file names, before the update is merged: `npm run check` fails until then. A tool of the kit that the project does not use gets the state `Ended`, and `none` under "Found as". An address that is only linked goes behind "Named, but no tool" instead.
14. **Risks and the pages for people.** Add the table "In plain words" to `docs/risk/risk-register.md`, with one line for each risk of the project. Then run `npm run risks`; it names each row that breaks the form. A priority that differs from the table of the method is read again: the ratings stay, and the priority follows them. When that raises a row to H, {{OWNER}} hears it the same day. Then run `npm run pages` and publish the folder (SETUP.md, step 9). The new link replaces the single links in `docs/operations/progress/README.md`; tell {{OWNER}} that the old pages are no longer refreshed.
15. **Incidents.** `docs/operations/incidents.md` and its card arrive with the kit. Tell {{OWNER}} in one sentence what is new: a thread may stop the live app and go back to the previous version without asking first, when the last release touched no data and no setting. If {{OWNER}} refuses, the rows "Switch to the safe state" and "Go back to the previous version" of section 3 there become "Owner's word", and the test of the kit that names them changes with them. Name the safe state of each part that is live; a part without one is a finding. The card is one of the pages of step 14; {{OWNER}} prints it. Tell {{OWNER}} also that a file can stop releases after going back, which is an exception to P6. Then check in a checkout that the project's own guard refuses: write the file with `npm run release-block`, run `node packages/cloudflare/checks/prelive-guard.mjs --production`, and delete the file again without a commit.
16. **Failure walk.** Fill the line "Designed before this walk:" of `docs/risk/failure-walk.md` once, in the update, with every feature at M3 or M4. Then `npm run failure-walk` fails for none of them. The next specification has the walk.
17. **Budget.** `docs/operations/budget.md` comes with the kit's five costs. Correct them to what the project uses, and add what it pays besides. Limits and approvals that {{OWNER}} gave earlier go in with their day. Everything else stays `Proposed`, and {{OWNER}} decides on the page. In a project with a list of tools, `npm run budget` names each tool in use that has no row.
18. **Map of qualities.** An update brings `docs/requirements/quality-map.md` with all lines "Not asked yet". A project with a feature at M3 that is not on the line of step 12 answers them in the update, or the check fails. Every other project answers them before its next specification; section 2 of that file says who. A line whose question waits for {{OWNER}} is "Open" with the point `Live`, so the update can be merged. A project with such a feature at M4 needs a risk that {{OWNER}} accepted for each open line.
19. **Daily figures.** `docs/operations/progress/figures.csv` arrives empty; its first row comes with the next daily count. Create the three labels that start with `own review:` (SETUP.md, step 2). Give one of them to each issue that `findings.csv` names and that is not dismissed. Until then the page says how many are not sorted. The page "Day by day" replaces the page with the graphs that the daily count drew: tell {{OWNER}} that the old one is no longer refreshed.
20. **Laws and norms.** The register in `docs/requirements/norms.md` gets a last column, "Qualities". Copy the cells of the kit's norms, and fill those of the project's own. Then run `npm run norms`. It names each row, clause and file that breaks the form. Each Yes or No needs its reason under "Why": take it from the decision record of NL1, or ask {{OWNER}} if there is none. Run `npm run quality` too: a line that says "Not needed" fails when a norm that applies names it. Then the line is answered again, or {{OWNER}} hears why the norm does not ask for it. Then run `npm run pages` and publish the folder again, so that the new page stands behind the link of step 14. Tell {{OWNER}} about it, and how many norms wait for a decision.
21. **Corrections of the full review.** Three things need a look.
    - *Handoffs.* A project made from the kit before January 2027 may hold the kit's own. Delete each file of `docs/handoffs/` that the kit's repository holds under the same name.
    - *RSK-18.* If "Accepted by" still says "of the kit", clear it, with both dates, and set the state to `Proposed`. Put the row to {{OWNER}}.
    - *First live release.* If the app has no real users yet, open the issue "Everything before the first live release" (SETUP.md, step 9). If it has, write the last date of each yearly test in `docs/verification/testing-strategy.md` s. 4, or "never".
22. **Decision record.** Write one in `docs/decisions/`: the owner's line, the two kit commits, what was left out and why, renumbered IDs, choices to confirm.

### 3a. Files that the kit moved

On 2026-12-23 the Cloudflare files moved to `packages/cloudflare/`. The build settings in Cloudflare name two of them by path, and no pull request can change those settings. Two small files at the old paths keep every build working until the settings are changed. The order:

1. **In the update's pull request.** First read the project's build settings through the connector (`docs/operations/run-process.md` R13). If a Deploy command or a Preview command names an old path, put the two files in place:
   ```bash
   cp packages/cloudflare/old-paths/prelive-guard.mjs checks/prelive-guard.mjs
   cp packages/cloudflare/old-paths/preview-deploy.sh scripts/preview-deploy.sh
   ```
   If the settings cannot be read, put them in place too. Then, in every project, find the project's own files that name an old path, and correct each one:
   ```bash
   git grep -nE "(prelive-guard|prelive-bindings|preview-build\.test|startup|startup\.test)\.mjs|checks/prelive\.test|preview-deploy\.sh|build-inputs\.mjs|specs/prelive\.md" -- . ':!packages' ':!docs/decisions' ':!docs/handoffs' ':!checks/prelive-guard.mjs' ':!scripts/preview-deploy.sh' ':!checks/reconcile.test.mjs' ':!docs/verification/trace-matrix.md' ':!docs/operations/update-from-kit.md' | grep -v packages/cloudflare/
   ```
   The files left out are the two copies, closed records and texts of the kit. A component ID such as `C3.checks/prelive-guard.mjs` stays; its anchor names the new path. A page builder `scripts/build-page.mjs` imports `../packages/cloudflare/scripts/build-inputs.mjs`.
2. **Merge.** Live and Previews go on building through the two files.
3. **After the merge, a thread changes the build settings** through the connector, for live and for Previews. All settings of `SETUP.md` s. 4 then hold, with `?patch_existing_previews=true`; the Deploy command and the Preview command name `packages/cloudflare/`. It records the values before and after in an `ops change` issue and reads them back with `checkPreviewSettings`. Do it the same day: a Preview command older than `preview-deploy.sh` still lets a branch take part in its own build (RSK-3).
4. **Check:** one push to a test branch builds a Preview, and the next build of `main` deploys. If either fails, put the old values back; the two files still serve them.
5. **A second, small pull request removes the two files.** Only after step 4 has passed. The update is not finished while they stand.

A project whose settings name no old path needs only the search of step 1.

Then run:

```bash
npm ci
npm run trace
npm run check
```

All must pass, except what section 1 found failing before. Never skip or weaken a test to get there. No conflict marker may remain: `git diff --check HEAD | grep conflict` prints nothing.

### 3b. The views of the architecture

From the kit of 2026-12-30 on, the drawings belong to five views ([views.md](../architecture/views.md)). A project that has no DG-11 and DG-12 yet does this in the update's pull request:

1. Fill DG-11 (places and lines), DG-12 (units, stores and calls), Table R of DG-4, and the scenarios of views.md s. 4.
2. Read them from the code and from the platform's settings. What cannot be read there is "To set", never a guess.
3. Move each region and jurisdiction that DG-4 names to DG-11.

## 4. What lies outside the repository

Read these two differences, with the two ids that the script printed:

```bash
git diff <old> <new> -- SETUP.md
git diff <old> <new> -- PROJECT-INSTRUCTIONS.md
```

Each changed or new step in `SETUP.md` may ask for something that no pull request can carry: a label, a scheduled task, a build setting, an access rule. For each one, read the present state first. Then put it in one table: the step, who does it, before or after the merge, and its check.

- **You do,** after the merge: the build settings of section 3a, labels, scheduled tasks, and the cloud settings that rules s. 2 gives to threads. Record each and read it back.
- **The owner does:** access rules, tokens, members, billing. Give click-by-click steps. A new access rule is in place and checked before the old one is removed.
- A setting that the merged code needs in order to deploy comes before the merge. Say so.

## 5. Pull request and report

Open one pull request with the title "Update from the loop kit, <short id>". It takes the project's normal review, and the owner's merge word. Then report to the owner, in this order:

1. The pull request, and the result of `npm run check`.
2. **What changes in the way of working:** each new or changed rule in one plain sentence.
3. **Where this project differs from the kit,** and why it stays so.
4. The table of section 4.
5. **Work that the new rules find in the past,** as a count, such as old findings without a ticket. The rules hold from the merge on. Ask the owner whether the past is brought in line too; do not start it unasked.
6. Open pull requests that a new check will now fail, with what each one lacks.

## 6. After the merge

1. Do your rows of the table, and check each.
2. Give the owner the text of `PROJECT-INSTRUCTIONS.md` below its line, taken from the merged `main`, to paste over the whole of the project's instructions. No tool can do this step. Point out anything the present instructions hold that the new text lacks. In team mode, each person pastes it.
3. The coordinator tells every open thread what changed and where (rules s. 4).

**Check:** a new chat in the project names the same `Instructions version` as `PROJECT-INSTRUCTIONS.md` on `main`. `kit.commit` on `main` is the id of this update. `checks/prelive-guard.mjs` and `scripts/preview-deploy.sh` are gone (section 3a). Running the script again prints "Already up to date", unless the kit has moved since.
