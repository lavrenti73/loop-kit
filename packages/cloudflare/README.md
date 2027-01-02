# Technology package: Cloudflare

Kind: platform
Status: Draft

Workers, D1, R2, Durable Objects when needed, Access, and Workers Builds with Worker Previews. Status is Draft because the mechanism of PK1 changed on 2026-12-23 and has run in tests and on copies only.

## Answers to the contract

Contract: [packages/README.md](../README.md), section 2.

| ID | Mechanism | Check | Open gap |
|---|---|---|---|
| PK1 | A Preview build runs the script of `main` and no file of the branch: [prelive.md](prelive.md) s. 5 | `checks/preview-build.test.mjs` (NF-PRE5); weekly R13 | A fault in npm or Wrangler itself (RSK-3) |
| PK2 | The deploy command tests the branch, then runs the guard | `checks/prelive.test.mjs` (NF-PRE2); weekly R1 and R2 | A thread's connection can deploy code directly; R2 finds it within a week, not at once (RSK-14) |
| PK3 | Guard, allow list and script are read from `main` | `checks/prelive.test.mjs` (NF-PRE3); weekly R13 | The build settings can change without a pull request; R13 finds it within a week |
| PK4 | A Preview binds a prelive database and bucket of its own | The guard and `checks/prelive-bindings.mjs` (NF-PRE1, NF-PRE4); A17 | All Previews share one prelive database, so one migration runs at a time |
| PK5 | One Access application for live, one for Previews; the service token is in the second only | `checkAccess` of `checks/prelive-bindings.mjs`; weekly R11 | Holds after the owner's steps of SETUP.md s. 5 |
| PK6 | The app is bundled and started in workerd | `checks/startup.test.mjs` (NF-OPS19) | Workers AI and remote bindings start on Cloudflare only |
| PK7 | R2 buckets in the EU jurisdiction; D1 created with a location hint | The guard, for buckets | A location hint is no guarantee, and nothing reads it back. D1 takes a jurisdiction only when it is created |
| PK8 | D1 Time Travel, 30 days; steps in [recovery.md](recovery.md) | None. Weekly R8 lists sizes and flags growth, not a loss | The restore time, 4 hours from the owner's word, is an estimate; no restore has been tried (`npm run rehearsal`). No copy outside Cloudflare; none of R2 (RSK-8) |
| PK9 | `migrations/`, applied to prelive first, recorded in `d1_migrations` | Weekly R3 and R10 | None known |
| PK10 | Cloudflare's audit log | Weekly R15 | It keeps no SQL text |
| PK11 | Scopes of the connector: SETUP.md s. 6; the owner's steps: SETUP.md s. 1, 4, 5 | Weekly R-PRV; monthly part L | Threads can write live data (RSK-14) |
| PK12 | Lists through the connector | Weekly R8, R9 and R13 | None known |

A path in this table without a folder starts at `packages/cloudflare/`.

How the core standards read on this platform: [standards.md](standards.md).

## Files outside this folder

- `wrangler.jsonc`
- `package.json`, `overrides`: `ws` 8.23.4. Wrangler 4.173 asks for 8.23.1, which has published weaknesses rated high. Remove the line when Wrangler itself asks for 8.23.4 or later; weekly step V1 reads the advisories
- `prelive/`

## Cloudflare parts of core documents

SETUP.md s. 3 to 5 whole, and parts of s. 0, 1, 2, 6, 8, 11 and 12. [run-process.md](../../docs/operations/run-process.md): R1 to R3, R8 to R11, R13 to R15. [Risk register](../../docs/risk/risk-register.md): RSK-1 and RSK-2 whole; RSK-3, RSK-8 and RSK-14 in part. Lessons L001, L007 to L009 and L011.

## Old paths

Until 2026-12-23 these files stood in `checks/`, `scripts/` and `docs/specs/`. A project whose build settings still name an old path keeps the two files of [old-paths/](old-paths/) there until the settings are changed: [update-from-kit.md](../../docs/operations/update-from-kit.md) s. 3a.
