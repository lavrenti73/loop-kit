# {{APP}}: the project's own standards

Three layers hold the rules for code, screens and architecture: the core in this folder, the technology packages in `packages/<name>/standards.md`, and this file. An update from the kit changes the first two. This file is the project's own: an update may add a section here, and changes no row of the project.

- **Add or tighten** a rule here without asking. Where two rules differ, the stricter one holds.
- **An exception** loosens a rule of the core or a package. It needs a row below. A deviation without a row is a finding.
- `checks/packages.test.mjs` (NF-OPS29) fails on a row that names an unknown rule or leaves a cell empty.

## Own rules

Colours, brand, wording, and rules stricter than the core.

| ID | Rule | How it is checked |
|---|---|---|

IDs: `APP-1`, `APP-2` and so on, given once.

## Values

The middle column is a starting value, not a rule.

| Value | Start with | This project |
|---|---|---|
| Users: customers, staff or both | None; decides whether sections 8 and 9 of the [screen standard](design.md) apply | |
| Widths that are checked | 1440, 1024 and 390 px | `pr.widths` in `loop.config.json` |
| Space scale | 8, 16, 24, 32, 48 px | |
| Gap inside a group, between groups | 8 and 24 px | |
| Text sizes, staff screens | Page title 20, section title 16, body 14, note 12 px | |
| Text sizes, customer pages | 32, 20, 16 and 14 px | |
| Height of a control | 40 px; 32 px in a table row or toolbar | |
| Palette, each pair with its measured contrast | None | |
| Font families | One | |
| Selected values on customer pages | Plain text | |
| Light, dark or both | Light | |
| Numeric date | DD-MM-YYYY | |
| Languages | None | |
| Time zone | None | {{TZ_LABEL}} |
| Component library | None | |
| Longest accepted wait per page or call | None | |

## Glossary

One word for one thing, on screens and in code (STD-S15, STD-C8).

| Word | Meaning | Not |
|---|---|---|

## Exceptions

| Rule | Where it applies | Reason | Allowed by | Review on |
|---|---|---|---|---|

"Allowed by" names {{OWNER}} or the decision record. "Review on" is a date, as `2027-03-31`.
