# DG-12: Process view

Owner: Architecture
Last checked against code: kit template, 30 Dec 2026 (re-check after the first slice)
Redraw when: a running unit, a schedule, a queue or a call between containers or to an outside system is added, changed or removed
Decisions: [adopt the loop](../../decisions/2026-12-15-adopt-the-loop.md)
Zooms in on: C1.App

```mermaid
flowchart LR
  owner["C1.Owner, C1.Threads"]
  subgraph worker[C2.Worker]
    req["requests<br/>many at once"]
  end
  d1[("C2.D1")]
  owner -->|"K-1 waits"| req
  req -->|"K-2 waits"| d1
```

## Table U: running units and stores

| Unit or store | Container | Starts when | How many at once | Two at the same time on one record |
|---|---|---|---|---|
| requests | C2.Worker; on prelive C2.Preview | A request arrives | Many | No write yet |
| database | C2.D1; on prelive C2.D1prelive, shared by all Previews | Always there | One | No write yet |
| files | C2.R2; on prelive C2.R2prelive | Always there | One | No call yet |

## Table K: calls

One row per arrow of DG-2 that is a call, per call of a person, and per call to an outside system. A number is given once and never reused. "Waits" means that the caller stops until the answer comes.

| No. | From, to | Waits | Time limit | Repeated | When it fails or is late |
|---|---|---|---|---|---|
| K-1 | C1.Owner or C1.Threads, C2.Worker | Yes | To set | Yes, it only reads | The caller sees its own error |
| K-2 | C2.Worker, C2.D1 | Yes | To set | No | The answer still says `ok: true`; only `migrations` is null |

The binding FILES of DG-2 has no row, because no code calls C2.R2 yet. The arrows of prelive are the same calls, made by C2.Preview.

## Notes

A call that waits becomes a call that does not wait in one way only: the work is stored first, then a job does it. The table names both calls. What passes through a call, and its tests, stand in the joints of each specification ([integration.md](../../verification/integration.md)). Rules: [architecture standard](../../standards/architecture.md) s. 3, STD-A11 to STD-A13.
