# L003: A requirement row must land in the same PR as its test label

- Status: Adopted ([inherited](../../decisions/2026-12-15-inherited-lessons.md))
- Found: first project of the loop, trace gates
- Trigger: T3
- Area: Trace gates, docs to main
- Effect check: No nightly check of `main` fails on G4 for a row whose test is on an open branch.

## Measured fact

Gate G4 fails when a requirement verified by Test has no check label naming it. A requirement row committed to `main` before its test merges makes `main`'s check fail.

## Failure mode

The docs-straight-to-main rule and gate G4 conflict. A spec row sent to `main` first breaks the check for every open branch until the code merges.

## Root cause

One rule said docs go to `main` alone; another said the gates fail traced work. No rule said which wins for a new row verified by Test.

## Step that avoids it

A requirement or NF row verified by Test rides on the PR branch with its test, as a separate commit (rules s. 2, exception).
