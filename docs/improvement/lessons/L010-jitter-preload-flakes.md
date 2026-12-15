# L010: Async call-order flakes need a delay to reproduce

- Status: Adopted ([inherited](../../decisions/2026-12-15-inherited-lessons.md))
- Found: first project of the loop, a flaky test
- Trigger: T1
- Area: Node tests
- Effect check: Each test that asserts the order of async calls has a 15-run jitter result in its PR report.

## Measured fact

A Node test that depended on the order of async calls passed locally and failed sometimes. A preload that delays `crypto.subtle.digest` reproduced it.

## Failure mode

A flaky test passes review, then fails on another run. Threads lose time and trust in the check falls.

## Root cause

Async order depends on timing; a single run cannot show the fault.

## Step that avoids it

Run such a test 15 times under the preload: `npm run check:jitter -- <file>` (`checks/jitter.mjs`, NF-OPS6).
