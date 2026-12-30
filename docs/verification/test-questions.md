# {{APP}}: what do our checks prove?

Plain questions that a person can ask about the app, each with an honest answer. The role of each method: [testing-strategy.md](testing-strategy.md).

Last answered: never

**This is a view, not a register.** The [harms](must-never-happen.md), the [risks](../risk/risk-register.md), the [threats](../risk/threat-model.md) and the requirements stay the source. When they differ from this page, they are right, and this page is corrected.

**Claude wrote the 59 questions of the kit,** as a start for any app. No expert was asked. {{OWNER}} and the people who will use the app know questions that are missing here.

## 1. The answers

| Answer | Use it when | What the row must hold |
|---|---|---|
| Proven | A check exists, and it failed when the protection was taken out; or somebody measured the thing. Each harm the row names is marked "Noticed" | "What we know" names the test, the measurement or the issue, as a link or in code marks |
| In part | A check exists, but it leaves out something that matters | Both cells: what is covered, and what is not |
| No proof | The thing exists, and nothing proves it. Also when a test expects a wrong result | "What is missing" names the proof that would settle it |
| Not built | There is nothing to check yet | Nothing more |
| Does not apply | The app does not have this, and will not get it by plan | "What we know" gives the reason |
| Not asked yet | Nobody has looked | Both cells empty |

- "Proven" counts inside our own software. If the proof ends at a simulator or an invented user, "What is missing" says who outside could complete it.
- A label that fits is no proof. The thread that answers opens the test and reads it.
- A verdict of an outside [verification review](../reviews/external/verification.md) becomes an answer. "Proven" and "Proven in our software" become Proven. "Partly proven" becomes In part. "Not proven" and "Wrong proof" become No proof. "Not checked" changes nothing.

## 2. Who answers, and when

1. **At set-up** each question says "Not asked yet". {{OWNER}} may strike what the app does not have: "Does not apply", with the reason.
2. **Before the first live release with real users** a Review thread answers all of them. What starts it is an issue of kind `release`, opened at set-up ([SETUP.md](../../SETUP.md) step 9). Such an issue must be closed before that release (rules s. 8). The coordinator starts the thread when {{OWNER}} names a time for the release. An app that is already live gets a date instead ([update-from-kit.md](../operations/update-from-kit.md) s. 3, step 9). It starts with the topics that match the sensitive areas of [must-never-happen.md](must-never-happen.md) s. 2. It did not build what it judges.
3. **After each outside review of the type `verification`** the thread that triages it corrects the answers.
4. **Between these times** whoever changes the "Broken on purpose" cell of a harm corrects the questions that name it, in the same docs commit.
5. **{{OWNER}}'s remarks** come from the web page as text. The coordinator hands them to a Review thread. That thread checks each one and changes the row, or tells {{OWNER}} why it stays.
6. **Each month** the Method round puts the counts per answer in its digest ([pdca.md](../improvement/pdca.md) s. 8, step 10).

Each time, "Last answered" above gets the date, the commit that was read and the thread, in one line.

An empty or weak answer is a result, not a repair order. {{OWNER}} decides which one to work on.

## 3. New questions

- An Ideation thread that adds a harm names it under a question. The monthly Method round does so for a harm that was missed.
- An ID is given once and never reused. A question that no longer makes sense stays, with "Does not apply" and the reason.
- The kit uses TQ-1 to TQ-499. The project's own questions start at TQ-500, so an update from the kit never meets them.
- Ask in words that somebody outside the project understands. One question, one worry. Name no file and no code.
- Each harm of the list stands under a question: under one that fits, or else under a new one. `npm run questions -- --notes` names those that do not.
- "Links" holds ids: `MN-`, `RSK-`, requirements, `#<issue>`.

## 4. The web page

`npm run questions` writes `dist/test-questions.html`, one file that Git ignores. It holds these questions and the table of section 1 of the [testing strategy](testing-strategy.md). A person can filter them, open each one and write a remark. "Copy my remarks" gives a text to paste into the project chat. The page sends nothing: remarks stay in that one browser until they are pasted.

- The page is never edited by hand. The files are the source, so the page and the files cannot say different things.
- The daily count publishes it again when one of the two files changed ([progress](../operations/progress/README.md)).
- It shows where the app is weak. Share it only with people who may know that.

`npm run trace` and `checks/questions.test.mjs` (NF-OPS31) fail when a row breaks the form of section 1, or names a harm or a risk that does not exist. They also fail when a question says "Proven" while a harm it names is still open. They cannot judge whether an answer is true. That stays with the Review thread.

## 5. The questions

### The main result

Does the app do the right thing, and does everybody get the same?

| ID | Question | Answer | What we know | What is missing | Links |
|---|---|---|---|---|---|
| TQ-1 | Does the most important calculation or decision give the right result? | Not asked yet | | | |
| TQ-2 | Would a test fail if somebody changed that calculation by mistake? | Not asked yet | | | |
| TQ-3 | Are the figures and rules that it starts from right? | Not asked yet | | | |
| TQ-4 | Does the same input give the same result on every way into the app? | Not asked yet | | | |

### Money

Does each amount move once, in full, and to the right place?

| ID | Question | Answer | What we know | What is missing | Links |
|---|---|---|---|---|---|
| TQ-5 | Can a wrong amount or another currency be accepted? | Not asked yet | | | |
| TQ-6 | Can one order be charged twice? | Not asked yet | | | |
| TQ-7 | Can money go back twice, to somebody else, or more than was paid? | Not asked yet | | | |
| TQ-8 | Do our books agree with the payment provider, every day? | Not asked yet | | | |
| TQ-9 | Can the app, or somebody who misuses it, spend without a limit? | Not asked yet | | | |

### What we promise

Can a person rely on what the app says?

| ID | Question | Answer | What we know | What is missing | Links |
|---|---|---|---|---|---|
| TQ-10 | Do we ever tell a person something false on which they rely? | Not asked yet | | | |
| TQ-11 | Does a person get exactly what they were shown? | Not asked yet | | | |
| TQ-12 | Can a task stop halfway and leave two parts that disagree? | Not asked yet | | | |
| TQ-13 | Does a person know who runs the app, what it costs and where to complain? | Not asked yet | | | |

### AI features

Is the AI safe, honest and under our control?

| ID | Question | Answer | What we know | What is missing | Links |
|---|---|---|---|---|---|
| TQ-14 | Can the AI state an amount, a fact or advice that nobody approved? | Not asked yet | | | |
| TQ-15 | Does a person who writes about self-harm or danger always get help? | Not asked yet | | | |
| TQ-16 | Which personal data reaches the AI provider? | Not asked yet | | | |
| TQ-17 | Is the AI really off when somebody switches it off? | Not asked yet | | | |
| TQ-18 | Will the AI still answer as tested after the provider changes its model? | Not asked yet | | | |

### Personal data

Who sees it, how long, and can we prove it?

| ID | Question | Answer | What we know | What is missing | Links |
|---|---|---|---|---|---|
| TQ-19 | Can one person see or change what belongs to another? | Not asked yet | | | |
| TQ-20 | Can staff, or one of our own programs, open any record just by its number? | Not asked yet | | | |
| TQ-21 | Does each look at sensitive details leave a trace? | Not asked yet | | | |
| TQ-22 | Can personal data end up in logs, error texts or the wrong email? | Not asked yet | | | |
| TQ-23 | Do we delete only what the owner allowed? | Not asked yet | | | |
| TQ-24 | Can we hand over or delete everything about one person when they ask? | Not asked yet | | | |

### Attack

Can somebody break in, or misuse what we offer?

| ID | Question | Answer | What we know | What is missing | Links |
|---|---|---|---|---|---|
| TQ-25 | Can text from a stranger run as code, or change a query? | Not asked yet | | | |
| TQ-26 | Can somebody pass the sign-in, or give themselves more rights? | Not asked yet | | | |
| TQ-27 | Can a forged message from an outside service be accepted? | Not asked yet | | | |
| TQ-28 | Is every secret outside the code, and changed on time? | Not asked yet | | | |
| TQ-29 | Can a robot or a flood of requests harm us? | Not asked yet | | | |
| TQ-30 | Has anybody tried to break into the running app? | Not asked yet | | | |

### Speed and many users

Is it fast enough, also on the busiest day?

| ID | Question | Answer | What we know | What is missing | Links |
|---|---|---|---|---|---|
| TQ-31 | Is the page that people use most fast enough on the live app? | Not asked yet | | | |
| TQ-32 | How many people can use the app at the same time? | Not asked yet | | | |
| TQ-33 | Does a slow outside service hold us up? | Not asked yet | | | |

### Faults and recovery

What happens when a part breaks?

| ID | Question | Answer | What we know | What is missing | Links |
|---|---|---|---|---|---|
| TQ-34 | Does each part fail safely: no lost money, no lost data, no open door? | Not asked yet | | | |
| TQ-35 | Can we get our data back, and how fast? | Not asked yet | | | |
| TQ-36 | Can we go back quickly after a bad release? | Not asked yet | | | |
| TQ-37 | Do scheduled jobs do the right thing, not only finish? | Not asked yet | | | |
| TQ-38 | Can a stored record be changed or lost without anybody knowing? | Not asked yet | | | |

### Do we notice, and does somebody act?

An alert that nobody reads is no protection.

| ID | Question | Answer | What we know | What is missing | Links |
|---|---|---|---|---|---|
| TQ-39 | Does an alert reach a person? | Not asked yet | | | |
| TQ-40 | Do alerts get lost when there are many at once? | Not asked yet | | | |
| TQ-41 | Who notices when the watch itself stops? | Not asked yet | | | |
| TQ-42 | Does somebody act on an alert, also at night? | Not asked yet | | | |
| TQ-43 | Are our own figures right? | Not asked yet | | | |

### Can people use it?

Did we build the right thing?

| ID | Question | Answer | What we know | What is missing | Links |
|---|---|---|---|---|---|
| TQ-44 | Does a person who has never seen the app understand it and finish the main task? | Not asked yet | | | |
| TQ-45 | Can people with a disability use it? | Not asked yet | | | |
| TQ-46 | Does each main step work on a phone and on a large screen, and show its result? | Not asked yet | | | |

### Law and outside companies

What only a lawyer, a contract or a rehearsal can prove.

| ID | Question | Answer | What we know | What is missing | Links |
|---|---|---|---|---|---|
| TQ-47 | Do we meet the laws that apply, and who confirmed our reading? | Not asked yet | | | |
| TQ-48 | Does each outside company do what its contract says? | Not asked yet | | | |

### Can we trust our own checks?

Passing tests show that the app agrees with us, not that we are right.

| ID | Question | Answer | What we know | What is missing | Links |
|---|---|---|---|---|---|
| TQ-49 | Would a test fail if the app were wrong? | Not asked yet | | | |
| TQ-50 | Does each test expect a result that comes from outside the code? | Not asked yet | | | |
| TQ-51 | Is every requirement tested? | Not asked yet | | | |
| TQ-52 | Can a failed or skipped test count as passed? | Not asked yet | | | |
| TQ-53 | Do our simulators behave like the real thing? | Not asked yet | | | |
| TQ-54 | Do the builder and the reviewer share a blind spot? | Not asked yet | | | |
| TQ-55 | Is a repaired fault really gone? | Not asked yet | | | |
| TQ-56 | Do our risk ratings match what the tests show? | Not asked yet | | | |

### Our own way of working

Can we break it ourselves?

| ID | Question | Answer | What we know | What is missing | Links |
|---|---|---|---|---|---|
| TQ-57 | Can code reach the live app without a review? | Not asked yet | | | |
| TQ-58 | Can one of our own threads delete or change live data by mistake? | Not asked yet | | | |
| TQ-59 | Do the documents describe what really runs? | Not asked yet | | | |
