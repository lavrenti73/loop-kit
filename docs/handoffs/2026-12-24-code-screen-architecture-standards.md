# Handoff: Bring the design and coding standards into the loop

- Thread: Method, Bring the design and coding standards into the loop, no link
- Holder: none
- Ended: 2026-12-24 11:20 CET
- Reason: merged
- Pull request: [PR 22](https://github.com/lavrenti73/loop-kit/pull/22)
- Next: a tool that checks the house rules, in a Build thread, once the owner asks for it

## Goal

Bring the design and coding standards of the first project of the loop into the kit, in general form. The owner: "ok because we did a lot of work [in the first project of the loop] about design standards and coding standards".

## What changed

- `docs/standards/` holds numbered rules for code, screens and architecture. `project.md` got a table of values and a glossary.
- `packages/javascript/standards.md` and `packages/cloudflare/standards.md` say how the core reads there.
- The design review, the screen check, review activity A1 and the specification template point to the standards.
- `npm run check` fails on a rule number given twice or cited without a rule (NF-OPS29).

## Decisions and why

[2026-12-24-code-screen-architecture-standards.md](../decisions/2026-12-24-code-screen-architecture-standards.md).

## Options rejected

- The rules inside `docs/rules.md`: the file is at its size limit.
- The numbers of the draft: codes such as A1 and R1 already mean other things here.
- A rewrite of the kit's older code: the standard holds for new and changed code.

## Open items

- No tool checks the house rules yet; the reviewer does. It has no ticket. The kit is JavaScript, so the tool must read JavaScript.
- Existing projects get the standards with their next update: `docs/operations/update-from-kit.md`. Their threads owe it, after the owner pastes the update line.

## Risks

- No project has built a feature under these texts yet. A rule that blocks good work is changed in the standard, with the reason.
- `docs/rules.md` is 2 bytes under 50,000 (RSK-10). A new rule needs a cut first.

## Pointers

- `docs/standards/`, `packages/javascript/standards.md`, `packages/cloudflare/standards.md`
- `checks/packages.mjs`, `checks/packages.test.mjs`
- [Issue 23](https://github.com/lavrenti73/loop-kit/issues/23), the findings of the three review rounds
