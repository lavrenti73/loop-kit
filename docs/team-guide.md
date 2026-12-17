# {{APP}}: guide for the team

For everyone who builds on {{APP}} with Claude. Read it once before your first thread. The full method is in [team-work.md](team-work.md).

## 1. The idea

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

**May I use my private Claude account?** Technically yes. The rules, specifications, code, claims and findings are in GitHub, so any account can work from them. Three points first:

- **Privacy.** On a personal plan (Free, Pro, Max or Ultra), switch off the setting that lets your chats and coding sessions improve Claude. Ask {{OWNER}} whether personal accounts are allowed for this project's code and data.
- **Some things are not in GitHub.** Your chats, your project's memory and files, your connectors and your environment's secrets stay in your account. Nobody else sees them.
- **So write it down in the repository.** A decision or finding in your chat alone does not exist for the team.

**{{OWNER}}'s approval.** Your Claude cannot hear {{OWNER}}. An approval counts when {{OWNER}} writes it on GitHub, in the pull request or an issue, from their own login. "{{OWNER}} told me it is fine" is not an approval.

The weekly run belongs to one project only: {{OWNER}}'s. Do not create a second one.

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
| After the merge | "Release the claims" | `npm run claim -- release --holder marta/build-f003` |

- **Claim everything you need at once.** You get all of it or nothing. If you need more later, release and claim again.
- **Copy the `Claims:` line** that the command prints into the pull request. After `resume` a number may have changed, so copy it again. If your pull request became a draft meanwhile, mark it ready.
- **Push often.** A commit on your branch renews your claim. Documents that go straight to `main` do not: run `renew --evidence "<commit link>"`.
- **Work yourself, without a thread?** Add `--kind person`. You then have 12 working hours in place of 4.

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
- Your thread ended and the work is not finished: start a new thread with the same holder name and go on.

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
- Never merge past a red "Claims" check. Only an administrator could, and it defeats the purpose.
