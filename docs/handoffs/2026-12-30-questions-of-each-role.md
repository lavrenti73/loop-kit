# Handoff: Find places for the first project's tests in The Loop, step 3

- Thread: Method, Find places for the first project's tests in The Loop, no link
- Holder: none
- Ended: 2026-12-30 11:22 CET
- Reason: merged
- Pull request: [PR 31](https://github.com/lavrenti73/loop-kit/pull/31)
- Next: step 4 of the plan (deeper outside review types), in a Method thread, once the owner says yes

## Goal

Give the kit the questions of each role, in general form, with a page for a person. The owner: "Can our data answer what a customer, an agent, finance or the DPO wants to know?"

## What changed

- `docs/requirements/role-questions.md`: 62 questions of 8 roles, all "Not asked yet"; a table for the gaps; six wishes that conflict.
- Each specification names the questions it answers, those it leaves open, and each new field that serves none.
- `npm run role-questions` makes the page: today or with the approved designs, remarks, and an interview sheet.
- `npm run check` and `npm run trace` fail when "Today" says "Yes" and no test names the question, or when a design counts whose feature is not at M3.
- Both pages of questions share `scripts/page/`.

## Decisions and why

[2026-12-30-questions-of-each-role.md](../decisions/2026-12-30-questions-of-each-role.md).

## Options rejected

- A script that compares stored fields with questions: it cannot judge whether a field serves one.
- "Yes" by reading the tables: an empty table looks the same.
- A page written by hand: it can come to differ from its file.

## Open items

- Steps 4 and 5 are not approved: deeper outside review types; daily figures and a technology landscape.
- Existing projects get this with their next update: `docs/operations/update-from-kit.md` s. 3, step 10.

## Risks

- Claude wrote the questions, and nobody of these roles was asked.
- No project has filled the list yet. The effort for 62 answers is not measured.
- Some forms of a switched-off test pass the check; role-questions.md s. 1 names them.
- `docs/rules.md` is 51 bytes under 50,000 (RSK-10). A new rule needs a cut first.

## Pointers

- `docs/requirements/role-questions.md`, `checks/role-questions.mjs`, `scripts/role-questions.mjs`, `scripts/page/`
- [Issue 32](https://github.com/lavrenti73/loop-kit/issues/32), the 6 findings of the review, all fixed
