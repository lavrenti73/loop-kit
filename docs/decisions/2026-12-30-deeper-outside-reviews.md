# Deeper outside reviews: one file per type, a calculation review, two additions for closed tickets

Thread: "Find places for the first project's tests in The Loop". Status: prepared on the coordinator's word of 2026-12-30, 11:21 CET. It took effect with [PR 33](https://github.com/lavrenti73/loop-kit/pull/33).

## The kit owner's words

- 2026-12-28: "we are now doing many different tests [...] (VERIFICATION is the latest we added)... all of these need to find there place in "the loop"".
- 2026-12-30: the kit owner named the first project's outside reviews first in the list of what The Loop should take.
- 2026-12-30: "md files in github are for threads (AI) - the html pages are for humans."

The coordinator decided to prepare this step, because it can still be changed or dropped. The merge is the kit owner's own decision: "Merge it", 2026-12-30, 11:53 CET, on the card in the project thread, for commit 7c652ca57e419057ecc86e6ad6853c309f451299.

## Facts given before the question

- The kit had six types. Five of them had one line of instructions each, so two reviewers would do two different reviews.
- Nothing tested a calculation from outside. Tests written beside the code can share its mistake.
- The first project of the loop used longer instructions for each type. In one text, they had grown so long that each reviewer read mostly the tasks of others.
- In its first check of closed tickets, some named tests passed although the fix was taken out. A part of the verdicts stayed open, mostly because the reviewer cannot see the cloud.

## Decisions

1. **One file per type** in [reviews/external/](../reviews/external/README.md), with the same head of six rows. The README keeps what holds for all. Not chosen: one long text. A reviewer should read only its own task.
2. **A seventh type,** `calculation`, for apps that calculate something that matters. The reviewer works out results before opening the code. Not chosen: more questions in the type `code`. Whoever has read the code no longer expects independently.
3. **Closed tickets, first addition:** the reviewer takes the fix out in a copy and must see a test fail. Not chosen: to trust the name of the test.
4. **Closed tickets, second addition:** a thread reads the cloud setting just before the review and writes it into the ticket. The verdict is then "Fixed by our read-back". It counts as our own word, apart from outside proof. Not chosen: cloud access for the outside reviewer.
5. **A page for the owner,** `npm run outside-reviews`, made from the heads of the files (NF-OPS33). Not chosen: a page written by hand. It would drift from the files.

## Choices beyond the decisions, to confirm

- **The page gives words for the project chat, not the finished line.** The line needs the commit of a fresh list and the read-backs. A thread supplies both.
- **A read-back counts for 24 hours,** and the thread that built the fix never writes it.
- **`npm run closed-tickets` names the tickets with the label `fix: dashboard`.** Tickets that need a run record or a log are found by the thread.
- **How often.** Before the first live release, after a large change, and each quarter or year. The first project runs some types weekly. The kit's default is lower, because each review costs tokens and triage.
- **A reviewer who cannot run code gives "Inconclusive"** for a fix with a test, not "Verified fixed". Our Review thread then runs the test without the fix. A review without running code therefore leaves more work with us.
- **At least 60 cases** in a calculation review, or all when there are fewer.
- **A calculation review takes only the closed tickets that name its calculation.** They lead into the code, so they come last.
- **The security review reads and attacks nothing.** Its control list is the threat model, so no second list of controls is needed.
- **A returned script is read in full before it runs,** in a copy without credentials. It is stored as `.mjs.txt`, because the lint reads every `.mjs` file.
- **The code review reports at most 15 findings on the coding standard,** and counts the rest. Every other finding is reported.
- **Open issues are searched after the findings are written.** A search before would steer the reviewer to known places.
- **The monthly Method round names the types that are due** and proposes at most one ([pdca.md](../improvement/pdca.md) s. 8, step 12).

## Not taken

- A script that compares each quoted clause with a stored official text. It stays a separate option.
- A list of patterns that the code review checks. The kit has no such page.

## Norms and risks touched

RSK-19 (text to a third party) holds for the new type without change. RSK-11 (shared blind spots): the same control, with more depth. RSK-14 (a thread acts on text that it reads): a returned script is such a text; the rule above is the control. RSK-10: `docs/rules.md` stays under 50,000 bytes.
