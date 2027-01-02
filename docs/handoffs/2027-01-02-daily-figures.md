# Handoff: Find places for the first project's tests in The Loop, step 5, part 2

- Thread: Method, Find places for the first project's tests in The Loop, no link
- Holder: none
- Ended: 2027-01-02 15:06 CET
- Reason: merged
- Pull request: [PR 56](https://github.com/lavrenti73/loop-kit/pull/56)
- Next: none for this plan; all five steps are merged

## Goal

Show the owner each morning whether the tests of the night passed, what our own reviews found and missed, and which questions have an answer.

## What changed

- `npm run count-figures` adds yesterday's row to `docs/operations/progress/figures.csv`. The daily count runs it as step 6.
- `npm run figures` makes the page "Day by day". It replaces the page that a session drew by hand, and stands behind the start page.
- Three labels that start with `own review:` say whether our own review had seen a fault. The triage of an outside review sets one per issue.
- The start page is published again every morning.

## Decisions and why

[2026-12-30-daily-figures.md](../decisions/2026-12-30-daily-figures.md). After round 3 of the review the owner chose to add the last three tests before the merge.

## Options rejected

They stand in the decision record under "Not chosen".

## Open items

- The three choices in the decision record under "Choices beyond the decisions, to confirm".
- The script names issues 40 and 57 of this repository: their tables have no column "End".
- Rows 22 and 23 of [issue 46](https://github.com/lavrenti73/loop-kit/issues/46) from part 1, both Low, planned. With them, the sentence on R9 and L9 in `SETUP.md` step 9 moves out of the paragraph "Check".
- Existing projects get this with their next update: `docs/operations/update-from-kit.md` s. 3, step 19.

## Risks

- No project has run the daily count with the script yet. A dry run read this repository's real night run.
- The minutes of a private repository were tested with a stand-in for GitHub only.
- A wrong label, or a finding that no table holds, gives a wrong number.

## Pointers

- `scripts/count-figures.mjs`, `checks/figures.mjs`, `scripts/figures.mjs`, NF-OPS44
- `docs/operations/progress/README.md`, "The figures that a script counts"
- [Issue 58](https://github.com/lavrenti73/loop-kit/issues/58), the 11 findings of the review, all fixed
