# Handoff: Full review of the kit, and its repairs

- Thread: Method, Review all of The Loop, no link
- Holder: none
- Ended: 2027-01-02 17:02 CET
- Reason: merged
- Pull request: [PR 63](https://github.com/lavrenti73/loop-kit/pull/63), [PR 65](https://github.com/lavrenti73/loop-kit/pull/65)
- Next: Method asks the owner whether `docs/rules.md` is shortened as a step of its own (group 4 of the review)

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
- Six decision records hold words in place of figures from another project.

## Decisions and why

[2027-01-02-full-review-repairs.md](../decisions/2027-01-02-full-review-repairs.md) and [2027-01-02-figures-of-other-projects.md](../decisions/2027-01-02-figures-of-other-projects.md).

## Options rejected

- Two rows of the list before the first live release, on open faults and on the list of harms: no other document asks for them on that day. They would be a piece of gate F, which is not approved.
- A scheduled task for the yearly tests: the monthly round exists already.

## Open items

- Group 4 of the review, a shorter `docs/rules.md`: not asked yet.
- Existing apps get three checks with their next update: `docs/operations/update-from-kit.md` s. 3, step 21.
- The override of `ws` goes when Wrangler brings a repaired version: `packages/cloudflare/README.md`.

## Risks

- The health route was proven by tests only, because the kit has no prelive site. The first app that takes the update checks it there.
- `docs/rules.md` is 4 bytes under 50,000 (RSK-10). A new sentence needs a cut.

## Pointers

- `src/index.js`, `docs/specs/health.md` (F001-R3), `checks/health.test.mjs`
- `docs/templates/first-release.md`
- [Issue 64](https://github.com/lavrenti73/loop-kit/issues/64), the six findings of the review of PR 63, all fixed; [issue 66](https://github.com/lavrenti73/loop-kit/issues/66), the four of PR 65, all fixed
