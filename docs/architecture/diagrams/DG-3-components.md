# DG-3: Components of the Worker (C4 level 3)

Owner: Architecture
Last checked against code: kit template, 15 Dec 2026 (re-check after the first slice)
Redraw when: a file is added under src/, or a C3 row changes
Decisions: [adopt the loop](../../decisions/2026-12-15-adopt-the-loop.md)
Zooms in on: C2.Worker

```mermaid
flowchart LR
  index["C3.src/index.js<br/>entry, routes"]
```

## Table D: modules, their container, their imports

| Module | Container | Imports |
|---|---|---|
| `index.js` | C2.Worker | none |
