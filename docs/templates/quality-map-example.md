# Example: the map of qualities of an invented tool shed

Everything here is invented. 30 households in one street lend each other drills, ladders and a chainsaw. Mira, a volunteer, looks after the shed. No money goes through the app. The example shows how full a line should be; the measures are no recommendations. The method is in [quality-map.md](../requirements/quality-map.md).

## The map

Last answered: 2026-01-10

### Functional suitability

| ID | Quality | Question | Answer | Covered by, or why not | Look again when, or settle before |
|---|---|---|---|---|---|
| QM-1 | Functional completeness | Can people do everything they came for? | Needed | NF-FUN1 | |
| QM-2 | Functional correctness | Is the result right? | Needed | NF-FUN2 | |
| QM-3 | Functional appropriateness | Does each function help with the task, without detours? | Needed | NF-FUN3 | |

### Performance efficiency

| ID | Quality | Question | Answer | Covered by, or why not | Look again when, or settle before |
|---|---|---|---|---|---|
| QM-4 | Time behaviour | Does it answer fast enough? | Needed | NF-PERF1 | |
| QM-5 | Resource utilization | Does it use only as much computing, storage and power as it should? | Needed | NF-PERF2 | |
| QM-6 | Capacity | How much can it hold at once? | Not needed | 30 households. About ten people come in the busiest hour. | A second neighbourhood joins |

### Compatibility

| ID | Quality | Question | Answer | Covered by, or why not | Look again when, or settle before |
|---|---|---|---|---|---|
| QM-7 | Co-existence | Does it live beside other software without harming it? | Not needed | It shares no server, database or mail address with another app. | It moves onto the club's website |
| QM-8 | Interoperability | Can it exchange data with others, and does each side understand it? | Needed | NF-COMP1 | |

### Interaction capability

| ID | Quality | Question | Answer | Covered by, or why not | Look again when, or settle before |
|---|---|---|---|---|---|
| QM-9 | Appropriateness recognizability | Can a person see whether this is meant for them? | Needed | NF-UI1 | |
| QM-10 | Learnability | How fast does a new person learn it? | Open | How long may the first loan of a new member take? Nobody has said. Mira decides it. | Live |
| QM-11 | Operability | Is it easy to use and to control? | Needed | NF-UI2 | |
| QM-12 | User error protection | Does it keep people from mistakes, and let them undo one? | Needed | NF-UI3 | |
| QM-13 | User engagement | Is it inviting, so that people like to use it? | Not needed | It should be used rarely and briefly. The goal is the drill, not time on the screen. | Members stop using it and ask by phone again |
| QM-14 | Inclusivity | Can people of every age, language and background use it? | Needed | NF-UI4 | |
| QM-15 | User assistance | Can people who see, hear, move or think differently use it? | Needed | NF-A11Y1 | |
| QM-16 | Self-descriptiveness | Does it explain itself, without a manual? | Needed | NF-UI5 | |

### Reliability

| ID | Quality | Question | Answer | Covered by, or why not | Look again when, or settle before |
|---|---|---|---|---|---|
| QM-17 | Faultlessness | Does it work without faults in normal use? | Needed | NF-REL1 | |
| QM-18 | Availability | Is it there when people need it? | Needed | NF-REL2 | |
| QM-19 | Fault tolerance | Does it go on when a part fails? | Needed | NF-REL3 | |
| QM-20 | Recoverability | How fast is it back, and with how much of the data? | Open | How many days of loans may be lost? Nobody has tried a restore. Mira decides it. | Live |

### Security

| ID | Quality | Question | Answer | Covered by, or why not | Look again when, or settle before |
|---|---|---|---|---|---|
| QM-21 | Confidentiality | Do only the right people see the data? | Needed | NF-SEC21 | |
| QM-22 | Integrity | Can nobody change data who may not? | Needed | NF-SEC22 | |
| QM-23 | Non-repudiation | Can we prove later that something happened? | Not needed | Neighbours settle a dispute by talking. No money goes through the app. | The app takes deposits |
| QM-24 | Accountability | Can each action be traced to the person who did it? | Needed | NF-SEC23 | |
| QM-25 | Authenticity | Is a person or a message really who it says? | Needed | NF-SEC24 | |
| QM-26 | Resistance | Does it hold when somebody attacks it? | Needed | NF-SEC25 | |

### Maintainability

| ID | Quality | Question | Answer | Covered by, or why not | Look again when, or settle before |
|---|---|---|---|---|---|
| QM-27 | Modularity | Can one part change without the others? | Needed | STD-A1, STD-A3 | |
| QM-28 | Reusability | Can a part be used again elsewhere? | Not needed | No second app is planned. | Another street wants its own version |
| QM-29 | Analysability | Can we find out quickly what went wrong, and where? | Needed | STD-A20 | |
| QM-30 | Modifiability | Can it be changed without breaking something? | Needed | NF-MNT1 | |
| QM-31 | Testability | Can we find out whether it works? | Needed | NF-MNT2 | |

### Flexibility

| ID | Quality | Question | Answer | Covered by, or why not | Look again when, or settle before |
|---|---|---|---|---|---|
| QM-32 | Adaptability | Does it work in different surroundings? | Needed | NF-FLEX1 | |
| QM-33 | Scalability | Can it grow, and shrink again? | Not needed | The street has 30 households and can't grow. | A second neighbourhood joins |
| QM-34 | Installability | Can it be set up, and taken away again, without trouble? | Needed | NF-FLEX2 | |
| QM-35 | Replaceability | Can it take the place of another product, with the data? | Needed | NF-FLEX3 | |

### Safety

| ID | Quality | Question | Answer | Covered by, or why not | Look again when, or settle before |
|---|---|---|---|---|---|
| QM-36 | Operational constraint | Does it stay within safe limits when danger appears? | Needed | NF-SAFE1 | |
| QM-37 | Risk identification | Does the running app notice that a situation becomes dangerous? | Needed | NF-SAFE2 | |
| QM-38 | Fail safe | Does it go to a safe state when it fails? | Needed | NF-SAFE3 | |
| QM-39 | Hazard warning | Does it warn people in time, so that they can act? | Needed | NF-SAFE4 | |
| QM-40 | Safe integration | Does it stay safe when joined to something else? | Not needed | No lock, sensor or other device is attached. | The shed gets an electronic lock |

### Beyond the model

| ID | Quality | Question | Answer | Covered by, or why not | Look again when, or settle before |
|---|---|---|---|---|---|
| QM-41 | Cost | What may it cost to run, and what stops the spending? | Needed | NF-COST2 | |
| QM-42 | Privacy | May we hold this personal data, for how long, and can a person have it deleted? | Needed | NF-PRIV1 | |
| QM-43 | Licences and terms | May we use each package, font, picture and service, and on which conditions? | Needed | NF-LIC1 | |
| QM-44 | Honesty of an AI | Do people know what a machine wrote, and what checks its answers? | Not needed | The app calls no AI | A feature uses one |

## The rows it names

In a project these stand in [nfr.md](../requirements/nfr.md), and the NF-SEC rows in the [threat model](../risk/threat-model.md). A measure is what a check could see when the requirement is broken.

| ID | Requirement | Measure | Verified by |
|---|---|---|---|
| NF-FUN1 | Every one of the six steps from borrowing to reporting a defect can be done in the app. | A step needs a phone call or a paper list | Test |
| NF-FUN2 | One tool is never promised to two people for the same day. | Two requests for one tool and one day, sent at the same moment, are both accepted | Test |
| NF-FUN3 | Borrowing takes at most three steps from the start page. | A fourth step on the approved mockup | Inspection: count the steps on the approved mockup |
| NF-PERF1 | The list of tools shows within 2 seconds on a phone, in 95 of 100 visits. | More than 5 of 100 visits in a week take longer than 2 seconds | Analysis: times measured on the live app |
| NF-PERF2 | A photo of a tool is stored with at most 300 KB. | A stored photo is larger than 300 KB | Test |
| NF-COMP1 | The calendar entry of a loan opens on the right day in two common calendar programs. | One of the two programs shows another day | Test |
| NF-UI1 | The first screen says who may borrow and what it costs. | One of three neighbours cannot say it in their own words | Demonstration: three neighbours say it in their own words |
| NF-UI2 | Every step works on a phone 390 px wide, and by keyboard alone. | A step that needs a mouse, or a wider screen | Test |
| NF-UI3 | A return date in the past is refused. | The server stores such a date | Test |
| NF-UI4 | Every text exists in both languages spoken in the street. | A text exists in one language only | Test |
| NF-A11Y1 | The app meets WCAG 2.2 level AA. | The scan finds a fault, or a blind neighbour cannot finish a loan | Demonstration: one person with a screen reader; an automatic scan |
| NF-UI5 | Each tool shows its state in words: free, lent until a date, or broken. | A state shown by colour alone | Test |
| NF-REL1 | No fault that loses or mixes up a loan is open for longer than a day. | Such a fault is still open on the second day | Analysis: the weekly list of faults |
| NF-REL2 | The app answers on Saturday from 9 to 12, when the shed is open. | More than 1 of 100 checks fails in those hours | Analysis: a check every five minutes |
| NF-REL3 | When mail is down, a loan is still saved. | Mail is stopped, and the loan is not stored or its reminder never sent | Test |
| NF-SEC21 | Only Mira and the lender of a tool see a member's address. | Another member gets the address | Test |
| NF-SEC22 | A member can't change another member's loan. | A call without the screen changes it | Test |
| NF-SEC23 | Each change of a loan stores who made it, and when. | A change without a name or a time | Test |
| NF-SEC24 | A sign-in link works once, and for 15 minutes. | A used link, or one of 16 minutes, opens the app | Test |
| NF-SEC25 | After ten wrong attempts in one hour, an address must wait. | The eleventh attempt is answered | Demonstration: an attack on the copy before live |
| NF-MNT1 | Mira changes the longest loan period without a release. | The new value does not count for the next loan | Test |
| NF-MNT2 | The whole path of a loan can be tried without the real mail service. | A trial of a loan sends a real mail | Test |
| NF-FLEX1 | The app works in the two newest versions of four browsers. | A main step fails in one of them | Inspection: a run in each browser |
| NF-FLEX2 | Each release goes live without a step by hand. | A release waits for a person to copy or type something | Test |
| NF-FLEX3 | All tools and loans can be exported as one table. | A spreadsheet does not open it, or a loan is missing | Demonstration: open the export |
| NF-SAFE1 | Nobody can lend out a broken tool, not even Mira. | A call with her rights lends it | Test |
| NF-SAFE2 | A second report of a defect blocks the tool until Mira has looked at it. | A tool with two reports can still be lent | Test, not written yet |
| NF-SAFE3 | When the state of a tool can't be read, the app says "not available", never "free". | The database fails, and a tool is shown as free | Test |
| NF-SAFE4 | The warning of a dangerous tool is confirmed before it is handed out. | A chainsaw is handed out without it | Test |
| NF-COST2 | The app costs at most 5 EUR a month. | A bill above 5 EUR, or no alert at 4 EUR | Inspection: the monthly bill |
| NF-PRIV1 | A member who leaves is deleted with all loans within 30 days. | A search on day 31 still finds the name | Test |
| NF-LIC1 | Every package has a licence from the allowed list. | A package with another licence passes the check | Test |

## What Mira was asked

Seven questions, one at a time. The thread drafted everything else, and Mira read it on the page.

1. How long may the list of tools take on a phone?
2. When must the app be there without fail?
3. How many days of loans may be lost?
4. How long may the first loan of a new member take?
5. Who may see a member's address?
6. What may the app cost each month?
7. Which tools need a warning before they are handed out?

Questions 3 and 4 have no answer yet. Both lines are open until the first release. Then each needs an answer, or a risk that Mira accepts.
