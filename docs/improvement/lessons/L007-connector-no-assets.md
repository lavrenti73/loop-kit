# L007: The deployed-code read holds the Worker script only, not the page assets

- Status: Adopted ([inherited](../../decisions/2026-12-15-inherited-lessons.md))
- Found: first project of the loop, a deploy check
- Trigger: T3
- Area: Deploy check, A9
- Effect check: Each deploy check of a page-only slice names a fetched asset or says "assets not verified".

## Measured fact

The Cloudflare connector returns the Worker script, not the built page assets. A page-only change cannot be found in the live code by search.

## Failure mode

A deploy check that searches live code for a page change finds nothing and is read as a failed deploy, or passes without looking.

## Root cause

A9 was written for server changes; its limits for assets were not written.

## Step that avoids it

For a page-only slice, fetch a changed asset from the live host, or write "assets not verified" (rules s. 7, "At the merge").
