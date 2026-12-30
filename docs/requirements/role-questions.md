# {{APP}}: what each role wants to know

Each person who has to do with the app asks it questions. This list says, for each question, whether the data of the app can answer it. It shows missing data while a design is still cheap to change.

Last answered: never

**Claude wrote the 62 questions of the kit,** as a start for any app. No real person of these roles was asked. Use the web page as an interview sheet, and correct it (section 5).

**The answer is about the data, not about a screen or a right.** For a question with "Yes" there may be no screen yet. "Yes" does not mean that the role may see the answer. Who may see what is decided in the design of each feature.

## 1. The answers

Each question has two answers. "Today" is what the code on `main` can do. "With approved designs" adds each specification that {{OWNER}} approved (maturity M3) and that is not built.

| Answer | Use it when | What the row must hold |
|---|---|---|
| Yes | A query answers it for every case | "What answers it": the table and fields, in code marks. Under "Today" also a test that names the question in its title |
| Partly | Something is missing, or it holds for some cases only. Also when the answer stands only in the system of a provider | "What answers it": the table and fields. The last cell: what is missing |
| No | Nothing answers it | The last cell: what is missing |
| Left open | {{OWNER}} decided not to answer it. Only under "With approved designs" | The last cell: the reason, with a link to the decision |
| Does not apply | The app does not have this, and will not get it by plan. In both columns | The last cell: the reason |
| Not asked yet | Nobody has looked. In both columns | The last two cells are empty |

- **An empty table counts as "Partly" at most.** So does a table that no code writes yet.
- **A "Yes" under "Today" has a test.** The app's own code writes the rows, the test runs the query, and it compares the answer with a known one. Its title starts with the requirement and names the question, as "F007-R4: RQ-3, the receipt shows the tax". A test that is switched off, or runs under a condition only, does not count. The check reads only the first lines of the test itself. So these forms pass it, and the review of the pull request looks for them:
  - a suite around the test that is switched off, as `describe.skip` or by an option;
  - a call of `t.skip()` inside the test;
  - options in a variable, a spread or a computed key;
  - a block comment that starts after code on the same line.
- **A design counts only when it names the fields.** The row names the feature, as `F007`, which stands at M3. At M4 the feature is built: "Today" then gives its answer, in the docs commit that sets M4. A drawing or a rule without fields counts as "Partly" at most.
- When the last cell says what is still missing, it speaks of the time after the approved designs. If they answer the question in full, it stays empty.

## 2. Who answers, and when

1. **At set-up** each question says "Not asked yet". {{OWNER}} may strike a question or a whole role that the app does not have (section 4).
2. **Ideation** names the roles that a new feature serves, and adds a question that is missing.
3. **Architecture**, with each specification: section 3.
4. **Build**, with the slice that first writes the rows: it adds the test and sets "Today" to "Yes". Both travel in the same pull request (rules s. 2). For "Partly" or "No" it corrects "Today" in the docs commit after the merge. A slice that removes a table or a field corrects each question that names it.
5. **Before the first live release with real users** an Architecture thread answers all questions that are still "Not asked yet", and writes sections 6 and 7. What starts it is an issue of kind `release`, opened at set-up ([SETUP.md](../../SETUP.md) step 9). Such an issue must be closed before that release (rules s. 8). The coordinator starts the thread when {{OWNER}} names a time for the release. An app that is already live gets a date instead ([update-from-kit.md](../operations/update-from-kit.md) s. 3, step 10).
6. **{{OWNER}}'s remarks** come from the web page as text. The coordinator hands them to an Architecture thread. That thread checks each one and changes the row, or tells {{OWNER}} why it stays.
7. **Each month** the Method round puts the counts and the gaps in its digest ([pdca.md](../improvement/pdca.md) s. 8, step 11).

A thread of points 3 to 6 that changes an answer gives "Last answered" the date, the commit that was read and the thread, in one line.

"No" is a result, not an order to build. {{OWNER}} decides which gap to close.

## 3. The rule for each design

The specification has the line "Questions" in its section 1 ([template](../templates/spec.md)). It holds three things:

- **Answers:** the questions that its tables answer, by ID.
- **Leaves open:** questions that belong to its subject and stay without an answer, each with the reason.
- **New fields without a question:** each field that serves none, with its legal duty or the need of the program. A key and a retry counter are needs of the program. "Perhaps useful later" is no reason.

**A field that serves no question, no legal duty and no need of the program is not stored.** Whoever wants it adds the question first. So the list limits what the app collects, and does not only ask for more.

The design review reads the line against the tables of the specification (rules s. 8). No script can judge whether a field serves a question. After {{OWNER}}'s approval word, the Architecture thread that wrote the specification sets M3. In the same docs commit it brings "With approved designs" up to date. A specification approved before this rule is not sent back.

## 4. Roles and new questions

- **Name your own roles.** The eight roles of the kit are a start. Other apps have a team lead, a partner, a tax adviser or a public authority. One person may hold several roles.
- **A role the app does not have** gets the line `No such role: <reason>` in place of "Spoken to". Its questions then count as "Does not apply". An app that one person uses alone may keep only User and Owner.
- **"Spoken to:"** says who of that role was asked, and when: a function, never a name. Until then it says "nobody yet".
- An ID is given once and never reused. A question that no longer makes sense stays, with "Does not apply" and the reason.
- The kit uses RQ-1 to RQ-499. The project's own questions start at RQ-500, so an update from the kit never meets them.
- Ask in the words of that person. Name no table and no code. One question, one answer.

## 5. The web page

`npm run role-questions` writes `dist/role-questions.html`, one file that Git ignores. It holds the questions of section 8 with the gaps and wishes of sections 6 and 7. A switch shows the answers of today, or those with the approved designs.

- **As an interview sheet:** choose a role and press "Copy as interview sheet". It gives the questions of that role as text, to send to a person or to take into a talk.
- "Copy my remarks" gives a text to paste into the project chat. The page sends nothing: remarks stay in that one browser until they are pasted.
- The page is never edited by hand. The daily count publishes it again when this file changed ([progress](../operations/progress/README.md)).
- It shows what the app cannot answer. Share it only with people who may know that. The interview sheet holds no answers.

`npm run trace` and `checks/role-questions.test.mjs` (NF-OPS32) fail when a row breaks the form of section 1. They fail when "Today" says "Yes" and no test names the question. They also fail when a design counts as approved and its feature is not at M3, and when a specification names a question that does not exist. They cannot judge whether an answer is true. That stays with the design review and the review of the pull request.

## 6. The gaps, worst first

A gap is a question, or several with one cause, that has no full answer today or in an approved design. The thread that answers writes the row. "Decision" stays empty until {{OWNER}} decides; then it holds the date and a link. A gap that is closed leaves the table: Git keeps it.

| Gap | Questions | Why it matters | Proposal | Decision |
|---|---|---|---|---|

## 7. Wishes that conflict

One role wants what another must prevent. Each row comes from the kit and is Claude's proposal, not legal advice. {{OWNER}} decides each one that touches the app. A row that does not touch it says so under "Decision".

| Wishes | Questions | The conflict | A way to hold both | Decision |
|---|---|---|---|---|
| **Follow a visit, or forget it** | RQ-23, RQ-24, RQ-25, RQ-27, RQ-40 | Product wants to follow each visit for a long time. Data protection wants visits forgotten | Keep single visits for a short, fixed time, and with consent where the law asks for it. Keep totals without end | |
| **Fine groups, or nobody recognisable** | RQ-9, RQ-14, RQ-28 | A small group is useful, and one person can be recognised in it | Set a smallest group. Show no figure below it, and no two figures that give it by subtraction | |
| **Keep a conversation as proof, or delete it** | RQ-6, RQ-19, RQ-40, RQ-62 | User, Support and Auditor want both sides of what was said. It can hold private details | Let the result decide. With an order or a contract, keep both sides sealed as long as that lasts. Without one, delete the text after a short time. An open complaint stops the clock | |
| **Recognise a person, or keep uses apart** | RQ-16, RQ-27, RQ-38 | Support, Product and Data protection need everything of one person together. Joined data is also a profile | Join only for the person and for Data protection, after the person proved who they are. Give Product a number, not a list | |
| **Delete a person, or keep the proof** | RQ-33, RQ-41, RQ-55, RQ-56 | A person may ask for deletion. Finance and Auditor need records that nobody changed | Keep names apart from records. Delete the name, keep the record without it. Write down each reason that stops a deletion | |
| **Watch for attacks, or collect less** | RQ-40, RQ-46, RQ-47 | Security wants the network address of each visit. It is personal data, and proves little about one person | Keep it in the raw logs for a fixed time, and on the record of an attack. Do not store it with an order | |

## 8. The questions

### User

Somebody who uses the app for their own purpose.

Spoken to: nobody yet

| ID | Question | How they want to see it | Today | With approved designs | What answers it | What is missing, or why not |
|---|---|---|---|---|---|---|
| RQ-1 | What do I have here, and is it still valid? | One line at the top of my page | Not asked yet | Not asked yet | | |
| RQ-2 | What did I enter, order or agree to, and when? | A list with times | Not asked yet | Not asked yet | | |
| RQ-3 | What did I pay, and what for? | A receipt | Not asked yet | Not asked yet | | |
| RQ-4 | What is happening with my request, and by which day will it be done? | A small timeline: asked, seen, decided, done | Not asked yet | Not asked yet | | |
| RQ-5 | I left yesterday. Can I go on where I stopped? | A link that opens my work again | Not asked yet | Not asked yet | | |
| RQ-6 | What did the app, its AI or a person tell me? | The messages, both sides | Not asked yet | Not asked yet | | |
| RQ-7 | What can I still change, undo or cancel, and what does it cost? | A list of allowed steps | Not asked yet | Not asked yet | | |
| RQ-8 | What do you hold about me, and who can see it? | A list that I can download | Not asked yet | Not asked yet | | |

### Owner

The person who decides what the app does and pays for it.

Spoken to: nobody yet

| ID | Question | How they want to see it | Today | With approved designs | What answers it | What is missing, or why not |
|---|---|---|---|---|---|---|
| RQ-9 | How many people use the app, and for what? | A few large numbers and a line | Not asked yet | Not asked yet | | |
| RQ-10 | How often does somebody reach the result that the app was built for? | One percentage by week | Not asked yet | Not asked yet | | |
| RQ-11 | What does one use cost us, and what do all of them cost? | An amount by month | Not asked yet | Not asked yet | | |
| RQ-12 | How much money came in, and what is left after all costs? | One amount, and the parts of it | Not asked yet | Not asked yet | | |
| RQ-13 | Which of our promises to users did we break this month? | A short list, such as late answers and missing messages | Not asked yet | Not asked yet | | |
| RQ-14 | What makes our users unhappy? | The five largest reasons | Not asked yet | Not asked yet | | |
| RQ-15 | What waits for my decision, and for how long? | A list with the oldest on top | Not asked yet | Not asked yet | | |

### Support

The person who answers when a user writes or calls.

Spoken to: nobody yet

| ID | Question | How they want to see it | Today | With approved designs | What answers it | What is missing, or why not |
|---|---|---|---|---|---|---|
| RQ-16 | Somebody writes and knows only their name or email address. What do they have here? | A search box | Not asked yet | Not asked yet | | |
| RQ-17 | What happened in this case, step by step? | A timeline from the first step to today | Not asked yet | Not asked yet | | |
| RQ-18 | Which messages did we send to this person, and did they arrive? | A list with a state for each | Not asked yet | Not asked yet | | |
| RQ-19 | What exactly did this person see before they pressed the button? | The page and its texts as they were | Not asked yet | Not asked yet | | |
| RQ-20 | Which requests and complaints are open, and which must be answered this week? | A list sorted by deadline | Not asked yet | Not asked yet | | |
| RQ-21 | Who was promised a call or an answer, and has somebody done it? | A list to work through | Not asked yet | Not asked yet | | |
| RQ-22 | Did somebody change this case afterwards, and why? | Before and after, side by side | Not asked yet | Not asked yet | | |

### Product

The person who improves the app from one version to the next.

Spoken to: nobody yet

| ID | Question | How they want to see it | Today | With approved designs | What answers it | What is missing, or why not |
|---|---|---|---|---|---|---|
| RQ-23 | At which step do people stop? | How many reach each step, as a staircase | Not asked yet | Not asked yet | | |
| RQ-24 | Which fields do people correct or leave empty? | A list with the worst field on top | Not asked yet | Not asked yet | | |
| RQ-25 | Which error message do people see just before they leave? | A ranking | Not asked yet | Not asked yet | | |
| RQ-26 | What did people look for, and not find? | A list by month | Not asked yet | Not asked yet | | |
| RQ-27 | Do people come back? | A percentage by month | Not asked yet | Not asked yet | | |
| RQ-28 | Which version of a page or a text works better? | Two numbers, and how sure we are | Not asked yet | Not asked yet | | |
| RQ-29 | Which version was live on a given day, and who released it? | One line, with the history below | Not asked yet | Not asked yet | | |

### Finance

The person who pays the bills and closes the month.

Spoken to: nobody yet

| ID | Question | How they want to see it | Today | With approved designs | What answers it | What is missing, or why not |
|---|---|---|---|---|---|---|
| RQ-30 | Does every payment that we recorded stand on the list of the payment provider, and the other way round? | A daily green or red line, with the differences | Not asked yet | Not asked yet | | |
| RQ-31 | What must we pay or pay back this week, and what is late? | A list with a sum | Not asked yet | Not asked yet | | |
| RQ-32 | What do our providers charge us, and for which use? | An amount by provider and month | Not asked yet | Not asked yet | | |
| RQ-33 | Which single records stand behind this total? | The list behind each number | Not asked yet | Not asked yet | | |
| RQ-34 | How much tax do we owe, where and for which month? | An amount by country and month | Not asked yet | Not asked yet | | |
| RQ-35 | Is last month closed, so that nobody can change it? | Closed or open, with the date | Not asked yet | Not asked yet | | |
| RQ-36 | Which money do we hold that belongs to no case? | A list with a reason for each | Not asked yet | Not asked yet | | |
| RQ-37 | Which payments did people take back through their bank, and how did it end? | A list with deadline and result | Not asked yet | Not asked yet | | |

### Data protection

The person who answers for personal data, inside or outside.

Spoken to: nobody yet

| ID | Question | How they want to see it | Today | With approved designs | What answers it | What is missing, or why not |
|---|---|---|---|---|---|---|
| RQ-38 | What do we hold about this person, and where? | One list over all systems | Not asked yet | Not asked yet | | |
| RQ-39 | Who looked at this person's data, when and why? | A list with name and reason | Not asked yet | Not asked yet | | |
| RQ-40 | Was everything deleted that had to be deleted? | For each rule: how many were due, how many are gone | Not asked yet | Not asked yet | | |
| RQ-41 | A person asks us to delete everything. What must we keep, why, and until when? | Two lists: goes, and stays with a reason | Not asked yet | Not asked yet | | |
| RQ-42 | Which requests of people about their data are open, and when is the answer due? | A list with days left | Not asked yet | Not asked yet | | |
| RQ-43 | Who agreed to what, in which words, and when did they take it back? | Totals, and the proof for one person | Not asked yet | Not asked yet | | |
| RQ-44 | Which outside companies receive personal data, and why? | A list with purpose and contract | Not asked yet | Not asked yet | | |
| RQ-45 | Was personal data exposed, whose, and whom must we tell by when? | A case with a clock | Not asked yet | Not asked yet | | |

### Security and operations

The person who keeps the app safe and running.

Spoken to: nobody yet

| ID | Question | How they want to see it | Today | With approved designs | What answers it | What is missing, or why not |
|---|---|---|---|---|---|---|
| RQ-46 | Is somebody attacking us now, and where? | A red or green line, with the places | Not asked yet | Not asked yet | | |
| RQ-47 | Who tried to do something that they may not do? | A list of refusals | Not asked yet | Not asked yet | | |
| RQ-48 | Who holds strong rights, and when did we check them last? | A list of people, with a date | Not asked yet | Not asked yet | | |
| RQ-49 | Which alerts has nobody taken care of? | A list with the age of each | Not asked yet | Not asked yet | | |
| RQ-50 | Did all jobs of last night run? | A list, green or red | Not asked yet | Not asked yet | | |
| RQ-51 | Which messages or jobs are stuck? | A list with the number of tries | Not asked yet | Not asked yet | | |
| RQ-52 | Somebody reports an error at 14:05. What went wrong? | The steps of that visit, with the fault | Not asked yet | Not asked yet | | |
| RQ-53 | Is the app fast enough at this moment? | A line against our own promise | Not asked yet | Not asked yet | | |
| RQ-54 | Which version of our program, and of the AI model, handled this case? | A version number for each | Not asked yet | Not asked yet | | |

### Auditor

Somebody from outside who must not have to believe us.

Spoken to: nobody yet

| ID | Question | How they want to see it | Today | With approved designs | What answers it | What is missing, or why not |
|---|---|---|---|---|---|---|
| RQ-55 | I pick one case. Who did what, when and why? | A full history | Not asked yet | Not asked yet | | |
| RQ-56 | Is the list complete, or is something missing? | Proof without gaps | Not asked yet | Not asked yet | | |
| RQ-57 | Did anybody change a record after the event? | Proof that the chain is whole | Not asked yet | Not asked yet | | |
| RQ-58 | Did the same person ask for something and approve it? | A list of cases, hopefully empty | Not asked yet | Not asked yet | | |
| RQ-59 | Who changed this setting, and what was it before? | Before and after, with a name | Not asked yet | Not asked yet | | |
| RQ-60 | Which data was deleted, by which rule, and who allowed it? | A list of runs with counts | Not asked yet | Not asked yet | | |
| RQ-61 | Does the report show the same total as the single records? | Two equal numbers | Not asked yet | Not asked yet | | |
| RQ-62 | On which facts did the app, or its AI, decide this case? | The facts, the rule and the version | Not asked yet | Not asked yet | | |
