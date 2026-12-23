# {{APP}}: threat model

Kept by Review (activity A13, rules s. 5). Per trust boundary, threats by STRIDE, the control in place and what verifies it. Row n is `NF-SEC<n>` in the NFR catalogue; a new row is a new ID, never reused. An accepted or open row has a row in [risk-register.md](risk-register.md) that points here.

The rows below are the kit's starting set for the stack (Workers, D1, R2, Access, Workers Builds, GitHub, Claude threads). They hold for the template as shipped. Review re-reads each against the app's code in the first quarterly A13, and adds the app's own rows.

## Trust boundaries

- B1 Browser, Cloudflare Access, Worker (`/api/*`, static page).
- B2 Worker and the model provider's API, when the app calls one.
- B3 Worker and fetched content from outside.
- B5 Worker and storage: D1, R2, Durable Object storage.
- B6 Build and deploy: GitHub `main`, Workers Builds, npm packages, accounts.
- B7 Internal entry points: cron, Durable Objects.
- B8 Claude threads and their connections: the Cloudflare API connector with write scopes, GitHub access to push branches and docs to `main`.
- B9 Prelive and live: Worker Previews per branch, the prelive database and bucket, the Access application on the Preview hosts.

## Threats

| # | B | STRIDE | Threat | Control in place | Verified by | State |
|---|---|---|---|---|---|---|
| 1 | B1 | S, E | An uninvited caller uses the API | Access in front of the Worker; the Worker checks the Access token (signature, audience, issuer, expiry) before any `/api/` route | A6, A15; weekly V6 | Open until the app adds its token check |
| 2 | B1 | S, E | The Access policy admits more people than {{OWNER}} | Policy by email; account has one member | Part L monthly (L1, L2) | Holds while the account has one member |
| 3 | B2 | I, D (cost) | Outside text steers a model call, or a loop of calls spends without bound | Outside text only as marked data (P9); spending ceilings checked before each call (P5) | A5, A14 | Not applicable until the app calls a model |
| 4 | B5 | T | A value built into SQL changes the statement | Bound values only; Semgrep rule `d1-sql-contains-value` | `npm run sast` | Holds |
| 5 | B6 | T, E | A secret lands in the repository | Semgrep rule `secret-in-repository`; weekly V4 over the week's commits | `npm run sast`; workflow "PR security" (gitleaks over the pull request's commits); weekly V4 | Holds |
| 6 | B6 | T | A package or action is replaced upstream | Lockfile with integrity; actions pinned by hash; daily advisory watch | A8; workflow "PR security" before the merge; weekly V5; daily D1 | Holds |
| 7 | B6 | E | Code reaches `main` without a pull request | Rule: code by pull request only; weekly R1 lists every non-docs commit on `main` that is not a merge | Weekly R1 | Holds by rule; no branch protection on a free plan |
| 8 | B8 | T, R | A thread changes a live setting or data with no record | Record rule (rules s. 2); weekly R15 matches the audit log to records | Weekly R15 | Holds |
| 9 | B9 | I, T | A Preview reads or writes live data | Guard from `main` before every Preview; allow list; `--production` guard before every deploy | `packages/cloudflare/checks/prelive.test.mjs`; A17 P2 | Holds |
| 10 | B9 | S | A Preview URL is reachable by anyone | Access application on the Preview hosts: owner's email and the threads' service token only | A17 P1 (`packages/cloudflare/checks/prelive-bindings.mjs`) | Holds once the owner's step 5 of SETUP.md is done |
| 11 | B6 | S | A token or account without two-factor is taken over | Two-factor on GitHub and Cloudflare | Part L monthly (L2, L7) | Owner's step |
| 12 | B9 | T, I, D (cost) | Hostile code on a branch runs in a Preview before any review | A Preview gets only what such code may misuse within a stated bound (`packages/cloudflare/prelive.md` s. 13): test data, no key, a token for Previews only; paid services only through a broker from `main` | A1 on each change of `prelive/allow-list.json`; weekly R11 to R13 | Holds; use of the account has no hard limit |
| 13 | B6 | S, I | A credential with a long life leaks unnoticed and stays valid | Inventory with a holder and scope for each; four rotation dates a year, and at once after a leak | Weekly R-PRV; part L8 | Holds once the owner has rotated for the first time |
| 14 | B9 | E, I | A branch uses or copies the deploy credential of its own Preview build | `main`'s script does every step, runs no file of the branch and lists what the bundle read (`packages/cloudflare/prelive.md` s. 5) | `packages/cloudflare/checks/preview-build.test.mjs`; weekly R13 | Holds, except for a fault in npm or Wrangler (RSK-3) |
