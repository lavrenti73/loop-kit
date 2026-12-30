# DG-11: Physical view

Owner: Architecture
Last checked against code: kit template, 30 Dec 2026 (re-check after the first slice)
Redraw when: a site, region, machine, line or outside provider is added, moved or removed
Decisions: [adopt the loop](../../decisions/2026-12-15-adopt-the-loop.md)
Zooms in on: C1.App

```mermaid
flowchart LR
  subgraph pl1["PL-1 The caller"]
    device["Device of C1.Owner,<br/>machine of C1.Threads"]
  end
  subgraph pl2["PL-2 Platform provider"]
    direction TB
    edge["Provider's network<br/>Access, C2.Worker, C2.Preview"]
    store["Data location<br/>D1 and R2, live and prelive"]
    build["Workers Builds"]
    edge --- store
  end
  subgraph pl3["PL-3 GitHub"]
    repo["Repository<br/>main and branches"]
  end
  device ---|"LN-1 internet"| edge
  repo ---|"LN-2 internet"| build
  device ---|"LN-3 internet"| repo
```

## Table P: places

The IDs of places and lines are given here, once, and never reused. DG-4 uses them.

| ID | Place | Whose | Country or jurisdiction | Runs or holds | Limit known | Fails together | What still works without it |
|---|---|---|---|---|---|---|---|
| PL-1 | The caller | {{OWNER}}, or the provider of the threads | Any | The browser, or a thread | None | One caller | Everything for the others |
| PL-2 | Platform provider | Provider | R2: `eu`. D1: to set | C2.Worker, C2.D1, C2.R2, C2.Preview, C2.D1prelive, C2.R2prelive; Workers Builds; Access | Fill in from `platform.md` | The whole app | Nothing |
| PL-3 | GitHub | Provider | To set | The repository, its issues and workflows | None | Changes and releases | The live app, at its present version |

## Table L: lines

| ID | Between | Kind | Encrypted | Second way | When it is gone |
|---|---|---|---|---|---|
| LN-1 | PL-1, PL-2 | Internet, HTTPS | Yes | Another network of the caller | The caller sees its own error |
| LN-2 | PL-3, PL-2 | Internet, HTTPS | Yes | None | No new version is deployed; the live app goes on |
| LN-3 | PL-1, PL-3 | Internet, HTTPS | Yes | Another network of the caller | No new change reaches the repository; the live app goes on |

## Notes

On a cloud platform the machines belong to the provider and are not visible. The places, the jurisdiction of the data, the limits and what fails together still are. A shop, a clinic or a factory adds its own devices and lines.
