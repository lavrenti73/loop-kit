# Handoff: Full review of the kit, and its repairs

- Thread: Method, Review all of The Loop, no link
- Holder: none
- Ended: 2027-01-02 17:14 CET
- Reason: merged
- Pull request: [PR 63](https://github.com/lavrenti73/loop-kit/pull/63), [PR 65](https://github.com/lavrenti73/loop-kit/pull/65), [PR 67](https://github.com/lavrenti73/loop-kit/pull/67)
- Next: none

## Goal

"Can we make a full review of the the loop to make sure all is clean, no contradictions, no redundancy et al. ?"

## What changed

- The health page answers with a fault when the database fails or stays silent for 5 seconds.
- `npm audit` shows no advisory.
- A new app starts without the kit's handoffs, and with RSK-18 as a proposal.
- Gate C has one place in the order, in every document.
- At set-up a fourth issue opens: the list of everything before the first live release.
- The monthly round names a yearly test that is due.
- Outdated sentences and example numbers are corrected.
- `docs/rules.md` lost its repeats, and holds 47,370 bytes.
- Six decision records hold words in place of figures from another project.

## Decisions and why

[2027-01-02-full-review-repairs.md](../decisions/2027-01-02-full-review-repairs.md), [2027-01-02-figures-of-other-projects.md](../decisions/2027-01-02-figures-of-other-projects.md) and [2027-01-02-shorter-rules-again.md](../decisions/2027-01-02-shorter-rules-again.md).

## Options rejected

- Two rows of the list before the first live release, on open faults and on the list of harms: no other document asks for them on that day. They would be a piece of gate F, which is not approved.
- A scheduled task for the yearly tests: the monthly round exists already.

## Open items

- Existing apps get three checks with their next update: `docs/operations/update-from-kit.md` s. 3, step 21.
- The override of `ws` goes when Wrangler brings a repaired version: `packages/cloudflare/README.md`.

## Risks

- The health route was proven by tests only, because the kit has no prelive site. The first app that takes the update checks it there.
- In team mode some rules stand only in `docs/team-work.md`. A thread that does not read it misses them (RSK-10).

## Pointers

- `src/index.js`, `docs/specs/health.md` (F001-R3), `checks/health.test.mjs`
- `docs/templates/first-release.md`
- [Issue 64](https://github.com/lavrenti73/loop-kit/issues/64), the six findings of the review of PR 63, all fixed; [issue 66](https://github.com/lavrenti73/loop-kit/issues/66), the four of PR 65, all fixed; [issue 68](https://github.com/lavrenti73/loop-kit/issues/68), the five of PR 67, all fixed
