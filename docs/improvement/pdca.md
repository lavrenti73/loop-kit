# {{APP}}: continual improvement (PDCA) and lessons

This file is the method in full; `docs/rules.md` section 16 holds the short form. The lessons themselves are in [lessons/](lessons/README.md).

## 1. What this adds

Each feature is planned, built and checked. This method adds the step that turns what went wrong into a changed rule:

1. **A lesson record** in the repository, one file per lesson, with an index that a test keeps in line with the files.
2. **An explicit PDCA cycle** for the way of working itself. The lessons are the input of its Act step. A Method thread turns them into rule changes, each with a decision record.

## 2. Terms and sources

The method uses established terms. It invents none.

| Term | Meaning here | Source |
|---|---|---|
| PDCA (Plan-Do-Check-Act) | A repeated cycle: plan a change, carry it out, check the result against the plan, act on the difference. | Shewhart (1939), *Statistical Method from the Viewpoint of Quality Control*; Deming (1986), *Out of the Crisis*. Deming later named it PDSA (Study); this file keeps the ISO name. |
| Process approach with PDCA | A management system is a set of processes, each run as a PDCA cycle. | ISO 9001:2015, clause 0.3 (0.3.2 "Plan-Do-Check-Act cycle"). |
| Organizational knowledge | Knowledge the organization needs, kept and made available. Its sources include "lessons learned from failures and successful projects". | ISO 9001:2015, clause 7.1.6, note 2. |
| Correction | Action to remove a detected nonconformity: here, the fix of one finding. | ISO 9000:2015, 3.12.3; ISO 9001:2015, 10.2.1 a). |
| Corrective action | Action to remove the **cause** of a nonconformity and prevent recurrence. It includes finding the cause, checking whether similar ones exist, and reviewing the action's effectiveness. | ISO 9000:2015, 3.12.2; ISO 9001:2015, 10.2.1 b) to f). |
| Continual improvement | Recurring activity to raise performance. | ISO 9000:2015, 3.3.2; ISO 9001:2015, 10.3. |
| Root cause analysis | Asking why the failure happened until the answer names a process, tool or knowledge gap, not a person. | CMMI, practice area Causal Analysis and Resolution (CAR); Ohno's "five whys". |
| Blameless review | A lesson names the mechanism that failed, never a thread or a person as the cause. | Beyer et al. (2016), *Site Reliability Engineering*, chapter 15 "Postmortem Culture". |
| Error-proofing | A step that makes the failure impossible or detected at once, preferred to a step that relies on attention. | Shingo, *poka-yoke*. |
| Knowledge management process | Keeping lessons so later work can find and reuse them. | ISO/IEC/IEEE 12207:2017, 6.2.6. |

Edition note: ISO 9001:2026 keeps the ten-clause structure and PDCA. The clause numbers above are those of the 2015 edition.

## 3. Two loops

The project runs two PDCA loops. They use the same steps at different levels.

- **The product loop** runs once per feature. Its Act step is the **correction**: a finding is fixed on the branch, or a correction slice follows (rules s. 8, steps 3, 4 and 7).
- **The management-system loop** runs over the way of working: the rules, the gates, the tools. Its Act step is the **corrective action**: a lesson leads to a changed rule, gate or test, so the same cause cannot fail again.

Without the second loop, a fixed finding never asks "why did the process let this through?".

## 4. The cycle mapped onto the existing work

| PDCA | What it does here | Threads and steps | Artefacts | ISO 9001:2015 |
|---|---|---|---|---|
| **Plan** | Decide what to build and how it will be checked | Ideation (M0 to M2), Architecture (M3), Design, design review (rules s. 8) | Decision record with needs; specification with requirements, sequence diagrams and checks; {{OWNER}}'s approval word | 6 Planning; 8.1; 8.2; 8.3.2 to 8.3.4 |
| **Do** | Build the slice and run it in prelive | Build (rules s. 7), prelive (rules s. 8) | Pull request and its report; tests; migration on prelive | 8.3.4, 8.5 |
| **Check** | Compare the result with the plan | Review rounds (A1, A2, A16, A17), deployment review (A9), validation record (rules s. 13), {{OWNER}}'s `check` issues, weekly run and daily count (rules s. 14) | `finding` issues; `docs/validation/<F>.md`; `run log` issues; `docs/operations/progress/daily.csv` | 9.1 Monitoring and evaluation; 9.2 Internal audit (the reviews play this part) |
| **Act** | Fix the item, then fix the cause | Product: Build fixes the finding. System: the thread that met the cause writes a lesson; a Method thread decides the corrective action | Fix commit with a test; `docs/improvement/lessons/L<nnn>-<slug>.md`; decision record; changed `docs/rules.md`, gate or test | 10.2 Nonconformity and corrective action; 10.3 Continual improvement; 7.1.6 knowledge |

The norms register, [../requirements/norms.md](../requirements/norms.md) (rules s. 15), is reviewed in the Check step: quarterly and on triggers, and weekly through run step R-NRM.

**Management review** (ISO 9001:2015, clause 9.3) is quarterly. The monthly round of January, April, July and October also sends {{OWNER}} a one-page summary: lessons written and closed, findings by severity, escaped defects, rule changes, cost. {{OWNER}} confirms or redirects.

## 5. When a lesson is written

A lesson is written when one of four triggers happens. Each trigger is a fact a thread can see, not a judgement about importance.

| Trigger | What happened | Examples |
|---|---|---|
| **T1 Finding with a process cause** | A review finding whose root cause is outside the slice's own code: a missing rule, a gap in a gate, a tool or platform fact, a spec that did not ask the question. A plain coding slip with no wider cause is not a lesson. | A spec added an entry point and no step asked who else calls the code |
| **T2 Escaped defect** | A defect found after the merge: in the deployment review, by a failed `check` issue, by the weekly run, or by {{OWNER}} using the app. Every escaped defect gets a lesson. | A background job started before its input was final |
| **T3 Failed or misleading step** | A loop, run or gate step could not run, failed for a reason outside the code, or gave a wrong answer. | D1 refused a long compound SELECT in the weekly run |
| **T4 Recurrence** | The failure mode of an existing lesson happened again. The new lesson names the old one. | A second slice lands a requirement row without its test label |

A trigger that repeats a lesson already written (same failure mode, same cause, the step not yet adopted) adds a line "Seen again" with the date and link to the open lesson. It does not open a new file.

## 6. Who writes it, and when

- **The thread that met the trigger writes the lesson**, the same day, in a docs commit straight to `main` (rules s. 2). The commit holds the lesson file and its index row, nothing else.
- Review threads write lessons for T1 and T2. This is the one document Review writes beyond its own (rules s. 5).
- Build and run threads write lessons for T3 in their own work.
- The coordinator writes no file. When {{OWNER}} reports a defect in chat, it tells the thread that handles the fix to write the lesson.
- For a failure of the live app, the thread looks for it in the failure walk of the feature, and says in the lesson whether it was there ([failure-walk.md](../risk/failure-walk.md) s. 9).
- A thread writes the lesson with status `Open`. It does not change rules. That is the Act step's job.

## 7. What a lesson holds

One file: `docs/improvement/lessons/L<nnn>-<slug>.md`. Numbers are given once and never reused (like F numbers). The format:

```markdown
# L0nn: <one line: the failure mode, in plain words>

- Status: Open
- Found: <date, time>, <where: PR, issue, run log or thread>
- Trigger: T1 | T2 | T3 | T4
- Area: <the part of the work: D1, browser suites, trace gates, specs, ...>
- Effect check: <the measure that shows the avoiding step works>

## Measured fact
What was observed, with the measure and its conditions. A link to the issue, PR or log.

## Failure mode
What goes wrong, and what it costs, when the fact is not known.

## Root cause
Why the process let it happen. Ends at a process, tool or knowledge gap, never a person.

## Step that avoids it
The concrete step, in the strongest form available (section 8).
```

All five fields and four sections are required; `checks/lessons.test.mjs` checks them (section 10).

## 8. Act: from lesson to rule change

A Method thread runs the Act step. ISO 9001 10.2.1 asks for the cause, a search for similar cases, the action, and a review of its effectiveness. The steps follow that order.

1. **When.** One Method round a month acts on all `Open` lessons. It starts after the first weekly run of the month, from that run's R-LSN list. The correction of a defect itself is never delayed: it runs in the product loop (rules s. 8).
2. **Confirm the cause.** The Method thread re-reads the evidence in the current files. A cause that no longer holds is closed as `Withdrawn`.
3. **Look for similar cases.** It searches the other lessons, open findings and gates for the same cause. It also asks whether the cause can hit another area in future; if so, it adds a row to the risk register `docs/risk/risk-register.md` (rules s. 17).
4. **Choose the strongest step that fits**, in this order (error-proofing first):
   1. a gate or test in `npm run check`, or a guard in the build, that fails on the cause;
   2. a rule in `docs/rules.md`, `docs/verification/vv-method.md`, `docs/operations/run-process.md` or `docs/verification/code-checks.md`;
   3. knowledge only: the lesson stays readable and is listed in briefs of the area, with no rule change.
   A gate or test is code: it goes to a Build slice through the normal loop. The Method thread writes the rule that names it.
5. **Decide and record.** The thread writes a decision record (rules s. 6), naming the lessons it acts on. A change that touches a hard limit, {{OWNER}}'s gates (rules s. 2 and 3) or what the app does goes to {{OWNER}} on a card. Every other change is a working rule. The thread proposes it, the coordinator decides, and the record lists it as "Choices beyond the decisions, to confirm". The round ends with a digest to {{OWNER}} of these other changes, with links.
6. **Close the lesson.** Its status becomes `Adopted`, `Knowledge` or `Withdrawn`, with a link to the decision record. The rule change and the status change go in the same docs commit.
7. **Read the month's handoffs** (rules s. 20). Compare each with the first messages of its successor. A question the successor had to ask again, or a choice it reversed without a reason, is a gap in the form (RSK-18). Two gaps of one kind become a lesson. Then read the lines "Merge word" of the month's merged pull requests. Count the merges that the coordinator decided and that were {{OWNER}}'s (RSK-20); each one is a finding.
8. **Check effectiveness.** The lesson's "Effect check" says what shows the step works. The first weekly run after adoption reads it and notes the result in its run log. A recurrence is trigger T4.
9. **Read the list of harms** (`docs/verification/must-never-happen.md`). Count the open rows per area: an empty proof, "Not noticed", "Not tried". The digest gives the counts and proposes one area to work on; {{OWNER}} decides.
10. **Read the testing questions and the strategy** (`docs/verification/test-questions.md`, `testing-strategy.md`). Run `npm run questions -- --notes`. The digest gives the number of questions per answer, and the harms that stand under no question; the thread names each of these harms under a question that fits, or else under a new one. Compare the table of methods with the workflows and scheduled tasks, and correct it. Once real people use the app, read the last date of the attack test, the forced fault and the restore rehearsal (section 4 there). The digest names each one that is older than eleven months or has no date; {{OWNER}} decides the day.
11. **Read the questions of each role** (`docs/requirements/role-questions.md`). Run `npm run role-questions -- --notes`. The digest gives the number of questions per answer, for today and with the approved designs, the open gaps, and the roles that nobody was asked for. It proposes one gap to close and one person to talk to; {{OWNER}} decides.
12. **Read the types of outside review** (`docs/reviews/external/README.md` s. 2). Run `npm run outside-reviews -- --notes`. Compare the row "When" of each type's file with the month's merges and the next live release. The digest names the types that are due and proposes at most one; {{OWNER}} decides.
13. **Read what the phase gates found** (`docs/verification/phase-gates.md` s. 9). Run `npm run phase-gates -- --counts`, and list the open uncertainties with their points. After ten features, the digest proposes which criterion to drop or change; {{OWNER}} decides.
14. **Read the tools and suppliers** (`docs/architecture/ecosystem.md`). Run `npm run ecosystem -- --notes`. Read the news of each supplier with a tool that can change live, and of one other in turn: status, prices, terms, and who owns it. Write a row in section 4 when something matters. The digest names the way out that is most worth trying, and what a trial costs. After {{OWNER}}'s yes, the coordinator starts a thread for the trial, which writes the date under "Tried".
15. **Write down what the last month cost** (`docs/operations/budget.md` s. 4). Billed amounts come from the month's account check (run-process.md, L5 and L6), measured ones from the app's ledger. Run `npm run budget -- --notes`, and read each price again that it calls old. The digest gives plan, limit and payment; a payment above the plan goes to {{OWNER}} as a card.
16. **Read the map of qualities** (`docs/requirements/quality-map.md`). Run `npm run quality -- --notes`. The digest gives the number of lines per answer, the open ones with their points, and the needed ones without a test. It proposes one of these to test next; {{OWNER}} decides.

## 9. Status values

| Status | Meaning | Needs |
|---|---|---|
| `Open` | Written; no corrective action decided yet | Nothing |
| `Adopted` | A rule, gate or test now carries the step | A link to the decision record, or to the document that already holds the step |
| `Knowledge` | Kept for reading; no rule change is worth it | A link to the decision record that says why |
| `Withdrawn` | The cause no longer holds, or the lesson was wrong | A link to the decision record |

A lesson file is not deleted. Its status changes. Git keeps its history.

## 10. The index check (NF-OPS2)

`checks/lessons.test.mjs`, inside `npm run check`, fails when:

- a file in `docs/improvement/lessons/` has no row in the index of `docs/improvement/lessons/README.md`, or a row has no file;
- a file name, its heading ID and its row ID differ, or an ID is given twice;
- the row's title, trigger or status differ from the file's;
- a field or section of section 7 is missing or empty, or a trigger or status is not one of the listed values;
- a status other than `Open` has no link, or its link points to a file that does not exist.

It reads files only, so it needs no network and no secret.

## 11. Inherited lessons

L001 to L011 come with the loop: lessons from its first project that apply to any app on Cloudflare with Claude threads. They are `Adopted`, linked to the record [2026-12-15-inherited-lessons.md](../decisions/2026-12-15-inherited-lessons.md). New lessons start at L012.

## 12. What this method does not cover

- It does not score or rank lessons. The trigger decides that one is written; the Method thread decides the action.
- It does not measure how often a lesson is read. Rules s. 16 asks each brief to name the lessons of its area; no check enforces that.
- Certification: the loop mimics ISO 9001; it is not audited against it.
