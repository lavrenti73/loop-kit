# {{APP}}: guide for the team

For everyone who builds on {{APP}} with Claude. Read it once before your first thread. The full method is in [team-work.md](team-work.md).

## 1. The idea

![The Loop for a team: engineers 1 to n, GitHub as the authority, the Great Reconciler, and one engineer enlarged](architecture/diagrams/team-loop.svg)

Two people must not build the same requirement at the same time. So before work starts, your thread **claims** the requirement.

- A claim has one holder, written `<person>/<thread>`, for example `marta/build-f003`.
- A claim has a number, for example `F003-R12#1`. The number rises each time the claim gets a new holder.
- Your pull request carries the number. If someone took the claim over, your number is old and the check "Claims" turns red.
- A claim does not last for ever. After a set time without work, someone else may take it.

You also claim resources that Git cannot merge: `migrations` and `prelive-allow-list`. You do not claim components. You name them, and others see that you work there.

Claims are stored in the GitHub repository, on the branch `claims`. Everyone sees the same state. Never edit, merge or delete that branch by hand.

## 2. What you need

| Item | Why |
|---|---|
| Your own GitHub login with two-factor sign-in, invited to the repository | Your pushes and comments carry your name |
| Your own Claude account with Claude Code on the web | Your threads run there |
| Your own Claude project on this repository, with the text of `PROJECT-INSTRUCTIONS.md` as its instructions | Your coordinator then follows the same rules |
| Cloudflare access, only if {{OWNER}} gives it to you | Needed to apply migrations or change settings, not to write code |

**Start your machine.** Once, in a terminal on your own computer, with `git`, the GitHub CLI `gh` (signed in), Node 24 and `uv` (for the Semgrep rules of `npm run check`) installed:

```
gh repo clone <owner>/<app> && cd <app> && npm ci && npm run check && npm run claim -- status
```

It proves that you can read the repository, that the checks pass on your machine, and that you can read the claims. Then say "sync" in your own Claude project. Your threads in the cloud make their own clones; this local copy is for you.

**May I use my private Claude account?** Technically yes. The rules, specifications, code, claims and findings are in GitHub, so any account can work from them. Three points first:

- **Privacy.** On a personal plan (Free, Pro, Max or Ultra), switch off the setting that lets your chats and coding sessions improve Claude. Ask {{OWNER}} whether personal accounts are allowed for this project's code and data.
- **Some things are not in GitHub.** Your chats, your project's memory and files, your connectors and your environment's secrets stay in your account. Nobody else sees them.
- **So write it down in the repository.** A decision or finding in your chat alone does not exist for the team.

**{{OWNER}}'s approval.** Your Claude cannot hear {{OWNER}}. An approval counts when {{OWNER}} writes it on GitHub, in the pull request or an issue, from their own login. "{{OWNER}} told me it is fine" is not an approval.

**Your coordinator's own decisions.** It may give the merge word for a pull request that is not {{OWNER}}'s to decide (rules s. 3). It writes the line "Merge word" in the pull request, because {{OWNER}} sees only GitHub. In doubt it asks {{OWNER}} there.

The evening list, the weekly run and the daily count belong to one project only: {{OWNER}}'s. Do not create a second one. A second daily count would write each day twice.

**Open faults pause features for everyone.** Your coordinator reads the newest daily count on `main` before it starts a feature build (rules s. 8). Above the limit nobody starts one; fixes, reviews and specifications go on.

## 3. A normal piece of work

You can say these things to your coordinator in plain words. The thread runs the command.

| When | Tell Claude | Command the thread runs |
|---|---|---|
| Before you choose | "Who holds what?" | `npm run claim -- status` |
| Before any writing | "Claim F003-R12 and migrations for me, marta, thread build-f003" | `npm run claim -- take F003-R12 migrations --holder marta/build-f003` |
| The pull request exists | "Bind the claims to the pull request" | `npm run claim -- bind --holder marta/build-f003 --pr 12` |
| Before a migration is applied | "Mark the migration, then apply it" | `npm run claim -- external migrations --holder marta/build-f003 --what "0004_orders.sql on prelive"` |
| You wait for a review or an approval | "We are waiting" | `npm run claim -- wait --holder marta/build-f003` |
| You go on | "Resume the work" | `npm run claim -- resume --holder marta/build-f003` |
| Just before the merge | "Verify the claims" | `npm run claim -- verify --pr 12` |
| The merge | "Merge the reviewed commit" | `gh api -X PUT repos/{{GITHUB_REPO}}/pulls/12/merge -f sha=<cleared commit id>` |
| After the merge | "Release the claims" | `npm run claim -- release --holder marta/build-f003` |

- **Claim everything you need at once.** You get all of it or nothing. If you need more later, release and claim again.
- **Copy the `Claims:` line** that the command prints into the pull request. After `resume` a number may have changed, so copy it again. If your pull request became a draft meanwhile, mark it ready.
- **Push often.** A commit on your branch renews your claim. Documents that go straight to `main` do not: run `renew --evidence "<commit link>"`.
- **Work yourself, without a thread?** Add `--kind person`. You then have 12 working hours in place of 4.

**Stay in sync.** Your coordinator keeps your copies in step with GitHub (team-work.md s. 9). Say "sync" at the start of the day; it then:

1. fetches `main` and compares the instructions version of your Claude project with `PROJECT-INSTRUCTIONS.md`. Different? Paste the new text into your project;
2. shows your claims, the reconciler issues that name you, and the date of the last entry of "Reconciler log";
3. runs `npm run reconcile -- changes --since <last synced commit>` and tells each open thread what changed in a part it claims or uses.

A thread also fetches when it starts, after a wait, and before the pull request is marked ready.

**One thread, one feature slice.** A thread builds all pull requests of one approved specification, one after the other. After each merge it releases its claims and takes those of the next pull request. It ends after the last one is merged, the deploy check passes and the docs are updated. Its last step is a handoff in `docs/handoffs/` (rules s. 20). A follow-up, yours or a colleague's, is a new thread that starts from that file. It is the only way your thread's reasons reach a colleague's project.

## 3a. The Great Reconciler

A script runs three times per working day and looks for claims that need their holder's word and for texts on `main` that disagree. A Review thread of {{OWNER}}'s then reads the changed documents for contradictions in meaning. Both write GitHub issues with label `reconcile`, and one entry per run in the issue "Reconciler log". The reconciler decides nothing: it removes no claim and picks no text.

| You get an issue | Do this |
|---|---|
| "Claim ending soon" | Push your work; a commit renews the claim. Done or stopped? `release` or `handover` |
| "Claim expired" | The same, now. Someone may take it over at any time |
| "Claim held for long" | {{OWNER}} decides: split the slice or give it to someone. Say in the issue what remains |
| "Requirement ID defined twice", "Register ...", "Open pull requests change one requirement" | Agree in the issue who changes what. The holder of the claim corrects the text |
| "Pull request #n works on an older text" | Bring `main` into your branch, read the new row, test again |
| "Contradiction: ..." | Both passages are quoted. Agree in the issue; the claim holder corrects the text |

- **You have 4 working hours** to solve it with the other person. The next run checks the text itself and closes the issue when the conflict is gone. Saying "solved" does not close it.
- **Still open after that,** it goes to {{OWNER}}, who decides in writing in the same issue.
- **Money, security, live data,** or a clash with one of {{OWNER}}'s decisions go to {{OWNER}} at once. Stop work on that point.
- **Until it is solved,** do not merge the disputed requirement. Everything else goes on.

## 4. Something is stalled: what to do

Start with `npm run claim -- status`. It shows the holder, the last work and the time left.

**You need a claim that someone else holds**

| What `status` shows | Do this |
|---|---|
| Time left | Wait, take other work, or ask the holder. The holder can give it to you with `handover` |
| `waiting` | The holder waits for an approval or review. Speed that up first; it is usually the real cause |
| `expired` | Write to the holder first; it costs a minute. No answer: take it (below) |
| `expired`, with "changed outside Git" | Read the outside state before you take it (below) |
| `held for long` | Work goes on but does not end. Ask {{OWNER}} to split it or give it to someone else |
| Time left, but it is urgent | Ask {{OWNER}}. With their written word, add `--reclaim --owner-word "<words, time>"` |

**Take an expired claim**

1. Run `npm run claim -- take F003-R12 --holder jan/build-f003 --reclaim`.
2. You get a higher number. The tool sets the old pull request to draft.
3. If it prints `NOT BLOCKED`, set that pull request to draft by hand at once.
4. Read the old branch. Continue from it or start again, and say which in your pull request.
5. Tell the former holder. Never delete their branch.

**Take an expired claim on `migrations` that changed something outside Git**

1. Read `d1_migrations` on the database that the mark names.
2. Compare it with the files in `migrations/`, on `main` and on the old branch.
3. Decide with {{OWNER}} whether the change stays or is undone. Deleting live data always needs {{OWNER}}'s word.
4. Take the claim with `--reclaim --settled "<what you found and did>"`.

**Someone took your claim over**

1. Stop. Do not merge, and do not apply a migration.
2. Push what you have, so that nothing is lost.
3. Run `status` and talk to the new holder.
4. Agree who goes on. The new holder can give it back, by name: `npm run claim -- handover F003-R12 --holder jan/build-f003 --to marta/build-f003`.
5. The new holder keeps it? Remove your work on that requirement. The new holder then runs `npm run claim -- clear F003-R12 --holder jan/build-f003 --pr 12 --reason "<commit link>"`, and your other work can merge.

**Your own work will stop for a while**

- You wait for someone: `wait`. Do not wait longer than 36 working hours without asking {{OWNER}}.
- You go on holiday or change task: `handover` to a colleague, or `release`.
- Your thread checkpointed at about 60% of its context, or 200,000 tokens (rules s. 20). It wrote a handoff and ran `handover --holder <you>/<thread> --to <you>/<new thread>`. Start the new thread from that handoff. Copy the new `Claims:` line into the pull request.
- Your thread ended without a handoff and the work is not finished: start a new thread with the same holder name. Its first step is the missing handoff, from the branch and the pull request.

## 5. Messages

| Message | Meaning | Do this |
|---|---|---|
| `nothing was taken: … is held by …` | Someone holds a claim of your set | Section 4, first table |
| `… already holds …` | Your thread holds claims already | Release them, then take the whole set |
| `… holds no claim` | It was released, or someone took it over | Run `status` before anything else |
| `does not hold migrations. Do not make the change` | Your claim is gone or waiting | Do not apply the migration. Run `status` |
| `the claim is now …#2` on the pull request | Your number is old | "Someone took your claim over", above |
| `this pull request lost …` | Someone took a requirement of this pull request | The same. Changing the line to "none" does not help |
| `carries no claim on …` on the pull request | You changed something you did not claim | Claim it, or remove that change |
| `someone else wrote first 20 times` | Many people wrote at once | Run the command again |

## 6. Never

- Never change the claim number in a pull request to make the check green. Take the claim, or stop.
- Never use another person's holder name.
- Never renew a claim when no work was done.
- Never close a reconciler issue by hand to make it go away. The next run reopens it, with its age; a contradiction is reopened by the next reading. Correct the text; the next run closes it.
- Merge only the commit that the last clear review names. On the GitHub page, compare the two ids yourself; the page does not.
- Never merge past a red "Claims" check. Only an administrator could, and it defeats the purpose.
