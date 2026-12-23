# Handoff: Take improvements of a first project into The Loop

- Thread: Method, Generalise improvements of a first project for The Loop, no link
- Holder: none
- Ended: 2026-12-23 21:45 CET
- Reason: merged
- Pull request: [PR 14](https://github.com/lavrenti73/loop-kit/pull/14), [PR 15](https://github.com/lavrenti73/loop-kit/pull/15), [PR 16](https://github.com/lavrenti73/loop-kit/pull/16)
- Next: none until the owner chooses more items from the comparison, then a Method thread

## Goal

Compare what a first project added to the loop with this template, in that direction only, and take over what fits every project.

## What changed

- PR 14: a Preview build runs the script of `main`, never one of the branch.
- PR 15: six rules, among them the class Critical, who decides what, the register of deletions, the evening list, and one writer of the trace matrix.
- PR 16: every approved version is a record with a checksum. Every outside review checks closed tickets again, from the list of `npm run closed-tickets`.
- `PROJECT-INSTRUCTIONS.md` is version 7.

## Decisions and why

`docs/decisions/2026-12-23-records-and-closed-tickets.md` and the other decision records of the same date. The owner allowed each merge on a card or in the chat; each pull request names it.

## Options rejected

- A list of closed tickets that drops a ticket on any verdict: a ticket "Not fixed" that nobody reopened would vanish.
- A check that proves a record was never changed: a file and its checksum can change together, so the weekly step R-REC reads the git history.

## Open items

- Existing projects do not have these changes yet. Each needs `docs/operations/update-from-kit.md`, the Cloudflare settings of `SETUP.md` s. 4 (the script must be on `main` first), the new project instructions, and the scheduled task "evening list".
- The other items of the comparison wait for the owner's choice.
- The lows accepted as they are stand in issues [17](https://github.com/lavrenti73/loop-kit/issues/17), [18](https://github.com/lavrenti73/loop-kit/issues/18) and [19](https://github.com/lavrenti73/loop-kit/issues/19).

## Risks

- The new steps ran in tests and on copies only, not yet in a real project.
- `docs/rules.md` is 2 bytes under 50,000 (RSK-10). A new rule needs a cut first.

## Pointers

- `docs/records/README.md`
- `docs/reviews/external/README.md` s. 3a and s. 6
- `docs/operations/run-process.md`, step R-REC
- `checks/records.mjs`, `scripts/closed-tickets.mjs`, `scripts/preview-deploy.sh`
