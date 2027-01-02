# Handoffs

One file per thread that ended: what a successor thread needs instead of the transcript. Rule: [rules.md](../rules.md) s. 20. Template: [templates/handoff.md](../templates/handoff.md). Check: `checks/handoffs.test.mjs` (NF-OPS17).

- **Name.** `<yyyy-mm-dd>-<slug>.md`, the date of "Ended" and the thread's slug, for example `2026-12-19-build-f003-orders.md`.
- **Form.** The fields and the seven sections of the template, in its order, at most 600 words. An empty section says "None.".
- **Pull request.** The link of each pull request the thread opened, separated by commas, or `none`.
- **Reason.** `merged` (every pull request of the thread), `done` (on `main` without a merge), `checkpoint` (the context budget came first) or `stopped`. A thread is `stopped` by {{OWNER}}, or when it ended without a handoff and its successor writes one.
- **Committed** straight to `main` as a docs commit. A Build thread puts it in the docs commit that sets M4, after the last pull request of its feature slice (rules s. 7), so it costs no extra deploy. Any other handoff redeploys the same code once (lesson L008).
- **A snapshot, not an authority.** A handoff is never rewritten. Where it disagrees with a decision record, a specification or the code, those win. The reconciler's reading does not compare handoffs.
- **Read only the one you need.** A successor reads its predecessor's handoff, not the folder.
- **Next.** In a checkpoint it names the next step, and which pull requests of the feature slice are merged and which are left.
- **Pointers** name files, commits, issues and tests; they copy no text. "Options rejected" exists so that a successor does not argue them again.

## When a thread ends

| Type | The thread ends |
|---|---|
| Build | After the deploy check and docs update of its last pull request (rules s. 7) |
| Review | After its last pull request, or at the stop after three rounds (rules s. 8) |
| Ideation, Architecture, Design, Method | When the decision record, specification or rule change is on `main` |
| Design, with a screen check | When the check is clear on the commit to be merged |

No handoff on `main` means the thread is not done: the coordinator asks it to write one.

## The budget

The limits stand in rules s. 20.

- **How a thread knows.** Where the session shows its context use, the thread reads it after each long step. Where it does not, the coordinator asks for a checkpoint after one working day of the thread, or after its second review round.
- **{{OWNER}}** may keep a thread open past its feature slice, or past the budget, in one sentence. The thread notes it under "Decisions and why" in its handoff.
- **The coordinator's state.** The queue is in project memory, everything else in GitHub (rules s. 1).

## Special cases

- **A thread that ended without one.** A thread can stop, crash or lose its session before its last step. The successor writes the missing handoff from the branch, the pull request, the commits and the issues, and says so under "Open items".
- **After an automatic summary of the conversation (compaction).** The handoff is weaker, because the summary has already dropped detail. It leans on the repository and says what it could not recover.
- **A Design thread with a screen check** has reason `done`.
- **The coordinator's own.** `Thread: Coordinator`, reason `checkpoint`, with the open threads and the queue under "Open items". The first step of the new project chat is to read it.
- **Team mode.** A checkpoint moves the claims with `npm run claim -- handover --holder <person>/<thread> --to <person>/<new thread>`, so the successor keeps the branch. The claims get new numbers: the successor copies the new `Claims:` line into the pull request. The handoff on `main` is the only channel to a successor in another person's project.
- **Check of the method.** The monthly Method round reads the month's handoffs beside the first messages of their successors ([improvement/pdca.md](../improvement/pdca.md) s. 8, RSK-18).

Why threads end this way: [2026-12-19-thread-handoff.md](../decisions/2026-12-19-thread-handoff.md); its first decision is replaced by [2026-12-23-twelve-changes.md](../decisions/2026-12-23-twelve-changes.md).
