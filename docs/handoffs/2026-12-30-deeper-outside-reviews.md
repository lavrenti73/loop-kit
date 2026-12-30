# Handoff: Find places for the first project's tests in The Loop, step 4

- Thread: Method, Find places for the first project's tests in The Loop, no link
- Holder: none
- Ended: 2026-12-30 11:53 CET
- Reason: merged
- Pull request: [PR 33](https://github.com/lavrenti73/loop-kit/pull/33)
- Next: step 5 of the plan, the ecosystem of tools and suppliers, in [PR 41](https://github.com/lavrenti73/loop-kit/pull/41); it waits for its review and the owner's word

## Goal

Give each outside review its own full instructions, add a review of calculations, and make sure that a closed ticket is really solved.

## What changed

- `docs/reviews/external/`: seven types, one file each, with the same head. New: calculation.
- A reviewer takes the fix of a closed ticket out and must see a test fail.
- A cloud setting is read by a thread just before the review. The verdict "Fixed by our read-back" ends the wait and counts as our own word.
- `npm run outside-reviews` makes a page: what each review answers, when it was last done, and the words that start it.
- The monthly Method round names the types that are due.

## Decisions and why

[2026-12-30-deeper-outside-reviews.md](../decisions/2026-12-30-deeper-outside-reviews.md).

## Options rejected

They stand in the decision record under "Not chosen".

## Open items

- Step 5: the ecosystem is in review; the five daily figures are not started.
- Existing projects get this with their next update: `docs/operations/update-from-kit.md` s. 3, step 11.

## Risks

- No outside review has been run with these texts yet.
- Whether a read-back is fresh and true rests on the reviewer and the triage, not on a check.
- `docs/rules.md` is 36 bytes under 50,000 (RSK-10). A new rule needs a cut first.

## Pointers

- `docs/reviews/external/README.md`, `checks/outside-reviews.mjs`, `scripts/outside-reviews.mjs`, `scripts/closed-tickets.mjs`
- [Issue 34](https://github.com/lavrenti73/loop-kit/issues/34), the 7 findings of the review, all fixed
