# After going back, a file stops releases; and a rehearsal with a clock

Thread: "Plan incidents and recovery". Status: decided and in effect. It was prepared on the coordinator's choice of 2026-12-30, 12:03 CET. The merge is the kit owner's own decision: "Merge as it is, Claude blocks alone", 2027-01-02, 14:48 CET, on the card in the project thread, for [PR 50](https://github.com/lavrenti73/loop-kit/pull/50). Merged at the commit that the reviewer had cleared, e6d7322a4f6cc7ee01dcc94ed013142837a86981.

This is part 2 of [incidents and recovery](2026-12-30-incidents-and-recovery.md).

## The words so far

- The kit's owner, 2026-12-30, 11:56 CET, on the lines "Forced fault and restore: named only" and "Stress: missing" of a list of test methods: "necessary".
- The coordinator, 12:03 CET, on the question whether part 2 should be built: "This is my choice as coordinator", not the owner's; "it only prepares work that can be dropped". It asked to name the exception to P6 clearly in the merge question, to use invented data only, and no real Cloudflare account.
- The kit's owner, 2027-01-02, 14:48 CET, on the question "May Claude block new releases alone after an incident, from now on (PR 50)?": "Merge as it is, Claude blocks alone". The card recommended that a thread asks before each block. The message beside it named the exception to P6, with the reasons for and against. Not chosen: to ask before each block, and not to merge.

## Decided with the merge: an exception to P6

Principle P6 says: no check blocks a deploy. The file `docs/operations/release-block.json` blocks each one while it exists.

- **For it:** after going back, the newest code on `main` is the faulty code. The next push of any document puts it live again. A rule alone depends on every open thread hearing of it in time.
- **Against it:** a correction cannot go live while its pull request forgets to remove the file. A thread can also block releases without need, with one push that nobody reviews.
- **Limits:** the file does not exist on a normal day. Only an open incident explains it, the morning line names the block each day, and the weekly run reports one without a record. It reads no test result and judges no code. The command that writes it pushes nothing.
- **What P6 did not say before:** the same guard already refuses a release whose settings name a prelive resource (NF-PRE2). That protects against a wrong configuration, and it stays as it is.

Without the exception, the rule of part 1 stays: nobody pushes to `main` until the correction.

## Decisions

1. **The block is a file on `main`,** read by the guard that already runs before each live deploy. Not chosen: to change the deploy command at Cloudflare, or to switch the builds off. Both are cloud settings, which somebody must remember to put back. The merge of the correction ends the file by itself.
2. **The file blocks by being there,** whatever it holds. A broken file, a folder of that name or a link to nothing blocks too. Its content only says why.
3. **It also holds while the app is closed** by the platform's means, because a release would open the app again.
4. **A thread sets the block alone; without a correction, only the owner's word ends it.** Deleting the file puts the newest code live and opens a closed app, so it is a release. The owner can also delete it on GitHub's website, without Claude.
5. **Documents may go to `main` meanwhile;** other code may not. Part 1 stopped both.
6. **The rehearsal has a Worker and a database of its own,** both named `<app>-rehearsal`, made at the start and deleted at the end. Not chosen: prelive, as part 1 had proposed. Its database is shared by all open pull requests, so a restore would undo their work. Its Previews also belong to the live Worker, so going back would have touched live.
7. **The command reaches no network.** It prints one call at a time, and the thread runs it through the connector. So it holds no credential, and the thread sees each call before it runs.
8. **Each row is compared,** not only counted. One chain tries both ways: restore everything, undo that, put back only what is missing.
9. **A rehearsal that was given up has not passed.** Its last step still deletes what it made.

## Choices beyond the decisions, to confirm

- **When:** before the first live release with real users, then once a year, and after a change of the platform's means.
- **One yes of the owner for each rehearsal,** because it makes and deletes two things at Cloudflare.
- **24 rows in 3 groups.** The thread copies each answer into a file, so the number is small. The times say nothing about a large database.
- **60 seconds between the last good row and the damage,** so that the moment to restore to is clear.
- **NF-PRE6 is the id of the block,** because the guard of the package holds it.

## Norms and risks touched

NF-PRE6 and NF-OPS43 (new); NF-OPS10 names the exception. RSK-21 names the block; its rating stays. RSK-8 stays: nobody has tried a restore, and no copy exists outside the platform. Harms: none; the kit has no app.
