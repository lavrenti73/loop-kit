# {{APP}}: joining the parts, one at a time

A **joint** is a connection between two parts of the app, or between the app and a service outside. Each joint is described before anything is built, and tested with the real neighbour when it is added. Only one joint is new at a time, so a failure has one suspect. Rules: [rules.md](../rules.md) s. 6, 8 and 9.

## 1. Result in short

- The **table "Joints"** of the specification holds one row per joint: what passes, in which unit, how much at most, and what "nothing" means.
- The rows stand in the **order of joining**. The next joint is added when the one above it holds.
- A joint **holds** when running tests try it with six words: joined, none, twice, late, wrong, too many. A word that cannot matter is left out with a reason.
- The last five words are those of the [failure walk](../risk/failure-walk.md). So a failure found in the design meets its test here.
- `npm run joints` prints the joints in order, and what no test has tried yet.

The table belongs to gate D, the tests to gate E ([phase-gates.md](phase-gates.md) s. 5a and 5b).

## 2. The table

It stands in the specification, section 6, under the heading "Joints".

| Column | Holds |
|---|---|
| Joint | The ID: `F012-J1`. Given once and never reused. Its place in the table, not its number, is the order |
| From, to | Two parts of the [catalogue](../architecture/components.md), the caller first. Name the module where it is known: `C3.src/pay.js, C1.Payments` |
| Call | The number of the call in Table K of [DG-12](../architecture/diagrams/DG-12-process.md), or `inside` for two modules of one container. Waiting, time limit and repetition stand there and are not copied |
| Messages | The messages of the sequence diagrams that cross this joint, by diagram and first words, parted by a semicolon. "-" for a joint `inside` that no drawing shows |
| What passes | The fields that matter, each with its unit, currency or time zone |
| At most | The largest number or size that may pass, and what happens above it |
| "Nothing" means | What an empty list, a missing field and a zero each mean to the receiver |
| Stand-in | What replaces the real neighbour in the tests. After the comparison of section 5: `compared 2026-01-31`. Or "none", when the tests run the real part; for an outside service that is its own test system |
| Left out | The words without a test, with the reason: `twice, late: it only reads`. Or "none" |

Two features that use one call have a joint each, because different things pass. The number of the call stays the same.

## 3. The order

1. **Business rules alone.** No database, no network, no clock. Nothing is joined yet, and nothing needs a stand-in.
2. **The use case** with its permissions, and what must succeed or fail as a whole.
3. **The database**, as the real engine in a test copy.
4. **Each outside service, one by one.** First its stand-in, then the provider's test system.
5. **The entry**: the address that a page or another program calls.
6. **The screen.**

**The riskiest joint comes first.** When the failure walk gives a joint priority C or H, try it before the others, with a thin version of its neighbours. Bad news about a payment provider then comes on the first day. `npm run joints` prints the worst failure beside each joint.

Several joints fit into one pull request. Each has its own commit, and its tests pass before the next one begins.

## 4. The tests

The label of a test starts with the IDs, then the words that it tries, then a colon:

```js
test('F012-J1 F012-R3 joined, wrong: 42.50 euros arrive as 4250 cents, and euros are refused', ...)
test('F012-J1 twice: a repeated charge with the same order number is ignored', ...)
```

| Word | The test causes | A fault that it finds |
|---|---|---|
| joined | Both parts at work, with a usual value, the largest one and an empty one | One side sends euros, the other reads cents |
| none | No answer, a refusal, an error, a stop halfway | The order stays "in progress" for ever |
| twice | The same message again, after the answer was lost | The customer pays twice |
| late | The answer after the time limit, or two messages in the wrong order | The cancellation overtakes the order |
| wrong | A value in another unit, for another person, or of an older form | The receiver stores it without a word |
| too many | Two at the same moment in both orders, and more than "At most" | The last cake is sold twice |

- **Both parts are real.** A test of a joint between two of our own parts runs the code of both (rules s. 9). It fails when the call breaks a rule of the called part, in a small feature too. Only a part outside the app has a stand-in.
- **A label names one joint.** One test for three joints would have three suspects.
- **"joined" and "none" are never left out.** Every connection can work, and every connection can fail.
- **A word that the failure walk describes is never left out.** What can happen by design is tried.
- **The expected result comes from the table**, not from the code ([vv-method.md](vv-method.md) s. 13).

Two questions have no word, so the reader of gate E asks them (criterion E6). What else does this joint touch? Who may use it, and is everybody else refused?

## 5. A stand-in is compared with the real part

A stand-in answers as we believe the provider does. The tests then prove our belief, not the provider's behaviour.

1. Send the same calls to the stand-in and to the provider's test system: one success, one refusal, one repeated call, one wrong value.
2. Compare the form of the answers, the codes and the units. A difference changes the stand-in first, then the code.
3. Write the day into "Stand-in". A call that costs money needs {{OWNER}}'s word first (rules s. 3).
4. Repeat it when the provider announces a change, and when the provider fails in a way that the stand-in does not know.

If a provider has no test system, criterion E5 passes as an accepted uncertainty, with a date. "Stand-in" then names the risk, `RSK-901`, so a joint that is added later is not covered by it. The reader of E5 also looks at each outside joint with "none".

## 6. When the next joint waits

- A word of this joint has no test, or its test fails.
- The table was wrong. Then the specification changes first, with {{OWNER}}'s word if it was approved (rules s. 8, step 3).
- Build broke the joint on purpose, and no test noticed.

## 7. Example

An invented cake shop takes an order. The charge is the riskiest joint, so it stands first.

| Joint | From, to | Call | Messages | What passes | At most | "Nothing" means | Stand-in | Left out |
|---|---|---|---|---|---|---|---|---|
| F012-J1 | C2.Worker, C1.Payments | K-3 | F012-S1 fetch.post /charges | The amount in whole cents, the currency as `EUR`, the number of the order | One charge per order, 500 euros; above it the app refuses before it calls | No answer in 8 s: unknown, never "not paid" | A mock of the provider, compared 2026-01-20 | none |
| F012-J2 | C2.Worker, C2.D1 | K-2 | F012-S1 d1.insert | The order, its time in UTC, the amount in whole cents | 40 lines per order; above it the page refuses | No line: the order is refused. An empty text on the cake: no text | none | late: the two inserts are one batch, and the request waits for it |
| F012-J3 | C3.src/order.js, C3.src/price.js | inside | - | Number of cakes, price of each in whole cents | 40 lines | No discount: 0, never an empty field | none | twice, late, too many: it only calculates |

`F012-J1` holds when its tests name all six words. Only then does the first test of `F012-J2` come.

## 8. What the program checks, and what it cannot

`npm run check` and `npm run trace` fail (NF-OPS45, `checks/joints.mjs`) when:

- a feature at M3 or above has a message between two parts that no joint names;
- a row lacks an answer, names a part, call or message that no document holds, or leaves out a word without a reason;
- a row leaves out a word that the failure walk describes;
- a joint has a test while one above it does not hold yet;
- a joint was passed at gate E, or the feature stands at M4, and a word has no running test. A skipped test does not count;
- gate E was passed and a stand-in was never compared, unless E5 was accepted as a risk;
- a label names a joint without one of the six words, or more than one joint.

Before M3 and gate D, a message without a joint is only reported. The other points hold from the first row on.

**What it cannot see:**

- whether a test does what its label says; Review reads it, and breaks one joint itself (criterion E4);
- whether a unit or a limit in the table is right;
- whether a row was moved down because its joint did not hold. The reader of gate E compares the order with the approved specification;
- a joint between two modules that no drawing shows. The report lists imports between files of `src/` without a joint, as a question to the reader;
- a fault that needs three parts at once. The tests of the whole app look for those.

**Sign-in and the steps of our own work** (a push, a build, a command) are no joints. A page that only reads is one, because a unit or an empty list can be misread there too.

## 9. Effort by harm

"Size" of the feature's aim ([phase-gates.md](phase-gates.md) s. 8) says how much is asked.

| Size | Words that are asked |
|---|---|
| small | Inside the app only "joined". A joint that leaves the app needs all six |
| normal, sensitive | All six |

## 10. Sources

- M. Pezzè and M. Young, *Software Testing and Analysis*, chapter 21, read in its slides: joining by threads, and the critical module first.
- ISTQB, Foundation Level syllabus 4.0, chapter 2: component integration testing and system integration testing. A joint inside the app belongs to the first, a joint with an outside service to the second.
- M. Fowler, [Contract Test](https://martinfowler.com/bliki/ContractTest.html): a stand-in is compared with the real service in a separate, regular run.

The six words, the order rule and the table are Claude's. The app is not certified against these texts.
