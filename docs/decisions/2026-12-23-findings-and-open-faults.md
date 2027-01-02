# Every finding gets a ticket, open faults pause features, and three rules for tests and merges

Thread: Method, "Update The Loop with PDCA findings". Status: decided on 2026-12-23 by the kit's owner. In an app, it takes effect with the kit's rules; an app's owner may correct any choice below.

Edited once, on 2027-01-02, on the kit owner's word: measured figures of another project became words ([record](2027-01-02-figures-of-other-projects.md)). Nothing else changed.

## The kit owner's words

- The four rules were decided by the owner in the first project that ran a full PDCA cycle on the kit, and handed to the kit in a file. That file reports the owner's reason for rule 1: traceability is mandatory in any good management system, also for false positives.
- 2026-12-23, 10:07 CET, with that file: "Now, we have a PDCA cycle input for the "the loop" and the teams version".
- 2026-12-23, 10:33 CET, with a second file from the same project: "Read the attached second update and apply its three rules to the template. They replace B1, B2 and B3 of the first file."

## Facts given before the questions

From the first project, as its file reports them; not measured again here.

- After the first outside reviews, about half of the findings had no issue. Nobody followed those.
- Issues were opened much faster than they were closed. Many of the open ones were faults in running code, and most of those had no planned fix.
- Whole reviews were still open. Most were not code faults, so a limit on code faults alone would not have moved them.
- The owner learned the total of open issues only by asking.
- Twice a stand-in accepted a call that the real part refuses. The full test suite passed and the deployed product failed.
- The owner pressed Save and saw nothing: the confirm box had opened below the visible window. The page tests read the content of the page, not what the window shows.
- A pull request was merged at a newer version than the one the reviewer had cleared. Nothing broke, but the merge step compared no commit ids.

## Decisions

1. **Every finding of every review gets a ticket**, dismissed ones too, with reason, evidence and who decided (rules s. 8). Not chosen: only survivors are filed, which leaves a decision that nobody can check later.
2. **Open faults pause features**: any High, or more than 10 Medium, in running code (rules s. 8 and s. 4). Not chosen: fixes and features share the thread places with no order between them.
3. **A batch, or a reason to wait, within two days** (rules s. 8). It covers the findings that the limit does not count.
4. **A daily count with graphs, and one line every morning** (rules s. 14 and s. 4, `docs/operations/progress/`). Not chosen: a total on demand only.
5. **Real counterpart** (rules s. 9): one test per new or changed call between two of our own parts runs the real called part.
6. **Visible result** (rules s. 9): a browser test per button on a changed screen proves that a person sees the result. Not chosen: text found in the page as proof.
7. **Merge only what was reviewed** (rules s. 8, step 5): the clear review names the commit id, and the merge call passes it. Not chosen: a habit without a comparison.

## Not adopted

Open notes, not rules. The first two are agreed, but nothing shows yet that they work. The third is Claude's proposal.

- Verification in three levels (a test exists, it checks the rule, it fails when the rule is broken), and a gate that compares two texts of one rule.
- A boundary suite for date and money rules: around midnight, clock changes, leap days, zero and maximum amounts.
- The weekly run compares the week's escaped defects with its new lessons.

Twelve further changes, made to the loop in the first project, were chosen by the owner on the same day. They get their own pull request and record.

## Norms and risks touched

NF-OPS18 (new). NF-PRE3 and NF-PRE4: the two corrections below.

## Choices beyond the decisions, to confirm

- **Form for the loop's own reviews:** one issue per pull request or specification, with one row per finding. It limits the number of issues. Its severity label is the highest among its open rows.
- **"Still in the code"** means present on `main`, or left in the pull request when it merges.
- **Before the owner has rated a finding,** the severity that Review proposes counts for the limit. Otherwise a High would pause nothing until the owner answers.
- **A missing or old count:** the coordinator counts on GitHub itself. **A seventh kind, `release`,** marks work for the first live release, which the limit does not count.
- **The pull request names the count it read,** on a line "Open faults". No other record would show that a build started within the limit.
- **The value 10** rests on judgement, not on a measurement: about two or three fix batches, so that a pause stays short.
- **Critical counts as High**, and a slice already in review may finish.
- **Accepting a fault of Medium or above as it is** is now one of the owner's gates (rules s. 3). It follows from rule 1.
- **Team mode:** the limit pauses feature builds for everyone, and only the owner's project runs the count.
- **Weekly step R-FND** checks the four rules. Without it no step would notice that one is not followed.
- **Real counterpart leaves out paid and outside services,** because a test must not make a paid call.
- **No automatic check covers rules 5 and 6 yet.** Review checks them in round 1. The merge call enforces rule 7, and weekly step R1 compares the ids afterwards.
- **Team mode:** `main` comes into a cleared branch only when a part it uses changed, because each such merge needs another look by the reviewer.
- **The daily commit causes no deploy:** its folder is excluded from the build watch paths (lesson L008).
- **Access is attached to the Worker**, for live and for Previews. A wildcard on host names also matches version addresses of live. `checks/prelive-bindings.mjs` now fails on it.
- **Builds install packages without their install scripts**, live and Previews. The build variable `SKIP_DEPENDENCY_INSTALL` is needed too, because Workers Builds otherwise installs first by itself, with scripts. The build command tests the variable, so a build without it fails.
