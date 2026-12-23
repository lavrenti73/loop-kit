# Handoff: Fix small review findings in The Loop

- Thread: Build, Fix small review findings in The Loop, no link
- Holder: none
- Ended: 2026-12-23 12:30 CET
- Reason: merged
- Pull request: [PR 12](https://github.com/lavrenti73/loop-kit/pull/12)
- Next: none

## Goal

Fix the six findings of [issue 9](https://github.com/lavrenti73/loop-kit/issues/9) that fit one batch, before the owner updates existing projects. File the missing ticket for the review of [PR 10](https://github.com/lavrenti73/loop-kit/pull/10).

## What changed

- A script runs whatever path leads to it: a folder with a space, or a link. This covers the deploy guard and the claim gate.
- The report gate reads a fact cited inside another fact as text.
- The write protection check no longer reports a key written to a bucket, a cache or a key-value store.
- The start-up check also sees a class without a fetch handler.
- `npm run check` fails on merge conflict markers (NF-OPS24, new).
- The eight findings of PR 10 are in [issue 11](https://github.com/lavrenti73/loop-kit/issues/11), closed.

## Decisions and why

- The owner chose "Merge it" on 2026-12-23, 12:29 CET. That accepts the choices listed in PR 12.
- The fault of the three scripts in issue 9 was fixed in all scripts that had it, because each one passed in silence.
- `checks/prelive-guard.mjs` keeps its own copy of the start test, because it also runs alone, from a copy.

## Options rejected

- Only the three scripts that the issue names: the deploy guard would still do nothing through a link.
- A finding for a line of seven "=": in Markdown it can be a heading.
- A fourth review round for the last low finding: the rules stop at three, and the reviewer cleared the commit.

## Open items

- Issue 9, row 7: "PR security" has never been seen to fail on GitHub. It needs a test pull request that is closed without a merge.
- [Issue 13](https://github.com/lavrenti73/loop-kit/issues/13), row 7: an empty fact passes in a boundary card with numbered facts.
- Existing projects do not have these changes yet. The owner updates them with `docs/operations/update-from-kit.md`.

## Risks

The new start test was tried on Linux only, and not on Workers Builds.

## Pointers

- `scripts/is-main.mjs`, `checks/is-main.test.mjs`
- `checks/conflict-markers.test.mjs`
- `checks/pr-gates.mjs`, function `cardFindings`
- `checks/write-protection.mjs`, the limits in its header
