# {{APP}}: architecture description

Ordered by arc42. Each section points to the file that holds it; the catalogue and the diagrams are the authority. The five views that the drawings belong to: [views.md](views.md).

| arc42 section | Where |
|---|---|
| 1 Introduction and goals | `requirements/feature-register.md`, `requirements/nfr.md` |
| 2 Constraints | `requirements/norms.md`; rules s. 12 (platform) |
| 3 Context and scope | DG-1 [diagrams/DG-1-context.md](diagrams/DG-1-context.md) |
| 3 Context: tools and suppliers | [ecosystem.md](ecosystem.md) |
| 4 Solution strategy | Decision records in `decisions/` |
| 5 Building block view | DG-2, DG-3; [components.md](components.md) |
| 6 Runtime view | DG-12 [diagrams/DG-12-process.md](diagrams/DG-12-process.md); DG-7 sequence diagrams in `specs/`; DG-8, DG-9; the scenarios of [views.md](views.md) s. 4 |
| 7 Deployment view | DG-4 [diagrams/DG-4-deployment.md](diagrams/DG-4-deployment.md); DG-11 [diagrams/DG-11-physical.md](diagrams/DG-11-physical.md); [prelive.md](../../packages/cloudflare/prelive.md) |
| 8 Crosscutting concepts | rules s. 11 (principles); `design/` |
| 9 Architecture decisions | `decisions/` |
| 10 Quality requirements | `requirements/nfr.md` |
| 11 Risks and technical debt | `risk/risk-register.md`, `risk/threat-model.md` |
| 12 Glossary | rules.md, "Terms used throughout" |

Platform facts the app relies on (limits, prices, behaviours) go in a file `platform.md` here, each with its source and the date read.
