# Handoff: Build door of roses for any project

- Thread: Build, Build door of roses for any project, no link
- Holder: none
- Ended: 2026-12-30 09:50 CET
- Reason: merged
- Pull request: [PR 25](https://github.com/lavrenti73/loop-kit/pull/25)
- Next: a second pull request with an overview and the reasons of requirements, in a new Build thread, once the owner says yes

## Goal

Every project of the loop can build Door of roses, the clickable trace map. The owner: "door of roses - should be part of any project".

## What changed

- `npm run roses` writes `dist/door-of-roses.html`, one file with its data and its drawing library.
- `checks/trace/map.mjs` and `drawings.mjs` read the trace model and every Mermaid block under `docs/architecture/`.
- A drawing names the component it opens in the line `Zooms in on:`.
- The matrix can show only the rows that break at one stop, and it explains its columns.
- The daily count refreshes the page. SETUP.md step 9 creates it (NF-OPS30).

## Decisions and why

[2026-12-30-door-of-roses.md](../decisions/2026-12-30-door-of-roses.md).

## Options rejected

- The drawing library from a public address: the owner saw a drawing as text, most likely because that load failed.
- The full Mermaid package: it adds about 200 MB to `node_modules`, the small one 3 MB.
- Stored picture files: they need a browser wherever the page is built.

## Open items

- Proposed to the owner, no answer yet: an overview page, every number as a list, decisions and laws as items, and the reason of each requirement. It has no ticket.
- Existing projects get the map with their next update: `docs/operations/update-from-kit.md`, step 8.
- The trace matrix file does not hold NF-OPS30 yet. In the kit a Method thread writes it after a merge (README).
- Gates G9 and G10 are not in the kit, so the page shows no code for a single call of a sequence.

## Risks

- Safari and Firefox were not tested.
- `@mermaid-js/tiny` draws no mindmap, no architecture diagram and no KaTeX formula.

## Pointers

- `docs/verification/vv-method.md` s. 12
- `scripts/roses.mjs`, `scripts/roses/`, `checks/roses.test.mjs`
- [Issue 28](https://github.com/lavrenti73/loop-kit/issues/28), the findings of the first review, all fixed
