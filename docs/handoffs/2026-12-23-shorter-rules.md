# Handoff: Shorten The Loop's rule texts

- Thread: Method, Shorten The Loop's rule texts, no link
- Holder: none
- Ended: 2026-12-23 11:52 CET
- Reason: merged
- Pull request: [PR 10](https://github.com/lavrenti73/loop-kit/pull/10)
- Next: none

## Goal

Review the length of the texts, the rules file first: "maybe we should yes, review the texts' length".

## What changed

- `docs/rules.md` went from 61 KB to 48 KB. Section numbers, headings and the steps of the review loop are the same.
- Sections 13 to 19 no longer repeat their method files.
- Ticket forms, the count for the limit on open faults and the special cases of a handoff moved to method files.

## Decisions and why

The owner's words, each move and the choices are in `docs/decisions/2026-12-23-shorter-rules.md`. The owner allowed the merge of PR 10 on 2026-12-23, 11:49 CET.

## Options rejected

- One file per section: it breaks the references "rules s. n" and makes updates of existing projects harder.
- Tighter wording only: it saved about 10% and left the file above 50 KB.

## Open items

- "One ticket per finding" has four items instead of seven. [Issue 9](https://github.com/lavrenti73/loop-kit/issues/9) cites "point 7", which is now point 4.
- The review of PR 10 gave eight findings, all fixed in 655c00a. They are summed up in the pull request and have no ticket of their own.
- A check that warns when `docs/rules.md` passes 50 KB: an idea, not decided.

## Risks

A change of meaning that the review missed (RSK-10). No test compares old and new text. The old text: `git show 5f89c8e:docs/rules.md`.

## Pointers

- `docs/decisions/2026-12-23-shorter-rules.md`
- `docs/rules.md`; `docs/verification/code-checks.md`, "Tickets"
- Commits fc2776c and 655c00a
