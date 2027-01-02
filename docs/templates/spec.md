# F0xx <title>: specification

Status: draft by an Architecture thread on <date>. Decision record: [<record>](../decisions/<record>.md). Design review: <thread, date, result>. Approved by {{OWNER}}'s word on <date, time>.

## 1. What the slice delivers

Plain words, then what is left out.

**Questions** ([role-questions.md](../requirements/role-questions.md) s. 3). Answers: <RQ IDs that the tables answer, or "none">. Leaves open: <RQ IDs of this subject, each with the reason, or "none">. New fields without a question: <field, with its legal duty or the need of the program; or "none">.

Pull requests, in order: <one line each: what it delivers, and why it can go live alone>. One Build thread builds them all (rules s. 20).

Approved mockup, for a page change: <the record in `docs/records/pages/<id>/`, the link, and {{OWNER}}'s word with its time>. The screen check compares with the stored files, not with the link (rules s. 8).

## 2. Facts this rests on

Platform and code facts, each with its source and the date read.

## 3. Mechanism

How it works, step by step. Tables, settings with defaults, routes, placement.

**Likely changes**: <the two likeliest changes, and every part that each one would touch (gate D2)>

Rules of the [architecture standard](../standards/architecture.md) that do not apply yet: <each rule with its reason, or "none">.

## 4. Requirements

| ID | Requirement | Kind | Derived from | Allocated to | Verified by | Fails if |
|---|---|---|---|---|---|---|
| F0xx-R1 | <One testable sentence> | F | F0xx-N1 | C2.Worker, C3.src/x.js | Test | <The observation a named check makes when it is broken> |

Kind: F or NF. "Derived from": need IDs, "decision n", a norm or clause (`NORM-GDPR Art. 30`), a harm (`MN-M1`), a risk (`RSK-4`), or "Claude's choice". Several are parted by a semicolon. The reason of the requirement is read from this cell ([vv-method.md](../verification/vv-method.md) s. 12). "Verified by": Test, Inspection, Analysis or Demonstration, with where. Every cell of "Fails if" names an observation (gate G8).

### Gates

B before this table is written, C before the drawings (size small: in the design review), D before the approval word, E when joints are tested ([phase-gates.md](../verification/phase-gates.md)). A row is written when its gate is passed; until then, delete it.

| Gate | Passed | Read by | Read | Sent back | False alarms | Accepted as risk | Does not apply |
|---|---|---|---|---|---|---|---|
| F0xx B | <yyyy-mm-dd> | <thread, model> | <F0xx-N1 to N3> | <criteria, or none> | <criteria, or none> | <B3: RSK-n, or none> | <B7: reason, or none> |
| F0xx C | <yyyy-mm-dd> | <another thread, model> | <F0xx-R1 to R5> | none | none | none | none |
| F0xx D | <yyyy-mm-dd> | <design reviewer, model> | <F0xx-S1 to S2> | none | none | none | none |
| F0xx E | <yyyy-mm-dd> | <Review thread, model> | <F0xx-J1 to J3> | none | none | none | none |

## 5. Components

New or changed rows of `docs/architecture/components.md`.

New or ended tools and suppliers: rows of `docs/architecture/ecosystem.md`, or "none".

## 6. Sequence diagrams

One per interaction that crosses two or more containers or an outside system. Participants are catalogue IDs. Each message starts with an operation key of `checks/trace/ops.mjs`.

### F0xx-S1: <interaction>

Realises: F0xx-R1
Verified by: Test

```mermaid
sequenceDiagram
  participant O as C1.Owner
  participant W as C2.Worker
  participant D as C2.D1
  O->>W: http.get /api/x
  W->>D: d1.select some_table
```

### Joints

One row per connection between two parts, in the order in which they are joined, the riskiest first ([integration.md](../verification/integration.md)). Delete the rows of the template.

| Joint | From, to | Call | Messages | What passes | At most | "Nothing" means | Stand-in | Left out |
|---|---|---|---|---|---|---|---|---|
| F0xx-J1 | C2.Worker, C2.D1 | <K-n, or inside> | <F0xx-S1 and the start of the message, or -> | <fields, each with its unit> | <number or size, and what happens above it> | <empty list, missing field, zero> | <none, or the mock and "compared yyyy-mm-dd"> | <twice, late: reason; or none> |

## 7. Migrations

File, tables, additive or deleting, order on prelive and live.

## 8. Register diagrams changed

DG IDs and what changes in each (rules s. 18).

## 9. Norms and risks

Norm rows covered or not affected; `RSK` rows with S, O, D, AP and treatment.

### Failure walk

Design FMEA ([failure-walk.md](../risk/failure-walk.md)): each step of section 6 that changes something meets the words none, twice, late, wrong, too many. Delete the rows of the template.

| Step | Words | How it fails | What happens then | How we would notice | S | O | D | AP | Held by | Risk |
|---|---|---|---|---|---|---|---|---|---|---|
| F0xx-S1 <start of the message> | twice | <cause> | <effect, to its end: a person, money, data> | <who, by what, how soon> | <1 to 10> | <1 to 10> | <1 to 10> | <C, H, M, L> | <F0xx-R1, or none> | <RSK-n, or none> |
| F0xx-S1 <start of the message> | late, too many | Cannot: <reason> | - | - | - | - | - | - | - | - |

### Harms

Harms (`MN` rows of `docs/verification/must-never-happen.md`) that the slice can cause: <each with the protection against it, or "none" with a reason>.

## 10. Tests

The truth table, and the checks each requirement names.

Source of the expected results: <for each calculation, decision or text, where the right answer comes from outside the code>.

Questions that become "Yes": <for each ID above, the test that writes the rows with the app's own code, runs the query and compares the answer; or "none">.

What the simulators cannot show: <per simulator or stand-in in a sensitive area, each point, and where it is tested on the real engine or "open before live"; or "none used">.

## 11. Cost

Claude's estimate, not measured: per use, per month.

Row of the budget: <`COST-n` of `docs/operations/budget.md` that this changes, or a new row there as `Proposed`, with DEV or RUN, and fixed or variable; or "none: costs nothing">.

## 12. Choices beyond the decisions, to confirm
