# The tests are tested: a list of harms, four rules for proof, a verification review

Thread: "Find places for the first project's tests in The Loop". Status: preparation approved on 2026-12-30, 09:17 CET, and the merge at 09:44 CET, by the kit's owner. In effect with [PR 26](https://github.com/lavrenti73/loop-kit/pull/26).

## The kit owner's words

- 2026-12-28: "we are now doing many different tests [...] (VERIFICATION is the latest we added)... all of these need to find there place in "the loop"".
- 2026-12-28: "I love the mutation tests: test of tests".
- 2026-12-30, 09:17 CET, on the card "Start with the test of tests in The Loop?": "Yes, prepare step 1".

The card said of that option: "I write one pull request: list of harms, four rules for proof, VERIFICATION review. Nothing merges until you say so separately."

- 2026-12-30, 09:44 CET, on the card "Merge step 1, the test of tests, into The Loop's template?": "Merge it".

## Facts given before the question

- The kit breaks code on purpose only for the fix of a finding. A new protection can be merged with a test that would not notice its loss.
- The kit starts from needs and requirements. A harm that nobody wrote a requirement for has no place where its missing proof can be seen.
- The five outside review types judge the product. None judges the tests.
- The first project of the loop uses all three parts. Its reviews removed protections that existing tests did not notice.
- A surviving removal did not change the detection rating of its risk there. That gap was named, and is closed here.

## Decisions

1. **A list of harms** in [must-never-happen.md](../verification/must-never-happen.md), empty in the kit, with the way to read it and the form of each result. Not chosen: a column in the risk register. A risk row holds a rating, not a proof, and starts from known risks.
2. **Four rules for proof** in rules s. 9, with the method in [vv-method.md](../verification/vv-method.md) s. 13. Not chosen: a tool that breaks the whole code automatically. It waits until a project has enough code to need it.
3. **A sixth outside review type,** `verification`, with a file of its own: [verification.md](../reviews/external/verification.md). Not chosen: more questions inside the type `code`. A reviewer who has read the code first no longer judges the expected result independently.

## Choices beyond the decisions, to confirm

- **Up to ten harms in the first week.** A small app needs a short list to start. The number is a default.
- **Six areas:** money, safety, personal data, stored data, promise, alerts and service. An app leaves out what it does not have.
- **Three words for a result:** "Noticed", "Not noticed", "Not tried". They say what happened. A plain "Yes" can be read as "the protection is broken".
- **A removal that no test notices changes the detection rating** of its risk ([risk-management.md](../risk/risk-management.md) s. 5.3).
- **Older code** is covered when it is next changed. In the sensitive areas the monthly Method round also proposes one area to the owner, who decides.
- **Each layer of a protection needs a test of its own,** or a reason why none is possible. Otherwise the loss of one layer goes unnoticed until the second fails.
- **Review repeats at least one removal** in round 1. Reading the report alone would trust the author.
- **The activity label is A16.** The trace review already asks whether a check would fail. A label of its own would change many files and add nothing to sort by.
- **The four rules are held by Review, not by a program.** The workflow "PR gates" does not read the new lines of the report. A pull request is not stopped by a missing line; the reviewer files a finding.
- **`docs/rules.md` was cut** to stay under 50,000 bytes (RSK-10). In s. 8 two links to the prelive method became plain names, because the section links it above. Each sentence that went stands elsewhere:

  | Cut from | Now only in |
  |---|---|
  | s. 9, real counterpart: outside services keep their mocks | rules s. 9, server tests |
  | s. 13, when the gates fail | `vv-method.md` s. 5; NF-OPS21 for write protection |
  | s. 13, the first line of a `check` issue | rules s. 10 |
  | s. 13, the gate on the trace matrix | rules s. 2 (one writer); NF-OPS25 |
  | s. 14, why the stall check is off | `SETUP.md` s. 10 |
  | s. 16, the check of the lessons index | `pdca.md` s. 10; NF-OPS2 |
  | s. 19, `main` requires the check "Claims" | rules s. 11, P6; `team-work.md` |
  | s. 20, why threads are short | the record of [2026-12-19](2026-12-19-thread-handoff.md) |
  | s. 20, a missing handoff | `docs/handoffs/README.md`, "Special cases" |

## Norms and risks touched

RSK-11 (shared blind spots): one more control. RSK-10: same limit. RSK-19 (text to a third party) holds for the new type without change.
