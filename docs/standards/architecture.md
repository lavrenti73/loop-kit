# Architecture standard (core)

The Loop already says how to document an architecture. This standard says what a good one looks like. It names no platform; a technology package says how each rule is met there.

The standing principles P1 to P11 in the [rules](../rules.md), section 11, stay as they are. This standard does not repeat them.

## 1. Parts and boundaries

| # | Rule | Why | The reviewer asks |
| --- | --- | --- | --- |
| STD-A1 | Few parts, each ordered inside. Start with one | Every boundary adds a call, a contract and a release | What would be worse with one part less? |
| STD-A2 | A part splits off only for a reason of section 2 | A split is easy to make and hard to undo | Which decision record names the reason? |
| STD-A3 | Code has four layers, and dependencies point inwards | The rules then run in a test without a server or a database | Does a business rule import a database, a clock, a network call or a screen? |
| STD-A4 | The boundary is a check, not a habit | A habit is forgotten under pressure | Which check fails when the domain imports an adapter? |
| STD-A5 | One typed contract describes each request and answer | Form, server and documentation cannot drift apart | Does each side know the unit, the currency, the version and the meaning of "absent"? |
| STD-A6 | Each store has one writer | Two writers need the same rules twice | Who else writes this table? |
| STD-A7 | Look, structure and logic are separate | A new look then changes no behaviour | Change one look value. Does the command that is sent stay the same? |
| STD-A8 | One rule has one owner | Two copies of a rule give two answers | Who says yes, no, how much or until when? Does another part work it out again? |

The four layers of STD-A3. Interface and Adapters are both outside, Application is next, and Domain is innermost:

1. **Interface** reads the input, calls one use case and shapes the answer.
2. **Application** holds the use cases, the permission checks and the transactions.
3. **Domain** holds the business rules. It has no input or output and no clock: time comes in as a value.
4. **Adapters** reach the database, files, mail and outside services. Each one fulfils an interface that an inner layer declares.

## 2. When a part splits off

One of these reasons holds and stands in a decision record:

- **Trust.** It holds a secret or personal data that its neighbours must not reach.
- **Failure.** Its outage or overload must not stop the rest.
- **Load.** Its load differs by a factor of ten or more.
- **Release.** Another team or an outside party ships it on its own schedule.

The split keeps the interface and its contract tests, so callers do not change. It never cuts through a transaction that must succeed or fail as a whole.

## 3. Data and writes

| # | Rule | Why | The reviewer asks |
| --- | --- | --- | --- |
| STD-A9 | A screen is never a control. The server checks every write | A person can call the server without the screen | What happens when this call comes without the page? |
| STD-A10 | Access is denied unless a rule allows it: per operation, object and field | A check of the operation alone lets a hidden field through | Who may send this field? |
| STD-A11 | A record that people edit carries a version number | Two windows are two editors, and the later save would erase the earlier one | Save from two windows. Is the second refused, with who changed what? |
| STD-A12 | A conflict is never merged in silence, and nobody locks a record | A lock lasts as long as a forgotten window | What does the second person see? |
| STD-A13 | A repeated command has one effect | Networks lose answers, and people press twice | Lose the answer after a success and send again. What is stored? |
| STD-A14 | A change that must be proved later is a new row | An edited history proves nothing | Can last month's state be shown as it was? |
| STD-A15 | Rules that the business changes are data. Safety limits stay in code | A setting must not switch off a safeguard | Can this value be set so that the limit disappears? |

A version number is better than a time stamp for STD-A11. Two saves can fall in the same millisecond, and the clocks of two servers differ.

## 4. Faults

| # | Rule | Why | The reviewer asks |
| --- | --- | --- | --- |
| STD-A16 | Each important function has a safe state. For money and personal data it is "stop" | Going on with half the facts does the harm | What happens to money and personal data when this fails halfway? |
| STD-A17 | A degraded mode has a name, a way in, a message and a way out | Otherwise the app fails in a way that nobody designed | What still works when this service is down? |
| STD-A18 | Every outside call has a time limit. Only a call that is safe to repeat is retried | Retries without a limit make an outage larger | How long does the person wait at most? |
| STD-A19 | A fault is produced on purpose in a test, never in live | A mode that was never entered is a guess | Which test makes this service fail? |
| STD-A20 | One id follows a request through every part | A fault can then be traced from one line | Can the path of one request be read from the logs? |

## 5. Choices over time

| # | Rule | Why |
| --- | --- | --- |
| STD-A21 | A prototype leaves out functions, never quality | Architecture, design, tests, security and compliance added later mean a rewrite |
| STD-A22 | An open question gets a safe default and a row in the provisional register | Work goes on, and the row names what changes the choice without a rewrite |
| STD-A23 | A young or replaceable library is used in one place only, with an exact version | Replacing it then touches one folder |

## 6. HTTP

How STD-A11 (STD-A24, STD-A25) and STD-A13 (STD-A26) read over HTTP, and one rule for every app (STD-A27):

- **STD-A24.** A read returns an `ETag` with the version.
- **STD-A25.** A change of an existing record without `If-Match` gets 428. A change with an old version gets 412, with who saved, when, and which fields changed.
- **STD-A26.** A command carries an `Idempotency-Key`, one per opened form. The same key returns the stored answer. The same key with another content gets 422.
- **STD-A27.** A `GET` never writes. Two writes are allowed there and need no exception: the audit line of a read, and a rate counter.

## 7. Size to the project

A small app with one user needs STD-A1 to STD-A9, STD-A16, STD-A18, STD-A21 to STD-A23 and STD-A27. The other rules start with their reason:

| Starts when | Rule |
| --- | --- |
| The app has more than one role | STD-A10 |
| Two people, or one person in two windows, can edit the same record | STD-A11, STD-A12; over HTTP also STD-A24, STD-A25 |
| A command moves money, sends something out or creates a record | STD-A13; over HTTP also STD-A26 |
| Someone must be able to check a past state | STD-A14 |
| The business changes a rule without a release | STD-A15 |
| An outage of one service must not stop the others | STD-A17, STD-A19 |
| A request passes through more than one part | STD-A20 |

The specification names a rule that does not apply yet, and why.
