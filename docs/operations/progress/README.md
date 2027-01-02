# {{APP}}: daily count

Totals of the project's issues, one row per day. Rules: [rules.md](../../rules.md) s. 8 (tickets, limit on open faults) and s. 14. The files hold numbers only; the state of each issue is on GitHub.

{{OWNER}}'s start page, with the graphs ("Day by day") and every other page behind it: link to add at set-up (SETUP.md, step 9).

## Files

| File | One row per | Columns |
|---|---|---|
| `daily.csv` | Day | `date, counted_at, complete, opened, closed, open, open_critical, open_high, open_medium, open_low, open_unrated, fault_high, fault_medium, fault_low, fault_unrated, findings, findings_without_issue, note` |
| `figures.csv` | Day | `date, counted_at, night_run, tests, tests_failed, tests_skipped, test_minutes, own_findings, own_findings_open, past_own_review, past_unsorted, test_questions, test_questions_proven, role_questions, role_questions_yes, check_minutes, highs_before_live` |
| `issue-kinds.csv` | Open issue | `issue, kind` |
| `findings.csv` | Finding of an outside review | `finding, review, file, reviewer_rating, issue` |
| `closed-tickets.csv` | Closed review ticket that waits for a second look | `issue, group, severity, activity, closed_at, closed_as, last_verdict, title` |
| `verifications.csv` | Verdict on a closed ticket | `issue, checked_at, commit, verdict, evidence, our_result, decided` |

- `date` is the day in {{OWNER}}'s time zone ({{TZ_LABEL}}); `counted_at` is the time of the count, in UTC. `complete` is `yes` when all events of that day were read and every open issue has a kind, else `no`.
- `opened` and `closed` cover that day. `open` and the `open_*` columns are read at `counted_at`: all open issues without pull requests. The count runs the next morning, so `open` can differ from the day before plus `opened` minus `closed`. The `fault_*` columns cover open issues of kind `fault`; `fault_high` includes Critical.
- `findings` is the number of rows of `findings.csv`. `findings_without_issue` is the number of those rows with an empty `issue`. Both are 0 while no outside review exists.
- `closed-tickets.csv` is written by `npm run closed-tickets`, before an outside review starts. `verifications.csv` is written by the thread that triages that review ([external reviews](../../reviews/external/README.md) s. 6). The daily count changes neither.

## The figures that a script counts

`npm run count-figures` writes `figures.csv`; nobody types into it. It reads GitHub and the files of the repository, and changes nothing on GitHub.

| Columns | Read from | Limits |
|---|---|---|
| `night_run` | The scheduled run of `nightly.yml` in the night after that day: started after the count before, up to this count. Its first attempt; of two runs, the bad one | `green`, `test failed`, `cut off`, `other step failed`, `failed for a cause not read`, `unfinished` (still running at the count; the next count reads it again) or `missing`. A count made before the hour of the night run finds none and writes `missing`; that run then belongs to the next row |
| `tests`, `tests_failed`, `tests_skipped`, `test_minutes` | The sums that Node's test runner prints in the log of that run | Tests of another runner are not in it. GitHub deletes a log after some time (90 days unless changed) |
| `own_findings`, `own_findings_open` | The rows of the issues "Review findings: …" ([code-checks.md](../../verification/code-checks.md), "Register"). Open: the cell "End" does not start with fixed, accepted, dismissed, refuted or unproven | A finding that nobody wrote into such a table is missing |
| `past_own_review`, `past_unsorted` | The issues that `findings.csv` names, by their labels | See below |
| `test_questions`, `test_questions_proven` | [test-questions.md](../../verification/test-questions.md): all questions, and those with the answer "Proven" | |
| `role_questions`, `role_questions_yes` | [role-questions.md](../../requirements/role-questions.md): all questions, and those with "Yes" under today | |
| `check_minutes` | The job times of every workflow run that started on that day, each job in whole minutes, rounded up | Private repositories only. Computed for the standard Linux runner, not read from the bill |
| `highs_before_live` | The numbers of the open issues of kind `legal` or `release` rated High or Critical; `none` when there is none | Needs the kinds of the same morning |

- **What got past our own review.** The triage of an outside review gives each issue one of three labels ([external reviews](../../reviews/external/README.md) s. 6, step 6). `past_own_review` counts the issues with `own review: missed` and a rating of Medium or higher. A dismissed one (`refuted`, `unproven`) does not count. `past_unsorted` counts the issues without such a label, and the missed ones without a rating. The Review thread of the triage sorts them. When some are left after its report, the coordinator gives them to the next Review thread.
- **A missing day** gets its row on the next run. The night run, the tests and the minutes are read for that day. The other cells stay empty, because GitHub shows only their present state.
- **What could not be read** leaves its cells empty. The script names it in a line "NOT COUNTED" and ends with exit code 1. The row is written all the same. The coordinator looks for the cause the same day. When it is an issue of our own reviews without a column "End", the coordinator gives the issue to the next Review thread, which adds the column.
- **To count a day again,** take the last row out and run the script again.

## Kinds

| Kind | Holds | Counts for the limit |
|---|---|---|
| `fault` | A fault in running code, on `main` | Yes |
| `tests` | A missing or weak test; an open `check` issue | No |
| `legal` | Legal work | No |
| `documents` | Documents and specifications; `reconcile` issues | No |
| `logs` | Run logs, `ops change` issues, the table issue of a review | No |
| `release` | Work for the first live release | No |
| `probably_fixed` | A fault whose fix is on `main`, not yet confirmed | No |

The page shows each High of kind `legal` or `release` apart from the limit: it must be closed before the first live release (rules s. 8).

## The limit on open faults

Rule: rules s. 8. The number is `limits.openMediumFaults` in `loop.config.json`.

- **When features restart.** When no High or Critical is open and the Medium faults are at or below the limit.
- **What counts:** open issues of kind `fault`. Critical counts as High. Every other kind does not count.
- **Shown apart, not counted:** Highs of kind `legal` or `release`, because a fix batch cannot solve them. Each must be closed before the first live release. Faults with no rating yet (no `severity:` label) are also shown apart, and each is put to {{OWNER}} for rating.
- **When the count is missing or old.** The newest row's `counted_at` may be more than 24 hours ago, or its `fault_*` cells empty. The coordinator then counts the open issues of kind `fault` on GitHub itself, and tells {{OWNER}} that the daily count did not run. A High filed or fixed since the row was written is taken into account as well.

## The count, each morning

1. Bring `main` up to date. Read the open issues, without pull requests, and the open, close and label events since the last row.
2. Open each new issue without a kind and sort it into `issue-kinds.csv`. Remove the rows of closed issues. The sorting is Claude's, and the page says so.
3. Compare the findings in the files of outside reviews (`docs/reviews/external/`) with `findings.csv`; add the missing rows.
4. Add yesterday's row to `daily.csv`, and rows for days that are missing before it.
5. Run `npm run trace -- --write`. This is the only place that writes `docs/verification/trace-matrix.md`. When a gate fails, undo the new matrix with `git checkout -- docs/verification/trace-matrix.md` and name the gate in the morning line. The only other run is the first one at set-up (SETUP.md step 2).
6. Run `npm run count-figures`, after steps 2 and 3. It adds yesterday's row to `figures.csv`. A line "NOT COUNTED" goes into the morning line.
7. Commit the matrix and the four files straight to `main`, in one docs commit that holds nothing else. SETUP.md step 4 keeps such a commit from deploying.
8. Refresh {{OWNER}}'s pages ([docs/README.md](../../README.md), "Files for threads, pages for people"). Run `npm run pages`, which draws the graphs too. Publish all files of `dist/pages/` again as one Claude Artifact under the same link, private to {{OWNER}}, with `index.html` as its first page. When the command names a row that breaks the form, it writes nothing: name the row in the morning line. When a step of the card for an incident changed ([incidents.md](../incidents.md) s. 8), the morning line asks {{OWNER}} to print it again. A line `note: figures:` about a night run that is not green, or about issues that are not sorted, goes into the morning line. A line `note: risks:` about a missing or hard plain line goes to the thread that wrote the risk, or else to the next Method thread.
9. The coordinator posts one line to {{OWNER}}: issues opened, closed and still open. It adds the pause, when the limit is passed. From Tuesday on it adds "weekly run missing" when the week has no run log issue. While releases are blocked (`npm run release-block`), it adds since when and the number of the record. If no open record explains the block, it says so and asks {{OWNER}} for the word to end it ([incidents.md](../incidents.md), step 2). A count that failed says so in the same line: "FAIL", with the step.

## Rules for the count

- An empty cell means "not counted", never 0.
- A past day is rebuilt only from GitHub's open, close and label events. What cannot be known is left empty, not estimated.
- A jump that is not a new fault gets a note on that day, such as old findings that receive their tickets.
- A cell that holds a comma is quoted.
- In team mode the count runs in {{OWNER}}'s project only. The other coordinators read `daily.csv` on `main`.
