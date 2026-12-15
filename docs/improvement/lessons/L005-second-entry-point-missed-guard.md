# L005: A new entry point skipped the guard of the old one

- Status: Adopted ([inherited](../../decisions/2026-12-15-inherited-lessons.md))
- Found: first project of the loop, use of the live app
- Trigger: T2
- Area: Specifications, change impact
- Effect check: Every stop point lists the callers of the changed code, and Review checks the list in round 1.

## Measured fact

A second button that started an existing job did not wait for a step the first way of starting it waited for. The output reached the owner without data that step adds.

## Failure mode

A defect reaches live through a path no test of the old path covers.

## Root cause

The specification described the new button, not the existing callers of the job. No step asked "who else starts this, and what does each wait for?".

## Step that avoids it

Stop point question 2, "Who else calls this", answered before coding and checked by Review (rules s. 7).
