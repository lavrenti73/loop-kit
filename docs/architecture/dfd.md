# DG-5: Data-flow diagram with trust boundaries

Owner: Review (A13)
Last checked against code: kit template, 15 Dec 2026 (re-check after the first slice)
Redraw when: a boundary, an outside system, a store or a route family changes
Decisions: [adopt the loop](../decisions/2026-12-15-adopt-the-loop.md)
Zooms in on: C1.App

Basis: Microsoft SDL threat modelling. Each flow that crosses a boundary has threat rows in [../risk/threat-model.md](../risk/threat-model.md).

## 1. Level 0

```mermaid
flowchart LR
  subgraph B1[B1 browser and Access]
    owner(["E1 Owner"])
  end
  subgraph app[" "]
    p1["P1 Worker"]
  end
  subgraph B5[B5 storage]
    ds1[("DS1 D1")]
    ds2[("DS2 R2")]
  end
  owner -->|"F1 request, Access token"| p1
  p1 -->|"F2 answer"| owner
  p1 -->|"F3 rows"| ds1
  p1 -->|"F4 files"| ds2
```

## 2. Elements and the catalogue

| DFD element | Catalogue ID |
|---|---|
| E1 | C1.Owner |
| P1 | C2.Worker |
| DS1 | C2.D1 |
| DS2 | C2.R2 |

## 3. Level 1

Draw one level-1 diagram per route family of `src/` once the app has more than the health route.
