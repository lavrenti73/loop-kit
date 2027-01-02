# {{APP}}: what must never happen

One row per harm. Each row names what proves today that the harm cannot happen, or says that nothing does. The list starts from the damage, not from the code or the requirements. So it can show a harm that nobody wrote a requirement for.

Rules: [rules.md](../rules.md) s. 9. Method of the proofs: [vv-method.md](vv-method.md) s. 13. The outside review type `verification` starts here: [its instructions](../reviews/external/verification.md).

## 1. How to start and keep the list

1. **In the first week,** an Ideation thread writes up to ten harms with {{OWNER}}. The question for each area is: "What would hurt a person, or end the trust in this app?" The number ten is a default, not a limit.
2. **Sources:** {{OWNER}}'s words, the risks with severity 7 or more, the [threat model](../risk/threat-model.md), the norms that apply. Not the test files: they hold only what someone thought of already.
3. **A new feature** adds its harms in the decision record. The rows enter this list with it, their proof still empty.
4. **The Build thread** that adds or changes a protection names the row and its new text in the PR report. It writes them here in the docs update after the merge, because a row names only tests that are on `main`.
5. **After an outside review** of the type `verification`, the Review thread that triages it writes the confirmed results here.
   Whoever changes a result also corrects the [questions](test-questions.md) that name the row, in the same docs commit. A question may not say "Proven" while its harm is open: `npm run trace` then fails, so such a commit is not pushed.
6. **Open work.** A row is open while its proof is empty, or its result is "Not noticed" or "Not tried". The monthly Method round counts the open rows per area in its digest to {{OWNER}}, and proposes one area to work on. After {{OWNER}}'s word the coordinator starts a Build thread for that area.
7. **An ID** is given once and never reused. A harm that can no longer occur keeps its row, its "Proof today" replaced by "Dropped <yyyy-mm-dd>: <reason>".

## 2. The areas

| Area | Letter | Covers |
|---|---|---|
| Money | M | A wrong, repeated or missing charge or payment; spending without a limit |
| Safety | S | Advice, or silence, that can hurt a person |
| Personal data | P | Data shown to, sent to or kept for someone who must not have it |
| Stored data | D | Data lost, changed or duplicated |
| Promise | O | The app says or decides something wrong on which a person relies |
| Alerts and service | A | A fault that nobody notices; a figure that is wrong; a job that stopped |

These are the **sensitive areas** of [vv-method.md](vv-method.md) s. 13. An area that the app does not have gets one line in section 4 with the reason, not a row.

## 3. How to read a row

- **Must never happen** is one sentence about damage to a person, to money or to data. "The check is missing" is no harm.
- **Proof today** is a test or a running check that a thread opened and read, with file and test label. A label that fits is not enough.
- **Broken on purpose** says what happened when the protection was taken out in a copy:
  - *Noticed*: at least one named test failed. Section 5 holds the steps.
  - *Not noticed*: every layer of the protection was out, and no test failed. The row then has no proof, whatever stands in "Proof today".
  - *Not tried*: the test was read, and the protection stayed in.
- **What it does not show** is the gap that stays, also when the test is good. For example: "the payment provider is our own simulator".
- **Empty** means that nothing proves it today. An empty cell is a result, not a repair order. The row is open work (section 1, step 6).
- **Links** name the risk, threat, requirement or issue. The rating stays in the [risk register](../risk/risk-register.md).

Two example rows, for a shop. They are no rows of this app:

```
| MN-M1 | A customer is charged twice for one order | `orders.test.mjs`, "F004-R3: a repeated request makes one payment" | Noticed, B-01 | Whether the real provider refuses a repeated charge | RSK-904 |
| MN-A1 | The nightly export stops, and nobody knows | **Empty** | Not tried | | |
```

## 4. The list

Areas that the app does not have: none named yet.

| ID | Must never happen | Proof today | Broken on purpose | What it does not show | Links |
|---|---|---|---|---|---|

## 5. The steps of each result

One block for each "Noticed" and "Not noticed" of the list, so that another person can repeat it. When the section holds more than about twenty blocks, it moves to a file of its own beside this one.

````
### B-01: <the protection, in plain words>
Harm: MN-M1. Commit, Node version, operating system: <...>
Expected result, and its source outside the code: <...>
Before: `<command>` -> <passed, count>
The change: <file, and the diff>
After: `<the same command>` -> <the name of each failed test, or "nothing failed">
Restored: yes
````

A result shows that a test notices a missing protection. It does not show that the expected result is right. That needs a source outside the code.
