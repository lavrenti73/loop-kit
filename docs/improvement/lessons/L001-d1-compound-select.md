# L001: D1 refuses a long compound SELECT

- Status: Adopted ([inherited](../../decisions/2026-12-15-inherited-lessons.md))
- Found: first project of the loop, first weekly run
- Trigger: T3
- Area: D1, weekly run
- Effect check: The weekly run's multi-count queries run through the Cloudflare connector without a refusal.

## Measured fact

A long SELECT built from parts joined by `UNION ALL`, sent through the Cloudflare connector, was refused by D1. The same counts written as scalar subqueries in one SELECT ran.

## Failure mode

A run step that combines counts with `UNION ALL` fails, and the run reports a gap instead of a measure.

## Root cause

The queries were written from SQL habit; D1's limit on compound SELECTs was in no document the run thread read.

## Step that avoids it

Write multi-count queries as one SELECT of scalar subqueries. `docs/operations/run-process.md` states this before its queries.
