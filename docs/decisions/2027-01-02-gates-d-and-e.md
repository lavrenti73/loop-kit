# Gates for design and for joined parts, one part at a time

Thread: "Design quality gates between phases". Status: asked for by the kit's owner on 2026-12-30. It took effect with [PR 61](https://github.com/lavrenti73/loop-kit/pull/61).

## The kit owner's words

- 2026-12-30, 11:25 CET, on architecture and design: "modulare, open, scope of concern, layers, maintenability, observability, concurrent access, async to synchronious transformation, retries, gracefule degradation, FMEA". On code: "observability, end-to-end, testability et al."
- 2026-12-30, 11:29 CET: "something thta is not formalised: integration tests.. module by module".
- 2026-12-30, 13:55 CET, on the card "Prepare which gate next for The Loop?": "Design and integration, by module".
- 2027-01-02, 16:22 CET, on the card "Merge the gates for design and integration (PR 61) into The Loop?": "Merge it, skip the prelive check".

## Facts given before

- The design review had a list of points, but no row that says what it found or accepted.
- Rules s. 9 asked for a test with the real code of the called part. Nothing listed the calls, so a missing test was not seen.
- Nothing said in which order parts are joined, or that one joint is tested before the next is added.
- Table K of DG-12 says who waits, for how long, and what is repeated. It does not say what passes, in which unit.

## Decisions

1. **Gate D** stands between the design and the code, with ten criteria. **Gate E** stands between single and joined parts, with six. Both are in [phase-gates.md](../verification/phase-gates.md).
2. **Parts are joined one at a time**, each tested with its real neighbour before the next: [integration.md](../verification/integration.md). Not chosen: joining everything at once, because a failure then has many suspects.

## Choices beyond the decisions, to confirm

- **The word "joint"** and the ID `F012-J1`. "S" already stands for a sequence. Table K keeps its call numbers, and a joint names one of them.
- **Each message between two parts of the app has a joint**, also one that only reads. A program compares the two.
- **The order of the rows is the order of joining.** A test of a later joint fails the check while an earlier one does not hold.
- **The five words of the failure walk return as tests**, with "joined" before them. A word may be left out with a reason, except "joined", "none" and what the walk describes.
- **The label of the test is the proof**, and it names one joint. No table of results is kept by hand. A program cannot see whether a test does what its label says, so Review breaks one joint itself.
- **A stand-in is compared with the real service before gate E**, or the gap is an accepted risk with a date, named by that joint. Not chosen: before the next joint, because a provider's test account can take weeks.
- **Six criteria can never pass as a risk:** D7, D9, D10, E2, E3 and E4. Work settles them.
- **"Open"** is read as open to change, not as open source. The design names its two likeliest changes. Gate D names the rules of the architecture standard by number and does not repeat them.
- **A small feature** needs one test for each joint inside the app.
- **F001**, the kit's example, was built before these gates. So are the features that a project lists once, in its update.
- **Two sentences were shortened** in rules s. 6 and 9, to stay under the limit. The new files hold what was cut.

Not here: a gate before live (F) and the process FMEA. Each needs its own word of the owner.

## Norms and risks touched

NF-OPS45 (new), NF-OPS34 (five gates in place of three). NORM table: no new row; the sources stand in integration.md. RSK-10: the rules stay under 50 KB. Harms: none; the kit has no app.
