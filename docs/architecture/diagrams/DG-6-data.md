# DG-6: Entity-relationship diagram

Owner: Architecture
Last checked against code: kit template, 15 Dec 2026 (re-check after the first slice)
Redraw when: a migration adds, drops or changes a table or column
Decisions: [adopt the loop](../../decisions/2026-12-15-adopt-the-loop.md)
Zooms in on: C2.D1

Personal data: none in the kit's tables. Mark each personal column with `PD` in its comment, and give its retention and deletion path in the table below.

```mermaid
erDiagram
  settings {
    TEXT key PK
    TEXT value
    INTEGER updated_at
  }
  settings_changes {
    INTEGER id PK
    INTEGER at
    TEXT key
    TEXT old_value
    TEXT new_value
    TEXT by
  }
  settings ||--o{ settings_changes : "key"
```

| Table | Personal data | Retention | Deleted by |
|---|---|---|---|
| settings | No | While the app lives | Migration only |
| settings_changes | No | While the app lives (history, P4) | Migration only |
