# {{APP}}: register of mandatory architecture and design diagrams

Rules: [rules.md](../rules.md), section 18. Basis: ISO/IEC/IEEE 42010:2022 (views, correspondences); C4 model levels 1 to 3; Kruchten's 4+1 views; arc42; UML 2.5.1 (sequence, state machine, activity); Microsoft SDL threat modelling (DFD with trust boundaries); ECSS-E-ST-40C Annex F (software design document).

## 1. Result in short

- The drawings belong to five views, and six questions keep the views together: [views.md](views.md).
- Twelve diagrams are mandatory or conditional. Each is text in the repository (Mermaid first), names its owner, the commit it was last checked against, its redraw trigger and its decision records.
- Gate G7 (workflow "PR gates") fails a pull request that changes the shape of the architecture without touching the matching diagram or saying why.
- The weekly run's step R-DGM reports a diagram out of date for more than 14 days.
- No C4 level 4 (code) diagram and no class diagram: the code is the authority at that level.

## 2. Register

| ID | Diagram | Question it answers | Mandatory when | Path | Owner | Redraw when |
|---|---|---|---|---|---|---|
| DG-1 | C1 System context (C4 level 1) | Who and what does {{APP}} talk to? | Always | [`diagrams/DG-1-context.md`](diagrams/DG-1-context.md) | Architecture | A row of C1 in `components.md` is added or removed; an outside host of `src/` changes |
| DG-2 | C2 Containers (C4 level 2) | Which deployable parts exist and how do they call each other? | Always | [`diagrams/DG-2-containers.md`](diagrams/DG-2-containers.md) | Architecture | A Durable Object class, binding, cron or Worker is added or removed |
| DG-3 | C3 Components of the Worker (C4 level 3) | Which module does what, and which may call which? | Always | [`diagrams/DG-3-components.md`](diagrams/DG-3-components.md) | Architecture | A file is added under `src/`, or a C3 row changes |
| DG-4 | Deployment view | Which container runs in which environment, how a version gets there and how it goes back: account, Worker, Previews, D1 and R2, Access applications, Workers Builds, GitHub | Always | [`diagrams/DG-4-deployment.md`](diagrams/DG-4-deployment.md) | Architecture | A Cloudflare resource, environment, Access application or build setting changes |
| DG-5 | Data-flow diagram, levels 0 and 1, trust boundaries | What data crosses which boundary? Base of STRIDE per element | Always | [`docs/architecture/dfd.md`](dfd.md) | Review (A13) | A boundary, an outside system, a store or a route family changes |
| DG-6 | Entity-relationship diagram, personal data and retention marked | Which tables hold what, which columns are personal data, how long they are kept | Always | [`diagrams/DG-6-data.md`](diagrams/DG-6-data.md) | Architecture | A migration adds, drops or changes a table or column |
| DG-7 | Sequence diagrams | In what order do parts call each other across a container or a paid call? | Each interaction across containers, and each paid flow, in its specification (gate G5) | `docs/specs/<slice>.md`, `F0xx-Sn` | Architecture | The flow's code changes; G5 fails |
| DG-8 | State machines | Which states can a job or record take, and which events move it? | Each table or object with a `status` or `state` column | `diagrams/DG-8-states.md` (create with the first such table) | Architecture | A status value or transition is added |
| DG-9 | Activity diagrams | How does a long multi-step process run, with its branches? | Optional: a process with more than about five branches | `diagrams/DG-9-<process>.md` | Architecture | The process changes |
| DG-10 | The blueprint (how {{APP}} is made) | How the work is done: loops, roles, gates, records | Always | An artifact page, generated from the rules; link here once made | Method | A rule of `docs/rules.md` changes a step, role or record |
| DG-11 | Physical view | In which places, on which machines and lines does it run, under which jurisdiction, and what fails together? | Always | [`diagrams/DG-11-physical.md`](diagrams/DG-11-physical.md) | Architecture | A site, region, machine, line or outside provider is added, moved or removed |
| DG-12 | Process view | What runs at the same time, who waits for whom, and what happens when an answer is late? | Always | [`diagrams/DG-12-process.md`](diagrams/DG-12-process.md) | Architecture | A running unit, schedule, queue or call between containers or to an outside system changes |

Every diagram file starts with these lines:

```
Owner: <thread type>
Last checked against code: <date, {{TZ_LABEL}}>, commit <sha>
Redraw when: <the trigger of the register>
Decisions: <links to docs/decisions/ records that shaped it>
Zooms in on: <the component this drawing opens, a C1, C2 or C3 ID; not on DG-1, DG-7 and DG-8>
Realises: <requirement, NF or feature IDs; design diagrams DG-7, DG-8, DG-9 only>
```

Template: [templates/diagram.md](../templates/diagram.md).

## 3. Rules for all diagrams

- **Names correspond.** A diagram uses the IDs of `components.md`, table names from `migrations/`, boundary IDs of the threat model, and need and requirement IDs. A name in no catalogue is a design review finding (42010 correspondence).
- **Diagrams correspond with each other.** A participant or arrow of a design diagram (DG-7 to DG-9) exists in DG-1, DG-2, DG-3 and DG-5; a table it names exists in DG-6.
- **Text first.** Mermaid; PlantUML when Mermaid lacks the view. A rendered picture may sit beside its text, never alone.
- **Layout.** Boxes aligned on a grid. Arrows orthogonal (90 degree elbows) or curved, never diagonal. In Mermaid flowcharts use `flowchart LR` or `TB` with subgraphs per boundary, and keep each rank in one line.

## 4. How diagrams stay true

- **Design review.** A specification names the register diagrams it changes and draws the change.
- **Docs update.** After the merge, the Build thread updates each diagram whose trigger the slice met, with its "Last checked against code" line.
- **Gate G7.** A pull request that changes a binding (of any kind, or its target, also under `previews`), a Durable Object class or a cron, adds a migration, or changes an outside host or route family of `src/` must change the matching diagram, or carry a line "Diagrams not affected:" with a reason of three words or more. Matches: binding DG-2 or DG-4; class and cron DG-2; migration DG-6; host DG-1 or DG-5; route family DG-5. Review checks the claim in round 1.
- **Weekly R-DGM.** For each diagram, `git log <last checked commit>..main` is read for a change that meets its trigger.
