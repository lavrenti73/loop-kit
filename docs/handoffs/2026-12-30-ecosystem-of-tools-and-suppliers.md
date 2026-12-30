# Handoff: Find places for the first project's tests in The Loop, step 5, part 1

- Thread: Method, Find places for the first project's tests in The Loop, no link
- Holder: none
- Ended: 2026-12-30 12:20 CET
- Reason: merged
- Pull request: [PR 41](https://github.com/lavrenti73/loop-kit/pull/41)
- Next: part 2 of step 5, the five daily figures, as its own pull request

## Goal

Name every tool and supplier that a project depends on, what each can reach, and what happens without it.

## What changed

- `docs/architecture/ecosystem.md`: 20 tools (TOOL-1 to TOOL-20) and 11 suppliers, with the way out of each.
- `npm run check` and `npm run trace` compare the list with the code. A tool in the code without a row fails.
- The weekly run reads each tool itself (R9). The monthly account check asks the owner for the rest (L9).
- `npm run ecosystem` makes the page. It stands behind the owner's start page.

## Decisions and why

[2026-12-30-ecosystem-of-tools-and-suppliers.md](../decisions/2026-12-30-ecosystem-of-tools-and-suppliers.md).

## Options rejected

They stand in the decision record under "Not chosen".

## Open items

- Rows 22 and 23 of [issue 46](https://github.com/lavrenti73/loop-kit/issues/46), both Low. The owner planned them for later. Row 22: the search for addresses in the code skips a whole link tag and every `xmlns`, which is more than section 5 says. An address of a tool can stay unseen there. Row 23: no test notices three breaks of its patterns.
- In `SETUP.md`, step 9, the sentence on R9 and L9 stands in the paragraph "Check" of the next morning. It belongs to the steps before it.
- The five daily figures are not started.
- Existing projects get this with their next update: `docs/operations/update-from-kit.md` s. 3, step 13.

## Risks

- No project has filled in the list yet, and no way out has been tried.
- What a supplier changes in its terms or prices is found by a thread that reads, not by a check.
- `docs/rules.md` is 12 bytes under 50,000 (RSK-10). A new rule needs a cut first.

## Pointers

- `checks/ecosystem.mjs`, `scripts/ecosystem.mjs`, NF-OPS38
- [Issue 46](https://github.com/lavrenti73/loop-kit/issues/46), the 23 findings of the review: 21 fixed, 2 planned
