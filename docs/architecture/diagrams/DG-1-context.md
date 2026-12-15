# DG-1: System context (C4 level 1)

Owner: Architecture
Last checked against code: kit template, 15 Dec 2026 (re-check after the first slice)
Redraw when: a C1 row of components.md is added or removed; an outside host of src/ changes
Decisions: [adopt the loop](../../decisions/2026-12-15-adopt-the-loop.md)

```mermaid
flowchart LR
  subgraph people[People]
    direction TB
    owner["C1.Owner<br/>{{OWNER}}"]
    threads["C1.Threads<br/>Claude threads"]
  end
  subgraph system[" "]
    app["C1.App<br/>{{APP}}"]
  end
  subgraph outside[Outside systems]
    direction TB
    access["C1.Access<br/>Cloudflare Access"]
    builds["C1.WorkersBuilds<br/>Workers Builds"]
    gh["C1.GitHub<br/>GitHub"]
    claude["C1.Claude<br/>model API, when used"]
  end
  owner -->|"uses, through Access"| access
  access --> app
  threads -->|"push branches, docs; read API"| gh
  gh -->|"main and branches"| builds
  builds -->|"deploy live and Previews"| app
  app -.->|"paid calls, when used"| claude
```

## Notes

The dashed arrow is drawn when the app first calls a model. Add each outside system of the app as a C1 row and a box here.
