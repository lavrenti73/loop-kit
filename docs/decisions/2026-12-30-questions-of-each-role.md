# The questions of each role, answered by the data, with one page for a person

Thread: "Find places for the tests in The Loop". Status: asked for by the kit's owner on 2026-12-30; prepared on the coordinator's word. It took effect with [PR 31](https://github.com/lavrenti73/loop-kit/pull/31).

## The kit owner's words

- 2026-12-30, 09:07 CET, on what the kit should take from the first project of the loop: "the two question-based approaches (including the nice HTML pages for humans)". The first of the two: "Every role's questions: Can our data answer what a customer, an agent, finance or the DPO wants to know?"
- 2026-12-30, 09:23 CET: "md files in github are for threads (AI) - the html pages are for humans."
- 2026-12-30, 11:20 CET, on the card "Merge step 3, so every new project gets the questions of each role?": "Merge it".

The second approach, the testing questions, came with [PR 29](https://github.com/lavrenti73/loop-kit/pull/29).

## Facts given before

- The kit had needs per feature and an entity-relationship diagram (DG-6). Nothing compared the tables with what a person wants to know.
- Nothing in the kit asked why a field is stored.
- In the first project of the loop the list was made after most tables were built. It then showed gaps that several roles shared, such as a register that no table held.

## Decisions

1. **One list per app**, [role-questions.md](../requirements/role-questions.md): each role, its questions, and two answers, today and with the approved designs. Not chosen: one answer only, which hides either what works now or what is on its way.
2. **Each design names the questions it answers, those it leaves open, and each new field that serves none.** A field without a question, a legal duty or a need of the program is not stored. The design review reads this. Not chosen: a script that compares fields with questions, because it cannot judge whether a field serves one.
3. **"Yes" for today needs a test** that names the question in its title; `npm run check` and `npm run trace` fail without it. Not chosen: "Yes" by reading the tables, because an empty table looks the same.
4. **An approved design counts only with a feature at M3** in the register. At M4 it is built, and "Today" gives its answer. Not chosen: a proposed design, which would show answers that nobody approved.
5. **Gaps and conflicting wishes stand beside the questions**, with a proposal and the owner's decision. Not chosen: a separate register, because each row only makes sense with its questions.
6. **The page is made from the file** by `npm run role-questions`. It gives the questions of one role as an interview sheet, without the answers. Not chosen: a page written by hand.

## Choices beyond the decisions, to confirm

The card did not name these choices one by one. The owner may still correct any of them.

- **Eight roles and 62 questions** as the start: User, Owner, Support, Product, Finance, Data protection, Security and operations, Auditor. A role that the app does not have is struck with one line.
- **Six conflicts of wishes** come with the kit, each with a proposal. They are Claude's and no legal advice.
- **"Left open"** is an answer of its own. A question that the owner chose not to answer is no gap.
- **"Spoken to"** stands under each role, because Claude wrote the questions and asked nobody.
- **Who answers:** Architecture with each specification, Build with the slice that first writes the rows. A `release` issue starts the full round before the first live release with real users.
- **IDs:** the kit uses RQ-1 to RQ-499, a project starts at RQ-500.
- **The two pages of questions share one style and one script** in `scripts/page/`. The page of the testing questions looks and works as before.
- **Three texts left rules.md** to make room, because they stand elsewhere in the same words: the meaning of M0 to M4 and the length of a cell in the feature register, two lines on diagrams in diagrams.md.

## Norms and risks touched

NF-OPS32 (new). NF-OPS31 (its page parts moved). NORM-GDPR, if it applies: decision 2 supports data minimisation, Art. 5(1)(c), and does not prove it (Claude's reading). Harms: none; the kit has no app. The page shows what an app cannot answer, so it is private to the owner.
