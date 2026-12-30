# Handoff: Find places for the first project's tests in The Loop

- Thread: Method, Find places for the first project's tests in The Loop, no link
- Holder: none
- Ended: 2026-12-30 09:50 CET
- Reason: merged
- Pull request: [PR 26](https://github.com/lavrenti73/loop-kit/pull/26)
- Next: step 2 of the plan (testing strategy, testing questions), in a Method thread, once the owner says yes

## Goal

Give the tests and checks of the first project of the loop a place in the kit, in general form. This was step 1 of 5. The owner: "I love the mutation tests: test of tests".

## What changed

- `docs/verification/must-never-happen.md`: a list of harms, empty in the kit. Each row says what proves that the harm cannot happen.
- Rules s. 9 holds four rules for proof. The method is `vv-method.md` s. 13.
- A sixth outside review type, `verification`, judges the tests. Its task is `docs/reviews/external/verification.md`.
- A control whose removal no test notices gets a worse detection rating (`risk-management.md` s. 5.3).
- The monthly Method round counts the open rows and proposes one area; the owner decides.

## Decisions and why

[2026-12-30-proof-rules-and-verification-review.md](../decisions/2026-12-30-proof-rules-and-verification-review.md).

## Options rejected

- A column in the risk register instead of a list: it starts from known risks and holds no proof.
- A tool that breaks the whole code automatically: it waits until a project has enough code.
- An activity A18 for the new review: A16 already asks whether a check would fail.
- A gate for the four new lines of the report: it would see that they are filled in, not that they are true.

## Open items

- Steps 2 to 5 are not approved: testing strategy and testing questions; role questions; deeper outside review types; daily figures and a technology landscape.
- No program checks the form of the list, or that a test named there still exists.
- Existing projects get this with their next update: `docs/operations/update-from-kit.md`. Their threads owe it, after the owner pastes the update line.

## Risks

- No project has worked under the four rules in this form yet. The extra time per pull request is not measured.
- Whether a model of another maker understands `verification.md` without help shows only in a first review.
- `docs/rules.md` is 2 bytes under 50,000 (RSK-10). A new rule needs a cut first.

## Pointers

- `docs/verification/must-never-happen.md`, `docs/verification/vv-method.md` s. 13, `docs/reviews/external/verification.md`
- [Issue 27](https://github.com/lavrenti73/loop-kit/issues/27), the 13 findings of the review, all fixed
