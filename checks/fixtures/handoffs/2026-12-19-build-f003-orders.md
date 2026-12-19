# Handoff: Build F003 orders list

- Thread: Build, F003 orders list, no link
- Holder: none
- Ended: 2026-12-19 16:40 CET
- Reason: merged
- Pull request: [PR 12](https://github.com/example/app/pull/12)
- Next: Design, screen review of the orders page

## Goal

Show the owner's last 50 orders on one page, newest first.

## What changed

The page /orders lists orders with date, customer and total. A new index makes the list fast.

## Decisions and why

1. Paging by cursor, not by offset: an offset skips rows when orders arrive during reading.

## Options rejected

- A view in D1: it cannot carry the index the list needs.

## Open items

- The owner's check on a phone: issue 14.

## Risks

None.

## Pointers

- `docs/specs/orders.md`, section "Requirements"
- `migrations/0004_orders_index.sql`
- `checks/orders.test.mjs`
