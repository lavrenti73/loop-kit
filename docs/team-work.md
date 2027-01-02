# {{APP}}: team work and claims

How to work with it, and what to do when something is stalled: [team-guide.md](team-guide.md). Picture of the whole team: [team-loop.svg](architecture/diagrams/team-loop.svg). Short form: [rules.md](rules.md), section 19. Tool: `npm run claim` (`scripts/claim.mjs`, `checks/claims.mjs`). Gate: the workflow "Claims". Decision record: [2026-12-17-team-work-claims.md](decisions/2026-12-17-team-work-claims.md).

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
| Before a migration or a cloud setting is applied | `npm run claim -- external migrations --holder marta/build-f003 --what "0004_orders.sql on prelive"` | Refuses a holder that lost the claim: then do not make the change. Otherwise marks it |
| Work waits for a review or {{OWNER}}'s word | `npm run claim -- wait --holder marta/build-f003` | Requirements stay claimed. Exclusive resources are freed, unless marked by `external` |
| Work goes on | `npm run claim -- resume --holder marta/build-f003` | Takes the freed resources back with a new number, or changes nothing. Update the `Claims:` line |
| Work that left no commit, such as a refutation | `npm run claim -- renew --holder marta/build-f003 --evidence "<link>"` | Renews the lease. A commit on the branch renews it without a command |
| Last step before the merge | `npm run claim -- verify --pr 12` | Runs the gate against the claims of this moment |
| The thread goes on with the next pull request of its feature slice (rules s. 20) | `release` as in the row below, then `take` with the set of the next pull request, on its new branch | Each pull request has its own claims. Between the two commands the claims are free for others |
| After the merge and the deploy check | `npm run claim -- release --holder marta/build-f003 --settled "merged in PR 12"` | Ends every claim of the holder. `--settled` is needed only after `external` |
| The thread checkpoints at about 60% of its context, or 200,000 tokens (rules s. 20) | `npm run claim -- handover --holder marta/build-f003 --to marta/build-f003b` | The successor thread holds the claims with new numbers, on the same branch. It copies the new `Claims:` line |
| At any time | `npm run claim -- status` | Lists each claim, its last work and the time left |

A holder takes its set once per pull request. To widen it, the holder releases everything and takes the larger set. It never holds one claim while it asks for another, so two holders cannot wait for each other.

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

In team mode, `main` requires this check. It is one of three exceptions to P6. The others are the release guard (NF-PRE2) and the release block after an incident ([incidents.md](operations/incidents.md), step 2). It exists because nothing else can refuse a holder that returns. It blocks a merge. It never blocks a deploy of what is already on `main`.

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
- **A long feature slice does not reserve its later parts.** Its thread claims one pull request at a time, so someone else may take a requirement that it planned for later. The specification names the whole set; look there before you take one. A set held for the whole feature slice would block others for days and be reported as held for long.
- The default hours are Claude's proposal, not measured. Compare them with the silences of your own pull requests after a month.

## 9. Sync: local copies and GitHub

Picture: [team-loop.svg](architecture/diagrams/team-loop.svg). Each engineer works through their own Claude project, so each holds copies that can fall behind GitHub. The repository is the authority (rules s. 1); a copy never is.

| Copy | What goes wrong when it is old | Who refreshes it |
|---|---|---|
| Code and documents in a thread's clone | Work built on an old specification | The thread, for its own clone |
| What a running thread has already read | It keeps working from a text that changed | The coordinator tells it; the thread reads the part again |
| The project instructions pasted into the Claude project | One engineer follows old rules | The coordinator compares versions; the person pastes the new text |
| Project memory and project files | A decision remembered after it changed | The coordinator; the repository wins |
| Claims | Seldom: the claim tool reads GitHub on every command | The tool |
| A thread's own context, as it grows | Each turn costs more, and the thread reads its early text less reliably | The thread: a checkpoint at about 60%, or 200,000 tokens, with a handoff (rules s. 20) |

**Who runs the sync.** Each engineer's coordinator, for that engineer's threads. The Method thread writes this rule and changes it; it does not run it.

**When.**

1. **Start of the day.** The coordinator fetches `main`. It compares the line `Instructions version` of its own instructions with `PROJECT-INSTRUCTIONS.md`, reads `npm run claim -- status`, the open issues with label `reconcile` that name its person, the newest row of `docs/operations/progress/daily.csv` (the limit on open faults, rules s. 8), and the last entry of the issue "Reconciler log".
2. **Start of a thread.** The thread fetches before it reads the specification or takes a claim.
3. **After a wait** for a review or for {{OWNER}}'s word. The thread fetches again, because others kept working.
4. **Before the pull request is marked ready, and before the merge.** The thread brings `main` into its branch, runs `npm run check` again and runs `npm run claim -- verify`. After a clear review, it brings `main` in again only when a part it uses changed there. That moves the head, so the reviewer looks again and names the new commit id before the merge (rules s. 8, step 5).
5. **When a part it uses changes.** The coordinator runs `npm run reconcile -- changes --since <last synced commit>`. The output groups the changes by who must be told, with the requirement IDs whose rows changed. The coordinator tells only the threads that claim or use those IDs; each one reads the part again.

Point 5 matters most. Fetching files is not enough: a thread that has read the old text keeps it in its context.

**Instructions version.** `PROJECT-INSTRUCTIONS.md` carries the line `Instructions version: N`. The Method thread raises N in the same commit as any change of that file. `changes` warns when the file changed and N did not.

**Push often.** The reconciler sees only GitHub. Work that exists only on someone's computer or in a chat does not exist for the team.

## 10. The Great Reconciler

Several times per working day it looks for what nobody owns yet: claims that need their holder's word, and texts on `main` that disagree. It reports. It never decides: it removes no claim, merges nothing and chooses no text. Otherwise it would be a second architect that nobody reviews. Decision record: [2026-12-17-great-reconciler.md](decisions/2026-12-17-great-reconciler.md).

### 10.1 Two parts

| Part | Who | When | Finds |
|---|---|---|---|
| Script | Workflow "Reconciler" (`docs/templates/reconciler.yml`, `npm run reconcile -- run`) | 3 times per working day; by hand from the Actions tab | Claims near expiry, expired or held for long; one requirement ID with two rows; register and specifications that disagree; two open pull requests on one requirement row; a pull request whose claimed or changed row moved on `main` |
| Reading | A Review thread started by {{OWNER}}'s coordinator | A few minutes after each script run | Two texts on `main` that contradict each other in meaning, among the documents changed since the last reading |

The script costs no model time. Only meaning needs Claude, and only for documents that changed.

### 10.2 One script run

1. Reads the claims, the documents of `main` and the open pull requests.
2. Opens one issue per new finding, with label `reconcile`. The body carries the evidence, the people concerned (`team.people` maps a person to a GitHub login), a proposal and the next step. One holder in one state is one issue, so a claim gets one ping per state, not one per run.
3. Closes each issue whose cause is gone, with the commit it checked, and swaps its label `reconcile` for `reconcile done`. It checks the documents and claims themselves, never a statement that the conflict is solved. An issue closed by hand since the last run, while its cause is still there, is reopened with its age: closing it does not restart the clock. A contradiction closed by hand is reopened when a reading reports it again within 30 days. Of two open issues for one finding, the older one stays and the newer one is closed as a duplicate. A cause that returns after a run saw it gone is a new incident, with a new issue. A pull request the run could not read leaves its issues and every overlap as they are.
4. Sends to {{OWNER}} each issue open for `team.reconcile.graceHours` working hours (default 4), at the first run after that time. Runs start some minutes late or early, so 30 minutes less counts (at most one eighth of the grace time). It adds the label `to owner` and a comment that mentions `team.ownerLogin`, once per issue. A serious finding mentions {{OWNER}} in the issue itself, at once. Other issues name {{OWNER}} without a notification.
5. Writes one dated entry in the issue "Reconciler log": **All is ok**, or the open issues with links. {{OWNER}} is mentioned only when something new reaches them. A pull request it could not read is named in the entry, and that run never says "All is ok".

### 10.3 One reading

The brief of the Review thread:

1. Run `npm run reconcile -- changes --since last-read`.
2. Read each changed decision, specification and rule. Compare it with the texts it touches, and with {{OWNER}}'s decision records.
3. For each contradiction: `npm run reconcile -- report --a <path#Ln> --quote-a "<text>" --b <path#Ln> --quote-b "<text>" --people <persons> --proposal "<how>"`. Both passages are quoted word for word, or nothing is filed. Add `--serious money|security|live-data|owner-decision` where it applies.
4. For each open contradiction whose texts now agree: `npm run reconcile -- close <n> --evidence "<both texts as they are now>"`.
5. `npm run reconcile -- read-done --sha <main commit read> --note "<n documents read, k contradictions>"`.

A false alarm costs everyone's attention, and people then stop reading the issues. So a contradiction counts only when both passages are quoted and they cannot both hold.

### 10.4 Path of a conflict

1. The reconciler opens one issue, mentions the people concerned and proposes a solution.
2. Work on that point pauses: neither side merges the disputed requirement. Everything else goes on. The pause is a rule, not a block: the check "Claims" does not read conflicts, so a false alarm stops no valid work.
3. The people agree in the issue. The holder of the claim on that requirement corrects the text. If nobody holds it, the one who corrects it claims it first.
4. The next run checks the text itself. If the conflict is gone, it closes the issue.
5. Still open after 4 working hours: it goes to {{OWNER}}, with both positions and the proposal. {{OWNER}} decides in writing in the same issue.

These go to {{OWNER}} at once, with the people still mentioned: money, security, live data, and anything that contradicts {{OWNER}}'s own decisions. Two engineers can agree on a text that contradicts a decision record; the reading compares their solution with the records too.

### 10.5 Silence is visible

Each run and each reading leaves a dated entry, so "all is ok" never looks like "it did not run". Each coordinator reads the date of the last entry at the start of the day. The weekly run R-CLM checks one script entry per scheduled run of the week.

### 10.6 Limits

- It sees only GitHub, not unpushed work.
- The script finds what a rule can prove: IDs, links, rows, claims. Meaning depends on the reading, which is a model's judgement and can miss a contradiction or see one that is not there.
- The schedule is in UTC in the workflow file; set it to the project's working hours.
- Mentions need `team.people` and `team.ownerLogin`. A person without a login is named in the issue but not notified.
- Text from documents, claims and quotes enters an issue word for word inside a fenced block, where GitHub notifies nobody. The tool's own words make each `@` before a name inert.
- A pull request on another branch (a stack) is compared with that branch. One NF row of `nfr.md` that names, in its "Was" column, the one specification holding the same ID, with the same requirement text, is one row in two places, not a duplicate. A different text is a finding. Rows inside a code fence are examples.
- The mark of a finished reading counts only from the owner or a person of `team.people`, compared without regard to capitals; `read-done` takes only a commit of `main`.
