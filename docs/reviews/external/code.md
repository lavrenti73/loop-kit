# The code review

One type of outside review. The rules for every type stand in [README.md](README.md). This file adds the task.

| About this type | |
|---|---|
| The question | Which input or which moment gives a wrong result, loses data, or costs more than it should? |
| When | Before the first live release. Then after a large change, or each quarter |
| Before it starts | Nothing more |
| Add to the line | Nothing |
| You get back | One file: the faults, then what is slow or expensive, then where the code breaks our own standard |
| What it cannot show | Whether the code does what people need. It is read against what we wrote down |

## 1. What to read

`src/`, `migrations/`, `scripts/`, `packages/*/scripts/`, and the tests in `checks/`. Start with the code that writes, pays, sends or deletes. Say where you stopped.

## 2. Part 1: faults

1. **Wrong results.** Which input or state gives one? Try empty, zero, very long, twice, and the edge of each limit.
2. **Writes.** What is left behind when the second of two writes fails? What happens when the same command arrives twice?
3. **Two at once.** Two requests, two windows, a job that starts while the last one still runs.
4. **Errors.** Which one is caught and forgotten? Which one tells the caller "done" although it was not?
5. **Only in the page.** Which rule does the server not check itself?
6. **Paid calls.** Which one can be repeated without a limit, or is paid again because its answer was not stored?
7. **Tests.** Which test passes on broken code?

## 3. Part 2: speed and cost

Look at six levels: the page, the calls between parts, the database, the calls to an AI model, the screens that people use all day, and the monthly bill.

- Say whether you **counted** (three calls in a row, read in the code) or **measured** (seconds, with the command). Never give a guess as a number.
- The limits are the project's own: the rows of [nfr.md](../../requirements/nfr.md) and "Longest accepted wait" in [project.md](../../standards/project.md).
- A finding here is Low, unless a written limit is broken. If no limit is written for something slow, put that under "Questions".

## 4. Part 3: our own standard

The reference is [code.md](../../standards/code.md) with the `standards.md` of each package in `packages/`. Use no other standard, and not your own taste.

- Judge first STD-C4 for every function that writes, and STD-C7 for every function with a check. Then STD-C8 to STD-C12.
- Skip what a tool already checks: `eslint.config.js` and `checks/rules.yaml`. An exception in [project.md](../../standards/project.md) is no finding.
- For a rule that is written twice, name both places.
- Each finding names the item, and what a reader would get wrong. It is Low, unless it causes a wrong result. Then it belongs in part 1.
- Report the 15 that matter most. Say how many more you saw for each item. This is the one exception to "report every finding".

## 5. Closed tickets

This type takes every row of the list, whatever its activity.

## 6. What the file adds

Findings of all three parts have one row of numbers. Each has one more line: `- Part: <fault | speed and cost | standard, with its item>`. These two parts stand before "Closed tickets":

```
## Code read

| Folder or file | Read in full, in part or not | Your judgement in one sentence |
|---|---|---|

## Standard: what was not listed

| Item | How many more | One example (path and line) |
|---|---|---|
```

## 7. For the loop's threads: after the review

Beside README s. 6:

1. A fault whose kind can return gets a rule or a test (activity A3).
2. A standard's item with many breaches is not fixed place by place. The Review thread proposes one fix batch, or a tool that finds them.
3. A question about a missing limit goes to {{OWNER}}. An Architecture thread writes the answer into the NF catalogue.
