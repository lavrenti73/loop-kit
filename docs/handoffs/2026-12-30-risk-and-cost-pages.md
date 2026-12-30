# Handoff: Risk page, start page, and a budget with DEV and RUN costs

- Thread: Build, Add risk and cost pages, no link
- Holder: none
- Ended: 2026-12-30 13:58 CET
- Reason: merged
- Pull request: [PR 43](https://github.com/lavrenti73/loop-kit/pull/43), [PR 47](https://github.com/lavrenti73/loop-kit/pull/47)
- Next: none; the points under "Open items" can each be a small Build thread

## Goal

"what I miss is ecosystem (dev tools, software tools) and budget / costs and risk tables", and "for a set of MD files, we have a human readable html". This thread did the risks and the costs. The tools came with [PR 41](https://github.com/lavrenti73/loop-kit/pull/41).

## What changed

- `npm run risks` writes the risk register as a page in plain words, with the risks that wait for the owner first.
- `npm run pages` writes every page for people and one start page.
- `npm run budget` writes what the project costs: DEV and RUN with a sum each, fixed or variable, the plan against the limit, and what was paid.
- A variable cost without a cap, and a payment above the plan, wait for the owner.
- A project just filled by `npm run init` passes its own checks. A test fills a copy and runs its tests ([issue 54](https://github.com/lavrenti73/loop-kit/issues/54)).

## Decisions and why

- [2026-12-30-risk-page-and-start-page.md](../decisions/2026-12-30-risk-page-and-start-page.md)
- [2026-12-30-budget-and-costs.md](../decisions/2026-12-30-budget-and-costs.md), with choices to confirm

## Options rejected

- A price column in the list of tools: one bill can cover seven tools.
- A guessed amount where the price is not known: the page says "at least" instead.
- A tool that reads the bills: it would need access to the accounts.
- A new percentage in the row of a split cost: every past month would be cut anew. The row ends, and a new one starts.

## Open items

- Nobody has confirmed that the links between pages work inside one Claude Artifact ([issue 44](https://github.com/lavrenti73/loop-kit/issues/44), row 8). The owner was asked to press them.
- The table "Uncertainties that passed a gate" of the risk register is not on the risk page.
- `checks/budget.mjs` reads the list of tools with a short reader of its own, not with `readEcosystem`. Both agree today.
- Existing projects get all of this with their next update: `docs/operations/update-from-kit.md` s. 3, steps 14 and 17.

## Risks

- A cost that nobody writes down is not noticed by the check. The monthly account check (L5, L6) is there for that.
- Nobody has kept the budget for a month yet.
- `docs/rules.md` is 24 bytes under 50,000 (RSK-10).

## Pointers

- `docs/operations/budget.md`, `checks/budget.mjs`, `scripts/budget/page.js`
- `docs/risk/risk-management.md` s. 9, `checks/risks.mjs`, `scripts/pages.mjs`
- [Issue 53](https://github.com/lavrenti73/loop-kit/issues/53), the findings on the budget, all fixed
