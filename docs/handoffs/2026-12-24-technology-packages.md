# Handoff: Build the technology packages

- Thread: Method, Build the technology packages, no link
- Holder: none
- Ended: 2026-12-24 07:15 CET
- Reason: merged
- Pull request: [PR 20](https://github.com/lavrenti73/loop-kit/pull/20)
- Next: the texts of the code, screen and architecture standards, in a Method thread of their own

## Goal

Free the loop from one cloud provider. The owner: "tomorrow it could be AWS / so we should keep this as technology packages."

## What changed

- `packages/README.md` holds twelve requirements for any platform (PK1 to PK12). `packages/cloudflare/` and `packages/javascript/` are the first packages.
- The Cloudflare files stand in `packages/cloudflare/`. `docs/rules.md` names no platform.
- `docs/standards/project.md` holds a project's own rules and exceptions.
- `npm run check` tests the choice, the answers and the exceptions (NF-OPS29).

## Decisions and why

[2026-12-23-technology-packages.md](../decisions/2026-12-23-technology-packages.md).

## Options rejected

- Files stay, and a manifest lists them. It was recommended; the owner chose the move.
- Build settings changed at the moment of the merge: one slip would stop the deployments. Two small files at the old paths bridge the gap.
- A guard file that compares resolved paths to see whether it is the project's own. A branch could link its file to the copy in `/tmp` and run its own guard. Review round 2 found this.

## Open items

- Each existing project updates with `docs/operations/update-from-kit.md` s. 3a: the update, the two build commands, then a small pull request that removes the two files. The project's threads owe it, after the owner pastes the update line.
- `SETUP.md` s. 3 creates D1 with a location hint, which is no guarantee. A jurisdiction can be set only at creation. It is the gap of PK7 and has no ticket yet.
- Five core scripts still read Cloudflare's configuration; `packages/README.md` s. 5 lists them. They wait for a second platform.
- The Cloudflare package is Draft until a real project has passed all twelve checks.

## Risks

- No real Cloudflare build has run from the new paths. The update was tried on a made-up app, from the kits of 15, 19 and 23 December.
- `docs/rules.md` is 4 bytes under 50,000 (RSK-10). A new rule needs a cut first.

## Pointers

- `packages/README.md`, `packages/cloudflare/README.md`
- `docs/operations/update-from-kit.md` s. 3a
- `packages/cloudflare/checks/old-paths.test.mjs`, `checks/packages.mjs`
- [Issue 21](https://github.com/lavrenti73/loop-kit/issues/21), the findings of the three review rounds
