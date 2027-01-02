# {{APP}}: risk management

This file is the method in full; `docs/rules.md` section 17 holds the short form. The register itself is [risk-register.md](risk-register.md).

## 1. Result in short

- **What it does.** One process that finds, rates, treats and reviews every kind of risk to {{APP}}: product, security and privacy, cost, AI model, platform, process and project.
- **What it copies.** The process of ISO 31000:2018, the risk clause of ISO 9001, and the policy, scales and acceptance rules of ECSS-M-ST-80C. The ratings come from FMEA (AIAG-VDA 2019): severity, occurrence, detection and Action Priority. Section 2 lists each source.
- **What it does not do.** It replaces no gate, test or review. A risk row never blocks a deploy, except a Critical one (section 5.4). A risk that a gate can close becomes a gate; its row closes.
- **Default choices**, to confirm by {{OWNER}} in the first week: full FMEA rating (S, O, D) with the AIAG-VDA Action Priority; {{OWNER}} accepts High and Medium, threads accept Low, nobody accepts Critical.

## 2. Terms and sources

The method uses established terms. It invents none.

| Term | Meaning here | Source |
|---|---|---|
| Risk | The effect of uncertainty on objectives. Written as cause, event and effect: "Because of X, Y may happen, which leads to Z". | ISO 31000:2018, 3.1; ISO Guide 73:2009 |
| Risk management process | Communicate; set scope, context and criteria; assess (identify, analyse, evaluate); treat; monitor and review; record and report. | ISO 31000:2018, clause 6 (6.2 to 6.7) |
| Actions to address risks and opportunities | A quality system plans actions in proportion to the risk, folds them into its processes and checks they work. | ISO 9001:2015, 6.1 (risk-based thinking, 0.3.3) |
| Risk management policy | Fixed in advance: the scales, how they combine into a priority, and who may accept a risk at each priority. | ECSS-M-ST-80C (31 Jul 2008), 5.2.1, task 1 |
| Risk index | ECSS combines likelihood and severity into one index; its five levels and colours are examples, and a project sets its own. Here the AIAG-VDA Action Priority takes this role. | ECSS-M-ST-80C, 3.2 and 5.2.1.2 |
| Residual risk | The risk left after treatment. It is accepted formally, by the level the policy names. | ECSS-M-ST-80C, 5.2.4 (task 9); ISO 31000:2018, 6.5.2 |
| Severity, occurrence, detection | Three ratings of 1 to 10: how bad the effect is, how often the cause occurs, how surely it is noticed before harm. | AIAG and VDA, *FMEA Handbook* (2019); IEC 60812:2018 |
| Action Priority instead of RPN | AIAG-VDA 2019 dropped the product S x O x D. Products of ranks hide a severe failure behind a low score. | AIAG-VDA *FMEA Handbook* (2019) |
| Treatment options | Avoid, reduce occurrence, improve detection, reduce severity, share, or accept with a reason. | ISO 31000:2018, 6.5.2 |
| Information security risk | Kept in the threat model by boundary and STRIDE; the register holds its residual risks. | ISO/IEC 27005:2022 |
| AI risk | Risks from the model itself: refusals, drift, wrong output, provider changes. | NIST AI RMF 1.0 (2023) and NIST AI 600-1 (Generative AI profile, 2024); ISO/IEC 23894:2023 |

Edition notes: check the editions in force when the project starts. ISO 9001:2026 was published in September 2026; ISO 31000:2018 and ECSS-M-ST-80C (2008) were current in December 2026.

## 3. What is a risk here, and what is not

Six records look alike. Each has one job.

| Record | Holds | Time | Where |
|---|---|---|---|
| Finding | A defect that exists now and can be reproduced | Present | GitHub issue, label `finding` |
| Lesson | A cause in the way of working, after it failed once | Past | `docs/improvement/lessons/` |
| Threat row | One security threat, its control and what verifies it | Present control | `docs/risk/threat-model.md` |
| Norm gap | A clause of a law or standard with no cover yet | Present gap | `docs/requirements/norms/<ID>.md` |
| Feature or opportunity | Something to add or gain | Future gain | `docs/requirements/feature-register.md` (F number) |
| **Risk** | **An uncertain future event that would harm an objective** | **Future loss** | **`docs/risk/risk-register.md`** |

Rules between them:

- **A risk that happens becomes a finding.** The row stays; its occurrence is rated again, and the review asks why its detection missed it.
- **A lesson's failure mode can also be a risk elsewhere.** The Method round that adopts a lesson asks: "Can this cause hit another area?" If yes, it adds a risk row.
- **Threat rows stay in the threat model.** The register holds a row for a threat whose state is "Accepted" or "Open", with a pointer to the row.
- **A small failure of a design stays in its specification.** The failure walk rates it there. It has no row in the register while its priority is L and its severity is 7 or less. When it happens live, it gets one ([failure-walk.md](failure-walk.md) s. 5 and 9).
- **A norm gap {{OWNER}} will not close becomes a risk row** (rules s. 15, NL6).
- **Opportunities are features.** They get an F number from Ideation, so the register holds only risks.

## 4. Objectives the risks are measured against

A risk is "the effect of uncertainty on objectives", so the objectives come first. Adapt O1 and O2 to the app in the first week.

| Code | Objective | Where it is set |
|---|---|---|
| O1 Correct | The app's outputs are right | Specs; principles in `nfr.md` |
| O2 Safe data | Stored data is kept, unchanged, and seen only by those allowed | Threat model; rules s. 2 |
| O3 Bounded cost | No spend beyond what {{OWNER}} approved; every paid call recorded | NF-COST1; spending caps |
| O4 Lawful | The app meets the norms {{OWNER}} chose | `docs/requirements/norms.md` |
| O5 Available | The app works when its users open it | Weekly run, part R |
| O6 Low effort for {{OWNER}} | Work waits for {{OWNER}} only at the gates | Rules s. 3 |
| O7 Sound method | Each change is reviewed, traced and verified | Rules s. 7, 8, 13 |

## 5. Risk criteria: the policy

Full FMEA rating: severity, occurrence and detection, each on 1 to 10, with the AIAG-VDA Action Priority table. The words of each scale are adapted to a small web app. Adjust the cost bands of 5.1 to the app's budget (`docs/operations/budget.md` s. 2) in the first week.

### 5.1 Severity (S): the worst effect on any objective counts

| S | O1 Correct, O2 Safe data | O3 Cost | O5, O6, O7 |
|---|---|---|---|
| 10 | Data lost beyond restore; a legal duty breached towards another person; personal data of another person shown to someone who must not see it; another person's money lost | | |
| 9 | {{OWNER}}'s data seen by someone else; a secret leaked | Over $1,000 | |
| 8 | A wrong output leaves the app (a public page, an export, a feed); a norm breached | $200 to $1,000 | |
| 7 | Data lost but restorable (D1 Time Travel, 30 days) | | App down over 3 days |
| 6 | A wrong output shown unmarked to {{OWNER}} | $50 to $200 | App down 1 to 3 days; a week of rework |
| 5 | A wrong or missing output, visibly marked | | One feature down until a setting or fix; a gate or review step skipped |
| 4 | | $5 to $50 | One feature slow or late; a step redone |
| 3 | | | An annoyance with a workaround |
| 2 | | Under $5 | A test or document gap |
| 1 | No effect | | |

### 5.2 Occurrence (O): how often, with today's prevention controls

| O | Meaning |
|---|---|
| 10 | Every week, or by design |
| 9 | About monthly |
| 8 | Several times a year |
| 7 | Expected once a year (over 60 %) |
| 6 | Possible this year (25 to 60 %) |
| 5 | 10 to 25 % a year |
| 4 | 5 to 10 % a year |
| 3 | 1 to 5 % a year |
| 2 | Under 1 % a year, with a prevention control proven in use |
| 1 | Prevented by design while the control holds |

### 5.3 Detection (D): how surely and how fast we notice, before harm

| D | Meaning |
|---|---|
| 1 | Known by design, or a gate makes the event impossible to reach live |
| 2 | A gate or test in `npm run check`, or prelive A17, catches it before the merge |
| 3 | An automatic alarm within a day: the daily or nightly workflow, an event row read by the page |
| 4 | The weekly run catches it, within 7 days |
| 5 | A scheduled manual check catches it: a monthly `check` issue, a monthly audit |
| 6 | Seen only when a person or thread happens to look |
| 7 | Seen only after harm, by its effects, within weeks |
| 8 | Seen only through an outside party (a provider's alert, a user) |
| 9 | Seen only by chance |
| 10 | Cannot be seen |

**A test counts only when it notices.** D 2 rests on a test that fails when the control is gone. A test gives no detection in two cases: the control was removed on purpose and the test still passed, or the test expects a wrong result. Then D is rated by the next control that would notice. When none is known, D is 6, or stays where it is if it is already higher. The thread that found it rates the row in a docs commit the same day. The thread that adds a working test rates it again. Method: [vv-method.md](../verification/vv-method.md) s. 13.

### 5.4 Action Priority (AP)

AIAG-VDA (2019) replaced the risk priority number S x O x D with this table. It reads severity first, then occurrence, then detection. A product of ranks can rate a severe, poorly detected failure below a mild, frequent one; the table cannot.

The table below reproduces the AIAG-VDA design FMEA table. It matches three published examples (S 9, O 4, D 3 is H; S 9, O 2, D 2 is L; S 8, O 3, D 3 is L). Check it against a copy of the handbook before the first quarterly review.

| S | O | D 7 to 10 | D 5 to 6 | D 2 to 4 | D 1 |
|---|---|---|---|---|---|
| 9 to 10 | 8 to 10 | H | H | H | H |
| 9 to 10 | 6 to 7 | H | H | H | H |
| 9 to 10 | 4 to 5 | H | H | H | M |
| 9 to 10 | 2 to 3 | H | M | L | L |
| 9 to 10 | 1 | L | L | L | L |
| 7 to 8 | 8 to 10 | H | H | H | H |
| 7 to 8 | 6 to 7 | H | H | H | M |
| 7 to 8 | 4 to 5 | H | M | M | M |
| 7 to 8 | 2 to 3 | M | M | L | L |
| 7 to 8 | 1 | L | L | L | L |
| 4 to 6 | 8 to 10 | H | H | M | M |
| 4 to 6 | 6 to 7 | M | M | M | L |
| 4 to 6 | 4 to 5 | M | L | L | L |
| 4 to 6 | 2 to 3 | L | L | L | L |
| 4 to 6 | 1 | L | L | L | L |
| 2 to 3 | 8 to 10 | M | M | L | L |
| 2 to 3 | 1 to 7 | L | L | L | L |
| 1 | any | L | L | L | L |

What each priority asks (AIAG-VDA wording, adapted; C is this method's own addition):

- **C, Critical:** S is 10 and the harm reaches people other than {{OWNER}}. Three harms count: their personal data shown to someone who must not see it, their money lost, data they rely on gone beyond restore. The rating thread writes C whatever O and D are, over the table. Nobody accepts a C, the owner included. The part that carries the risk goes live, or stays live, only with all three:
  1. a stop: a safe state, and a switch that reaches it without a deploy;
  2. an alarm at once, not at the next daily or weekly run;
  3. a runbook that names who does what in the first hour: [incidents.md](../operations/incidents.md), with the three points of its section 7 filled for this part.
  A treatment can end a C by changing what can happen, so that S falls. A low O never does.

  **Who checks the three.** The design review checks that the specification has them. Review checks in A1 that they are built, and gives no clear comment without them. The weekly step R-RSK checks a part that is already live.

  **Not the same as a Critical finding.** A finding is a defect that exists now, with its own scale (code-checks.md). The class C belongs to a risk row.

  An app whose only user is {{OWNER}} has no C from its own data. Before the app takes its first data of another person, every row with S 8 or more is rated again. Of the seed rows these include RSK-3, RSK-4, RSK-5, RSK-8, RSK-14 and RSK-19.
- **H, High:** an action to lower O or improve D, or the accepting authority's written reason why the current controls are enough.
- **M, Medium:** an action should be taken, or the authority accepts with a reason.
- **L, Low:** an action may be taken.
- Lowering S needs a change of design: a feature, a setting, a different provider. Detection actions are cheapest here, because the run and the gates already exist.

### 5.5 Who accepts (ECSS task 9)

| AP | May accept | How | Review at least |
|---|---|---|---|
| C | Nobody | The row stays `Treating`, with its stop, alarm and runbook linked | Every month |
| H | {{OWNER}} | Card, or the quarterly review, with the treatment options | Every month |
| M | {{OWNER}} | Card, or the quarterly review | Every 3 months |
| L | The thread that rated it | Recorded in the row; listed in the next monthly digest | Every 6 months |

A row waiting for acceptance stays `Proposed` and is reviewed weekly while it is older than 14 days. Its treatment actions that need no gate go ahead.

## 6. The process

ISO 31000 clause in brackets. Each step names who does it.

| Step | What | Who | Output |
|---|---|---|---|
| 1 Identify (6.4.2) | Write a row when a thread meets a risk. Sources: specs and design reviews, findings, lessons, threat rows, norm gaps, platform and provider changes, cost reports | Any thread | Row in state `Proposed`, with cause, event, effect and source |
| 2 Analyse (6.4.3) | Rate S, O and D with today's controls; name the prevention and detection controls | The same thread | S, O, D and AP |
| 3 Evaluate (6.4.4) | Read the AP from section 5.4 and the authority from section 5.5. Decide: treat, or ask for acceptance | The same thread; {{OWNER}} for H and M | Next step named |
| 4 Treat (6.5) | Pick the option. A treatment that needs code is a Build slice; one that changes what the app does is Ideation; one that is his step (two-factor sign-in, billing) goes to him with steps | Owner; coordinator routes | Row in `Treating`, with action, owner, due date |
| 5 Accept the residual (ECSS task 9) | Rate S, O and D again after treatment. The authority of section 5.5 accepts | {{OWNER}} or the thread | Row in `Accepted`, with who and when |
| 6 Monitor and review (6.6) | R-RSK each week: due rows and fired triggers. Quarterly: the whole register | Weekly run thread; Method round | Run log line per row; new dates |
| 7 Record and report (6.7) | The register in git; the run log; a page in the quarterly summary | All | Section 8 |

States: `Proposed` (rated, no decision yet), `Treating` (an action is open), `Accepted` (residual accepted), `Closed` (gone, or moved under a working gate or control, with the date and reason).

### Where identification happens in the existing loop

- **Ideation.** The decision record lists the risks the feature adds or changes, beside its threat and norm rows (rules s. 5). It also names the harms the feature can cause ([must-never-happen.md](../verification/must-never-happen.md)).
- **Architecture.** The specification has a section "Risks": each new or changed row, with its treatment. Residual risks of a spec go into the register when the spec is approved.
- **Failure walk.** The specification asks of each step how it can fail, what happens then, and how we would notice. This is the design FMEA: [failure-walk.md](failure-walk.md).
- **Design review.** It checks that the spec's risks are rated, and that each H or M row has a treatment or a request for acceptance, and that each C row has its stop, alarm and runbook (rules s. 8).
- **Review.** A finding that shows a wider exposure than its own fix adds a risk row. A finding that is the event of an existing row raises its O and asks why D missed it (section 3).
- **Weekly run.** A failure that did not repeat, or a platform change, may raise a row's occurrence (R-RSK).
- **Method round.** Process and project risks, and the lesson question of section 3.

## 7. Categories

Each row carries one category, so a review can read one kind at a time.

| Code | Category | Typical sources |
|---|---|---|
| PRD | Product: wrong output, lost or changed data | Specs, audits, findings |
| SEC | Security and privacy | Threat model, norms (NORM-GDPR, NORM-ASVS) |
| CST | Cost | Cost review, usage ledger, run spending check |
| AIM | AI model and provider: refusals, drift, retirement, terms | Audits, events, provider pages |
| PLT | Platform and suppliers: Cloudflare, GitHub, npm | Changelogs, weekly run part R |
| PRC | Process and method: rules, reviews, tests, gates | Lessons, reviews of the method |
| PRJ | Project: people, time, knowledge | Method round, quarterly review |

## 8. Review and reporting

- **Weekly (R-RSK).** Each row whose "Next review" has passed, each row whose trigger fired, and each `Proposed` row older than 14 days. Trigger sources: the week's merged PRs, R1 to R15 results, the Cloudflare changelog, and the Anthropic models and deprecations pages. One line per row in the run log.
- **Intervals by AP.** C and H: 1 month. M: 3 months. L: 6 months. A row may set a shorter one.
- **Quarterly.** The Method round of January, April, July and October reads the whole register. The one-page summary to {{OWNER}} (rules s. 16) gets a risk part: counts by AP and state, rows that changed AP, rows past their treatment date, and Medium or High rows waiting for acceptance.
- **Effectiveness (ISO 9001 6.1.2 b).** A treatment has a check. The weekly run measures it once, after the action is done. A check that fails returns the row to `Treating` and a lesson is written.
- **Communication (ISO 31000 6.2).** A row that moves to C or H goes to {{OWNER}} the same day through the coordinator. Other changes wait for the digest or the quarterly page.

## 9. How a row is kept

Columns of `docs/risk/risk-register.md`: ID, category, risk (cause, event, effect), source, objective, S, O, D, AP, how we would notice, controls in place, treatment (option, action, owner, due), accepted by, review interval, triggers, last review, next review, state. A project may add a column; the page then shows it as a further fact.

- **In plain words.** The table above the register gives each risk a title, its effect, today's protection and the plan in the words of {{OWNER}}. {{OWNER}} reads it as a page: `npm run risks`.
- **What the check reads.** `npm run trace` and `checks/risks.test.mjs` (NF-OPS35) fail when a row breaks the form: an ID given twice, a rating that is no whole number from 1 to 10, a priority that differs from the table of section 5.4, an unknown state, an acceptance without a name, or an accepted C. They do not judge a rating, and no rating stops a change (P6).

- IDs `RSK-<n>` are given once and never reused. Numbers from RSK-901 are invented ones, for examples in the documents only.
- A rating change keeps the old one in git; the row shows the current value only.
- A thread changes "Last review", "Next review", ratings and controls in a docs-only commit to `main`. Only the authority of section 5.5 changes "Accepted by".
- Claude's ratings are labelled "Claude's rating" until the authority accepts them.

## 10. What this method does not cover

- **Business continuity in full** (ISO 22301). The register holds the platform and data-loss risks; a recovery plan with targets is {{OWNER}}'s choice.
- **Quantitative analysis.** No Monte Carlo or expected-loss model. For a small app with a spending cap, ordinal ratings are in proportion (ISO 31000 principle "customized").
- **Safety of persons.** Add a hazard analysis (ISO 26262, ECSS-Q-ST-40) only if the app controls a physical system.
- **Certification.** The loop mimics these standards. It is not audited against them.

## 11. Sources

- ISO 31000:2018, *Risk management: Guidelines*, clauses 3.1, 5, 6. ISO Guide 73:2009.
- ISO 9001:2015, clauses 0.3.3, 6.1, 9.3.
- ECSS-M-ST-80C, *Space project management: Risk management* (31 Jul 2008), clauses 3.2, 5.1, 5.2: https://ecss.nl/standard/ecss-m-st-80c-risk-management/
- AIAG and VDA, *FMEA Handbook* (2019), with its errata of June 2020. IEC 60812:2018.
- ISO/IEC 27005:2022.
- NIST AI 100-1 (2023); NIST AI 600-1 (2024). ISO/IEC 23894:2023.
