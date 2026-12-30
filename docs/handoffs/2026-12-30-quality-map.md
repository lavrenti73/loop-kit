# Handoff: Build product quality map for The Loop

- Thread: Build, Build product quality map for The Loop, no link
- Holder: none
- Ended: 2026-12-30 19:33 CET
- Reason: merged
- Pull request: [PR 52](https://github.com/lavrenti73/loop-kit/pull/52)
- Next: nothing in this thread; the first real app that uses the kit answers the map

## Goal

No quality of the app is forgotten. Each of the 40 parts of ISO/IEC 25010:2023, and four more, is needed, not needed with a reason, or open until a point.

## What changed

- `docs/requirements/quality-map.md`: the method and 44 lines, all "Not asked yet".
- `npm run quality` writes the page for people; `npm run pages` includes it.
- `npm run check` and `npm run trace` fail when a line is missing, empty of meaning, contradicted, or open past its point.
- "Uncertainties that passed a gate" in the risk register also takes a line of the map.

## Decisions and why

[2026-12-30-quality-map.md](../decisions/2026-12-30-quality-map.md), with the choices to confirm.

## Options rejected

- A score: it would reward filled cells.
- A passed date as a mere note: an open line could then stay open unnoticed.
- Rows about the loop's own tools as cover: the map is about the app.

## Open items

- Nobody compared the questions with the sold text of ISO/IEC 25010:2023.
- ISO/IEC 25000-23 brings new measures. Compare ours when it is published.
- Existing projects get the map with their next update: `docs/operations/update-from-kit.md` s. 3, step 18.

## Risks

- Not tried on a real app, so nobody knows how long the answers take.
- Whether a reason is true, only the design review can say.
- `docs/rules.md` is three bytes under 50,000 (RSK-10). A new rule needs a cut first.

## Pointers

- `docs/templates/quality-map-example.md`, an invented tool shed with all lines answered
- `checks/quality-map.mjs`, `checks/quality-map.test.mjs`
- [Issue 57](https://github.com/lavrenti73/loop-kit/issues/57), the 14 findings of the review, all fixed
