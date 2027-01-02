# Handoff: Review incident and recovery plan

- Thread: Review, "Review incident and recovery plan", no link
- Holder: none
- Ended: 2027-01-02 14:55 CET
- Reason: merged
- Pull request: https://github.com/lavrenti73/loop-kit/pull/45, https://github.com/lavrenti73/loop-kit/pull/50
- Next: none. This thread reviewed two pull requests and takes no other.

## Goal

Review pull requests 45 (incidents and recovery) and 50 (the file that stops releases, and the rehearsal) on a model other than the builder's (Claude Fable 5.2). For 45: does the text give a thread no more than the owner agreed, do the platform's calls match its documentation, did shortening `docs/rules.md` lose a rule. For 50: is the exception to P6 as narrow as it can be, and can the owner always lift the block.

## What changed

Nothing by this thread: it read, ran and reported. Through its findings, 45 gained the narrow permission (one version back, only when the last release touched no data and no setting), a test that holds the whole table of who decides, and the owner's word before an app opens again. 50 gained the way to end a block without a correction, on the owner's word, the two rows for the block in that table, the block in the morning line, and a test of NF-PRE6 that names the block when the check is red.

## Decisions and why

- Pull request 45: five rounds. Round 1 had F1 to F8 (4 proposed Medium, 4 Low); round 2 had N1 to N3, Low. All fixed and confirmed. Cleared `6403c7e4e37e578040796f8a947f5d61ad6edb6d`; merged as `56b6fd4b46897051d2011c8119fc27a38092d0e6`.
- Pull request 50: four rounds. Round 1 had F1 (proposed Medium) and F2 to F5, Low. All fixed and confirmed. Cleared `e6d7322a4f6cc7ee01dcc94ed013142837a86981`; merged as `bbada061002f17b4ce9c65529a22446d5a0e0af9`.
- Step 6, after each merge: clear. The tree of `56b6fd4` equals `6403c7e` plus one handoff file from `main`. The tree of `bbada06` equals the tree of `e6d7322`. No deploy exists for the kit.
- Each merge of `main` was checked by comparing the pull request's own changed lines before and after.
- The builder's test counts were run again each round. The tests of the permissions were tried with planted faults: a decider changed, a row deleted, the guard without its call. In round 1 of pull request 45 four of five went unnoticed (F2).
- The owner's card has no clicks for lifting a block; accepted, since it is not urgent. The card names whose decision it is.

## Options rejected

- Clearing with Low findings open: the rule asks for a review that finds nothing.
- Trying going back, a restore or the rehearsal on a real account: the task forbade it.

## Open items

- Nobody has run going back, a restore or `npm run rehearsal` on the platform. Owed by the first project with an account, on the owner's word; `docs/verification/testing-strategy.md`, row "Restore rehearsal".
- Whether the connector accepts the upload of the rehearsal's Worker is unknown until then.
- The owner has not rated the findings proposed as Medium; all are fixed.
- I could not read the description, comments and gate marks of either pull request (no API access).

## Risks

- RSK-21: a thread stops the app, goes back or blocks releases without need.
- RSK-8: no restore has been tried, and no copy exists outside the platform.
- RSK-10: `docs/rules.md` is at 49,998 bytes of 50,000. The next rule needs a cut first.

## Pointers

- `docs/operations/incidents.md`, s. 2 step 2, s. 3, s. 8 and s. 10
- `packages/cloudflare/recovery.md`
- `checks/incident-card.test.mjs`, `packages/cloudflare/checks/release-block.test.mjs`
- `docs/handoffs/2026-12-30-incidents-and-recovery.md`, `docs/handoffs/2027-01-02-release-block-and-rehearsal.md`
