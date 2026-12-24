# L011: Cloud threads could not reach the Preview host, so prelive checks could not run

- Status: Adopted ([inherited](../../decisions/2026-12-15-inherited-lessons.md))
- Found: first project of the loop, prelive bring-up
- Trigger: T3
- Area: Prelive, cloud environment
- Effect check: A17 P1 to P4 run from a thread on every new Preview with no step by the owner.

## Measured fact

The cloud network refused `*.workers.dev`, and Access required the owner's sign-in. The prelive checks could not run from a thread.

## Failure mode

Prelive checks are skipped, or done by the owner by hand.

## Root cause

The specification assumed a thread can open the Preview URL. The thread's network and Access were not checked first.

## Step that avoids it

Before a spec relies on a host, prove a thread can reach it. For prelive: a service token, an Access application attached to the Worker's Previews, and the environment's allowed hosts and network secret (SETUP.md, step 5; `packages/cloudflare/prelive.md`, section 6).
