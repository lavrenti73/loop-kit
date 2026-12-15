# L002: The cloud clone is shallow, so history checks see a fake root

- Status: Adopted ([inherited](../../decisions/2026-12-15-inherited-lessons.md))
- Found: first project of the loop, weekly run design
- Trigger: T3
- Area: Weekly run, git history
- Effect check: V4 and V5 of the weekly run report commit counts that match `git log --since` on a full clone.

## Measured fact

In a cloud thread the repository is cloned shallow. The oldest fetched commit looks like a root commit with the whole tree in it.

## Failure mode

A check over the week's commits (secrets, workflow pins) reads the fake root as one huge commit, or misses commits beyond the depth.

## Root cause

The run steps assumed a full clone. The clone depth of the cloud environment was written nowhere.

## Step that avoids it

Run `git fetch --unshallow` before V4 and V5 (`docs/operations/run-process.md`, part V).
