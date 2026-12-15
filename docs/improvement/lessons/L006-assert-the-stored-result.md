# L006: A button only closed its notice and changed no data

- Status: Adopted ([inherited](../../decisions/2026-12-15-inherited-lessons.md))
- Found: first project of the loop, use of the live app
- Trigger: T2
- Area: Browser checks
- Effect check: Each browser check of a user's choice reads a stored row, setting or API answer after the click.

## Measured fact

A choice on a notice closed the notice and left the stored flag unchanged. A later step then acted on the wrong value.

## Failure mode

The owner's answer is lost, and the fix costs a paid re-run.

## Root cause

The browser check asserted the visible effect (the notice closed), not the data the answer should change.

## Step that avoids it

A check of a choice the user makes asserts the stored result, not only the page (rules s. 9).
