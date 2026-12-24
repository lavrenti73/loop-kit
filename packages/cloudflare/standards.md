# Cloudflare package: standards

How the core standards read on Cloudflare. The core leads: [code](../../docs/standards/code.md), [architecture](../../docs/standards/architecture.md). This file never weakens a core rule. The reviewer checks each row for which `docs/verification/code-checks.md` or `checks/rules.yaml` names no tool.

| # | Core rule | On Cloudflare |
| --- | --- | --- |
| CF-1 | STD-C4, one transaction | One D1 `batch`. A Postgres store uses a transaction |
| CF-2 | STD-A3, layers | The domain imports no `cloudflare:*` module and receives no `env` |
| CF-3 | STD-A5, contract | Workers call each other through service bindings with typed methods |
| CF-4 | STD-A6, one writer | One Worker writes a database. Others ask it |
| CF-5 | STD-A10, denied unless allowed | One wrapper creates every entry point from the list of operations: routes, methods, queues, crons |
| CF-6 | STD-A17, faults | Every queue has a dead-letter queue. A value in memory is seen by one isolate only, so shared state needs a Durable Object or a database |
| CF-7 | STD-A19, faults on purpose | The switch for faults works in prelive only, and the guard refuses it on live |
| CF-8 | STD-C15, bound values | A D1 statement has platform limits, for example on compound `SELECT`: lesson [L001](../../docs/improvement/lessons/L001-d1-compound-select.md) |

Platform facts are read again in Cloudflare's documentation when the pull request is written, with the date.
