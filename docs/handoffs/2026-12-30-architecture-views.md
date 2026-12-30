# Handoff: Create C4 and 4+1 architecture template

- Thread: Method, Create C4 and 4+1 architecture template, no link
- Holder: none
- Ended: 2026-12-30 12:06 CET
- Reason: merged
- Pull request: [PR 36](https://github.com/lavrenti73/loop-kit/pull/36)
- Next: fill the views in one real project at its next update from the kit, in a Build thread, and note where the template does not fit

## Goal

The owner: "we also need a template for the C4 (mixed with Kruchter's 4+1, because Ilike the deployment and physical views in Kruchten, which are missig in C4)".

## What changed

- The drawings belong to five views and a few scenarios. Six questions in the design review keep the views together.
- Two new drawings have starting files: the physical view (DG-11) and the process view (DG-12).
- The deployment drawing (DG-4) has a table: what runs where, how a version gets there, the way back.
- An invented cake shop shows how full each view should be.

## Decisions and why

[2026-12-30-architecture-views.md](../decisions/2026-12-30-architecture-views.md). The choices there were not confirmed one by one.

## Options rejected

- One view for deployment and physical, as in Kruchten and in C4: the two parts change for different reasons.
- A single file for all views: the trace map and gate G7 read one file per drawing.
- Views only when needed: a missing view does not show whether anybody thought about it.

## Open items

- The health route answers `ok: true` without its database: [issue 39](https://github.com/lavrenti73/loop-kit/issues/39). It needs a Build thread.
- No program checks the six questions, and gate G7 does not cover DG-11 and DG-12. It has no ticket.
- The proposed gate from design to code wants a list of connections. It can use the call numbers of DG-12, so that no call has two numbers.
- Existing projects get the views with their next update: `docs/operations/update-from-kit.md`, section 3b.

## Risks

- RSK-13: drawings are kept by hand, and there are now two more.
- No real project has filled in the template yet.

## Pointers

- `docs/architecture/views.md`
- `docs/templates/architecture-example.md`
- `docs/architecture/diagrams/DG-11-physical.md`, `docs/architecture/diagrams/DG-12-process.md`
- [Issue 40](https://github.com/lavrenti73/loop-kit/issues/40), the 19 findings of the review
