# Official test names, and recipes for the load, stress, attack and fault tests

Thread: "Add load, stress and pentest recipes". Status: asked for by the kit's owner on 2026-12-30; it took effect with [PR 48](https://github.com/lavrenti73/loop-kit/pull/48).

## The kit owner's words

- 2026-12-30, 11:54 CET: "and we have testing strategy somewhere, right? (V&V, mutation, pentest, load, stress et al)?"
- 2026-12-30, 11:56 CET, on the offer to prepare recipes for load, stress and pentest: "nice - can we just make sure the "official" names of these tests are in brackets somewhere 🙂 engineers will want to see that".
- 2026-12-30, 11:56 CET, on forced fault and restore, and on stress: "necessary".
- 2026-12-30, 14:03 CET, on the card "Merge the official test names and the four test recipes into The Loop?": "Merge it, skip the prelive check". The card named the reading of "nice" and the starting values.

"Nice" was read as a yes to preparing the recipes. That is Claude's reading.

## Facts given before

- The strategy named load test, attack test, and forced fault with restore, and left tool, steps and limits to each project. Stress was missing.
- Two texts disagreed on the attack test. The strategy said "before the first live release with real users", code-checks.md said "before a second user".

## Decisions

1. **The official name stands in brackets after the plain name,** in the table of methods and so on the owner's page. A table names the source of each. Not chosen: the official name alone, because the page is for a person who does not test software for a living.
2. **One file of recipes,** [test-recipes.md](../verification/test-recipes.md): steps, tool, limits, and what each test cannot tell. The owner's page shows its first table. Not chosen: text in the strategy, which says what a method answers and not how to do it.
3. **A script for load and stress,** [load-test.js](../templates/load-test.js) for k6. It asks the app where it is and sends nothing unless the answer is "prelive". It stops as well when k6 is told to skip the question or to follow another plan. Not chosen: a rule only, because one forgotten address would flood the live app.
4. **The attack test is due before the first live release with real users.** Real users are all people except the owner. So "second user" and "real users" mean the same day, and neither text gets weaker.
5. **A person or firm that did not build the app makes the attack test.** Threads and scanners prepare it. Not chosen: a model alone, which shares the builder's blind spots (RSK-11).
6. **Forced fault and restore are two rows.** The first has a recipe here. The second belongs to the plan for incidents.

## Choices beyond the decisions, to confirm

- **All limits are Claude's starting values:** 95 of 100 answers within 1 second, fewer than 1 in 100 failing, twice the busiest hour without a fault, back to normal within 5 minutes, somebody informed within 15 minutes, at least 300 calls in each measured step. Each project confirms its own.
- **k6 and ZAP** as tools. Both are free to use, and neither becomes a package of the app.
- **The attack test is repeated** yearly and after a new way to sign in.
- **On Cloudflare** the copy gets a host name of the project's own before an attack test. The platform's policy does not say whether a Preview address may be attacked. The zone gets the protections that the policy asks for, as far as its plan includes them.

## Norms and risks touched

NF-OPS39 (new). NF-OPS31 (the page also holds the recipes). Harms: none; the kit has no app.
