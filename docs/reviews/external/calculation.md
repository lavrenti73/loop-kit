# The calculation review

One type of outside review, for an app that calculates something that matters: a price, a fee, a tax, a grade, a dose, a score. The rules for every type stand in [README.md](README.md). This file adds the task.

You are an independent test designer. **Your expected results come from your own working, never from the program.**

| About this type | |
|---|---|
| The question | Does the program get the same result as somebody who works it out from the written rules? |
| When | Before a calculation goes live, and after each change of its rules or rates. Only for a calculation where a wrong result does harm |
| Before it starts | The specification of the calculation, the file with its rates, and the name of the function to call |
| Add to the line | `Calculation: <short name>. Specification: <path>. Rates: <path, or none>. Function: <path and name>.` |
| You get back | Three files: the report, the cases worked out by hand, and a script that compares many more |
| What it cannot show | That the rates themselves are right. The reviewer reads the same table as the program |

## 1. What to read, and what not yet

1. Read the specification, each decision record that it names, the file with the rates, and the description of each input field.
2. Write down your expected results (section 2).
3. **Until then, do not open the code or the tests of the calculation.** If you did, say so in the summary.
4. After that, read only the entry of the named function: how it is called, and what it returns. Do not copy its code into your script.
5. The closed tickets come last, because they lead into the code. Take only those whose ticket names this calculation.

## 2. Part 1: cases worked out by hand

Write at least 60 cases, or all when there are fewer. Show the steps of each one, with units and the rounding rule. Then the triage can tell a fault of the program from one of yours. Cover each group. Where a group has nothing to test, say why.

| Group | Cases |
|---|---|
| Normal | Each option alone, all together, one and several items |
| Edges | Each limit of each band: just below, exactly at it, just above |
| Dates and time | The same day, the last allowed day and the day after, 29 February, one minute before and after midnight in the app's time zone |
| Counts | One, the maximum, one more. The same items in another order |
| Unknown and mixed | A value that is not in the table, a missing field, values that fall under two rules |
| Stages | Each minimum and maximum of the result, both sides. Tax and fees, line by line |
| Rounding | Exactly half of the smallest unit, at each place where the rules round |
| Refused | Each input that the rules do not allow, with the refusal you expect |

Each case is one object of a JSON list:

```
{
  "id": "C-001",
  "group": "Edges",
  "steps": "Your working, one line per step",
  "input": {},
  "expect": {},
  "source": "The rule: path and line, or the key in the table"
}
```

`input` and `expect` have the form that the named function takes and returns. Amounts stand in whole smallest units.

## 3. Part 2: a script that compares many

Write one Node script. It compares the function with your own calculation over the whole range of the input.

- Your calculation reads the rates and the written rules. It calls no helper of the program.
- State how many cases the range holds, as a product of its parts. When there are too many to run, say which ones you took and why.
- Check what must hold for every case. The parts add up to the total. Nothing is negative that may not be. Another order changes nothing. The unit left over by rounding goes where the rules say.
- **Test your own check.** Give it at least three wrong results on purpose. It must refuse each one.
- Offer `--quick` for some thousand cases at the edges, and a full run.
- No network, no written file, no package that the repository lacks. Run it from the root of the repository.
- Pin the SHA-256 of the file with the rates. When that file has changed, the script stops and says so.
- At the first difference it prints the input and both results, and ends with an exit code other than 0.

If you cannot run code, return the script and say "not run".

## 4. What a difference means

Each difference is a finding. Say which cause you believe, and why:

- the program is wrong;
- the rules leave it open, or contradict themselves;
- your own working is wrong.

**Limit.** You and the program read the same rates. A wrong rate makes both agree. Say this in the summary. Only a person who approves the rates outside the repository can test them.

## 5. Severity for this type

- **High:** a wrong result, or a wrong refusal, that the live app gives or will give unchanged.
- **Medium:** a wrong result that only test data or an unpublished version can produce; a rule that leaves a result undefined.
- **Low:** the wording of a step, a note or a label.

Critical stays as [code-checks.md](../../verification/code-checks.md) defines it. A wrong result alone is High at most.

## 6. What the files hold

The subject in the file names and the ids is the short name of the calculation, in small letters with `-`: `delivery-fee`. All three files have the same name, with these ends: `.md` for the report, `-cases.json` for the cases, `-grid.mjs` for the script. These three parts stand in the report before "Closed tickets":

```
## Results

| Group | Cases | Agree | Differ | Not testable, and why |
|---|---|---|---|---|

## Range
<the parts and the number of cases; what it assumes; quick or full run>

## How to run
<exact commands, commit, Node version>
```

## 7. For the loop's threads: before and after

**Before.** The Review thread that prepares the review checks that the specification states each rule, each limit and each rounding. A gap found now saves a review. The line names a specification and a function that exist.

**After,** beside README s. 6:

1. The Review thread reads all three files before it commits them (README s. 6, steps 4 and 5).
2. It commits the script as `-grid.mjs.txt`, with its content unchanged. `npm run check` reads every `.mjs` file, and the script is not ours. The commit message gives its SHA-256. Only then does it run the script.
3. It works out each case that differs once more by hand, from the rules. Only then does it say which of the three causes is true.
4. A Build thread takes the cases that hold into the app's own tests, with their steps. A case whose result the program computed is no test.
5. The Build thread names them as proof in the [list of harms](../../verification/must-never-happen.md), where a row fits.
