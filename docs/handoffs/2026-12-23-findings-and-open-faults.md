# Handoff: Update The Loop with PDCA findings

- Thread: Method, Update The Loop with PDCA findings, no link
- Holder: none
- Ended: 2026-12-23 10:45 CET
- Reason: merged
- Pull request: [PR 7](https://github.com/lavrenti73/loop-kit/pull/7)
- Next: the thread that builds changes C1 to C12 brings `main` into its branch, type Method

## Goal

Apply the findings of the first project to the kit: "we have a PDCA cycle input for the "the loop" and the teams version". A second file then replaced lessons B1 to B3 with three rules.

## What changed

- One ticket per finding, a limit on open faults, and a daily count of both (rules s. 4, 8 and 14).
- A mock never stands alone: one test runs with the real counterpart (rules s. 9).
- A changed screen has a test that checks what the user sees (rules s. 9).
- Only the commit that the last clear review names is merged (rules s. 8, step 5).
- The prelive guard finds more Access apps that open a Worker (defect D4). SETUP installs without package scripts (D5).

## Decisions and why

The owner's decisions and Claude's choices are in `docs/decisions/2026-12-23-findings-and-open-faults.md`. The owner allowed the merge of PR 7 on 2026-12-23.

## Options rejected

- An automatic check for the two test rules: a script cannot tell a real counterpart from a mock with certainty. Review checks both.
- A new instructions version for the second file: version 4 was not yet merged, so it holds both.

## Open items

- C1 to C12, with C7 and C10 optional: own thread and pull request.
- Lessons B4 (verification in three levels) and B5 (a boundary suite for dates and money): notes under "Not adopted" in the decision record.
- Each project built from the kit must paste instructions version 4.
- The guard has never run against a real Cloudflare account.

## Risks

The merge button on the GitHub page does not compare commit ids. The person who presses it must compare them.

## Pointers

- `docs/decisions/2026-12-23-findings-and-open-faults.md`
- `docs/rules.md` s. 8 and 9
- `docs/operations/progress/README.md`
- `checks/prelive-bindings.mjs`, `checks/prelive.test.mjs`
