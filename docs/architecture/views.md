# {{APP}}: the views of the architecture

One architecture, five views. The zoom levels come from the C4 model. The views come from Kruchten's 4+1. A filled-in example: [templates/architecture-example.md](../templates/architecture-example.md).

## 1. Why both

- **C4** gives the zoom: system, container, component. Its core drawings show the parts and their calls, and say little about where they run. It has a deployment diagram, as a supporting one.
- **4+1** gives the angle: what the system does, what runs at the same time, how the code is ordered, and on which machines it runs. A few scenarios then test whether the four views fit together.
- Kruchten has one view for software on hardware, the physical view. Other texts call the same view "deployment view". The Loop splits it in two, because the two parts change for different reasons and different faults show in them.

## 2. The views

| View | Question | Drawings | Mandatory when |
|---|---|---|---|
| Logical | What does the system do, with which concepts and states? | DG-1, DG-2, DG-6, DG-8 | Always; DG-8 as the register says |
| Process | What runs at the same time, who waits for whom, and what happens when an answer is late? | DG-12, and DG-9 for long processes | Always; one row per call |
| Development | How is the code ordered, and what may import what? | DG-3 with Table D | Always |
| Deployment | Which container runs in which environment, how does a version get there, and how does it go back? | DG-4 | Always |
| Physical | In which places, on which machines and lines does it run, and what fails together? | DG-11 | Always; one place is one row |
| Scenarios (+1) | Do the views fit together for the cases that matter? | DG-7, and section 4 | Always |

DG-5 (data flow) crosses all views and serves the threat model. DG-10 describes the work, not the app.

**Deployment or physical?** A release changes the deployment view. A new site, region, machine, line or provider changes the physical view.

## 3. How the views correspond

The design review asks these questions for each view that a slice changes. A "no" is a finding.

1. Does each container of DG-2 have a running unit or a store in DG-12, and a row in each environment of DG-4?
2. Does each arrow of DG-2 have a numbered row in DG-12?
3. Does each node of DG-4 name its place in DG-11?
4. Does each call between two places run over a line of DG-11?
5. For each place and line of DG-11: does DG-12 say what the app still does when it is gone?
6. Does each scenario of section 4 name an element of every view?

## 4. Scenarios

Three to five, chosen by risk and not for completeness: the most used case, the case with the worst harm (from [must-never-happen.md](../verification/must-never-happen.md)), the loss of one place or line, and one release with its way back. A scenario that finds a gap changes a view before any code is written.

| ID | Scenario | Logical | Process | Development | Deployment | Physical | Sequence | What it found |
|---|---|---|---|---|---|---|---|---|
| SC-1 | {{OWNER}} or a thread asks which environment answers | C1.Owner, C1.Threads, C1.App | K-1, K-2 | C3.src/index.js | Live: C2.Worker, C2.D1 | PL-1, PL-2 | F001-S1 | When D1 does not answer, the health route still says `ok: true`, and only `migrations` is null. No call has a time limit yet |

## 5. Size to the project

A small app keeps every view and makes it short: one row per call, one row per place. A view is never left out in silence. When it has nothing to say, its file says so in one sentence with the reason.

## 6. Sources

- P. Kruchten, "Architectural Blueprints: the 4+1 View Model of Software Architecture", IEEE Software 12 (6), 1995; [text](https://arxiv.org/pdf/2006.04975), read 2026-12-30. Several physical configurations, for test and for sites, are part of the view. Views without use can be omitted.
- S. Brown, C4 model: [diagrams](https://c4model.com/diagrams), [container](https://c4model.com/diagrams/container), [deployment](https://c4model.com/diagrams/deployment), [questions](https://c4model.com/faq), read 2026-12-30. C4 names 4+1 as one of its inspirations.
- The split into deployment and physical, the choice of scenarios and the questions of section 3 are The Loop's own.
