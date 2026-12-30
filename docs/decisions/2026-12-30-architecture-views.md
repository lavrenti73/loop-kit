# The architecture has five views: C4 with Kruchten's 4+1

Thread: "Create C4 and 4+1 architecture template". Status: asked for by the kit's owner on 2026-12-30. It took effect with [PR 36](https://github.com/lavrenti73/loop-kit/pull/36).

## The kit owner's words

- 2026-12-30, 11:34 CET: "we also need a template for the C4 (mixed with Kruchter's 4+1, because Ilike the deployment and physical views in Kruchten, which are missig in C4)".
- 2026-12-30, 12:04 CET, on the card "Merge PR 36, so the architecture template becomes part of The Loop?": "Merge it".

## Facts given before the question

- The kit already had the C4 drawings of levels 1 to 3 and a deployment drawing (`docs/architecture/diagrams.md` s. 2 at 98ce74a).
- C4 has a deployment diagram, as one of three supporting types beside the four core levels ([c4model.com](https://c4model.com/diagrams), read 2026-12-30). Its nodes may be physical servers or devices.
- Kruchten has one view for software on hardware, the physical view ([paper](https://arxiv.org/pdf/2006.04975), read 2026-12-30). "Deployment view" is another name for it ([Wikipedia](https://en.wikipedia.org/wiki/4%2B1_architectural_view_model), read 2026-12-30).
- C4 names static structure as its focus ([questions](https://c4model.com/faq), read 2026-12-30). Its dynamic diagram shows the order of calls for one case. What runs at once, and how long a call waits, had no drawing in the kit.

## Decisions

1. **The kit gets an architecture template that joins C4 with the 4+1 views,** deployment and physical included. Method: [views.md](../architecture/views.md). Example: [architecture-example.md](../templates/architecture-example.md). Not chosen: none; the owner asked for this one.

## Choices beyond the decisions, to confirm

The owner allowed the merge on the card above, which did not name these choices one by one. The owner may still correct any of them.

- **Deployment and physical are two views.** A new environment, resource or release step changes the first. A new site, region, line or provider changes the second.
- **A process view is added** (DG-12), with one numbered row per call: who waits, the time limit, the repetition, the failure.
- **Every project keeps every view,** if only with one row. Kruchten allows a view without use to be left out.
- **The place of each C4 drawing in a view** is the kit's own reading. Neither source gives such a table.
- **Three to five scenarios,** chosen by risk, stand in views.md s. 4.
- **Readers answer the six questions** that keep the views together. No program checks them yet, and gate G7 does not cover DG-11 or DG-12.

## Norms and risks touched

No norm row and no risk row changes. RSK-13 (drawings kept by hand) now covers two more drawings. The weekly step R-DGM reads their triggers; gate G7 does not.

## Found on the way, not changed

The kit's health route answers `ok: true` when the database does not answer, and its calls have no time limit. Both stand in the scenario SC-1 and in [issue 39](https://github.com/lavrenti73/loop-kit/issues/39).
