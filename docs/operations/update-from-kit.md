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

The script compares two states of the kit: the one this project came from, and the newest. It fills both with the project's own values. Git then merges only the difference, so the project's own work stays. Run it with Bash from the root of the project's repository:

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
git cherry-pick --no-commit "$NEW_KIT" || true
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
6. **Record the state.** Set `"kit": { "commit": "<the full id after 'to' in the script's output>" }` at the top level of `loop.config.json`. The next update starts there.
7. **Decision record.** Write one in `docs/decisions/`: the owner's line, the two kit commits, what was left out and why, renumbered IDs, choices to confirm.

Then run:

```bash
npm ci
npm run trace -- --write
npm run check
```

All must pass, except what section 1 found failing before. Never skip or weaken a test to get there. No conflict marker may remain: `git diff --check HEAD | grep conflict` prints nothing.

## 4. What lies outside the repository

Read these two differences, with the two ids that the script printed:

```bash
git diff <old> <new> -- SETUP.md
git diff <old> <new> -- PROJECT-INSTRUCTIONS.md
```

Each changed or new step in `SETUP.md` may ask for something that no pull request can carry: a label, a scheduled task, a build setting, an access rule. For each one, read the present state first. Then put it in one table: the step, who does it, before or after the merge, and its check.

- **You do,** after the merge: labels, scheduled tasks, and the cloud settings that rules s. 2 gives to threads. Record each and read it back.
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

**Check:** a new chat in the project names the same `Instructions version` as `PROJECT-INSTRUCTIONS.md` on `main`. `kit.commit` on `main` is the id of this update. Running the script again prints "Already up to date", unless the kit has moved since.
