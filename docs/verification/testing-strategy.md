# {{APP}}: testing strategy

Which method answers which question, what it cannot tell, and who holds it. Rules: [rules.md](../rules.md) s. 9. Traces: [vv-method.md](vv-method.md). The state of the proof, question by question: [test-questions.md](test-questions.md). How to run the heavy tests: [test-recipes.md](test-recipes.md).

The whole is what engineers call **verification and validation (V&V)**. The official name of each kind of test stands in brackets after the plain one. Where the names come from: section 7.

{{OWNER}} reads both files as one web page: `npm run questions` ([test-questions.md](test-questions.md) s. 4).

## 1. The role of each method

Each method answers one question. None can do the work of another. A passing test says nothing about a harm that nobody named. A fast answer can still be wrong.

The path runs from what we want, to what can go wrong, to what stops it, to whether that works, to who outside agrees.

| Step | Method | The question it answers | When | What it cannot tell | Held by | Detail |
|---|---|---|---|---|---|---|
| What we want | Requirements | What must the app do, and how well? | Before a design | Whether we asked for the right thing | Script: G1, G2, G8 | [vv-method.md](vv-method.md) s. 4 |
| What we want | Phase gates | Is this text good enough to build the next phase on? | Before M2, the requirement table, the drawings, the code and the next joint | Whether a filled cell is true | Script: the gate rows. Rule: a reader who did not write it | [phase-gates.md](phase-gates.md) |
| What we want | Questions of each role | Can our data answer what each person wants to know? | With each design, and when a slice first writes the rows | Whether the right people were asked | Script: a "Yes" for today has a test. Rule: design review | [role-questions.md](../requirements/role-questions.md) |
| What we want | Map of qualities | Which qualities does the app need, which not, and what shows each? | Before the first specification, then quarterly | Whether a reason is true, or a measure the right one | Script: every line is answered in time. Rule: Architecture drafts, {{OWNER}} chooses | [quality-map.md](../requirements/quality-map.md) |
| What can go wrong | List of harms | Which harm must never happen, and what proves that? | With each feature, and after each outside review of the proofs | A harm that nobody thought of | Rule: Ideation, Build, Review | [must-never-happen.md](must-never-happen.md) |
| What can go wrong | Failure walk (design failure mode and effects analysis, design FMEA) | How can each step of the design fail, what happens then, and would we notice? | After the drawings, before the design review | A failure that no drawing shows, and two failures at once | Script: each step was asked. Rule: the design reviewer walks one step alone | [failure-walk.md](../risk/failure-walk.md) |
| What can go wrong | Risk register (failure mode and effects analysis, FMEA) | How bad is it, how often, and would we notice? | With each design | Whether the rating is true, until section 3 has tested it | Rule: any thread adds or rates | [risk-management.md](../risk/risk-management.md) |
| What can go wrong | Threat model (threat modelling) | What would somebody do who wants to harm us? | With each new way in | An attack that nobody knows yet | Rule: Review | [threat-model.md](../risk/threat-model.md) |
| What stops it | Protections | What stands in the way of the harm? | Designed with the feature | Whether it works. A test must show that | Rule: Architecture names it, design review checks it | [vv-method.md](vv-method.md) s. 13 |
| Does it work | Automatic tests (component and regression testing) | Does the app do what we wrote down? | Each pull request, each night | Whether what we wrote down is right | Script: `npm run check`, G4 | [rules.md](../rules.md) s. 9 |
| Does it work | Joining one part at a time (component integration testing, system integration testing) | Does each part work with its real neighbour, also when the neighbour fails? | With each joint, before the next one is added | A fault that needs three parts at once | Script: each joint has its tests, in order. Rule: Review breaks one joint | [integration.md](integration.md) |
| Does it work | Breaking on purpose (mutation testing) | Would our tests notice a fault? | Each new protection, each fix | Faults of a kind that nobody tried | Rule: Build does it, Review repeats a part. Tool: `npm run mutate` | [vv-method.md](vv-method.md) s. 13 |
| Does it work | Static rules and scans (static analysis, vulnerability scanning) | Is there a known bad pattern, a vulnerable package or a secret? | Each pull request, each day | Faults in the logic | Script: "PR security", "Daily watch" | [code-checks.md](code-checks.md) |
| Does it work | Copy before live (system testing, smoke testing) | Does the change work on the real platform? | Each pull request | How real customers and partners behave | Rule: Review, activity A17 | [code-checks.md](code-checks.md) |
| Does it work | Look at the screens | Does a person see the right thing, at each width? | Each pull request that changes a page | Whether a new user understands it | Rule: Design | [rules.md](../rules.md) s. 8 |
| Does it work | Review by another model (static testing: technical review) | What did the builder overlook? | Each pull request, after each deployment | A mistake that both models share | Rule: Review | [code-checks.md](code-checks.md) |
| Does it work | Speed and load test (performance testing, load testing) | Is it fast enough in the busiest hour we expect? | Before the first live release with real users, and before a busy time | What happens beyond that hour | Owner's word: the kit has the recipe, the project runs it | [test-recipes.md](test-recipes.md) s. 3 |
| Does it work | Stress test (stress testing) | Where does it break, and does it break safely? | After each load test that passed | What an attack from thousands of machines does | Owner's word: the kit has the recipe, the project runs it | [test-recipes.md](test-recipes.md) s. 4 |
| Does it work | Attack test (penetration testing, "pentest") | Can somebody break in? | Before the first live release with real users, then yearly, and after a new way to sign in | That no hole is left | Owner's word: the kit has the recipe, a person from outside runs it | [test-recipes.md](test-recipes.md) s. 5 |
| Does it work | Forced fault (fault injection testing) | When a part breaks, does the app fail safely? | Before the first live release with real users, then yearly | A fault that nobody forced | Owner's word: the kit has the recipe, the project runs it | [test-recipes.md](test-recipes.md) s. 6 |
| Does it work | Restore rehearsal (backup and restore testing) | Do we get the data back, and how fast? | Before the first live release with real users, then yearly | Whether the next restore goes as well | Owner's word: `npm run rehearsal` leads through it on a copy, the project runs it | [incidents.md](../operations/incidents.md) s. 4 and 10 |
| Does it work | Watching the live app | Does it still work today, and does a person hear of a fault? | Each day, each week | Faults that nobody defined as a fault | Rule: weekly run. Script: nightly check | [run-process.md](../operations/run-process.md) |
| Who outside agrees | Review by another maker's model | What did all of us overlook? Seven types, one question each | On {{OWNER}}'s word; the monthly Method round names what is due | Whether reality agrees. It reads the same documents | Owner's word: {{OWNER}} starts it | [reviews/external/](../reviews/external/README.md) |
| Who outside agrees | {{OWNER}}'s checks (user acceptance testing, UAT) | Does the live app do what was asked for? | After each feature | Whether other people understand it too | Rule: Build opens them, {{OWNER}} closes them | [rules.md](../rules.md) s. 10 |
| Who outside agrees | People from outside (validation; usability testing for the ease of use) | Did we build the right thing, and read the law correctly? | Before the first live release with real users | Whether the next change keeps it so. Tests do that | Owner's word: {{OWNER}} asks them | Section 4 |

**"Held by" is the honest column.** *Script* means that a program does it each time. *Rule* means that a thread must remember it, so it can be forgotten. *Owner's word* means that nothing happens until {{OWNER}} asks. *Not in the kit* means that nothing holds it until the project adds it. When a rule was forgotten, the Method round looks for a script that can hold it ([pdca.md](../improvement/pdca.md) s. 8, step 4).

## 2. Which quality needs which proof

A test in `npm run check` can prove what the app does. It proves how well only in part. The design names the proof of each quality requirement:

| Quality | Proof | Then |
|---|---|---|
| Speed and load | A load test and a stress test on a copy, never on live | The measured time on the live app |
| Security | A protection, and a test that attacks it | A person or firm that did not build it |
| Privacy | A search of logs and messages for planted, invented data | The person responsible for data protection |
| Reliability | Forced faults, and a timed restore | A yearly rehearsal |
| Ease of use, accessibility | An automatic check | People who have never seen the app |
| Easy to change | The [standards](../standards/code.md), a second reader, breaking on purpose | None needed |
| Cost | A limit in the app that refuses, and a meter | The provider's own bill |

A requirement from a law or norm needs one thing more: a person who confirms that we read the text correctly. A green test shows only that the app follows our reading.

## 3. How a finding travels back

Findings must change the lists above them. Otherwise the same estimate stays, whatever the tests say.

1. **A test misses a removed protection.** The harm's row says "Not noticed", and the detection rating of its risk gets worse ([risk-management.md](../risk/risk-management.md) s. 5.3).
2. **A new test closes the gap.** The same two places change back.
3. **The question** that names the harm gets its new answer ([test-questions.md](test-questions.md) s. 2).
4. **A fault that reached live** gets a ticket and a lesson ([pdca.md](../improvement/pdca.md), trigger T2). The lesson names the method above that should have caught it.
5. **A person from outside disagrees.** The requirement changes first, then the test, then the code.

## 4. What the project adds

Six methods in section 1 need a decision of the project. For four of them the kit has a recipe with starting values: [test-recipes.md](test-recipes.md). All six depend on the app, its users and its money. The project decides each one before its first live release with real users. What starts this is an issue of kind `release`, opened at set-up ([SETUP.md](../../SETUP.md) step 9). Such an issue must be closed before that release (rules s. 8). An app that is already live gets a date instead ([update-from-kit.md](../operations/update-from-kit.md) s. 3, step 9). The coordinator puts each row to {{OWNER}} as a card of its own. A Method thread then writes the decision record, and links it in the last column. "Not needed, because ..." is a valid decision.

| Method | Decide | Decision |
|---|---|---|
| Speed and load test | The slowest answer that is acceptable; the busiest hour expected; the most calls of one run | |
| Stress test | How many times the busiest hour must hold; the most calls of one run | |
| Attack test | Who attacks, on which copy, on which days, at what price | |
| Forced fault | Which faults of the recipe the app can have, and the safe state of each | |
| Restore rehearsal | How much data may be lost, how long a restore may take, the date of the first rehearsal | |
| People from outside | Which person confirms the calculation, the law and the ease of use | |

**After each run** of the attack test, the forced fault or the restore rehearsal, the thread that closes it writes the date in the cell "Decision", beside the link: "last run 2026-01-31". The monthly Method round reads it there ([pdca.md](../improvement/pdca.md) s. 8, step 10).

Starting values for a restore, and the rehearsal that tries them with a clock: [incidents.md](../operations/incidents.md) s. 4 and 10.

Load, stress and attack tests and forced faults run on a copy, never on live. A run that costs money needs {{OWNER}}'s word first ([rules.md](../rules.md) s. 3).

## 5. What no test here can show

- That the requirement is the right one. Only a person outside can say so.
- That a simulator behaves like the real service.
- That the list of harms or of questions is complete.
- That two models of one maker do not share a mistake. Their independence is partial (RSK-11).

## 6. Who keeps this page

A Build, Review or Method thread that adds, changes or drops a check changes its row in the same docs update. The monthly Method round reads the page against the workflows and the scheduled tasks, and corrects it ([pdca.md](../improvement/pdca.md) s. 8, step 10). The rows of section 1 are also on {{OWNER}}'s web page, so the names of the columns stay as they are.

## 7. The official names

The plain names are for {{OWNER}}, the names in brackets for engineers. Each official name was looked up on 2026-12-30.

| Official name | Where it stands |
|---|---|
| Load testing, stress testing, performance testing, regression testing, static testing | ISO/IEC/IEEE 29119-1:2022, terms 3.43, 3.79, 3.58, 3.64 and 3.78 |
| Component, integration and system testing; technical review; static analysis; user acceptance testing; usability testing | ISTQB, Foundation Level syllabus 4.0, chapters 2 and 3 |
| Fault injection testing; backup and restore testing | ISTQB, Advanced Level Technical Test Analyst syllabus 4.0, s. 4.4.4 and 4.4.5 |
| Penetration testing | NIST SP 800-115, in the NIST glossary |
| Vulnerability scanning | ISTQB, [Security Test Analyst syllabus 1.0](https://istqb.org/wp-content/uploads/2026/11/ISTQB_CT_STA_Syllabus_v1.0.pdf), s. 4.1.1, from the ISTQB glossary |
| Smoke testing | ISTQB, [glossary 2.4](https://astqb.org/assets/documents/ISTQB_glossary_of_testing_terms_2.4.pdf), an older edition: "smoke test", a part of the test cases that covers the main functionality. The k6 documentation uses the word for something else, a short run under little load |
| Mutation testing | Research, not a standard we found: "mutation analysis" (DeMillo, Lipton and Sayward, 1978) |
| Failure mode and effects analysis | [risk-management.md](../risk/risk-management.md) |
| Threat modelling, by STRIDE | [threat-model.md](../risk/threat-model.md) |

- **Without a bracket:** requirements, phase gates, questions of each role, list of harms, protections, look at the screens, watching the live app, review by another maker's model. They are no kind of test, or they are this loop's own.
- **The current glossary of ISTQB** could not be opened from a thread. Its terms were read in the syllabi, and "smoke test" in the older edition. The ISO text was read in the publisher's preview, not in the bought standard.
- **A name in brackets is no claim of conformity.** The app is not certified against any of these texts.
