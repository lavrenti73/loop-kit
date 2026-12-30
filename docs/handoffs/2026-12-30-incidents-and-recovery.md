# Handoff: Plan incidents and recovery, part 1

- Thread: Method, Plan incidents and recovery, no link
- Holder: none
- Ended: 2026-12-30 13:50 CET
- Reason: checkpoint
- Pull request: [PR 45](https://github.com/lavrenti73/loop-kit/pull/45), [PR 50](https://github.com/lavrenti73/loop-kit/pull/50)
- Next: bring [PR 50](https://github.com/lavrenti73/loop-kit/pull/50) to its merge question, after pull requests 47, 48, 49 and 52; Method

## Goal

Say who does what when something goes wrong live, how to go back to the previous version, and how to restore data.

## What changed

- [PR 45](https://github.com/lavrenti73/loop-kit/pull/45) is merged. `docs/operations/incidents.md` holds five steps, and a table of who decides each.
- A thread may stop the live app and go back one version without asking first. It may do so only when the last release touched no data and no setting.
- `packages/cloudflare/recovery.md` holds the calls and clicks for Cloudflare.
- The owner has a card to print. It stands behind the start page of the pages for people.

## Decisions and why

- [2026-12-30-incidents-and-recovery.md](../decisions/2026-12-30-incidents-and-recovery.md), with the merge word.
- Part 2 has a record of its own on the branch of [PR 50](https://github.com/lavrenti73/loop-kit/pull/50). The kit's owner has not decided it.

## Options rejected

- Going back several versions without asking. The kit's owner was offered it with the merge and did not take it.
- The rest stands in the decision record, under "Decisions" and "Not chosen".

## Open items

- [PR 50](https://github.com/lavrenti73/loop-kit/pull/50), part 2: a file that stops releases after going back, and a rehearsal with a clock. Its review is clear at 9cf20f84eb5e7644ede06a06b27333118f682e36. It takes `main` in before its turn, and then needs one more look.
- Its merge question names two things: the exception to P6, and that a thread may block releases alone.
- Part 3 is neither decided nor asked: a copy of the data outside the platform, a list of erasures, alarms.
- `docs/verification/testing-strategy.md`: the row on the restore rehearsal gets a link to incidents.md. [PR 48](https://github.com/lavrenti73/loop-kit/pull/48) splits that row. The pull request merged later adds the link.
- In a copy filled by `npm run init`, two tests of NF-OPS35 fail on `main`. The coordinator gave this to the thread "Add risk and cost pages".
- Existing projects get the plan with their next update: `docs/operations/update-from-kit.md` s. 3, step 15.

## Risks

- RSK-21: a thread stops the app, or goes back, when that was not needed.
- RSK-8: nobody has tried a rollback or a restore on Cloudflare, and the card says so. Whether the connector of the threads may do them is not known.
- Until part 2 is merged, only a rule keeps a push to `main` from undoing a rollback.
- `docs/rules.md` is 25 bytes under 50,000 (RSK-10). A new rule needs a cut first.

## Pointers

- `docs/operations/incidents.md`, `packages/cloudflare/recovery.md`
- `checks/incident-card.mjs`, `scripts/incident-card.mjs`, NF-OPS37
- `docs/templates/incident.md`
