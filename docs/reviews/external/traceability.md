# The traceability review

One type of outside review. The rules for every type stand in [README.md](README.md). This file adds the task.

The project's own gates prove that a link exists (`npm run trace`). They cannot tell whether it is true. That is your task.

| About this type | |
|---|---|
| The question | Does each thing we promised lead to code and to a test that really checks it? |
| When | Before the first live release. Then each quarter, or after a feature with many requirements |
| Before it starts | Nothing more |
| Add to the line | Nothing |
| You get back | One file: promises without code, code without a promise, tests that do not check what they say, and texts that contradict each other |
| What it cannot show | Whether we promised the right things, and whether a test would notice a fault. The type `verification` tests the second |

## 1. What to read

`docs/requirements/`, `docs/decisions/`, `docs/specs/`, `docs/verification/`, the tests in `checks/` and `packages/*/checks/`, and `src/`. The form of each link: [vv-method.md](../../verification/vv-method.md) s. 3 to 5.

Do not report what a gate already reports. If you can run code, run `npm run trace` first, and say what it gave.

## 2. Five questions

1. **Need to requirement.** Does each need reach a requirement that would meet it? Is a part of the need lost on the way?
2. **Requirement to code.** Does the code do the whole requirement, or only the easy half?
3. **Requirement to test.** Read the body of the test, not its title. Does it check the measure that the requirement names? Would the requirement still be broken while it passes?
4. **Code to requirement.** Which behaviour did nobody ask for? Start with what writes, sends, pays or deletes.
5. **Text to text.** Which two documents state one rule, one number or one name differently? Say which one the code follows.

Take the newest features first, then the rows of [nfr.md](../../requirements/nfr.md). Say where you stopped. Thirty links that you read to the end are worth more than all links read by title.

## 3. The verdict for each link

| Verdict | Use it when |
|---|---|
| True | The code does it, and the test checks the named measure |
| In part | A part of the requirement has no code or no test. Name the part |
| Wrong link | The test or the component is about something else |
| No code | Nothing does it, and the requirement does not say that it is planned |
| Cannot be seen | It is checked by a person or in the cloud |

"In part", "Wrong link" and "No code" are findings. Report one finding per cause.

## 4. What the file adds

These two parts stand before "Closed tickets":

```
## Links

| Requirement | Code (path and line) | Test (path and line) | What the test checks | Verdict |
|---|---|---|---|---|

## Nobody asked for

| Behaviour (path and line) | What it does | Which requirement it may belong to, or none |
|---|---|---|
```

## 5. For the loop's threads: after the review

Beside README s. 6:

1. A wrong link in a document is corrected by the type of thread that keeps the document (rules s. 1). A wrong label of a test is corrected by a Build thread. Nobody edits the trace matrix by hand.
2. Code that nobody asked for goes to {{OWNER}}, who decides whether it stays. If it stays, an Architecture thread writes the requirement. If not, a Build thread removes it.
3. Of two texts that differ, one stays, and the other points to it. The thread that keeps the second one changes it.
