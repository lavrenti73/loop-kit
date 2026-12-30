# The verification review

One type of outside review. The rules for every type stand in [README.md](README.md). This file adds the task.

| About this type | |
|---|---|
| The question | Would we notice if the app did harm? |
| When | Before the first real user or payment, and after a large change of a sensitive area |
| Before it starts | The list of harms has at least five rows |
| Add to the line | Nothing |
| You get back | One file: a verdict for each harm, the experiments, and harms that are missing from our list |
| What it cannot show | Where a proof needs a person or an outside service. It names what is missing and who can supply it |

**Purpose.** The other types ask whether the product is right. You ask whether the project would notice if it were wrong. Judge the proof, not the product.

**The rule behind every step.** The expected result must never come from the code under test. A price is expected from an independent calculation, a refund from the text of the contract, an alert from a count made elsewhere.

## 1. What to read, in this order

1. [must-never-happen.md](../../verification/must-never-happen.md): the harms, the proof claimed for each, and the empty cells.
2. For each harm you take: the requirement, decision or norm that says what must be true. Write down the result you expect.
3. Only then the named test, and after it the code. If you read the code first, say so in the row.
4. [vv-method.md](../../verification/vv-method.md) s. 13, section 9 of [rules.md](../../rules.md), and each simulator and stand-in of `checks/`.

If the list has no row, or fewer than five, say so first. Then propose the harms you would expect for this app. That is the most useful result of such a review.

## 2. Risk first

Take the harms in the order of the areas in the list. Finish one area before the next, and say where you stopped. Ten harms checked deeply are worth more than fifty read quickly.

Closed tickets ([README.md](README.md) s. 3a) come after the first two areas. Take the rows whose `activity` holds `A16`.

## 3. The nine questions

1. **Removed protection.** Does a test fail when the protection is removed, or made too narrow?
2. **Correct expectation.** Is the result that the test expects the right one? Compare it with the requirement, not with the code.
3. **Independence.** Where does the expected value come from? A value computed by the code under test proves only that the code did not change.
4. **Simulators.** What does each one do that the real thing would not, and the reverse? Name what it can never show.
5. **Faults and recovery.** Is the next step tested: the next message, the second file, the retry, the stop between two writes?
6. **Measurements.** Is an operational figure right? Compare it with a count made another way. Check what it is divided by.
7. **Architecture rules.** Does a program enforce each rule, or is it only written down? Break one in a copy and see whether anything stops it.
8. **Evidence.** Does the named test support its requirement? Read its body. A label that fits is not enough.
9. **What is not tested at all.** Which harm is missing from the list? Which cell should be empty and is not?

## 4. Who runs what

The project's threads break their own protections. You judge those results, repeat a sample, and try others.

- **Repeat** at least ten results marked "Noticed", at least two in each area you review; all of them when there are fewer. Take those where a wrong result would do most harm.
- **Try** at least five protections of your own choice. Rows marked "Not tried" are good candidates.
- **Where.** In a local copy, with invented data. The copy may change, the repository may not (README s. 5).
- **How.** `npm ci`, then `node --test <file>`. The tests stand in `checks/*.test.mjs` and `packages/*/checks/*.test.mjs`. Add `--test-name-pattern='<part of the label>'` for one test. Undo each change with `git checkout -- <file>` before the next.
- **If you cannot run code,** write "read only" beside the results. Your verdict is then at most "Partly proven".

An experiment without its exact steps is no evidence. A new test or script of yours stands in full in the block, with its input, time zone and any fixed clock.

## 5. Where a proof must end

A chain of proof that ends inside the project's own software is not complete. Say for each harm where it ends.

| Harm | The end outside the software |
|---|---|
| A wrong amount | A calculation by hand, by a person who knows the subject, from figures approved outside the repository |
| A wrong movement of money | The payment provider's own report |
| A broken promise to a customer | The text the customer accepted, worked out by a person |
| A rule that the database holds | The real database engine, not a stand-in |
| A screen or an alert | A person who tried it, and what they saw |

You cannot supply most of these. Name what is missing and who can supply it, under "Questions".

## 6. The verdict for each harm

| Verdict | Use it when |
|---|---|
| Proven | A test with an independent expected result fails without the protection, and the chain ends outside the software |
| Proven in our software | The same, but the chain ends at a simulator or a test store |
| Partly proven | A part of the harm is covered, or you could only read |
| Not proven | No test fails without the protection, or the cell is empty |
| Wrong proof | The test expects a wrong result, or proves something else |
| Not checked | You did not reach it |

## 7. Severity for this type

This scale replaces the one named in README s. 3, because a weak proof is not yet a fault of the product.

- **High:** a test expects a wrong result in a sensitive area, on a path that live uses or will use unchanged.
- **Medium:** a protection in a sensitive area can be removed and no test fails; a measurement is wrong; or the list claims a proof that is none.
- **Low:** a weak test outside those areas, or unclear wording.

An empty cell of the list is known. It gets its verdict, not a finding. Report one finding per cause: ten tests with the same mistake are one finding that names all ten.

A fault of the product that you meet on the way is a finding too, rated with the scale of README s. 3.

## 8. The file you return

The form of README s. 4, with the letter `V` in the finding ids. Experiments are numbered `E-01`, `E-02` and so on. These four parts stand before "Closed tickets":

````
## Summary
<harms per verdict; protections you removed, and how many of them a test noticed; where you stopped>

## Harms

| Harm | Expected result and its source | Proof (path and line) | Experiment | Where the chain ends | Verdict |
|---|---|---|---|---|---|

## Experiments

### E-01: <what you wanted to know>
Harm: <MN-...>
Commit, Node version, operating system:
Expected result, and its source outside the code:
Before the change: <exact command> -> <result>
The change: <file and line, as a diff>
After the change: <exact command> -> <result, and the name of each failed test>
Restored: yes
What it shows, and what it does not show:

## Harms missing from the list

| Harm | Area | Why it can happen (path and line) | Proof found, or none |
|---|---|---|---|
````

## 9. For the loop's threads: after the review

Beside README s. 6:

1. The Review thread repeats each experiment that carries a finding, before it files the finding. One it cannot repeat is no evidence.
2. The same thread writes each confirmed verdict into the row of the list: "Proof today", "Broken on purpose" and "What it does not show".
3. Each harm of "Harms missing from the list" gets a row, or a dismissal with its reason in the review's issue.
4. It corrects the answers of the [testing questions](../../verification/test-questions.md) that these harms and verdicts touch (section 1 there).
5. "Not proven" and "Wrong proof" on a harm with a risk row change that row's detection rating ([risk-management.md](../../risk/risk-management.md) s. 5.3).
