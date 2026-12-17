# Team mode: claims with a number, and one check that blocks a merge

Thread: Method. Status: carried with the loop kit. In an app, it takes effect when {{OWNER}} sets `team.enabled` (SETUP.md, section 12).

## {{OWNER}}'s words

None in this record. An app that turns team mode on adds its own record with the owner's words.

## Facts given before the questions

- The rules already held two exclusions: one migration owner at a time, and no two Build threads on the same tables (rules s. 4). Neither said what happens when the holder stalls.
- The queue of waiting work was kept in project memory, which a second person's project does not show.
- Principle P6 says that no check blocks a deploy. Without a blocking check, nothing refuses a holder that returns after losing its claim.
- GitHub protects branches of private repositories from the Pro plan up (GitHub Docs, "Managing a branch protection rule", read 2026-12-17).
- A skipped required check counts as passed (GitHub Docs, "About protected branches", read 2026-12-17).

## Decisions

1. **A claim is a lease with a number, not a lock without end.** Not chosen: a lock removed by hand, because it needs someone to notice; a lock removed by a timeout alone, because the old holder could still merge.
2. **Expiry makes a claim takeable. It does not free it.** A stalled claim that nobody wants costs nothing. Not chosen: a job that removes expired claims.
3. **Requirements and listed resources are claimed. Components are shown.** Not chosen: a lock per component, because one container serves many requirements.
4. **A set is taken whole or not at all, and once.** Not chosen: adding claims one by one, which lets two holders wait for each other.
5. **A claim that changed something outside Git is not takeable on time alone.** The next holder first reads that state.
6. **In team mode the check "Claims" blocks a merge.** It is the one exception to P6. Not chosen: a report only, because then a removed claim protects nothing.
7. **Claims are files on one branch, `claims`.** Not chosen: one Git ref per claim outside the branches, because Claude's cloud sessions may push branches only; issue labels or assignees, which are not atomic; files on `main`, because each commit to `main` deploys again; a service of its own, which adds a system to run.
8. **Team mode is off by default.** An app with one owner keeps the loop as it was.

9. **{{OWNER}}'s word counts when it is on GitHub, from {{OWNER}}'s login.** Each person has their own Claude project, so a word in one chat reaches no other. Not chosen: a word passed on by a colleague.

## Norms and risks touched

NF-OPS13 and NF-OPS14 (new), NF-OPS10 (exception added). RSK-15 and RSK-16 (new). RSK-14 names "a second person starts threads" as a trigger for an early review: review it when team mode is turned on.

## Choices beyond the decisions, to confirm

- Lease lengths: 4 working hours for a thread, 12 for a person, 36 while waiting. Working hours: Monday to Friday, 08:00 to 20:00. Claude's proposal, not measured.
- A claim is shown as held for long after four leases.
- The default resources are `migrations` and `prelive-allow-list`.
- Taking a claim over sets the former holder's pull request to draft without asking.
