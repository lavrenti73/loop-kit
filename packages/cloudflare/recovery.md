# Cloudflare: stop, go back, restore

The platform's part of [incidents.md](../../docs/operations/incidents.md), which says when each step is taken and who decides. This file says how.

Last tried: never

Everything here was read in Cloudflare's documentation and API description on 2026-12-30. No step has been carried out by the kit, neither by hand nor through the threads' connector. The first rehearsal on prelive corrects this file and the line above.

A path below starts at `/accounts/{account_id}`. A thread calls it through the Cloudflare connector; Wrangler does the same where a person is signed in. Live is the Worker `{{worker}}` with the database `{{liveDatabase}}`. Read the name before each write: prelive has names of its own.

## 1. Before anything else

| Read | Call |
|---|---|
| The version that is live, and since when | `GET /workers/scripts/{{worker}}/deployments`: the first entry is the live one |
| The position of the database now | `GET /d1/database/{id}/time_travel/bookmark`, or `npx wrangler d1 time-travel info {{liveDatabase}}` |

Both go into the record of the incident.

## 2. Stop

1. **The app's own switch,** if its specification names one: a value in the settings table. It works without a deploy.
2. **Close the address.** For an address on `workers.dev`: `POST /workers/scripts/{{worker}}/subdomain` with `enabled: false` and `previews_enabled: false`. This takes prelive's Previews away as well. An app on a domain of its own needs its route or custom domain removed. Write down the exact value first.
3. **Scheduled jobs:** `GET`, then `PUT /workers/scripts/{{worker}}/schedules` with an empty list. Closing the address does not stop them.
4. **Queues,** if the app has any: `npx wrangler queues pause-delivery <queue>`. Messages wait and are not lost while their retention time runs.

The next deploy from `main` sets the address and the schedules as `wrangler.jsonc` says. So a push undoes points 2 and 3.

Never change the Access policy to close the app. Who may sign in is {{OWNER}}'s decision (rules s. 3).

## 3. Go back to a version

1. List the versions that can go live: `GET /workers/scripts/{{worker}}/versions?deployable=true`. Compare with the list of deployments, and take the one that was live before the harm began.
2. Read what changed since: each file in `migrations/`, and `wrangler.jsonc` between the two commits. Something removed or renamed in the database, or a store no longer connected: ask {{OWNER}} first.
3. Put it live: `POST /workers/scripts/{{worker}}/deployments` with `strategy: "percentage"` and `versions: [{ version_id, percentage: 100 }]`. With Wrangler: `npx wrangler rollback <version-id>`.
4. Read back with the first call of section 1. The change is not everywhere in the same second.

| Limit | What follows |
|---|---|
| Only the 100 newest versions can go live | Older code needs a build of an old commit, by pull request |
| The database, the files and the settings table stay as they are | Data is a separate step |
| Refused when a Durable Object class was added, renamed, moved or deleted in between | Only the safe state and a quick correction remain |
| Refused when a connected bucket, namespace or queue no longer exists | The same |
| A secret changed in between: the call is refused unless it says `force=true` | Do not force. The old code would run with the new secret. Ask {{OWNER}} |

A rollback is a deployment without a build. The next push to `main` deploys again and brings the fault back (incidents.md, step 2).

## 4. Restore the database

D1 Time Travel sets the whole database back to any minute of the last 30 days (7 days on the free plan). Live changes, in place. No copy is made beside it.

**Everything back,** on {{OWNER}}'s word for this one restore:

1. Close the app and stop its jobs (section 2). Running queries are cancelled.
2. Write down the present bookmark.
3. `POST /d1/database/{id}/time_travel/restore?timestamp=<ISO 8601>`, or `?bookmark=<bookmark>`. With Wrangler: `npx wrangler d1 time-travel restore {{liveDatabase}} --timestamp=<time>`.
4. The answer names the bookmark from before the restore. Restoring to it undoes the step. Write it down.
5. Count and compare. If a migration ran after that moment, it is gone too: compare `d1_migrations` with `migrations/` (R3).

**Only what is missing** is Claude's combination of these steps. Cloudflare does not describe it, and nobody has tried it. Rehearse it on prelive before it touches live.

1. Close the app, stop its jobs, and write down the present bookmark, "now".
2. Restore to the moment before the harm. Read the missing rows, with every column.
3. Keep them outside the repository and the chat. They can hold personal data. Delete that copy when the record is closed.
4. Restore to "now". Check the counts of step 3 of incidents.md: they must be as they were.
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
- The merge of the correction deploys `main`. Then read back the address, the schedules and the queues, and put back what step 2 of this file closed.

## Sources

Read on 2026-12-30: [rollbacks](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/), [workers.dev](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/), [D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/), [deleted databases](https://developers.cloudflare.com/changelog/post/2026-10-23-undelete-seven-day-window/), [queues](https://developers.cloudflare.com/queues/configuration/pause-purge/), [R2](https://developers.cloudflare.com/r2/api/s3/api/), and the API description of Workers, D1 and Queues.
