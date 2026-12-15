# L004: A model refusal was read as an unreadable answer

- Status: Adopted ([inherited](../../decisions/2026-12-15-inherited-lessons.md))
- Found: first project of the loop, a live audit run
- Trigger: T2
- Area: Model calls, mocks
- Effect check: Each mock of a paid service has a test of the calling code with a refusal and with an empty answer.

## Measured fact

Model calls returned 0 output tokens with stop reason "refusal". The app logged a JSON parse error and retried.

## Failure mode

A declined call looks like a parse failure. It is retried and counted as a failure of the feature, and the real cause stays hidden.

## Root cause

The code did not record the stop reason. The mocks only returned well-formed answers, so no test met an empty one.

## Step that avoids it

Record the stop reason of every model call and branch on it before parsing. Each mock of a paid service also returns a refusal and an empty answer (rules s. 9, "Mocks answer badly too").
