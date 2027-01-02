# Handoff: Gates for design and for joined parts, one part at a time

- Thread: Method, Design quality gates between phases, no link
- Holder: none
- Ended: 2027-01-02 16:25 CET
- Reason: merged
- Pull request: [PR 61](https://github.com/lavrenti73/loop-kit/pull/61)
- Next: none; the gate before live (F) and the process FMEA each wait for the owner's word

## Goal

The owner asked for gates between the phases that do not depend on the particular requirements. The owner also asked for integration tests "module by module". Gates A to C came with [PR 38](https://github.com/lavrenti73/loop-kit/pull/38). This adds the gates after the design and after the joining of parts.

## What changed

- Gate D has ten criteria for the design, gate E has six for joined parts: `docs/verification/phase-gates.md` s. 5a and 5b.
- `docs/verification/integration.md` is the method. A joint is one call between two parts. It has an ID such as `F012-J1`.
- The specification has the table "Joints", the line "Likely changes" and the rows D and E.
- The label of a test names one joint and its words: `F012-J1 twice: ...`.
- A test of a later joint fails the check while an earlier joint lacks a test.
- `npm run joints` prints each joint and what is missing. `npm run phase-gates` shows gates A to E.

## Decisions and why

[2027-01-02-gates-d-and-e.md](../decisions/2027-01-02-gates-d-and-e.md). The owner confirmed with the merge up to six tests for each joint, and the fixed order.

## Options rejected

- Joining everything at once: a failure then has many suspects.
- A table of test results kept by hand: the label of the test is the proof.
- Accepting a missing test as a risk: "Left out" already gives the reason for each joint and word.

## Open items

- Existing projects get the gates with their next update: `docs/operations/update-from-kit.md` s. 3, step 12. Features that passed A to C by rows go on the line of older features too.
- No test notices when the hint at "Passed before these gates:" is shown for every feature. It is only wording.

## Risks

- The gates were not tried on a real design, so nobody knows how long they take.
- The program does not see whether a test does what its label says. Review breaks one joint itself.
- `docs/rules.md` is 5 bytes under 50,000 (RSK-10). A new sentence needs a cut.

## Pointers

- `checks/joints.mjs`, `checks/phase-gates.mjs`, `scripts/joints.mjs` and their tests
- [Issue 62](https://github.com/lavrenti73/loop-kit/issues/62), the eleven findings of the review, all fixed
