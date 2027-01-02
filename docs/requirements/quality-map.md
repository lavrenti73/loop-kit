# {{APP}}: map of qualities

How good the app has to be, answered once for the whole app. Rules: [rules.md](../rules.md) s. 1 and 8. Example: [templates/quality-map-example.md](../templates/quality-map-example.md).

A forgotten quality and a rejected one look the same later: there is no requirement. This map makes the difference visible. It has one line for each of the 40 parts of the product quality model ISO/IEC 25010:2023, and four lines for what that model leaves out.

## 1. How to answer a line

| Answer | Use it when | Covered by, or why not | Look again when, or settle before |
|---|---|---|---|
| Needed | The app must have it, and something says how much | Only the IDs that cover it: a requirement (`F012-R3`), an NF or threat row, a rule of the standards (`STD-A16`, `APP-1`) | Empty, or an event |
| Not needed | The app can do without | The reason, in a sentence | The event that asks the question again: "a second office joins" |
| Open | Nobody has decided | What is undecided, and who decides it | `Build` or `Live` |
| Not asked yet | Nobody has looked | Empty | Empty |

- **A line names, it does not copy.** The measure and the test stay in the row that it names. "The app is reliable" covers nothing.
- **No row fits yet?** Write one in [nfr.md](nfr.md), with a measure that a check could show false. Until then the line is "Open".
- **A rule covers how we build, not how much the app needs.** It fits parts such as modularity. The page shows such a line as "by a rule", never as tested.
- **A row about the loop's own tools covers nothing here.** The map is about the app. Section 5 names such rows as help.
- **One row may stand on several lines.** The parts overlap. The map is there to find gaps, not to sort.
- **An open line has a point.** `Build` is the first feature at M3, `Live` the first at M4. After it, the line needs a risk that somebody accepted: the line names it (`RSK-901`), and the risk register has a row under "Uncertainties that passed a gate" with the line's ID under "Passed". There "Settle before" is `Build`, `Live` or a date that lies ahead. Each line needs a risk of its own. Once a feature is at M4, only {{OWNER}} can accept it.
- **The nine qualities per feature** stay in the decision record (gate B, [phase-gates.md](../verification/phase-gates.md) s. 4). A line there may name a line of this map.
- **Numbers.** QM-1 to QM-499 belong to the kit. The project's own lines start at QM-500, below the table of their quality or in a topic of their own.

## 2. Who answers, and when

1. **Before the first specification,** after NL1 of [norms.md](norms.md), an Architecture thread drafts all lines. Its sources: the owner's words, the list of harms, the norms that apply, the threat model, and section 5.
2. **{{OWNER}} is asked only what is {{OWNER}}'s to choose:** how fast, how often there, how much data may be lost, what it may cost. At most ten questions, one at a time. The other lines {{OWNER}} reads on the page and may correct.
3. **A question that waits for {{OWNER}}** leaves its line "Open", with "asked on <date>" and the point `Live`. That stops no feature before M4.
4. **The design review** of the first specification reads the whole map: is each reason true, and does each row cover its line? Later ones read the lines that their feature touches.
5. **Each quarter,** with the norms (NL6), the keeper reads the events under "Look again when" and the open lines. A new kind of user, partner, place or danger asks the lines concerned again at once.
6. **After each change** the thread writes the date below.

Last answered: never

## 3. The map

The names are those of the standard. The questions are plain words of our own, not its text.

### Functional suitability

Does it do the right thing?

| ID | Quality | Question | Answer | Covered by, or why not | Look again when, or settle before |
|---|---|---|---|---|---|
| QM-1 | Functional completeness | Can people do everything they came for? | Not asked yet | | |
| QM-2 | Functional correctness | Is the result right? | Not asked yet | | |
| QM-3 | Functional appropriateness | Does each function help with the task, without detours? | Not asked yet | | |

### Performance efficiency

Is it fast enough, and does it use no more than it should?

| ID | Quality | Question | Answer | Covered by, or why not | Look again when, or settle before |
|---|---|---|---|---|---|
| QM-4 | Time behaviour | Does it answer fast enough? | Not asked yet | | |
| QM-5 | Resource utilization | Does it use only as much computing, storage and power as it should? | Not asked yet | | |
| QM-6 | Capacity | How much can it hold at once? | Not asked yet | | |

### Compatibility

Does it get along with other software?

| ID | Quality | Question | Answer | Covered by, or why not | Look again when, or settle before |
|---|---|---|---|---|---|
| QM-7 | Co-existence | Does it live beside other software without harming it? | Not asked yet | | |
| QM-8 | Interoperability | Can it exchange data with others, and does each side understand it? | Not asked yet | | |

### Interaction capability

Can people use it?

| ID | Quality | Question | Answer | Covered by, or why not | Look again when, or settle before |
|---|---|---|---|---|---|
| QM-9 | Appropriateness recognizability | Can a person see whether this is meant for them? | Not asked yet | | |
| QM-10 | Learnability | How fast does a new person learn it? | Not asked yet | | |
| QM-11 | Operability | Is it easy to use and to control? | Not asked yet | | |
| QM-12 | User error protection | Does it keep people from mistakes, and let them undo one? | Not asked yet | | |
| QM-13 | User engagement | Is it inviting, so that people like to use it? | Not asked yet | | |
| QM-14 | Inclusivity | Can people of every age, language and background use it? | Not asked yet | | |
| QM-15 | User assistance | Can people who see, hear, move or think differently use it? | Not asked yet | | |
| QM-16 | Self-descriptiveness | Does it explain itself, without a manual? | Not asked yet | | |

### Reliability

Can people count on it?

| ID | Quality | Question | Answer | Covered by, or why not | Look again when, or settle before |
|---|---|---|---|---|---|
| QM-17 | Faultlessness | Does it work without faults in normal use? | Not asked yet | | |
| QM-18 | Availability | Is it there when people need it? | Not asked yet | | |
| QM-19 | Fault tolerance | Does it go on when a part fails? | Not asked yet | | |
| QM-20 | Recoverability | How fast is it back, and with how much of the data? | Not asked yet | | |

### Security

Is it safe from people who may not?

| ID | Quality | Question | Answer | Covered by, or why not | Look again when, or settle before |
|---|---|---|---|---|---|
| QM-21 | Confidentiality | Do only the right people see the data? | Not asked yet | | |
| QM-22 | Integrity | Can nobody change data who may not? | Not asked yet | | |
| QM-23 | Non-repudiation | Can we prove later that something happened? | Not asked yet | | |
| QM-24 | Accountability | Can each action be traced to the person who did it? | Not asked yet | | |
| QM-25 | Authenticity | Is a person or a message really who it says? | Not asked yet | | |
| QM-26 | Resistance | Does it hold when somebody attacks it? | Not asked yet | | |

### Maintainability

Can we keep it in good order?

| ID | Quality | Question | Answer | Covered by, or why not | Look again when, or settle before |
|---|---|---|---|---|---|
| QM-27 | Modularity | Can one part change without the others? | Not asked yet | | |
| QM-28 | Reusability | Can a part be used again elsewhere? | Not asked yet | | |
| QM-29 | Analysability | Can we find out quickly what went wrong, and where? | Not asked yet | | |
| QM-30 | Modifiability | Can it be changed without breaking something? | Not asked yet | | |
| QM-31 | Testability | Can we find out whether it works? | Not asked yet | | |

### Flexibility

Does it fit when the surroundings change?

| ID | Quality | Question | Answer | Covered by, or why not | Look again when, or settle before |
|---|---|---|---|---|---|
| QM-32 | Adaptability | Does it work in different surroundings? | Not asked yet | | |
| QM-33 | Scalability | Can it grow, and shrink again? | Not asked yet | | |
| QM-34 | Installability | Can it be set up, and taken away again, without trouble? | Not asked yet | | |
| QM-35 | Replaceability | Can it take the place of another product, with the data? | Not asked yet | | |

### Safety

Can it hurt a person, a thing or nature?

| ID | Quality | Question | Answer | Covered by, or why not | Look again when, or settle before |
|---|---|---|---|---|---|
| QM-36 | Operational constraint | Does it stay within safe limits when danger appears? | Not asked yet | | |
| QM-37 | Risk identification | Does the running app notice that a situation becomes dangerous? | Not asked yet | | |
| QM-38 | Fail safe | Does it go to a safe state when it fails? | Not asked yet | | |
| QM-39 | Hazard warning | Does it warn people in time, so that they can act? | Not asked yet | | |
| QM-40 | Safe integration | Does it stay safe when joined to something else? | Not asked yet | | |

### Beyond the model

Four things that the model does not ask.

| ID | Quality | Question | Answer | Covered by, or why not | Look again when, or settle before |
|---|---|---|---|---|---|
| QM-41 | Cost | What may it cost to run, and what stops the spending? | Not asked yet | | |
| QM-42 | Privacy | May we hold this personal data, for how long, and can a person have it deleted? | Not asked yet | | |
| QM-43 | Licences and terms | May we use each package, font, picture and service, and on which conditions? | Not asked yet | | |
| QM-44 | Honesty of an AI | Do people know what a machine wrote, and what checks its answers? | Not asked yet | | |

## 4. The page for a person

`npm run quality` writes the map as one web page, `dist/quality.html`, with the text and the measure of each row it names. At its top stand the laws and norms that apply: they are requirements, not a quality ([norms.md](norms.md) s. 3). It shows no score: a full map is no proof of a good app. It is one of {{OWNER}}'s pages: `npm run pages` writes it with the others, and the daily count publishes them under one link ([docs/README.md](../README.md)). An open line counts there as a point to decide.

`npm run quality -- --notes` lists the open lines with their dates, and the lines without a test.

## 5. Where to look first

What the kit already holds for a part. A question (TQ) asks and covers nothing; a rule or a row can cover a line. A part that is not in this table has nothing in the kit.

| Part | Rows and rules | Questions |
|---|---|---|
| Functional completeness | | TQ-51 |
| Functional correctness | | TQ-1, TQ-2, TQ-3, TQ-4 |
| Time behaviour, capacity | | TQ-31, TQ-32, TQ-33 |
| Resource utilization, cost | NF-COST1 | TQ-9 |
| Interoperability | STD-A5, STD-A18 | TQ-27, TQ-48 |
| Learnability | | TQ-44 |
| Operability | STD-S3, STD-S4, STD-S75 | TQ-46 |
| User error protection | STD-S28, STD-S37, STD-S39, STD-S45 | |
| User engagement | STD-S1, STD-S2, STD-S5 | |
| Inclusivity | | TQ-45 |
| User assistance | STD-S73, STD-S75, STD-S76, STD-S78 | TQ-45 |
| Self-descriptiveness | STD-S16, STD-S17, STD-S35, STD-S41, STD-S48, STD-S50, STD-S51 | |
| Faultlessness | | TQ-55 |
| Fault tolerance, fail safe | STD-A16, STD-A17, STD-A18, STD-A19 | TQ-34 |
| Recoverability | | TQ-35, TQ-36 |
| Confidentiality | NF-SEC1, NF-SEC2, STD-A10 | TQ-19, TQ-20, TQ-22 |
| Integrity | NF-SEC4, NF-DATA1, STD-A9, STD-A11 | TQ-38 |
| Non-repudiation | NF-DATA1, STD-A14 | |
| Accountability | NF-SEC8 | TQ-21 |
| Authenticity | NF-SEC1 | TQ-26, TQ-27 |
| Resistance | | TQ-29, TQ-30 |
| Modularity | STD-A1, STD-A3, STD-A4 | |
| Reusability | STD-C10 | |
| Analysability | STD-A20 | |
| Modifiability | NF-OPS9, STD-A8, STD-A15 | |
| Testability | STD-A3 | TQ-49 |
| Adaptability | | TQ-46 |
| Scalability | | TQ-32 |
| Operational constraint | STD-A15 | |
| Hazard warning | STD-S58 | TQ-39, TQ-42 |
| Privacy | | TQ-16, TQ-23, TQ-24, TQ-47 |
| Honesty of an AI | NF-SAFE1 | TQ-14, TQ-15 |

**Rows that help and do not cover.** They hold the loop's own work to account: NF-OPS1 (completeness), NF-OPS5 and NF-OPS18 (faultlessness), NF-OPS20 (resistance), NF-OPS30 (analysability), NF-OPS3 (testability), NF-OPS11, NF-OPS12 and NF-OPS19 (installability). STD-A2 says when a part may split off, not how far the app grows. STD-A23 is about replacing a library, not the app.

"Risk identification" is not our risk register. It asks whether the running app itself notices that a situation becomes dangerous.

## 6. What the program checks, and what it cannot

`npm run check` and `npm run trace` fail (NF-OPS41, `checks/quality-map.mjs`) when:

- one of the 44 lines is missing, renamed, or stands under another quality;
- a needed line names nothing, says more than IDs, or names something that does not exist, has no measure, or is a threat row that is open;
- a line that is not needed gives no reason or no event;
- an open line has no point, or is past it without an accepted risk of its own;
- the date of that risk has passed, or a feature is at M4 and somebody other than {{OWNER}} accepted it;
- a line is "Not asked yet" when the first feature is at M3;
- all of safety is "Not needed", and the list of harms names a harm to a person (MN-S);
- a line is "Not needed", and a norm that applies names it under "Qualities" ([norms.md](norms.md) s. 3);
- a decision record names a line that does not exist.

Features that passed before the phase gates existed ([phase-gates.md](../verification/phase-gates.md) s. 7) do not count for the points. A date that has passed stops the next push of documents: the risk is settled, or accepted again with a new date. It stops no deploy (P6).

What stays with a reader: whether a reason is true, whether a measure is the right one, and whether a named row really covers the line.

## 7. Sources

- ISO/IEC 25010:2023, product quality model: the names of the characteristics and their parts, read in public lists. The definitions stand in the text that is sold. Nobody compared the questions of section 3 with it yet.
- ISO/IEC 25019:2023 is the separate model of quality in use. The Loop asks for it in "Aim" (gate A) and in {{OWNER}}'s checks.
- The measures of ISO/IEC 25023:2016 fit the older model. Its successor, ISO/IEC 25000-23, had reached the stage "registered for formal approval" (50.00) on 2026-12-17. Compare our measures when it is published.
- Svensson and others, "Prioritization of quality requirements: state of practice in eleven companies", RE 2011 (abstract read): quality requirements come after functions by default, unless somebody gives them time.

The app follows the model; it is not certified against it.
