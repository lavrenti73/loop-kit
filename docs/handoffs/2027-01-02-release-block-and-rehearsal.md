# Handoff: Plan incidents and recovery, part 2

- Thread: Method, Plan incidents and recovery, no link
- Holder: none
- Ended: 2027-01-02 14:55 CET
- Reason: merged
- Pull request: [PR 45](https://github.com/lavrenti73/loop-kit/pull/45), [PR 50](https://github.com/lavrenti73/loop-kit/pull/50)
- Next: none

## Goal

Keep a push to `main` from undoing a rollback. Let a project try going back and restoring before it needs them.

## What changed

- A thread stops new releases after going back, with one file on `main`. The deploy command refuses while that file is there.
- The pull request of the correction removes the file. Without a correction, only the owner's word ends the block.
- The morning line names a block each day.
- `npm run rehearsal` leads a thread through going back and restoring, with invented data and a clock. It needs the owner's word each time.

## Decisions and why

- [2026-12-30-release-block-and-rehearsal.md](../decisions/2026-12-30-release-block-and-rehearsal.md), with the merge word and the exception to P6.
- [2026-12-30-incidents-and-recovery.md](../decisions/2026-12-30-incidents-and-recovery.md), part 1.

## Options rejected

- A thread asks before each block. The card recommended it, and the kit's owner chose otherwise.
- The rest stands in the decision record, under "Decisions".

## Open items

- Part 3 is neither decided nor asked: a copy of the data outside the platform, a list of erasures, alarms.
- No project has run the rehearsal. The first one corrects `packages/cloudflare/recovery.md` and the starting values of incidents.md s. 4.
- Existing projects get both parts with their next update: `docs/operations/update-from-kit.md` s. 3, step 15.

## Risks

- RSK-21: a thread stops the app, goes back or blocks releases when that was not needed.
- RSK-8: nobody has tried a rollback or a restore on Cloudflare. Whether the connector of the threads may do them is not known.
- `docs/rules.md` is 2 bytes under 50,000 (RSK-10). A new rule needs a cut first.

## Pointers

- `docs/operations/incidents.md` s. 2, 3 and 10, `packages/cloudflare/recovery.md` s. 7
- `packages/cloudflare/checks/prelive-guard.mjs`, `scripts/release-block.mjs`, NF-PRE6
- `packages/cloudflare/checks/rehearsal.mjs`, `packages/cloudflare/scripts/rehearsal.mjs`, NF-OPS43
