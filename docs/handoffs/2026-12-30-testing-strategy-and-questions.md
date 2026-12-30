# Handoff: Find places for the first project's tests in The Loop, step 2

- Thread: Method, Find places for the first project's tests in The Loop, no link
- Holder: none
- Ended: 2026-12-30 10:36 CET
- Reason: merged
- Pull request: [PR 29](https://github.com/lavrenti73/loop-kit/pull/29)
- Next: step 3 of the plan (the questions of each role), in a Method thread, once the owner says yes

## Goal

Give the kit the testing strategy and the testing questions of the first project, in general form, with a page for a person. The owner: "including the nice HTML pages for humans".

## What changed

- `docs/verification/testing-strategy.md`: the question and the blind spot of each method, and who holds it.
- `docs/verification/test-questions.md`: 59 questions in 13 topics, all "Not asked yet".
- `npm run questions` makes one page from both files. A person can filter, write remarks and copy them.
- `npm run check` and `npm run trace` fail when a question breaks the form, or says "Proven" while its harm is open.
- Two issues of kind `release`, opened at set-up or at an update, start the answers and the four missing methods.

## Decisions and why

[2026-12-30-testing-strategy-and-questions.md](../decisions/2026-12-30-testing-strategy-and-questions.md).

## Options rejected

- The questions of the first project as they are: most ask about its own trade.
- A page that stores or sends remarks: it needs an account, a store and a rule on who reads it.
- A page written by hand: it can come to differ from its file.

## Open items

- Steps 3 to 5 are not approved: role questions; deeper outside review types; daily figures and a technology landscape.
- Load test, attack test, forced fault and restore have no tool in the kit. Each project decides them.
- Existing projects get this with their next update: `docs/operations/update-from-kit.md` s. 3, step 9.

## Risks

- Claude wrote the questions, and nobody from outside was asked. Some that matter may be missing.
- No project has filled the list yet. The effort for 59 answers is not measured.
- `docs/rules.md` is 13 bytes under 50,000 (RSK-10). A new rule needs a cut first.

## Pointers

- `docs/verification/test-questions.md`, `docs/verification/testing-strategy.md`, `checks/questions.mjs`, `scripts/questions.mjs`
- `scripts/page.mjs`: what each command that writes a page shares; step 3 can use it
- [Issue 30](https://github.com/lavrenti73/loop-kit/issues/30), the 13 findings of the review, all fixed
