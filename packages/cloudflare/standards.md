# Cloudflare package: standards

How the core standards read on Cloudflare. The core leads: [code](../../docs/standards/code.md), [architecture](../../docs/standards/architecture.md). This file never weakens a core rule. The reviewer checks every row. The guard checks the last sentence of the row on STD-A19.

| # | Core rule | On Cloudflare |
| --- | --- | --- |
| CF-1 | STD-C4, one transaction | One D1 `batch`. A statement that fails undoes all of it. An `UPDATE` that matches no row does not fail, so the rest is still written |
| CF-2 | STD-C19, version and history | The history row is written by a trigger, or by an insert that writes nothing when the update matched no row. The code reads `meta.changes` and refuses the save at 0 |
| CF-3 | STD-A3, layers | The domain imports no `cloudflare:*` module and receives no `env` |
| CF-4 | STD-A5, contract | Workers call each other through service bindings with typed methods |
| CF-5 | STD-A6, one writer | One Worker writes a database. Others ask it |
| CF-6 | STD-A10, denied unless allowed | One wrapper creates every entry point from the list of operations: routes, methods, queues, crons |
| CF-7 | STD-A17, faults | Every queue has a dead-letter queue. A value in memory is seen by one isolate only, so shared state needs a Durable Object or a database |
| CF-8 | STD-A19, faults on purpose | The switch for faults works only where `APP_ENV` is `prelive`. The guard refuses `APP_ENV` on live |
| CF-9 | STD-C15, bound values | A D1 query takes at most 100 bound values |
| CF-10 | STD-C18, SQL in adapters | A compound `SELECT` on D1 has at most 5 parts. Many counts are scalar subqueries of one `SELECT`: lesson [L001](../../docs/improvement/lessons/L001-d1-compound-select.md) |

Read on 2026-12-24: [D1 batch](https://developers.cloudflare.com/d1/worker-api/d1-database/), [D1 limits](https://developers.cloudflare.com/d1/platform/limits/). Platform facts are read again in Cloudflare's documentation when the pull request is written, with the date.
