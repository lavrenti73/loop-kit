# Handoff: Add thread handoff after PRs to loop-kit

- Thread: Method, Add thread handoff after PRs to loop-kit, no link
- Holder: none
- Ended: 2026-12-19 11:25 CET
- Reason: merged
- Pull request: [PR 6](https://github.com/lavrenti73/loop-kit/pull/6)
- Next: none

## Goal

Cut the token cost of long threads: stop a thread after its pull request and hand over a short context, not the full one.

## What changed

Rules s. 20: one thread, one pull request; a fixed handoff as the last step; a budget of about 60% of the context, at most 200,000 tokens. The check `checks/handoffs.mjs` (NF-OPS17) holds the form. `team-loop.svg` has a "Thread life" panel. Instructions version 3.

## Decisions and why

The owner's decisions are in `docs/decisions/2026-12-19-thread-handoff.md`. Claude's choices there were confirmed by the owner at 11:18 CET.

## Options rejected

- A free summary or compaction alone: it drifts, and nobody chooses what it keeps.
- The handoff in the PR body or project memory: threads without a PR have none, and other people's projects cannot read memory.
- A percentage budget alone: 60% of a large window still costs too much per turn.

## Open items

- RSK-18 treatment: after the first 10 handoffs, a Method round counts what successors had to ask again.
- Each project built from the kit must paste instructions version 3.

## Risks

RSK-18, state Treating.

## Pointers

- `docs/rules.md` s. 20
- `docs/decisions/2026-12-19-thread-handoff.md`
- `checks/handoffs.mjs`, `checks/handoffs.test.mjs`
- `docs/risk/risk-register.md`, row RSK-18
