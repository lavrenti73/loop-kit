# DG-2: Containers (C4 level 2)

Owner: Architecture
Last checked against code: kit template, 15 Dec 2026 (re-check after the first slice)
Redraw when: a Durable Object class, binding, cron or Worker is added or removed
Decisions: [adopt the loop](../../decisions/2026-12-15-adopt-the-loop.md)
Zooms in on: C1.App

```mermaid
flowchart LR
  subgraph live[Live]
    direction TB
    worker["C2.Worker<br/>Worker, /api/"]
    d1["C2.D1<br/>D1 database"]
    r2["C2.R2<br/>R2 bucket, EU"]
  end
  subgraph prelive[Prelive]
    direction TB
    preview["C2.Preview<br/>Worker Preview per branch"]
    d1p["C2.D1prelive<br/>D1 prelive"]
    r2p["C2.R2prelive<br/>R2 prelive, EU"]
  end
  worker -->|"binding DB"| d1
  worker -->|"binding FILES"| r2
  preview -->|"binding DB"| d1p
  preview -->|"binding FILES"| r2p
```
