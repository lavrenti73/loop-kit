# Handoff: Official test names, and recipes for the load, stress, attack and fault tests

- Thread: Build, Add load, stress and pentest recipes, no link
- Holder: none
- Ended: 2026-12-30 14:06 CET
- Reason: merged
- Pull request: [PR 48](https://github.com/lavrenti73/loop-kit/pull/48)
- Next: none; the points under "Open items" can each be a small Build thread

## Goal

"can we just make sure the "official" names of these tests are in brackets somewhere", and "necessary" on stress, forced fault and restore.

## What changed

- The testing strategy and its page show the official name of each test in brackets, with its source.
- Four recipes: load, stress, attack test and forced fault, with steps, tool, limits and what each cannot tell.
- A script for k6 runs load and stress. It sends nothing unless the app answers "prelive".
- The attack test is due before the first live release with real users. Two texts disagreed on that before.

## Decisions and why

- [2026-12-30-test-names-and-recipes.md](../decisions/2026-12-30-test-names-and-recipes.md), with choices to confirm

## Options rejected

- A guard only in `setup()` of the script: k6 skips it with `--no-setup`, and `--vus` replaces the plan. The guard stands before each call too.
- Two limits of 1 in 100, one for refused and one for broken answers: together nearly 2 in 100 passed.

## Open items

- Nothing has run on a real prelive copy. Whether k6 reaches a Preview through a thread's proxy is not known; recipe 1 starts with a small trial.
- Cloudflare's policy does not mention `workers.dev`. An attack test needs a host name of the project's own, or a written answer.
- The row "Restore rehearsal" says "Not in the kit". Change it when the rehearsal of [PR 50](https://github.com/lavrenti73/loop-kit/pull/50) merges.
- The current ISTQB glossary could not be opened from a thread.

## Risks

- All limits are Claude's starting values. A project that never confirms them tests against numbers nobody chose.
- `--no-thresholds` switches off every limit, and the script cannot stop it. The recipe says that such a run does not count.

## Pointers

- `docs/verification/test-recipes.md`, `docs/verification/testing-strategy.md` s. 7, `packages/cloudflare/heavy-tests.md`
- `docs/templates/load-test.js`, `checks/load-test.test.mjs`
- [Issue 55](https://github.com/lavrenti73/loop-kit/issues/55), the findings, all closed
