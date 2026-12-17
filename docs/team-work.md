# {{APP}}: team work and claims

How to work with it, and what to do when something is stalled: [team-guide.md](team-guide.md). Short form: [rules.md](rules.md), section 19. Tool: `npm run claim` (`scripts/claim.mjs`, `checks/claims.mjs`). Gate: the workflow "Claims". Decision record: [2026-12-17-team-work-claims.md](decisions/2026-12-17-team-work-claims.md).

## 1. Result in short

- Team mode lets several people, each with their own threads, build on one repository. It is off by default (`team.enabled` in `loop.config.json`).
- A **claim** gives one holder one requirement, or one resource whose changes cannot be merged.
- A claim is a lease. It ends when the work ends. It also becomes takeable after a set time without work.
- Time alone never frees a claim. The next person takes it, and only then does the old holder lose it.
- Each new holder gets a higher **claim number**. A pull request that carries an old number does not merge.

## 2. Why a timeout alone is not enough

A timeout cannot tell a slow holder from one that is gone. A short one displaces people who still work. A long one makes the next person wait. No value removes both errors.

The claim number removes the harm of the first error. A displaced holder may go on working, but the gate refuses the old number. A wrong expiry then costs rework. It does not damage `main`.

| Part | Job | Source |
|---|---|---|
| Lease | Limits how long a stalled holder blocks others | Gray and Cheriton (1989), *Leases*, SOSP, 202 to 210 |
| Claim number (fencing token) | Refuses a holder that returns after losing the claim | Kleppmann (2016), *How to do distributed locking* |
| Whole set at once | Removes "hold and wait", one of the four conditions a deadlock needs | Coffman, Elphick and Shoshani (1971), *System Deadlocks*, Computing Surveys 3(2) |

## 3. What is claimed

| Thing | Treatment | Reason |
|---|---|---|
| A requirement: `F0xx-Rn`, or an NF row | One holder | Two people who build or rewrite one requirement produce two versions of one behaviour |
| An exclusive resource of `team.exclusive` | One holder | Its changes cannot be merged by Git. Default: `migrations`, whose order matters, and `prelive-allow-list` |
| A component: `C1.`, `C2.`, `C3.` | Shown with `--uses`, never locked | One container serves many requirements. A lock on it would stop unrelated work, and Git merges most of those changes |

Add a resource to `team.exclusive` when two people have broken each other's work on it. The value is a list of paths; a path that ends in `/` covers the folder.

The holder is `<person>/<thread>`, for example `marta/build-f003`. Two threads of one person are two holders.

## 4. Claims in the loop

| Step | Command | Effect |
|---|---|---|
| Before the specification text or the first code commit | `npm run claim -- take F003-R12 F003-R13 migrations --holder marta/build-f003 --uses C2.Worker` | Takes the whole set, or nothing. Prints the `Claims:` line |
| Draft pull request opened | `npm run claim -- bind --holder marta/build-f003 --pr 12` | Ties the claims to one pull request. Put the `Claims:` line in its body |
| Before a migration or a cloud setting is applied | `npm run claim -- external migrations --holder marta/build-f003 --what "0004_orders.sql on prelive"` | Refuses a holder that lost the claim. Otherwise marks the change |
| Work waits for a review or {{OWNER}}'s word | `npm run claim -- wait --holder marta/build-f003` | Requirements stay claimed. Exclusive resources are freed, unless marked by `external` |
| Work goes on | `npm run claim -- resume --holder marta/build-f003` | Takes the freed resources back with a new number, or changes nothing. Update the `Claims:` line |
| Work that left no commit, such as a refutation | `npm run claim -- renew --holder marta/build-f003 --evidence "<link>"` | Renews the lease. A commit on the branch renews it without a command |
| Last step before the merge | `npm run claim -- verify --pr 12` | Runs the gate against the claims of this moment |
| After the merge and the deploy check | `npm run claim -- release --holder marta/build-f003 --settled "merged in PR 12"` | Ends every claim of the holder. `--settled` is needed only after `external` |
| At any time | `npm run claim -- status` | Lists each claim, its last work and the time left |

A holder takes its set once. To widen it, the holder releases everything and takes the larger set. It never holds one claim while it asks for another, so two holders cannot wait for each other.

`resume` is the one command that asks while it holds. It cannot close a circle either. A holder keeps a resource only across its own `wait`, and it frees the other one at that moment. The next holder of the freed resource took it later. Around a circle, each holder would have taken its resource later than the one before, which is impossible.

## 5. When a claim ends

```mermaid
stateDiagram-v2
  [*] --> held: take
  held --> waiting: wait
  waiting --> held: resume
  held --> released: release
  waiting --> released: release
  held --> held: handover, or take --reclaim (new holder, number + 1)
  waiting --> held: take --reclaim (new holder, number + 1)
  released --> held: take (number + 1)
```

| Situation | Signal | Result |
|---|---|---|
| Finished | `release`, after the merge | Free; the number is kept |
| Given to someone | `handover --to`, all claims or named ones | New holder, new number. Same branch when the receiver held nothing and gets everything; otherwise the claims join the receiver's pull request |
| Waiting | `wait` | Requirement kept for up to 36 working hours; resources freed |
| Silent | No commit and no evidence for 4 working hours (thread) or 12 (person) | Takeable with `take --reclaim`; the holder keeps it until someone does |
| Active, but held for more than four leases | Shown by `status` | The coordinator asks {{OWNER}} to split the slice or give it to someone else |
| Changed something outside Git | The mark of `external` | Not takeable until the next person reads that state and says so with `--settled` |
| {{OWNER}} decides | `take --reclaim --owner-word "<words, time>"` | Takeable before it expires; the words are stored |

- **Work renews a claim, not a clock.** The last commit on the holder's branch counts, or recorded evidence. A process that only runs proves nothing about progress.
- **Hours are working hours** of `team.workingDays` and `team.workingHours`, in the project's time zone. A night or a weekend does not expire a claim. A team of threads that works at all hours sets `["00:00", "24:00"]` and seven days.
- **Changes outside Git need a person or thread to look.** A branch isolates code. It does not isolate a migration applied to prelive. For `migrations`, compare `d1_migrations` with the files before `--settled` (rules s. 7).
- **A pull request that lost a requirement stays blocked** until it holds the claim again, or the claim's holder runs `clear` with a reason. A holder that released a claim gave it up, and its pull request is not marked.
- **The tool sets a pull request that loses a claim to draft.** This holds for `take --reclaim`, and for a resource that a waiting holder had freed. That pull request may still show a green check from before. GitHub does not merge a draft, and marking it ready runs the gate again.

## 6. What the gate checks

The workflow "Claims" runs on every pull request in team mode. Its file is `docs/templates/claims.yml` until team mode is on, so a single-owner app spends no Actions minutes on it. It fails when:

- the body has no `Claims:` line, or more than one;
- a claim on the line was never taken, is released, or now has another number;
- a claim names another pull request, or the claims belong to more than one holder;
- the pull request lost a requirement to someone else, whatever its `Claims:` line says now;
- a requirement is bound to the pull request and missing from its line;
- the pull request changes a requirement row, or a file of an exclusive resource, and carries no claim on it.

A pull request that touches neither writes `Claims: none, <reason of three words or more>`.

In team mode, `main` requires this check. It is the one exception to P6, and it exists because nothing else can refuse a holder that returns. It blocks a merge. It never blocks a deploy of what is already on `main`.

## 7. Turning team mode on

Steps and checks: `SETUP.md`, section 12. {{OWNER}} decides it, because it makes one check blocking.

**How claims are stored.** The branch `claims` holds one file per claim, `claims/<name>.json`, and no code. It shares no history with `main` and is never merged. A change is one commit, pushed without force. Git accepts it only while nobody else has written since the read. Otherwise the tool reads again and decides again.

- **Why not labels, assignees or memory.** Two people can both write them, and both believe they succeeded.
- **Why not a file on `main`.** Each commit to `main` deploys again (lesson L008).
- **Why not a ref of its own kind.** Claude's cloud sessions may push branches and nothing else (Claude Code Docs, "Configure cloud environments", read 2026-12-17). A test push of another ref was refused with 403.
- **Builds.** Workers Builds starts a Preview build for a push to any other branch. SETUP.md step 12.4 excludes the path `claims/*`.

## 8. Limits

- **The holder's name is declared, not proven.** Anyone with push access can write any claim (RSK-15). The history of each claim shows every change: `git log origin/claims -- claims/<name>.json`.
- **Without the required check the gate only reports.** GitHub offers required checks on private repositories from the Pro plan up. Without it, `verify` before the merge is a rule that a thread can forget (RSK-16).
- **A few seconds stay open.** A merge between the new claim and the change to draft goes through. It needs a silent holder that merges at that moment.
- **A branch can still cheat on purpose.** It can open a new pull request with `Claims: none`, or add a second workflow with a check of the same name. Review reads every change under `.github/` (A8).
- **Work on `main` renews nothing.** A thread that commits documents straight to `main` runs `renew` with the commit link.
- **Documents on `main` pass no gate.** A specification edited by a direct docs commit is protected by the rule only.
- **The gate reads requirement rows, not meaning.** A change of code behind a requirement nobody named is for Review (A16).
- **The branch `claims` can be damaged by hand.** A forced push or a deletion loses the numbers. SETUP.md step 12.5 forbids both.
- **A wrong clock can shift an expiry.** It cannot make two holders valid, because validity comes from the number.
- The default hours are Claude's proposal, not measured. Compare them with the silences of your own pull requests after a month.
