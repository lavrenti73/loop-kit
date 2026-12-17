# Team mode: sync of local copies, and the Great Reconciler

Thread: Method. Status: carried with the loop kit. In an app, it takes effect with team mode (SETUP.md, section 12, steps 6 and 7). Builds on [2026-12-17-team-work-claims.md](2026-12-17-team-work-claims.md).

## {{OWNER}}'s words

None in this record. The kit's owner chose points 3 and 4 below for the kit; an app that turns team mode on adds its own record with its owner's words.

## Facts given before the questions

- Each engineer works through their own Claude project, so each holds local copies: clones, the pasted instructions, project memory, and what a running thread has already read.
- Rules s. 4, point 8 told threads about rule changes only. No rule said when to sync, or who tells a thread that a specification it uses changed.
- The claim tool reacts only when someone wants a claim. A claim that nobody wants can stay stalled without anyone hearing of it.
- Documents go straight to `main` and pass no gate (team-work.md s. 8), so two engineers can write texts that contradict each other unnoticed.
- The weekly run is too slow for a team that writes many documents a day.

## Decisions

1. **Each person's coordinator runs the sync. The Method thread writes the rule.** Not chosen: the Method thread runs it, because it sees no other person's threads.
2. **Five sync points:** start of the day, start of a thread, after a wait, before ready and before the merge, and when a part a thread uses changes. The last one needs the coordinator to tell the thread, because fetching files does not change what a thread has already read.
3. **A Great Reconciler runs three times per working day.** A script part in a workflow, and a reading part by a Review thread for meaning. It pings, reports and logs. It never decides, removes a claim or picks a text. Not chosen: a reconciler that resolves, because nobody would review it.
4. **The people concerned solve a conflict first.** They get 4 working hours; the next run checks the text itself. Still open, it goes to {{OWNER}}. Not chosen: every conflict to {{OWNER}}, which makes {{OWNER}} the bottleneck as the team grows.
5. **Money, security, live data and contradictions of {{OWNER}}'s decisions go to {{OWNER}} at once.** The people are mentioned too, so they can stop.
6. **The pause on a disputed point is a rule, not a block.** The check "Claims" does not read conflicts, so a false alarm stops no valid work, and P6 keeps its one exception.
7. **Every run leaves a dated entry.** Otherwise "all is ok" looks the same as "it did not run".
8. **The project instructions carry a version.** A coordinator compares it with the repository's each day.
9. **Issues are the channel.** One issue per finding, with label `reconcile`; a log issue for the runs. Not chosen: comments on pull requests, which miss documents on `main`; chat, which reaches nobody else.

## Norms and risks touched

NF-OPS15 and NF-OPS16 (new). RSK-17 (new). RSK-16 unchanged.

## Choices beyond the decisions, to confirm

- Run times 09:07, 13:07 and 17:07 Central European time in winter, on working days. The 4-hour thread claims then get a ping before or soon after they expire.
- A claim gets "ending soon" in its last working hour (`team.reconcile.nearHours`).
- An expired claim also goes to {{OWNER}} after the grace time, as information: nobody removes it.
- Labels `reconcile`, `reconcile log` and `to owner`.
- The script part runs as a GitHub workflow, so it costs Actions minutes and no model time.
