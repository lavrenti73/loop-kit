# {{APP}}: phase gates

A gate stands between two phases of a feature. The next phase starts only when the gate is passed. The questions of a gate are the same for every feature, whatever its requirements say. Rules: [rules.md](../rules.md) s. 6 and 8.

## 1. Result in short

- Five gates. **A** leads from the business need to the product needs, **B** to the system requirements, **C** to the architecture. **D** leads from the design to the code, **E** from single parts to joined ones.
- A gate has three outcomes. It is passed, the work goes back to the phase where the fault began, or one point passes as an **accepted uncertainty**.
- An uncertainty passes only with a row in the [risk register](../risk/risk-register.md). The row says what is unknown, what will settle it, and before which point.
- Each passed gate leaves one row. `npm run check` and `npm run trace` compare the row with the documents (section 7).
- `npm run phase-gates` prints where each feature stands and what the program sees against its next gate.

The trace gates ([vv-method.md](vv-method.md) s. 5) ask whether each link exists. The phase gates ask whether the text is good enough to build on.

## 2. Who reads, and who writes the row

| Gate | Read by | Row in | When |
|---|---|---|---|
| A | A thread that did not write the record. {{OWNER}} answers the lines of "Aim" | Decision record, section "Gates" | Before M2 |
| B | The Architecture thread, before it writes a requirement | Specification, section "Gates" | Before the requirement table |
| C | A thread that did not write the specification | Specification, section "Gates" | Before the drawings. For a feature of size small, in the design review (section 8) |
| D | The design reviewer (rules s. 8) | Specification, section "Gates" | Before {{OWNER}}'s approval word, which makes M3 |
| E | The Review thread of the pull request | Specification, section "Gates" | With each pull request that adds a joint; all joints before M4 |

| Column | Holds |
|---|---|
| Gate | The feature and the letter: `F012 A` |
| Passed | The date, `2026-01-31` |
| Read by | The thread, and its model |
| Read | What was read. A: `Aim`. B: the needs, `F012-N1 to N4`. C: the requirements, `F012-R1 to R9`. D: the sequence diagrams, `F012-S1 to S3`, or "no drawing". E: the joints, `F012-J1 to J4`, or "no joint" |
| Sent back | The criteria that found a real fault before the gate was passed, or "none" |
| False alarms | The criteria that raised a point which proved wrong, or "none" |
| Accepted as risk | `B3: RSK-901`, several parted by a semicolon, or "none" |
| Does not apply | `C8: the slice stores nothing`, with the reason, or "none" |

A row is written when the gate is passed, not before. A gate that is not passed has no row. The row of gate A stands in the record that holds the needs of the feature, or that the register links to it.

**Gate E grows.** Its row is written with the first joints that pass. Each later pull request adds its joints under "Read" and sets the new date. The row names tests, so it rides on the pull request that holds them, in its own commit (rules s. 2).

**After a change.** A changed text passes its gate again, and the row gets the new date. The gates below it rest on that text, so they pass again too. A new need or requirement is read and added under "Read". Updating this one table is no rewriting of a decision record (rules s. 6).

**When a gate sends work back.** A: the idea stays M1. B: the needs concerned go back to Ideation; the others may go on in a specification of their own. C: the sentence is changed first, then the drawing. D: the finding goes to the author as a numbered row, and no code starts. E: the next joint waits; when the table was wrong, the specification changes first.

## 3. Gate A: from business to product

The question: is this worth building, and could we notice if it was not?

| ID | Criterion | It passes when | Checked by | As a risk |
|---|---|---|---|---|
| A1 | The aim can turn out wrong | "Aim" says what should change, by when, and what would show that it was not worth it | Program: the lines are filled. Person: {{OWNER}}'s answer | Never |
| A2 | Necessary | "Without it" says what happens if nothing is built, and that is worse than the cost | Person | Yes |
| A3 | Everyone concerned is named | Each role that uses, pays for, runs or suffers from the feature is named ([role-questions.md](../requirements/role-questions.md)) | Reader | Yes |
| A4 | What must never happen is named | The harms are rows of [must-never-happen.md](must-never-happen.md), or "none" with a reason | Reader | Yes |
| A5 | The limits are named | "Cannot" says what the app will never do, and what it can never know | Program: the line is filled. Reader | Yes |
| A6 | Every law and norm is decided | No norm says "To set" under "Applies" ([norms.md](../requirements/norms.md)), and a person confirmed the reading of each law | Program: reports it. Person | Yes |

## 4. Gate B: from product to system

The question: could a stranger tell a good result from a bad one?

| ID | Criterion | It passes when | Checked by | As a risk |
|---|---|---|---|---|
| B1 | Complete | "Qualities" has a need, an NF row or a reason for each of the nine characteristics of ISO/IEC 25010:2023. The unhappy cases have needs too | Program: no empty line, no open mark. Reader | Yes |
| B2 | Falsifiable | Each "Not met if" names something that a person, a check or a measure can see | Program: the cell is filled. Reader | Never |
| B3 | Testable | For each need it is known who tests it, with what, and at what cost | Reader | Yes |
| B4 | One meaning | A model that sees only the row and the [glossary](../standards/project.md) writes one example that meets it and one that does not. Both fit what the author meant | Reader | Never |
| B5 | Concise | One duty per row, in at most 25 words | Reader, with the hints of the program | Yes |
| B6 | No contradiction | No two needs, decisions, norms or harms ask for opposite things | Reader | Never |
| B7 | Each row has a reason | A person's words, a decision, a law, a norm, a harm or a risk stands behind it | Reader | Yes |

## 5. Gate C: from system to architecture

The question: is the problem settled enough to draw a solution?

| ID | Criterion | It passes when | Checked by | As a risk |
|---|---|---|---|---|
| C1 | Nothing lost, nothing added | Each need has a requirement, and each requirement has a source | Program: G1 | Never |
| C2 | Falsifiable | Each "Fails if" names an observation that a check can make | Program: G8. Reader | Never |
| C3 | Each promise has a time | "Eventually", "soon" and the like come with a limit. Without one, no moment shows the promise broken | Program: a few words. Reader | Yes |
| C4 | Testable from outside | The expected result comes from somewhere other than the code ([vv-method.md](vv-method.md) s. 13) | Reader | Yes |
| C5 | The unhappy cases are specified | For each trigger: it never comes, it comes twice, it comes with a wrong value | Reader | Yes |
| C6 | Feasible | Each fact about a platform or a service has a source and a date. An unknown one has a trial | Reader | Yes |
| C7 | What, not how | A requirement names no table, class or product, unless that is itself a decision | Reader | Yes |
| C8 | The data can answer | The line "Questions" of the specification is filled: which questions of the roles are answered, which stay open | Reader | Yes |

The [failure walk](../risk/failure-walk.md) (design FMEA) starts after gate C, because it needs parts that can fail. Before that, the harms of A4 and the unhappy cases of C5 do its work.

## 5a. Gate D: from design to code

The question: do we know how it breaks before we build it?

| ID | Criterion | It passes when | Checked by | As a risk |
|---|---|---|---|---|
| D1 | Modular and layered | Each new part has its duty in one sentence. STD-A1 to STD-A8 hold: few parts, four layers, one owner per rule ([architecture.md](../standards/architecture.md)) | Reader | Yes |
| D2 | Open to change, maintainable | "Likely changes" names the two likeliest changes, and every part that each one would touch | Program: the line is filled. Reader | Yes |
| D3 | Two at once | For each write, the result of two at the same moment is known, in both orders. It stands in Table U of DG-12 | Reader | Yes |
| D4 | Work that outlasts the request | It is known what the person sees at once, which states follow, and by when the work ends. A late, lost or doubled answer has a result, and every state has a way out | Reader | Yes |
| D5 | Repetition | STD-A18 holds. Besides, only one layer repeats a call, with growing pauses (Table K of DG-12) | Reader | Yes |
| D6 | Reduced modes | STD-A16 and STD-A17 hold for each part and service that can fail | Reader | Yes |
| D7 | Failures are known | The [failure walk](../risk/failure-walk.md) asked every step, and the reviewer walked one step alone | Program: each step was asked. Reader | Never |
| D8 | Somebody hears of it | Each failure of priority C, H or M has a signal, a person who gets it, and a time. "It is in the logs" is no answer | Reader | Yes |
| D9 | Each joint is described | The table "Joints" says what passes, in which unit, how much at most, and what "nothing" means ([integration.md](integration.md) s. 2). The riskiest joint comes first | Program: each message has a joint. Reader | Never |
| D10 | Nothing forgotten | Every other point of the design review in [rules.md](../rules.md) s. 8 holds | Program: G2. Reader | Never |

## 5b. Gate E: from one part to joined parts

The question: does it work with its real neighbour, also when the neighbour fails?

| ID | Criterion | It passes when | Checked by | As a risk |
|---|---|---|---|---|
| E1 | The rules run alone | The business rules are tested without a server, a database, a network or a clock | Reader | Yes |
| E2 | Tested with the real neighbour | A running test with the word "joined" runs both real parts, or our part against the stand-in of an outside service | Program: the label. Reader | Never |
| E3 | Tested when it goes wrong | The words none, twice, late, wrong and too many each have a running test, or a reason under "Left out" | Program: the labels. Reader | Never |
| E4 | Its tests notice a break | Build broke each joint on purpose, and a test failed each time. The reader breaks one joint without asking which | Reader | Never |
| E5 | The stand-in is like the real part | The same calls went to the stand-in and to the provider's test system, and the answers agreed | Program: the date. Reader | Yes |
| E6 | Nothing else is touched | No other part writes the same record unnoticed. Whoever may not use the joint is refused, and nothing is stored | Reader | Yes |

The next joint is added only when the one above it holds: [integration.md](integration.md) s. 3 and 6.

## 6. Accepted uncertainty

Not everything can be known at a gate. A point may pass open when somebody accepted it knowingly.

1. **Rate it** as a row of the risk register: cause, event, effect, S, O, D and priority ([risk-management.md](../risk/risk-management.md) s. 5). The usual rule says who accepts it: {{OWNER}} for H and M, the rating thread for L, nobody for C.
2. **Add a row** to "Uncertainties that passed a gate" in the same file: what we do not know, the observation that settles it, and the point before which it must be settled.
3. **Name it** in the row of the gate: `B3: RSK-901`. Numbers from RSK-901 stand only in examples.
4. **Settle it.** The points are `Gate B`, `Gate C`, `Gate D`, `Build` (maturity M3) and `Live` (M4). After gate E no point is left, so an uncertainty of gate E is settled before a date, `2026-03-31`. At that point the answer is in the row, or the work stops. A later point needs a new acceptance by the same authority.

A line of the map of qualities may stay open in the same way ([quality-map.md](../requirements/quality-map.md) s. 1). It belongs to the whole app, so "Passed" names the line, `QM-20`, and no gate row names it. It is settled before `Build`, `Live` or a date that lies ahead. Once a feature is at M4, only {{OWNER}} can accept it.

If the work runs on a default meanwhile, the default is a row of the [provisional register](../decisions/provisional-register.md), and the risk row links to it.

**What nobody can accept.** "As a risk" says "Never" for twelve criteria. In gates A to C they are an aim, a need or a requirement that nothing could show wrong (A1, B2, C2), a sentence with two meanings (B4), a contradiction (B6), and a need that was lost (C1). More time does not settle them; only another sentence does. In gates D and E they are questions that nobody asked (D7, D9, D10), and tests that do not exist or notice nothing (E2, E3, E4). Work settles them, so nobody needs to accept them.

## 7. What the program checks, and what it cannot

`npm run check` and `npm run trace` fail (NF-OPS34, `checks/phase-gates.mjs`) when:

- a feature is at M2 without gate A, has a requirement table without A and B, is at M3 without A to D, or at M4 without all five;
- a row lacks a cell, a date or a reader, has a date to come, stands in the wrong document, or passed before the gate above it;
- a need, a requirement or a sequence diagram is not under "Read" of its gate, or at M4 a joint;
- gate D is passed and the line "Likely changes" is empty;
- a passed gate meets an empty line of "Aim", an empty "Not met if" or an empty quality;
- one of these texts or a requirement holds an open mark ("TBD", "to be decided"). It passes only when it names an uncertainty that passed this gate or one above it and is still open, or a default (`PRV`) not yet settled;
- a requirement says "eventually", "sooner or later" or "in due course", gives no time, and names no uncertainty that passed C3;
- an accepted point has no row in the risk register, was accepted by nobody or by the wrong person, is Critical, or is past its point. For H and M, "Accepted by" starts with {{OWNER}}'s name;
- a criterion marked "Never" was accepted or left out;
- the maturity of a feature cannot be read.

The joints and their tests are compared by `npm run joints` ([integration.md](integration.md) s. 8), the steps of the design by `npm run failure-walk`. Both run inside the same two commands.

The failure stops the push of the documents and the merge. It stops no deploy (P6).

**Reported only.** A norm "To set" stands in the report of `npm run phase-gates` for each feature that did not accept it at A6. It fails nothing: one new candidate norm would otherwise stop every push of documents. The reader of gate A runs the report first.

**Hints only.** The report also lists vague words, doubtful ones such as "still open" or "in the end", rows over 25 words and rows with two sentences. They stop nothing: on the kit's own 42 rows, most of these hits were harmless.

**What stays with a reader.** The program sees that a cell is filled, not that it is true. It cannot see a contradiction, a missing role or a law that was read wrongly. It sees a new need, but not that the words of an old one changed after its gate; the author passes the gate again. Any length of time in a requirement counts as its limit, also one that belongs to something else. A model that reads requirements also misses faults and raises false ones. So its points are candidates, and the author may refute them with evidence.

**Older features.** The next line names the features that were there before these gates, each with the last gate that its maturity stands for: `A` at M2, `D` at M3, `E` at M4, or at M3 when its code already stood. The program asks only for the gates after it. A project that takes the gates over fills the line once, in the update. A later update may bring a further gate. Then a feature that passed the earlier gates by its rows is named here too, with the last gate that its maturity stands for; its rows stay. No other feature is added.

Passed before these gates: F001 E

## 8. Effort by harm

The line "Size" of "Aim" says how much reading a feature gets. In doubt, take the larger size.

| Size | When | Effort |
|---|---|---|
| small | No sensitive area ([must-never-happen.md](must-never-happen.md) s. 2), and it can be undone | The table "Qualities" is left out. The design review reads gates C and D together. Joints inside the app need one test each |
| normal | Everything else | All criteria. A second reader for gate B is useful, not required |
| sensitive | It touches a sensitive area | Gate C is read before the drawings, by a model that did not write the text. B4 is done for every row. A person confirms the reading of each law |

## 9. A criterion must earn its place

The monthly Method round runs `npm run phase-gates -- --counts`. It shows how often each criterion found a real fault, raised a false one, was accepted or did not apply. After ten features, a criterion that found nothing real is dropped or changed, unless it guards against a harm. {{OWNER}} decides in the digest. A dropped criterion keeps its row, with `Dropped <yyyy-mm-dd>` under "As a risk". Older gate rows that name it stay valid, and later ones may not name it.

## 10. Sources

- ISO/IEC/IEEE 29148:2018, requirements engineering: characteristics of a requirement and of a set. A third edition is in ballot; compare the clauses when it is out.
- INCOSE, *Guide to Writing Requirements*, version 4: characteristics C1 to C15.
- ISO/IEC 25010:2023, product quality model: the nine characteristics of B1. Their 40 parts are answered once per app in [quality-map.md](../requirements/quality-map.md).
- Alpern and Schneider, "Defining liveness", *Information Processing Letters* 21 (1985): a promise without a time cannot be shown broken at any moment. It is the ground of C3.
- M. Pezzè and M. Young, *Software Testing and Analysis*, and the other sources of [integration.md](integration.md): gate E.
- NASA, *Systems Engineering Handbook*, appendix C: an open value has an owner and a reason.

The words and the choice of criteria are Claude's adaptation. The app follows these texts; it is not certified against them.
