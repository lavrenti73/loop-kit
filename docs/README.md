# {{APP}}: project documents

The repository is the authority for the project's rules, requirements, design, decisions, checks and risks. Rules: [rules.md](rules.md). {{OWNER}}'s open checks are GitHub issues with label `check`.

## Files for threads, pages for people

The files under `docs/` are written for Claude's threads. {{OWNER}}, and anyone else who decides or reviews, reads web pages.

- **The files are the source.** A command makes each page from them. Nobody edits a page by hand, so a page and its files cannot say different things.
- **Each set of files that a person should read or decide on has a page.** A thread that adds such a set adds its page in the same pull request: a row of `PAGES` in `scripts/pages.mjs`, and a check of the form of the files.
- **A page speaks the person's language.** It opens with the result and what waits for a decision. IDs, file names and commits stand below.
- **A thread that needs a decision links the page**, never only an md file.
- **A remark on a page is not yet a decision.** It becomes one when {{OWNER}} pastes it into the project chat.
- **What has no page:** the working rules, the method files and the templates. A thread explains them in chat when {{OWNER}} asks.

`npm run pages` writes them all into `dist/pages/`, which Git ignores, with `index.html` as the start page. The start page says how many points of each page wait for {{OWNER}}. The daily count publishes the folder as one private Claude Artifact, so {{OWNER}} keeps one link ([progress](operations/progress/README.md)).

| Page | Command for this page alone | Made from |
|---|---|---|
| Day by day | `npm run figures` | [daily.csv](operations/progress/daily.csv), [figures.csv](operations/progress/figures.csv) |
| What can go wrong | `npm run risks` | [risk-register.md](risk/risk-register.md), [risk-management.md](risk/risk-management.md) |
| Which laws and norms apply | `npm run norms` | [norms.md](requirements/norms.md), section 3, and the clause maps in `requirements/norms/` |
| How good the app has to be | `npm run quality` | [quality-map.md](requirements/quality-map.md), and the rows it names |
| What it costs | `npm run budget` | [budget.md](operations/budget.md) |
| What each person wants to know | `npm run role-questions` | [role-questions.md](requirements/role-questions.md) |
| What our checks prove | `npm run questions` | [test-questions.md](verification/test-questions.md), [testing-strategy.md](verification/testing-strategy.md), [test-recipes.md](verification/test-recipes.md) |
| Reviews by another maker's AI | `npm run outside-reviews` | [external reviews](reviews/external/README.md) |
| When something goes wrong live | `npm run incident-card` | [incidents.md](operations/incidents.md), `recovery.md` of the platform package |
| What we depend on | `npm run ecosystem` | [ecosystem.md](architecture/ecosystem.md) |
| Door of roses, the trace map | `npm run roses` | Specifications, requirements, architecture, checks |

## How the folders are cut

One folder per life cycle process of ISO/IEC/IEEE 12207:2017. A file goes to the folder of the process that produces it. File names follow the information items of ISO/IEC/IEEE 15289:2019 (requirements specification, architecture description, design description, verification and validation records, risk records, decision records, review records, lessons learned). Inside `architecture/`, the arc42 template orders the views.

## Folders

| Folder | 12207 process | Holds |
|---|---|---|
| [rules.md](rules.md) | Life cycle model management | Working rules of the coordinator project, thread types, gates |
| [team-work.md](team-work.md) | Life cycle model management; configuration management | Team mode: who holds which requirement, and when a stalled claim ends |
| [team-guide.md](team-guide.md) | Life cycle model management | Guide for each person in team mode: daily steps, stalled claims, messages |
| [requirements/](requirements/) | Stakeholder needs and requirements definition | Functional: [feature-register.md](requirements/feature-register.md). Normative: [norms.md](requirements/norms.md) and clause maps in `requirements/norms/`. Quality: [nfr.md](requirements/nfr.md), and which qualities the app needs at all: [quality-map.md](requirements/quality-map.md). What each role wants to know, and whether the data answers it: [role-questions.md](requirements/role-questions.md). Shaping notes in [shaping/](requirements/shaping/) |
| [specs/](specs/) | Requirements and design definition, per slice | Slice specifications with requirements, sequence diagrams, tests. Only specifications go here: the trace gates read every file. The prelive pattern belongs to the platform package: [prelive.md](../packages/cloudflare/prelive.md) |
| [standards/](standards/) | Design definition; quality management | Rules for code ([code.md](standards/code.md)), screens ([design.md](standards/design.md)) and architecture ([architecture.md](standards/architecture.md)). The project's own rules and exceptions: [project.md](standards/project.md). Rules of the platform and the language: [packages/](../packages/README.md) |
| [architecture/](architecture/) | Architecture definition; design definition | Components ([components.md](architecture/components.md)), diagram register ([diagrams.md](architecture/diagrams.md)), DFD ([dfd.md](architecture/dfd.md)); detailed design in `design/` |
| [verification/](verification/) | Verification | Review activities A1 to A17: [code-checks.md](verification/code-checks.md). V&V method: [vv-method.md](verification/vv-method.md). Harms and what proves that each cannot happen: [must-never-happen.md](verification/must-never-happen.md). Whether the next phase of a feature may start: [phase-gates.md](verification/phase-gates.md). How the parts are joined and tested one at a time: [integration.md](verification/integration.md). Which method answers what: [testing-strategy.md](verification/testing-strategy.md). How to run the load, stress, attack and fault tests: [test-recipes.md](verification/test-recipes.md). What the checks prove, as plain questions: [test-questions.md](verification/test-questions.md). Trace matrix, generated: [trace-matrix.md](verification/trace-matrix.md) |
| [validation/](validation/) | Validation | One validation record per feature |
| [risk/](risk/) | Risk management | Method: [risk-management.md](risk/risk-management.md). How each step of a design can fail: [failure-walk.md](risk/failure-walk.md). Register: [risk-register.md](risk/risk-register.md). Threat model: [threat-model.md](risk/threat-model.md) |
| [reviews/](reviews/) | Project assessment; verification by review | Review records: architecture, screens, cost. Reviews by a model of another maker, and its instructions: [external/](reviews/external/README.md) |
| [decisions/](decisions/) | Decision management | {{OWNER}}'s decisions, one file per record. Choices that run on a default until settled: [provisional-register.md](decisions/provisional-register.md) |
| [handoffs/](handoffs/) | Information management; project assessment and control | One handoff per ended thread: what its successor needs instead of the transcript (rules s. 20) |
| [operations/](operations/) | Operation | Weekly run: [run-process.md](operations/run-process.md). Daily count: [progress/](operations/progress/README.md). Approved versions, kept as evidence: [records/](records/README.md). Deletions that repeat by themselves: [recurring-deletions.md](operations/recurring-deletions.md). Budget, costs and what was paid: [budget.md](operations/budget.md). Credentials, without values: [credential-inventory.md](operations/credential-inventory.md). When something goes wrong live: [incidents.md](operations/incidents.md). Option: [overnight-stall-check.md](operations/overnight-stall-check.md) |
| [improvement/](improvement/) | Knowledge management; quality management | PDCA cycle: [pdca.md](improvement/pdca.md). Lessons: [lessons/](improvement/lessons/) |

GitHub issues hold what changes daily: `check` ({{OWNER}}'s checks), `finding` (review findings, dismissed ones included), `run log` (weekly run), `ops change` (cloud settings).

Templates for new files: [templates/](templates/) (decision record, specification, diagram, lesson, validation record, handoff, incident, the list before the first live release, the load test, and the claim workflow of team mode). The five views of the architecture: [views.md](architecture/views.md), with a filled-in example, [architecture-example.md](templates/architecture-example.md).
