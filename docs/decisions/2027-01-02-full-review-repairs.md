# Repairs of the full review

Thread: "Review all of The Loop". Status: preparation approved on 2027-01-02, 16:42 CET, by the kit's owner. Merged on 2027-01-02, 16:54 CET, on the owner's word.

## The kit owner's words

- 2026-12-30, 11:47 CET: "can we make a full review of the the loop to make sure all is clean, no contradictions, no redundancy et al. ?"
- 2027-01-02, 16:42 CET, on the card "Repair groups 1 to 3 of the review as the page recommends?": "Yes, prepare the repairs".
- 2027-01-02, 16:54 CET, on the card "Merge the repairs of the review into The Loop (PR 63)?": "Merge it, skip the prelive check".

## Facts given before the question

A page with 20 findings in four groups, read at 284ff51. Group 1: five points that could mislead somebody. Group 2: three promises without somebody who keeps them. Group 3: eleven outdated sentences. Group 4, a shorter `docs/rules.md`, is not part of the yes.

## Decisions

1. **The way back stands in one place**, incidents.md. DG-4 links it. Not chosen: the steps repeated in the drawing.
2. **RSK-18 arrives as `Proposed`.** The approval of 2026-12-19 was for the kit, and stays in [its record](2026-12-19-thread-handoff.md). Not chosen: an approval that `npm run init` signs with another person's name.
3. **A new app starts without the kit's handoffs.** The set-up deletes them in the copy. The decision records stay, because rules and lessons link them.
4. **Gate C comes before the drawings; for a feature of size small, in the design review.** The failure walk follows the drawings. Not chosen: a late gate C for every size, which would find a bad requirement after the drawing.
5. **The health route answers 503 when the database fails or is silent for 5 seconds** (F001-R3, [issue 39](https://github.com/lavrenti73/loop-kit/issues/39)).
6. **Two package repairs** ([issue 24](https://github.com/lavrenti73/loop-kit/issues/24)): `minimatch` by its normal update, `ws` by an override. Not chosen: the step back to Wrangler 3 that npm proposes.
7. **The monthly Method round names a yearly test that is due.** Not chosen: a scheduled task of its own.
8. **One list before the first live release**, [first-release.md](../templates/first-release.md), as a fourth issue at set-up. It adds no rule. Gate F stays undecided.

## Norms and risks touched

RSK-18 changes its state. No norm row changes.

## Choices beyond the decisions

The first three stood beside the merge card, with the note that a yes accepts them. The fourth was not named there.

- Five seconds as the longest wait of the health route.
- The reminder starts after eleven months, so that a month is left to plan the test.
- Invented risk numbers in examples start at RSK-901.
- Existing apps get three checks with their next update (update-from-kit.md s. 3, step 21).
