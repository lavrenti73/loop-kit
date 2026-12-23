# A shorter rules file, with every rule kept

Thread: Method, "Shorten The Loop's rule texts". Status: asked for on 2026-12-23, 11:33 CET, by the kit's owner; the text takes effect with the merge of its pull request.

## The kit owner's words

- 2026-12-23, 11:33 CET, after the coordinator proposed to shorten the rules file next: "maybe we should yes, review the texts' length".

## Facts given before the question

- `docs/rules.md` had about 61 KB. RSK-10 names 50 KB as the size that asks for a review. Every thread reads parts of the file.

## Decisions

1. **The texts are shortened, the rules file first.** No decided rule changes its meaning.

## What was done

- `docs/rules.md` went from 61 KB to about 48 KB (61,195 to 47995 bytes). The next longest text, `docs/team-work.md`, has 21 KB and is left as it is.
- **One home per rule.** Sections 13 to 19 repeated their method files. They now hold what every thread must obey, and link the method for the rest.
- **Section numbers, headings and the steps of the review loop are unchanged**, so every reference such as "rules s. 8, step 5" still points at its rule. The items of "One ticket per finding" have new numbers; no document refers to them by number.
- Details that stood only in `docs/rules.md` moved:

| Detail | Now in |
|---|---|
| Which ticket a finding gets, the four ends, search before filing, equal numbers | `docs/verification/code-checks.md`, "Tickets" |
| What counts for the limit on open faults; a missing or old count | `docs/operations/progress/README.md`, "The limit on open faults" |
| Special cases of a handoff: a thread that ended without one, compaction, the coordinator's own, team mode | `docs/handoffs/README.md`, "Special cases" |
| A run failure that did not repeat is measured again at the next run | `docs/operations/run-process.md` s. 6 |
| Sources of the mutation runs, of counter-analysis and of the review on another model | `docs/verification/code-checks.md`; `docs/requirements/norms.md` s. 4 |

## Choices beyond the decision, to confirm

- **By pull request.** Documents normally go straight to `main` (rules s. 2). This change touches every rule, so it gets a review and the owner's merge word first.
- **Not chosen: splitting `docs/rules.md` into one file per section.** It would save more reading per thread, but it breaks the references in the checks, workflows and documents, and it makes the update of existing projects harder.
