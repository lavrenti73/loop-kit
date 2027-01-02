# Handoff: Design FMEA, the failure walk of a specification

- Thread: Method, Design quality gates between phases, no link
- Holder: none
- Ended: 2026-12-30 13:51 CET
- Reason: merged
- Pull request: [PR 49](https://github.com/lavrenti73/loop-kit/pull/49)
- Next: none; the process FMEA and the gates for design, integration and code each wait for the owner's word

## Goal

"Take each step of a process and ask how it can fail, what happens then, and how we'd notice." The owner keeps two names apart: design FMEA for the app, process FMEA for our own work. This is the first.

## What changed

- `docs/risk/failure-walk.md`: each step of a sequence diagram that changes something meets the words none, twice, late, wrong, too many.
- The specification has the table "Failure walk" in section 9.
- A failure that is rated as rare or soon noticed names what holds that: a requirement with its test, or who looks.
- Priority C, H or M, and every severity of 8 or more, goes to the risk register.
- `npm run failure-walk` prints the failures, the worst first, and what nobody asked yet.

## Decisions and why

[2026-12-30-design-fmea.md](../decisions/2026-12-30-design-fmea.md). The owner confirmed with the merge that failures of priority L and severity 7 or less stay in the specification.

## Options rejected

- A list of parts in place of steps: it says nothing about order and repetition.
- Every failure in the register: it would hide the few that need a decision.

## Open items

- `docs/verification/test-recipes.md` of [PR 48](https://github.com/lavrenti73/loop-kit/pull/48) says how to cause a failure. Once it is on `main`, section 5 of the failure walk links its section 6.
- Existing projects get the walk with their next update: `docs/operations/update-from-kit.md` s. 3, step 16.

## Risks

- The walk was not tried on a real design, so nobody knows how long it takes.
- The program does not see whether a test really causes the failure. The review of the code looks.
- `docs/rules.md` is 27 bytes under 50,000 (RSK-10).

## Pointers

- `docs/risk/failure-walk.md`, `checks/failure-walk.mjs`, `checks/failure-walk.test.mjs`
- [Issue 51](https://github.com/lavrenti73/loop-kit/issues/51), the nine findings of the review, all fixed
