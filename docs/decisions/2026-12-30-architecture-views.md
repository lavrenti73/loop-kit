# The architecture has five views: C4 with Kruchten's 4+1

Thread: "Create C4 and 4+1 architecture template". Status: asked for by the kit's owner on 2026-12-30. The merge waits for the owner's word.

## The kit owner's words

- 2026-12-30, 11:34 CET: "we also need a template for the C4 (mixed with Kruchter's 4+1, because Ilike the deployment and physical views in Kruchten, which are missig in C4)".

## Facts given before the question

- The kit already had the C4 drawings of levels 1 to 3 and a deployment drawing (DG-1 to DG-4).
- C4 has a deployment diagram. It is one of three supporting types, outside the four core levels.
- Kruchten has one view for software on hardware, the physical view. "Deployment view" is another name for it.
- C4 describes static structure. What runs at the same time, and who waits for whom, had no drawing in the kit.

## Decisions

1. **The kit gets an architecture template that joins C4 with the 4+1 views,** deployment and physical included. Method: [views.md](../architecture/views.md). Example: [architecture-example.md](../templates/architecture-example.md).

## Choices beyond the decisions, to confirm

- **Deployment and physical are two views.** A release changes the first; a site, region, line or provider changes the second.
- **A process view is added** (DG-12), with one numbered row per call: who waits, the time limit, the repetition, the failure.
- **Every project keeps every view,** if only with one row. Kruchten allows a view without use to be left out.
- **The place of each C4 drawing in a view** is the kit's own reading. Neither source gives such a table.
- **Three to five scenarios,** chosen by risk, stand in views.md s. 4.
- **Readers answer the six questions** that keep the views together. No program checks them yet, and gate G7 does not cover DG-11 or DG-12.

## Found on the way, not changed

The kit's health route answers `ok: true` when the database does not answer, and its calls have no time limit. Both stand in the scenario SC-1.
