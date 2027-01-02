# Cloudflare: stop, go back, restore

The platform's part of [incidents.md](../../docs/operations/incidents.md), which says when each step is taken and who decides. This file says how.

Last tried: never

Everything here was read in Cloudflare's documentation and API description on 2026-12-30. No step has been carried out by the kit, neither by hand nor through the threads' connector. The first rehearsal (section 7) corrects this file and the line above.

A path below starts at `/accounts/{account_id}`. A thread calls it through the Cloudflare connector; Wrangler does the same where a person is signed in. Live is the Worker `{{worker}}` with the database `{{liveDatabase}}`. Read the name before each write: prelive has names of its own.

## 1. Before anything else

| Read | Call |
|---|---|
| The version that is live, and since when | `GET /workers/scripts/{{worker}}/deployments`: the first entry is the live one |
| The position of the database now | `GET /d1/database/{id}/time_travel/bookmark`, or `npx wrangler d1 time-travel info {{liveDatabase}}` |

Both go into the record of the incident.

## 2. Stop

1. **The app's own switch,** if its specification names one: a value in the settings table. It works without a deploy.
2. **Close the address.** For an address on `workers.dev`: `POST /workers/scripts/{{worker}}/subdomain` with `enabled: false` and `previews_enabled: false`. This takes prelive's Previews away as well. An app on a domain of its own needs its route or custom domain removed. Preview addresses on a domain of their own are a separate setting: close them too. Write down the exact value first.
3. **Scheduled jobs:** `GET`, then `PUT /workers/scripts/{{worker}}/schedules` with an empty list. Closing the address does not stop them.
4. **Alarms and Workflows,** if the app has any. An alarm of a Durable Object and a running Workflow go on when the address is closed. An alarm stops only through the app's own switch. A Workflow is paused for each instance: `npx wrangler workflows instances pause <name> <id>`. A schedule in the Workflow's own configuration starts new ones until a deploy removes it. An app that uses either names its switch in the specification (incidents.md s. 7).
5. **Queues,** if the app has any: `npx wrangler queues pause-delivery <queue>`. Messages wait and are not lost while their retention time runs.

The next deploy from `main` sets the address and the schedules as `wrangler.jsonc` says. So a push undoes points 2 and 3: the app is open again and its jobs run. After either point the release block goes to `main` at once (incidents.md, step 2, point 5). A correction that must go live while the app stays closed holds, in its own commit, `"workers_dev": false`, `"preview_urls": false`, no route, and `"triggers": { "crons": [] }` (incidents.md, step 5).

Never change the Access policy to close the app. Who may sign in is {{OWNER}}'s decision (rules s. 3).

## 3. Go back to a version

1. List the versions that can go live: `GET /workers/scripts/{{worker}}/versions?deployable=true`. Compare with the list of deployments, and take the one that was live just before the newest. An older one needs {{OWNER}}'s word. An earlier rollback, a changed variable and a changed secret are entries of their own. If the newest or the one before it is such an entry, ask {{OWNER}} too.
2. Read what the last release changed: `migrations/`, `wrangler.jsonc`, and each place where the code writes to a store. A version also carries its variables and secrets, and each change of one in the dashboard makes a version of its own. The four questions of incidents.md, step 2, decide whether {{OWNER}} is asked first.
3. Put it live: `POST /workers/scripts/{{worker}}/deployments` with `strategy: "percentage"` and `versions: [{ version_id, percentage: 100 }]`. With Wrangler: `npx wrangler rollback <version-id>`.
4. Read back with the first call of section 1. The change is not everywhere in the same second.

| Limit | What follows |
|---|---|
| Only the 100 newest versions can go live | Older code needs a build of an old commit, by pull request |
| The database, the files and the settings table stay as they are | Data is a separate step |
| Refused when a Durable Object class was added, renamed, moved or deleted in between | Only the safe state and a quick correction remain |
| Refused when a connected bucket, namespace or queue no longer exists | The same |
| A secret changed in between: the call is refused unless it says `force=true` | Do not force. The old code would run with the new secret. Ask {{OWNER}} |

A rollback is a deployment without a build. The next push to `main` would deploy again and bring the fault back. So `docs/operations/release-block.json` goes to `main` at once (incidents.md, step 2). The deploy command runs `prelive-guard.mjs --production`, which refuses while that file is there. Read in Workers Builds that the build of this push failed with "releases are blocked".

## 4. Restore the database

D1 Time Travel sets the whole database back to any minute of the last 30 days (7 days on the free plan). Live changes, in place. No copy is made beside it.

**Everything back,** on {{OWNER}}'s word for this one restore:

1. Close the app and stop its jobs (section 2). Running queries are cancelled.
2. Write down the present bookmark.
3. `POST /d1/database/{id}/time_travel/restore?timestamp=<ISO 8601>`, or `?bookmark=<bookmark>`. With Wrangler: `npx wrangler d1 time-travel restore {{liveDatabase}} --timestamp=<time>`.
4. The answer names the bookmark from before the restore. Restoring to it undoes the step. Write it down.
5. Count and compare. If a migration ran after that moment, it is gone too: compare `d1_migrations` with `migrations/` (R3).

**Only what is missing** is Claude's combination of these steps. Cloudflare does not describe it, and nobody has tried it. Rehearse it (section 7) before it touches live.

1. Close the app, stop its jobs, and write down the present bookmark, "now".
2. Restore to the moment before the harm. The answer names the bookmark from before this restore. It counts, not the one of point 1. Read the missing rows, with every column.
3. Keep them in one file on the thread's own machine, outside the checkout. Never in the project files, the repository or the chat: they can hold personal data. Delete the file when the record is closed. If it is lost, repeat point 2.
4. Restore to the bookmark that point 2 answered. Check the counts of step 3 of incidents.md: they must be as they were.
5. Insert the missing rows in one batch. Rows that others point to come first.
6. Count and compare each row.

{{OWNER}}'s word names both restores. At most 10 restores run in 10 minutes.

| What was lost | Way back | Limit |
|---|---|---|
| Rows, noticed in time | As above | 30 days |
| The database itself | `cf d1 undelete <id>` | 7 days. Its history before the rescue is then out of reach |
| A file in R2 | None | R2 keeps no old versions, and a deleted object cannot be recovered |
| Data in a Durable Object with SQLite | Point-in-time recovery, called from the object's own code | 30 days. The app must have built it before |
| Anything, noticed later, or the whole account | None in the kit (RSK-8) | A copy outside Cloudflare |

## 5. The owner's own steps

These steps go on {{OWNER}}'s page (incidents.md s. 8). They need no Claude, only the password of Cloudflare.

1. Open **dash.cloudflare.com** and sign in.
2. Choose **Workers & Pages**, then the app **{{worker}}**.
3. Open **Deployments**.
4. Find the last version from before the trouble. The evening list says which one can go back.
5. Click its three dots, choose **Rollback** and confirm.
6. Write in the project chat what you did, and when.

## 6. Afterwards

- The weekly run finds a deployment without a build, and live code that is not `main` (R2, R15). The record of the incident explains both.
- The merge of the correction deploys `main` and opens what section 2 closed, so it has {{OWNER}}'s word to open (incidents.md, step 5). Then read back the address, the schedules and the queues, and put back what step 2 of this file closed.

## 7. The rehearsal

When, and with whose word: incidents.md s. 10. `npm run rehearsal` prints one call at a time, for the connector's tool `execute`. It reaches no network itself.

1. `npm run rehearsal -- --start`. The Worker and the database are both named `{{worker}}-rehearsal`. The command writes to nothing else.
2. Run the call that it prints, and save the answer in a file.
3. `npm run rehearsal -- --answer <file>`. A right answer stops the clock of the step and shows the next one. A wrong one names what differs, and the step stays open.
4. Go on to the last of the 15 steps, which deletes both. Then `npm run rehearsal -- --report` for the issue `ops change`.
5. Passed: write the report's last line in place of "Last tried" above, and correct what did not hold.

- **It cannot go on:** `npm run rehearsal -- --stop "<reason>"`, then its last step. A rehearsal that was given up has not passed.
- **The state** is in `dist/rehearsal/`, which Git ignores. If it is lost, delete the Worker and the database of that name by hand, after a look at both names.
- **Not covered:** a refused rollback (section 3), a deleted database, files in R2, Durable Objects, and the clicks of section 5.

## Sources

Read on 2026-12-30: [rollbacks](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/), [workers.dev](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/), [D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/), [deleted databases](https://developers.cloudflare.com/changelog/post/2026-10-23-undelete-seven-day-window/), [queues](https://developers.cloudflare.com/queues/configuration/pause-purge/), [cron triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/), [Workflows](https://developers.cloudflare.com/workers/wrangler/commands/workflows/), [R2](https://developers.cloudflare.com/r2/api/s3/api/), and the API description of Workers, D1 and Queues.
