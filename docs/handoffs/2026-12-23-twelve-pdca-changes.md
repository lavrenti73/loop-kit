# Handoff: Add twelve PDCA changes to The Loop

- Thread: Method, Add twelve PDCA changes to The Loop, no link
- Holder: none
- Ended: 2026-12-23 11:40 CET
- Reason: merged
- Pull request: [PR 8](https://github.com/lavrenti73/loop-kit/pull/8)
- Next: a Method thread shortens `docs/rules.md` once the owner asks for it

## Goal

Add the twelve part C changes of the first PDCA cycle to the kit in one pull request. The owner chose "All 12, with C7 and C10 optional".

## What changed

All twelve are on `main`; the table in the body of PR 8 names the place of each. C7 (write protection) and C10 (overnight stall check) are options in `loop.config.json`, both off. "One thread, one pull request" is replaced by one thread per feature slice (rules s. 20). Project instructions are version 5.

## Decisions and why

- The owner's decisions and Claude's further choices, with reasons: `docs/decisions/2026-12-23-twelve-changes.md`. The owner confirmed the choices with the merge word at 11:32 CET.
- NF-OPS19 proves only that the Worker starts. A route that reads a table throws in the empty local database, so its answer cannot decide.

## Options rejected

- A reason for "No boundary crossed:" on the next line: the gate then took unrelated lines as the reason.
- A finding for each branch "not GET" in the write protection: that is also how a route refuses a write.
- A fourth review round for the last low findings: the rules stop at three.

## Open items

- Four low findings of review round 3, listed in the [review comment](https://github.com/lavrenti73/loop-kit/pull/8#issuecomment-7988681994). No issue is filed for them yet; the next Method thread that touches these files takes them.
- Three older scripts do nothing, without a message, when their path holds a space: `scripts/pr-gates.mjs`, `scripts/mutate.mjs`, `scripts/watch-issue.mjs`. Same comment.
- `npm run check` does not notice conflict markers in a document. A merge of this thread pushed two and passed; they were removed before the review.
- "PR security" has run on GitHub on PR 8 only and found nothing there. Its failing cases were tried by hand.

## Risks

- RSK-10: `docs/rules.md` is about 61 KB, above its 50 KB trigger for a review.
- RSK-18: whether a feature slice per thread costs fewer tokens than a pull request per thread is not measured.
- RSK-19 is new: what an outside reviewer's provider does with the repository's text.

## Pointers

- `docs/decisions/2026-12-23-twelve-changes.md`
- `docs/rules.md`, sections 7, 8 and 20
- `checks/pr-gates.mjs`, `checks/startup.mjs`, `checks/write-protection.mjs`, `scripts/new-advisories.mjs`
- `docs/operations/update-from-kit.md`, for projects built from the kit
