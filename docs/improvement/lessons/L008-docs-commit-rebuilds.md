# L008: Every docs commit on main redeploys the Worker

- Status: Adopted ([inherited](../../decisions/2026-12-15-inherited-lessons.md))
- Found: first project of the loop, a prelive review
- Trigger: T3
- Area: Deploy check, weekly run
- Effect check: R2 and R15 raise no finding for a deployment that follows a docs-only commit.

## Measured fact

Workers Builds builds and deploys on every push to `main`, docs commits included. The deployed script's content stays the same.

## Failure mode

A reviewer sees live deployments with no code merge and suspects an unrecorded change.

## Root cause

The build trigger watches all paths of `main`. The deploy check reads deployments, not content.

## Step that avoids it

Compare the deployed content (etag or script hash) before reporting an unknown deployment (run process R2). A build watch path that skips `docs/` also works, where Workers Builds offers it.
