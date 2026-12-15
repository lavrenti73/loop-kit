# L009: Quick merges can share one build, so an earlier merge commit has no build check

- Status: Adopted ([inherited](../../decisions/2026-12-15-inherited-lessons.md))
- Found: first project of the loop, weekly run design
- Trigger: T3
- Area: Weekly run R1
- Effect check: R1 raises no finding for a merge commit that a later successful build contains.

## Measured fact

When several PRs merge within minutes, Workers Builds builds the newest head. The earlier merge commits carry no build check run.

## Failure mode

R1 reports a missing build for a commit that is live, and the run opens a false finding.

## Root cause

R1 assumed one build per merge.

## Step that avoids it

Pass a merge commit when a later successful build contains it (run process R1).
