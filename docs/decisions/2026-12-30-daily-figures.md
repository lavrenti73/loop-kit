# Daily figures: tests, night run, reviews and questions, counted by a script and drawn by a command

Thread: "Find places for the first project's tests in The Loop". Status: prepared as step 5, part 2, of the plan that the kit owner started on 2026-12-30. The merge is the kit owner's own decision: "Merge it", 2027-01-02, 15:05 CET, on the card in the project thread, for [PR 56](https://github.com/lavrenti73/loop-kit/pull/56). Merged at the commit that the reviewer had cleared, 24fb89af3851f3bc9387572de1a0cbde0be3e0a6.

## The kit owner's words

- 2026-12-30, in the list of what The Loop should take: "and the daily stats".
- 2026-12-30: "md files in github are for threads (AI) - the html pages are for humans."
- 2026-12-30: "so for a set of MD files, we have a human readable html".

## Facts given before the question

- The daily count held issues and findings only. It did not say whether the night run passed, how many tests there are, or what our own reviews miss.
- A Claude session drew the page with the graphs anew each morning. All other pages for people are made by a command and stand behind one start page.

## Decisions

- **Five figures more,** in a file of their own, `figures.csv`: the tests of the night with their minutes, the result of the night run, the findings of our own reviews, what got past them, and the questions that have an answer.
- **A script counts them** (`npm run count-figures`, NF-OPS44). The same day then gives the same numbers, whoever runs it. A figure that it cannot read stays empty and is named; it is never 0.
- **Minutes of the checks at GitHub** are counted for a private repository only, because a public one pays nothing. The price stays in the budget.
- **"Got past our own review" is a label.** The triage of an outside review decides it once per issue, with one of three labels. The script only counts.
- **The page is made by a command** (`npm run figures`, "Day by day"). It replaces the page that was drawn by hand and stands behind the start page.

## Choices beyond the decisions, to confirm

- Only faults rated Medium or higher count as past our review. Low ones would hide them.
- The row of a day holds the night run after it, which tests the state at its end. So the page of a morning shows last night. The first attempt counts. A second attempt that passes does not hide the first.
- The start page is published again every morning, because the figures change every day.

## Not chosen

- **More columns in `daily.csv`.** Every existing project would have to change its old rows, and one file would have two writers.
- **A number per person or thread.** It would measure who files most, not how good the app is.
- **The number of features built.** It needs a reading by hand, and nobody can check it.
- **An estimate for a day that nobody counted.** A gap says the truth.
- **A repository of the past states of the review issues,** to rebuild older days. The next day's row is enough.

## Risks

The figures rest on duties: a finding that no table holds, or a wrong label, gives a wrong number. RSK-10 (rules grow): no word in `docs/rules.md`; the method stands beside the files.
