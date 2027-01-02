# F001 Health route: specification (kit example)

Status: an example shipped with the loop kit. Decision record: [2026-12-15-health-route-f001.md](../decisions/2026-12-15-health-route-f001.md). It shows the full chain the gates check: need, requirement, component, sequence diagram, test label.

## 1. What the slice delivers

`GET /api/health` answers JSON: `ok`, `env` (`live` or `prelive`) and `migrations`, the row count of `d1_migrations`. Without an answer of the database, `ok` is false and `migrations` is null. Left out: any sign-in check of its own.

**Questions** ([role-questions.md](../requirements/role-questions.md) s. 3). Answers: none. Leaves open: none. New fields without a question: none, the slice stores nothing.

## 2. Requirements

| ID | Requirement | Kind | Derived from | Allocated to | Verified by | Fails if |
|---|---|---|---|---|---|---|
| F001-R1 | `GET /api/health` answers `env` "prelive" when `APP_ENV` is prelive, and "live" otherwise | F | F001-N1 | C2.Worker, C3.src/index.js | Test | `checks/health.test.mjs` sees "live" with `APP_ENV` prelive, or "prelive" without it |
| F001-R2 | The answer's `migrations` is the row count of `d1_migrations`, read from the bound database | F | F001-N1 | C2.Worker, C2.D1, C3.src/index.js | Test | The recorded calls hold no `d1.select d1_migrations`, or the answer's count differs from the stub's |
| F001-R3 | When the database fails or does not answer within 5 seconds, the route answers 503 with `ok` false and `migrations` null | F | F001-N1; STD-A18 | C2.Worker, C2.D1, C3.src/index.js | Test | The answer says `ok` true or has status 200 with a database that fails, or the route still waits after 5 seconds |

## 3. Sequence diagrams

### F001-S1: a thread asks which environment answers

Realises: F001-R1, F001-R2, F001-R3
Verified by: Test

```mermaid
sequenceDiagram
  participant T as C1.Threads
  participant W as C2.Worker
  participant D as C2.D1
  T->>W: http.get /api/health
  W->>D: d1.select d1_migrations
```

## 4. Register diagrams changed

None: no binding, class, cron, host or route family is added beyond the template's.
