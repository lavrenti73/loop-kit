# {{APP}}: provisional register

Choices that run on a safe default until someone settles them. Rule: [rules.md](../rules.md) s. 3. Without this list, work waits for every answer, or a default stays for good because nobody remembers it was one.

## What belongs here

- A question of {{OWNER}}'s, or of another named person, that work did not wait for. The question itself was asked.
- **Only a choice that can be undone.** Never one of the gates of rules s. 3: a deletion of live data, a spending limit, the Access policy, a risk, a norm, a merge word or the approval of a specification.
- Not here: a choice of Claude's own. It is listed in the pull request or the decision record and is accepted with it (rules s. 3).

## Register

| ID | Question | Default in use, and where | Why it is safe | Settled by | By when | How to change it | State |
|---|---|---|---|---|---|---|---|

No row yet. Form of a row: `PRV-1`; the question in plain words; the setting, file or behaviour that holds the default; what limits the harm if it is wrong; one named person; a date; the setting to change, or the slice it would take; `Open`, or `Settled` with a link to the decision record.

## How it is kept

- The thread that uses the default adds the row the same day, in a docs commit, and names the ID in its pull request or specification.
- The date is the last day on which a change is still cheap, at most three months ahead. The first live release settles every row that touches what users see or what is stored.
- The answer closes the row. It becomes a decision record, or a line in an existing one of that day. A default that is confirmed closes the same way.
- Settled rows stay; an ID is never reused.
- Each week, step R-PRV lists the rows past their date. The coordinator asks the question again that day. No answer: a new date, with {{OWNER}}'s word. The date never moves by itself.
