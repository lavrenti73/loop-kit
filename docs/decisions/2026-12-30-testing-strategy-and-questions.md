# A testing strategy and testing questions for every project, with one page for a person

Thread: "Find places for the tests in The Loop". Status: asked for by the kit's owner on 2026-12-30; prepared on the coordinator's word. It took effect with [PR 29](https://github.com/lavrenti73/loop-kit/pull/29).

## The kit owner's words

- 2026-12-30, 09:07 CET, on what the kit should take from the first project of the loop: "and the genreal testing strategy", and "the two question-based approaches (including the nice HTML pages for humans)".
- 2026-12-30, 09:23 CET: "md files in github are for threads (AI) - the html pages are for humans."
- 2026-12-30, 10:34 CET, on the card "Merge step 2, so every new project gets the testing strategy and questions?": "Merge it".

The second question-based approach, the questions of each role, is a later step and not in this record.

## Facts given before

- The kit held its methods in three files: rules s. 9, vv-method, code-checks. No page said what each method cannot show.
- The trace gates prove that a requirement names a test. They do not answer a plain question such as "Can we get our data back?".
- In the first project, the page for the owner and its file were written apart. No script joined them, so they could come to differ.

## Decisions

1. **One table of methods** in [testing-strategy.md](../verification/testing-strategy.md): the question of each method, its blind spot, and whether a script or only a rule holds it. Not chosen: more text in vv-method.md, which describes how to do each method.
2. **Four methods are named as missing from the kit:** load test, attack test, forced fault and restore, people from outside. An issue opened at set-up makes the coordinator ask the owner about each before the first live release with real users. Not chosen: leaving them out, which would read as if they were not needed.
3. **59 general questions in 13 topics** in [test-questions.md](../verification/test-questions.md), all "Not asked yet". Not chosen: the questions of the first project, because most of them ask about its own trade.
4. **Six answers:** Proven, In part, No proof, Not built, Does not apply, Not asked yet. The first project had the first four. The kit needs the last two, because an app may lack a feature, and because a new project has looked at nothing. Not chosen: an empty cell, which does not say which of the two is meant.
5. **The questions are a view.** The harm list stays the source. A question may not say "Proven" while a harm it names is open; `npm run check` and `npm run trace` fail then, so the rule for a docs push covers it. Not chosen: a note only, because the two texts would then contradict each other in silence.
6. **The page is made from the two files** by `npm run questions`. Not chosen: a page written by hand.
7. **The reader's remarks stay in the browser** and are copied as text into the project chat. Not chosen: a page that stores or sends them, which would need an account, a store and a rule on who reads it.

## Choices beyond the decisions, to confirm

The card did not name these choices one by one. The owner may still correct any of them.

- **Who answers:** a Review thread, before the first live release with real users and after each outside verification review. The monthly Method round counts.
- **What starts the two duties before the first release:** two issues of kind `release`, opened at set-up. Rules s. 8 already asks that these are closed first.
- **IDs:** the kit uses TQ-1 to TQ-499, a project starts at TQ-500.
- **`scripts/page.mjs`** now holds what this page and Door of roses share. Door of roses behaves as before.
- **Two sentences left rules.md** to make room for the pointers. "Limit: two models of one maker give partial independence" now stands in testing-strategy.md s. 5. "Stand-ins may serve the other tests" said nothing that "at least one test" does not say.

## Norms and risks touched

NF-OPS31 (new). NF-OPS30 (same page, shared code moved). Harms: none; the kit has no app. The page shows where an app is weak, so it is private to the owner like Door of roses.
