# Handoff: Design quality gates between phases, gates A to C

- Thread: Method, Design quality gates between phases, no link
- Holder: none
- Ended: 2026-12-30 12:07 CET
- Reason: merged
- Pull request: [PR 38](https://github.com/lavrenti73/loop-kit/pull/38)
- Next: the design FMEA, as a pull request of its own in the same thread; its merge waits for the owner's word

## Goal

Questions that every feature must pass between business, product, system requirements and architecture, whatever its requirements say. What nobody knows yet passes only as an entry of the risk register.

## What changed

- `docs/verification/phase-gates.md`: gates A, B and C with 21 criteria. Six of them never pass as a risk.
- The decision record has "Aim", "Qualities" and "Gates"; the specification has "Gates".
- The risk register has the table "Uncertainties that passed a gate".
- `npm run phase-gates` shows where each feature stands. `npm run check` and `npm run trace` fail when a feature went on without its gate.

## Decisions and why

[2026-12-30-phase-gates-a-to-c.md](../decisions/2026-12-30-phase-gates-a-to-c.md), with 13 choices to confirm.

## Options rejected

- All gates in one pull request: the owner chose the requirements first.
- An undecided norm as a failure: one new norm would then stop every push of documents.
- One row per criterion: a feature would need 21 rows.

## Open items

- The gates for design with integration, for code and for the live release are not approved.
- `checks/phase-gates.mjs` reads the column "Applies" of the norms itself. `checks/trace/sources.mjs` is now on `main` and could serve it.
- Existing projects get the gates with their next update: `docs/operations/update-from-kit.md` s. 3, step 12.

## Risks

- The gates were not tried on a real feature, so nobody knows how long a reading takes.
- A changed wording after a gate is not noticed; a reader must see it.
- `docs/rules.md` is nine bytes under 50,000 (RSK-10). A new rule needs a cut first.

## Pointers

- `docs/verification/phase-gates.md`, `checks/phase-gates.mjs`, `checks/phase-gates.test.mjs`
- [Issue 42](https://github.com/lavrenti73/loop-kit/issues/42), the 17 findings of the review, all fixed
