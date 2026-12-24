# Coding standard (core)

This standard holds for every language. A tool enforces what it can prove. A reviewer judges the rest, and never repeats by hand what a tool checks.

A technology package says how each rule reads in its language and which tool checks it. The reviewer checks every rule for which the package names no tool. A project adds rules, makes one stricter or records an exception in [project.md](project.md).

## 1. The house rules

They lead over every public style guide.

| # | Rule | Limit | Why |
| --- | --- | --- | --- |
| STD-C1 | A function fits on one screen | Target 25 lines, limit 50, first to last line | A reader sees the whole function without scrolling |
| STD-C2 | A line is short | At most 100 characters | Two versions fit side by side in a review |
| STD-C3 | No reaching through objects | At most two steps: `a.b.c` passes, `a.b.c.d` fails. Read a part into a named value first | Code that knows the inside of a distant object breaks when that object changes |
| STD-C4 | One exit that undoes everything | See below | A failure halfway leaves no half-written data |
| STD-C5 | No nested ifs | No `if` inside an `if`. Return early, or use a switch or a lookup table. A row of `else if` has at most two conditions | Each level is one more condition to hold in mind |
| STD-C6 | At most two levels of loops | A third level becomes a function with a name | The same reason, and the cost of each level multiplies |
| STD-C7 | Test for the failure first, then stop | See below | The normal path stands flat and is read from top to bottom |

### STD-C4, for each function that writes

1. All its writes to one store stand in one transaction. A failure at any step undoes all of them.
2. One place turns a failure into an answer. No error path leaves the function around it.
3. Checks before the first write may return early.
4. A step that a database cannot undo, such as a payment or an email, is named in the function. It has its own answer for "this happened, a later step failed". It also has a retry that finishes the work, or a step that reverses it.
5. A test makes each write fail once. It then reads the store and the answer.

### STD-C7, the order of the checks

1. A check asks for the failure and leaves at once.
2. The normal path does not stand inside an `if` with the failure at the end.
3. A plain choice between two good answers is not a failure. There, `if` and `else` are fine.

Before. The good answer stands two levels deep, and the failure comes last:

```
if (order found) {
  if (order is open) {
    return close(order)
  }
}
fail "This order cannot be closed"
```

After. Each failure stops at once, and the good answer is the last line:

```
if (order not found) fail "There is no such order"
if (order is not open) fail "This order is already closed"
return close(order)
```

### How STD-C4 and STD-C7 fit

The border is the first thing the function starts: a write, a payment, an email.

- **Before it,** nothing has to be undone. Checks leave at once, from as many places as needed.
- **After it,** a check still asks for the failure first. It does not leave on its own. It raises an error, and the one exit of STD-C4 undoes the work and gives the answer.

## 2. What a reviewer judges

The house rules that no tool can judge come first: STD-C4 for every function that writes, STD-C7 for every function with a check, and the target of 25 lines in STD-C1. Then these five points.

| # | Point | The reviewer asks |
| --- | --- | --- |
| STD-C8 | Names say what the thing is, in the words of the project's glossary | Does the unit stand in the name where a mistake costs money, as in `amountMinor`? |
| STD-C9 | One function has one job | Can I say in one sentence what it does? Does a split follow the jobs, not the line count? |
| STD-C10 | No copied logic | Does this rule exist elsewhere? Then it is called, not written again |
| STD-C11 | Comments are true and give the reason | Did a changed behaviour change its comment? |
| STD-C12 | No error is ignored | Does each handler of an error handle it, log it or pass it on, and name what it expects? |

A package adds points for its own language.

**A finding** names the item, the file and line, and what a reader would get wrong. It is Low by default. It is higher only when it causes a wrong result. Personal taste is not a finding.

## 3. SQL

- **STD-C13.** Names are in `snake_case`.
- **STD-C14.** Money is stored in whole minor units.
- **STD-C15.** Every value is bound, never written into the text of a statement.
- **STD-C16.** A rule that must hold is a constraint or a trigger, not only code.
- **STD-C17.** An applied migration is never edited. A correction is a new migration.
- **STD-C18.** SQL stands only in adapters.
- **STD-C19.** Where STD-A11 applies, an editable row has `row_version`, starting at 1. A save updates the row only where the version is the one it read. Where STD-A14 applies, the same transaction writes the history row, and only when the row was changed.

## 4. Old code and exceptions

- **New and changed code follows the standard.** The reviewer reads the changed lines and the functions they stand in. Older code around them is not a finding of this pull request.
- **Old breaches are counted** per file and rule, in a list, once the package has a tool that counts them. A count may only fall. The lower count is written in the same change.
- **A renamed file takes its counts with it.** Old code is not rewritten inside a rename.
- **No comment switches off a rule with a number.** An exception needs a row in [project.md](project.md). The pull request says why, and {{OWNER}} decides.
- **A tool's rule without a number** may be switched off on one line only, with the rule's name and the reason. Review checks the reason.

## 5. Generated files and tests

Generated files are left out, named one by one. Tests follow the package's language rules. The house rules are counted for application code only.

A function that only describes a page has the length limit of its language package, in place of STD-C1.
