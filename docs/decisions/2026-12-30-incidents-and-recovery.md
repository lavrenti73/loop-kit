# Incidents and recovery: who does what, going back to a version, restoring data

Thread: "Plan incidents and recovery". Status: part 1 is decided and in effect, its permission included. The kit's owner asked for it on 2026-12-30. The merge is that owner's own decision: "Merge it, skip the prelive check", 2026-12-30, 13:45 CET, on the card in the project thread, for [PR 45](https://github.com/lavrenti73/loop-kit/pull/45). Merged at the commit that the reviewer had cleared, 6403c7e4e37e578040796f8a947f5d61ad6edb6d.

## The kit owner's words

- 2026-12-30, 11:45 CET, on the question whether a plan for incidents and recovery should be prepared, with a page to read first: "i agree".
- 2026-12-30, 11:52 CET: "yes". It answered: "May I write the plan itself for The Loop? A yes means that I prepare it and have it reviewed, and the merge stays a separate question. The plan contains one new permission: Claude may stop a live app and go back to the previous version without asking you first. Restoring data would always wait for your word. If you don't want that permission, say so and I'll leave it out."

## Facts given before the question

On a page with an invented app, at commit 98ce74a:

- No document of the kit said how to go back to a previous version. Data had 30 days of history at the platform, without steps, and nobody had tried a restore.
- The risk method asks for a runbook of the first hour for each critical risk. The kit had no form for one.
- Almost every push to `main` deploys, so it undoes a rollback.
- Going back repairs the program, not the data.
- No rollback and no restore was carried out for the page.

## Decisions

1. **Five steps in a fixed order:** stop, go back, look, repair, learn. Not chosen: to look for the cause first, because the damage grows meanwhile.
2. **One question decides whether it is an incident.** Not chosen: a scale of its own beside the four severities.
3. **A thread alone may stop the app and go back to the previous version,** during an incident, and tells the owner at once. Both can be undone. It means the version from just before the last release. If that release touched the database, what is saved, or a setting, the thread asks first.
4. **The owner's word, each time,** for a restore, for news to customers or an authority, for opening the app again, for an older version and for putting a setting back. Without an answer the app stays in its safe state.
5. **While a rollback stands, nobody pushes to `main`.** This is a rule, not a script. A script is part 2.
6. **The owner's card is a page made from the files.** It fits on one sheet of paper and holds the clicks for the day when Claude does not answer.
7. **The platform's steps stand in its package.** Another platform brings its own file `recovery.md`.

Not chosen for a small project: an automatic rollback, a duty rota, a public status page.

**Part 2 is decided since 2027-01-02:** the script that blocks a release, and the rehearsal with a clock ([record](2026-12-30-release-block-and-rehearsal.md)). **Part 3 is not decided:** the copy outside the platform, the list of erasures and the alarms.

## Choices beyond the decisions, to confirm

- **Starting values:** about one minute of loss, 4 hours for a restore. The second is Claude's estimate.
- **Closing the whole app** is the way to stop when an app has no switch for a safe state. On Cloudflare this closes its address, and never changes who may sign in.
- **The record is a GitHub issue,** not a file. A file would need a push while nobody may push. It holds counts and no personal data.
- **A changed secret stops a rollback.** The thread asks instead of forcing it.
- **The permission is read narrowly:** "the previous version" is one version back. Offered as a choice with the merge question: a thread may also go back further alone, to the last version before the harm began, on the same four conditions for each release in between. For it: a fault is often noticed only after a second release, and the app would stay closed until the answer. Against it: the thread judges when the harm began. **Not chosen:** the card offered it beside the merge, and the kit's owner took the merge without it.
- **The merge of a correction opens a closed app,** so it waits for the owner's word to open.
- **The evening list gains one line per release:** "can go back: yes" or "no, ask first".
- **Who leads:** a Build thread that did not build the suspected release. If three threads run, one pauses.
- **Seed risk RSK-21** for the new permission, rated Low by Claude.
- **The GDPR section** is Claude's reading and no legal advice.
- **Two texts left rules.md** to make room, because they stand elsewhere: the response times (run-process.md s. 7) and the sentence on the trace matrix (vv-method.md s. 4).

## Norms and risks touched

NF-OPS37 and RSK-21 (new). RSK-8 and RSK-14 name the plan; their ratings stay, because nobody has tried a restore. NORM-GDPR, if it applies: Art. 4(12), 33 and 34. Harms: none; the kit has no app.
