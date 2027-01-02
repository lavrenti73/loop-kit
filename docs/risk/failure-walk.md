# {{APP}}: failure walk (design FMEA)

The failure walk goes through a design step by step. For each step it asks how the step can fail, what happens then, and how we would notice. The answers stand in the specification, before anything is built. Rules: [rules.md](../rules.md) s. 8 and 17.

## 1. Result in short

- A **step** is one message of a sequence diagram that changes something, in the app or outside it.
- Each step meets **five words**: none, twice, late, wrong, too many.
- Each failure gets the ratings and the priority of [risk-management.md](risk-management.md) s. 5. Severe or important ones become rows of the [risk register](risk-register.md).
- A claim that a failure is rare or would be noticed names the **requirement whose test shows it**. That test causes the failure.
- `npm run failure-walk` prints the failures, the worst first, and the questions that nobody asked.

Without the walk, a risk enters the register only when somebody happens to think of it.

## 2. Two names: design FMEA and process FMEA

FMEA means failure mode and effects analysis. It exists in two forms, and they look at different things.

| Name | Asks | Here |
|---|---|---|
| Design FMEA | How can a part or a function of the app fail? | This document |
| Process FMEA | How can a step of our own work fail, such as a merge, a release or a restore? | Not in the kit yet. The rows `PRC` of the risk register hold such risks one by one |

**A process that the app carries out belongs here.** An order that goes from the page to the payment and then to the kitchen is a process. Each of its steps is a message of the design, so the walk takes them in order.

**A step that a person or a thread does to build or run the app does not belong here.** The program therefore leaves out pushes, builds and commands.

## 3. When, and who

1. **The Architecture thread** walks after gate C, when the drawings exist, and before the design review.
2. **The design reviewer** first picks the step that could do most harm. The reviewer walks it alone, without reading its rows, then compares. A failure that only the reviewer found goes back as a finding.
3. **{{OWNER}}** decides on the rows of priority H and M, as for every risk.
4. **After a change** of a drawing, the new or changed step is walked again. `npm run trace` names it.

A better design comes before a better rating. When a failure is bad, first ask whether another design makes it impossible or harmless.

## 4. The five words

| Word | Asks | Often forgotten |
|---|---|---|
| none | The step does not happen, or it fails | The step before it did happen: what is left half done? |
| twice | It happens again | The answer got lost, so the caller repeats a step that had worked |
| late | It happens, but after somebody stopped waiting, or in the wrong order | The page has already said "failed" |
| wrong | It happens with a wrong value, for the wrong person or on the wrong record | A unit, a time zone, an empty value that counts as zero |
| too many | It happens for many at once | Two people change one record at the same moment; a limit of the other side |

For a call between containers, Table K of [DG-12](../architecture/diagrams/DG-12-process.md) says who waits, how long, and whether the call is repeated. Start there for "twice" and "late".

The five are guide words in the sense of HAZOP (section 10). FMEA rates failures well, but it does not say how to find them. The words do that.

## 5. The table

It stands in the specification, section 9, under the heading "Failure walk".

| Column | Holds |
|---|---|
| Step | The diagram and the start of the message: `F012-S1 fetch.post /charges`. The words fit one message only; take more of them when two messages start alike. Steps that can only fail together stand in one cell, parted by a semicolon |
| Words | One of the five, or several with the same cause and effect |
| How it fails | The cause. Or `Cannot: <reason>`; the cells after it are then "-". "none" can never have "Cannot" |
| What happens then | The effect, followed to its end: a person, money, data. "The call fails" is not the end |
| How we would notice | Who notices, by what, and how soon. For D 4 or 5 it names the step of the weekly run (`R5`, `R-RSK`) or the `check` issue |
| S, O, D | The ratings of [risk-management.md](risk-management.md) s. 5.1 to 5.3, with the controls that the design has |
| AP | The priority of s. 5.4 there; `C` when S is 10 and the harm reaches others |
| Held by | The requirements (`F012-R4`, `NF-`) whose tests show what O and D claim, or "none" |
| Risk | The row of the register, `RSK-21`, or "none". That row is open, and its "Source" names the feature |

**When a row goes to the register.** Priority C, H or M does. So does every failure of severity 8 or more, because its low priority rests on a control that can break. The other failures, of priority L and severity 7 or less, stay in the specification only. [risk-management.md](risk-management.md) s. 3 holds this exception.

**When "Held by" must name something.** O 1 or 2 says that a control prevents the failure. D 1 to 3 says that a check or an alarm finds it. Both are promises of the design. So a requirement states them, and its test **causes the failure** and looks whether the promise holds ([vv-method.md](../verification/vv-method.md) s. 13). The label of that test names the joint and the word, `F012-J1 twice:` ([integration.md](../verification/integration.md) s. 4). How to cause it on the prelive copy: [test-recipes.md](../verification/test-recipes.md) s. 6. Without a requirement, rate O 3 or higher and D 4 or higher.

**D 4 or 5 names who looks.** The weekly run or a scheduled manual check finds the failure, so the cell says which one. When nothing is known, D is 6 or higher ([risk-management.md](risk-management.md) s. 5.3).

**Two ratings of one risk.** The walk keeps the rating of the design. The register keeps today's rating, which later weeks change.

## 6. Example

An invented cake shop charges a customer through a payment provider. The ratings are for illustration.

| Step | Words | How it fails | What happens then | How we would notice | S | O | D | AP | Held by | Risk |
|---|---|---|---|---|---|---|---|---|---|---|
| F012-S1 fetch.post /charges | none | The provider is down | No order gets through; the customer sees "please try later" | An alarm within a day, F012-R5 | 5 | 7 | 3 | M | F012-R5 | RSK-22 |
| F012-S1 fetch.post /charges | twice | The answer is lost after the charge, and the app asks again | The customer pays twice | The customer writes to us | 10 | 5 | 8 | C | none | RSK-23 |
| F012-S1 fetch.post /charges | late | The charge works after the page said "failed" | The customer has paid and has no order | The customer writes to us | 10 | 4 | 8 | C | none | RSK-24 |
| F012-S1 fetch.post /charges | wrong | Euros are sent where the provider expects cents | The customer pays a hundredth of the price; the shop loses the rest | The amount in the answer is compared, F012-R3 | 9 | 2 | 2 | L | F012-R3 | RSK-25 |
| F012-S1 fetch.post /charges | too many | Fifty orders in a minute; the provider refuses some | Some customers must press again | An alarm within a day, F012-R5 | 4 | 3 | 3 | L | F012-R5 | none |

The two rows of priority C change the design. The app sends the number of the order with each charge, so the provider ignores a repeated one. A daily comparison finds a charge without an order. The harm stays severe, so the rows stay C until the three safeguards of [risk-management.md](risk-management.md) s. 5.4 exist: a stop, an alarm at once and a runbook.

## 7. What the program checks, and what it cannot

`npm run check` and `npm run trace` fail (NF-OPS40, `checks/failure-walk.mjs`) when:

- a feature at M3 or above has a step that nobody asked all five words of;
- a row names a step that no drawing holds, for example after the drawing changed, or a name that fits two different messages;
- an answer is empty, or "Cannot" has no reason, stands for "none", or contradicts another row;
- the priority does not fit S, O and D, or C stands without severity 10;
- O 1 or 2, or D 1 to 3, stands without a requirement in force; or D 4 or 5 without the one who looks;
- a row that belongs in the register names no row there, a closed one, or one about another feature;
- a feature below M3 stands on the line of older designs.

Before M3 the report shows the open questions, and nothing fails.

**Which steps it asks for.** Every message that is not an answer and not one of these: a read, a sign-in, a push, a build, a command, a message of a part to itself. It lists the reads without a row. A reader adds those on which something is decided, such as a price or a permission.

**What it cannot see:**

- whether an answer is true, or a rating fair; the reviewer judges that;
- whether the test of "Held by" really causes the failure; the review of the code looks (rules s. 9);
- two failures at once. Where one cause stops several steps, walk them in one row. For a C risk, also ask which protections must fail together;
- somebody who wants to do harm; the [threat model](threat-model.md) asks that;
- a step that no drawing shows.

**Older designs.** The next line names the features whose specification was approved before this walk existed. A project that takes the walk over fills it once. When such a feature changes a drawing, its name leaves the line.

Designed before this walk: F001

## 8. Effort by harm

"Size" of the feature's aim ([phase-gates.md](../verification/phase-gates.md) s. 8) says how much is asked.

| Size | Steps that are asked |
|---|---|
| small | Only those that leave the app, because what has left cannot be taken back. Requests to the app itself, its database, its files and its Durable Objects stay inside; every other key counts as leaving |
| normal, sensitive | All that change something |

## 9. The walk must learn

When something fails live, the thread that writes the lesson looks for the failure in the walk ([pdca.md](../improvement/pdca.md) s. 6).

- **It was there, with a row in the register.** The ratings of that row are corrected: the failure was more frequent, or less visible, than we thought.
- **It was there, and stayed in the specification.** It gets its row in the register now, with today's ratings. The approved specification is a record and stays as it was.
- **It was not there.** The row is added, and the lesson says which word would have found it. Two failures that no word would have found are a reason to change the words.

## 10. Sources

- AIAG and VDA, *FMEA Handbook* (2019): design FMEA and process FMEA, the ratings and the Action Priority.
- IEC 60812:2018, failure modes and effects analysis.
- IEC 61882:2016, hazard and operability studies (HAZOP): the guide words. The five words here are Claude's selection for calls between parts of a program.

The app follows these texts; it is not certified against them.
