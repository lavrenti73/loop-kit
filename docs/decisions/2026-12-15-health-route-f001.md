# F001: a health route (kit example)

Thread: Ideation. Status: an example shipped with the loop kit, so the trace gates have one complete chain to check from the first day. Replace or drop it once the app has its own first feature: mark F001 Dropped in the register and keep this file.

## {{OWNER}}'s words

None. This record is the kit's example.

## Facts given before the questions

- A Worker Preview and live answer from the same code; only bindings and `APP_ENV` differ (docs/specs/prelive.md).

## Decisions

1. The Worker answers `GET /api/health` with its environment (live or prelive) and the count of applied migrations. Not chosen: a static "ok" with no database read.

## Needs

| ID | Need | Acceptance criterion | Not met if |
|---|---|---|---|
| F001-N1 | A thread can tell which environment and which schema version answers a URL | `GET /api/health` on a Preview says prelive and the migration count of the prelive database | The answer says live on a Preview URL, or its count differs from `SELECT count(*) FROM d1_migrations` on that database |

## Choices beyond the decisions, to confirm

- The route needs no sign-in check of its own in the kit; Access stands in front of it.
