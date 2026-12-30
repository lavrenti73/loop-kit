# Ecosystem: every tool and supplier once, compared with the code, with a page for people

Thread: "Find places for the tests in The Loop". Status: prepared on the coordinator's word of 2026-12-30, 11:43 CET. The merge is the kit owner's own decision: "Merge it", 2026-12-30, 12:17 CET, on the card in the project thread, for [PR 41](https://github.com/lavrenti73/loop-kit/pull/41). Merged at the commit that the reviewer had cleared, 2623b15421c61e51ed819518c56d1c552f5c1759.

## The kit owner's words

- 2026-12-30: "and the ecosystem of technologies and integrations".
- 2026-12-30: "ok what I miss is ecosystem (dev tools, software tools) and budget / costs / and risk tables".
- 2026-12-30: "so for a set of MD files, we have a human readable html".

The coordinator read "dev tools, software tools" as both kinds: tools used to build, and services that the app uses.

## Facts given before the question

- The kit named its tools in five places: packages, workflows, `wrangler.jsonc`, the credential inventory and SETUP. No place held them all, and none said what a tool can reach.
- A list that nobody must keep, and that nothing compares with the code, falls behind the code.
- Two suppliers of the kit changed this year. The author of Gitleaks now gives it security fixes only. OpenAI announced that it buys Astral, the maker of uv.

## Decisions

- **One file,** `docs/architecture/ecosystem.md`: one row per tool with its reach, its data, its credentials and its risks. One row per supplier: what if it closes, gets too expensive or changes its terms.
- **A check compares the file with the repository** (NF-OPS38). A package, an action, a fetched program, a kind of binding or a written address in `src/` or the page folder without a row fails `npm run check`. So does a row in use whose sign is gone.
- **What no file names** is compared by the weekly run, step R9, and by {{OWNER}} once a month, step L9. Each row is read against the tool itself at least every 180 days.
- **The way out has a date.** "Never" says that the way out is an idea. The monthly Method round names the one that is most worth trying.
- **A page for people:** `npm run ecosystem`, behind the owner's start page.
- **The row travels with the code that brings the tool** (rules s. 2, the exception for rows). Otherwise `main` fails between the two.

## Choices beyond the decisions, to confirm

- Prices do not stand in this file, because a repository can be public and because one place is enough. They belong to the budget, which names a tool by its ID.
- Every row starts as "Not read yet", because nobody of a new project has read it. The first weekly run does.
- One more line in {{OWNER}}'s monthly account check (L9): connections and GitHub apps, which no thread can list.
- The Method round reads the news of every supplier whose tool can change live each month, and of one other in turn.
- 180 days as the age at which a row is read again.
- The answers under "If it closes" and "Way out" are Claude's reasoning about the mechanism. Nobody tried them.

## Not chosen

- **A list made from the code alone.** It cannot know what a tool is for, what it can reach, or what happens without its supplier.
- **Every package that another package brings.** The lockfile holds them, and the daily watch reads their advisories. A row for each would hide the few that matter.
- **Pinning the packages that Semgrep brings.** It would close a gap that this file now names. It changes the checks, so it is a decision of its own.
- **A grade per supplier,** such as a number from 1 to 5. Nobody could say what a 3 means; the three questions have an answer in words.
- **A change of tool now.** Gitleaks keeps working in the pinned version, and uv only starts Semgrep. A change is a decision of its own. So is pinning uv itself: the workflows pin its action, and each run takes the newest uv.

## Risks

RSK-14 (what threads can reach): one more place where a reader sees it. RSK-8 (no copy outside the platform): the file repeats it as the weak point of the way out from Cloudflare. RSK-10 (rules grow): one word in `docs/rules.md`; the duties stand in the file and in the steps that carry them.
