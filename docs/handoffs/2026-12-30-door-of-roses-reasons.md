# Handoff: Door of roses, second part

- Thread: Build, Build door of roses for any project, no link
- Holder: none
- Ended: 2026-12-30 12:10 CET
- Reason: merged
- Pull request: [PR 35](https://github.com/lavrenti73/loop-kit/pull/35)
- Next: none for this slice. The gates between the phases are a separate proposal and can read `checks/trace/sources.mjs`

## Goal

Door of roses says why each requirement exists and gives an overview. The owner answered "yes" to an overview, to laws, norms and decisions as items, and to the reason of each requirement.

## What changed

- The page opens with an overview. Each number opens the list of what it counted.
- A page shows the laws and norms, clause by clause. Decisions, harms and risks are items of the map.
- `checks/trace/sources.mjs` reads the sources of each requirement, and the reason from them.
- Gate G1 accepts a norm, a clause, a harm or a risk. It fails for one that no document defines.

## Decisions and why

[2026-12-30-door-of-roses-reasons.md](../decisions/2026-12-30-door-of-roses-reasons.md).

## Options rejected

- A reason typed by hand: it could disagree with the sources.
- A fifth reason, "protection": the owner named four. The data keeps harms and risks apart by their kind.
- A reason from a law that the owner has not decided on: the page would claim that the law applies.

## Open items

- The kit has no clause map, because its norms stand at "To set". A project writes them in step NL2 of `norms.md`.
- Existing projects get this with their next update: `docs/operations/update-from-kit.md`, step 8.

## Risks

- Safari and Firefox were not tested.
- The map shows what the documents say. It does not check that a named source is the right one.

## Pointers

- `docs/verification/vv-method.md` s. 12
- `checks/trace/sources.mjs`, `scripts/roses/`, `checks/roses.test.mjs`
- [Issue 37](https://github.com/lavrenti73/loop-kit/issues/37), the findings of the review, all fixed
