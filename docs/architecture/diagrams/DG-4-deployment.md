# DG-4: Deployment and infrastructure

Owner: Architecture
Last checked against code: kit template, 15 Dec 2026 (re-check after the first slice)
Redraw when: a Cloudflare resource, region, Access application or build setting changes (an ops change issue)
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
      r2["R2 {{liveBucket}}<br/>jurisdiction eu"]
    end
    subgraph pre[Prelive]
      previews["Worker Previews"]
      d1p["D1 {{preliveDatabase}}"]
      r2p["R2 {{preliveBucket}}<br/>jurisdiction eu"]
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
