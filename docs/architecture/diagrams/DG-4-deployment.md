# DG-4: Deployment view

Owner: Architecture
Last checked against code: kit template, 15 Dec 2026 (re-check after the first slice)
Redraw when: a Cloudflare resource, environment, Access application or build setting changes (an ops change issue)
Decisions: [adopt the loop](../../decisions/2026-12-15-adopt-the-loop.md)
Zooms in on: C1.App

```mermaid
flowchart LR
  subgraph github[GitHub]
    direction TB
    main["main"]
    branch["PR branches"]
  end
  subgraph cf[Cloudflare account]
    direction TB
    builds["Workers Builds<br/>guard before deploy"]
    subgraph liveenv[Live]
      worker["Worker {{slug}}"]
      d1["D1 {{liveDatabase}}"]
      r2["R2 {{liveBucket}}"]
    end
    subgraph pre[Prelive]
      previews["Worker Previews"]
      d1p["D1 {{preliveDatabase}}"]
      r2p["R2 {{preliveBucket}}"]
    end
    access["Access apps:<br/>worker (live), preview_worker (Previews)"]
  end
  main --> builds
  branch --> builds
  builds -->|"--production guard, deploy"| worker
  builds -->|"main's guard, preview"| previews
  worker --- d1
  worker --- r2
  previews --- d1p
  previews --- r2p
  access --- worker
  access --- previews
```

## Table R: what runs where

One row per container; here each container belongs to one environment. A container that runs in several environments gets a row for each. GitHub stands in PL-3; Workers Builds and Access stand in PL-2. "Place" is an ID of [DG-11](DG-11-physical.md), which holds regions, machines and lines.

| Container | Environment | Runs on | Place | How a version gets there | Way back |
|---|---|---|---|---|---|
| C2.Worker | Live | Worker `{{slug}}` | PL-2 | A merge to `main`; Workers Builds runs the guard, then deploys | Put the previous version live without a build, then block releases: [incidents.md](../../operations/incidents.md), step 2 |
| C2.D1 | Live | D1 `{{liveDatabase}}` | PL-2 | A migration, before the code that needs it | For the schema, a new migration. For data, a restore to an earlier moment, on {{OWNER}}'s word: [incidents.md](../../operations/incidents.md) s. 4 |
| C2.R2 | Live | R2 `{{liveBucket}}` | PL-2 | Created once | To set |
| C2.Preview | Prelive | Worker Preview, one per branch | PL-2 | A push to a branch | Push again |
| C2.D1prelive | Prelive | D1 `{{preliveDatabase}}`, shared by all Previews | PL-2 | A migration on prelive | Load `prelive/seed.sql` again |
| C2.R2prelive | Prelive | R2 `{{preliveBucket}}` | PL-2 | Created once | Empty it |

**How the environments differ.** Name each difference that a test on prelive cannot see, such as mocked paid services or less data.
