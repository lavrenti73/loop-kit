# {{APP}}: the project's own standards

Three layers hold the rules for code, screens and architecture: the core in this folder, the technology packages in `packages/<name>/standards.md`, and this file. An update from the kit changes the first two. This file is the project's own.

- **Add or tighten** a rule here without asking. Where two rules differ, the stricter one holds.
- **An exception** loosens a rule of the core or a package. It needs a row below. A deviation without a row is a finding.
- `checks/packages.test.mjs` (NF-OPS29) fails on a row that names an unknown rule or leaves a cell empty.

## Own rules

Colours, brand, wording, and rules stricter than the core.

| ID | Rule | How it is checked |
|---|---|---|

IDs: `APP-1`, `APP-2` and so on, given once.

## Exceptions

| Rule | Where it applies | Reason | Allowed by | Review on |
|---|---|---|---|---|

"Allowed by" names {{OWNER}} or the decision record. "Review on" is a date, as `2027-03-31`.
