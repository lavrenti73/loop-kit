# Every finding gets a ticket, and open faults pause features

Thread: Method, "Update The Loop with PDCA findings". Status: decided on 2026-12-23 by the kit's owner. In an app, it takes effect with the kit's rules; an app's owner may correct any choice below.

## The kit owner's words

- The four rules were decided by the owner in the first project that ran a full PDCA cycle on the kit, and handed to the kit in a file. That file reports the owner's reason for rule 1: traceability is mandatory in any good management system, also for false positives.
- 2026-12-23, 10:07 CET, with that file: "Now, we have a PDCA cycle input for the "the loop" and the teams version".

## Facts given before the questions

From the first project, as its file reports them; not measured again here.

- After eight days, 14 outside reviews held 281 findings, and 136 had no issue. Nobody followed those.
- On one day 61 issues were opened and 3 closed. Two days later 149 were open; 49 were faults in running code, and 43 of those had no planned fix.
- Two whole reviews, with 35 issues, were still open. Most were not code faults, so a limit on code faults alone would not have moved them.
- The owner learned the total of open issues only by asking.

## Decisions

1. **Every finding of every review gets a ticket**, dismissed ones too, with reason, evidence and who decided (rules s. 8). Not chosen: only survivors are filed, which leaves a decision that nobody can check later.
2. **Open faults pause features**: any High, or more than 10 Medium, in running code (rules s. 8 and s. 4). Not chosen: fixes and features share the thread places with no order between them.
3. **A batch, or a reason to wait, within two days** (rules s. 8). It covers the findings that the limit does not count.
4. **A daily count with graphs, and one line every morning** (rules s. 14 and s. 4, `docs/operations/progress/`). Not chosen: a total on demand only.

## Not adopted

Open notes, not rules. The first three wait for the owner; the last two are agreed, but nothing shows yet that they work. The sixth is Claude's proposal.

- For each call between two parts, one test runs against the real other part, because a stand-in accepts calls that the real one refuses.
- For every button on a changed screen, a browser test shows that its result is visible.
- A merge only on the exact version the reviewer cleared, or on it plus a checked merge of `main`.
- Verification in three levels (a test exists, it checks the rule, it fails when the rule is broken), and a gate that compares two texts of one rule.
- A boundary suite for date and money rules: around midnight, clock changes, leap days, zero and maximum amounts.
- The weekly run compares the week's escaped defects with its new lessons.

Twelve further changes, made to the loop in the first project, wait for the owner's choice. None is applied here.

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
- **The daily commit causes no deploy:** its folder is excluded from the build watch paths (lesson L008).
- **Access is attached to the Worker**, for live and for Previews. A wildcard on host names also matches version addresses of live. `checks/prelive-bindings.mjs` now fails on it.
- **Builds install packages without their install scripts**, live and Previews. The build variable `SKIP_DEPENDENCY_INSTALL` is needed too, because Workers Builds otherwise installs first by itself, with scripts. The build command tests the variable, so a build without it fails.
