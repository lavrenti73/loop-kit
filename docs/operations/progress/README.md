# {{APP}}: daily count

Totals of the project's issues, one row per day. Rules: [rules.md](../../rules.md) s. 8 (tickets, limit on open faults) and s. 14. The files hold numbers only; the state of each issue is on GitHub.

{{OWNER}}'s page with the graphs: link to add at set-up (SETUP.md, step 9).

Door of roses, the trace map: link to add at set-up (SETUP.md, step 9).

The testing questions: link to add at set-up (SETUP.md, step 9).

The questions of each role: link to add at set-up (SETUP.md, step 9).

The outside reviews: link to add at set-up (SETUP.md, step 9).

{{OWNER}}'s card for an incident: link to add at set-up (SETUP.md, step 9).

## Files

| File | One row per | Columns |
|---|---|---|
| `daily.csv` | Day | `date, counted_at, complete, opened, closed, open, open_critical, open_high, open_medium, open_low, open_unrated, fault_high, fault_medium, fault_low, fault_unrated, findings, findings_without_issue, note` |
| `issue-kinds.csv` | Open issue | `issue, kind` |
| `findings.csv` | Finding of an outside review | `finding, review, file, reviewer_rating, issue` |
| `closed-tickets.csv` | Closed review ticket that waits for a second look | `issue, group, severity, activity, closed_at, closed_as, last_verdict, title` |
| `verifications.csv` | Verdict on a closed ticket | `issue, checked_at, commit, verdict, evidence, our_result, decided` |

- `date` is the day in {{OWNER}}'s time zone ({{TZ_LABEL}}); `counted_at` is the time of the count, in UTC. `complete` is `yes` when all events of that day were read and every open issue has a kind, else `no`.
- `opened` and `closed` cover that day. `open` and the `open_*` columns are read at `counted_at`: all open issues without pull requests. The count runs the next morning, so `open` can differ from the day before plus `opened` minus `closed`. The `fault_*` columns cover open issues of kind `fault`; `fault_high` includes Critical.
- `findings` is the number of rows of `findings.csv`. `findings_without_issue` is the number of those rows with an empty `issue`. Both are 0 while no outside review exists.
- `closed-tickets.csv` is written by `npm run closed-tickets`, before an outside review starts. `verifications.csv` is written by the thread that triages that review ([external reviews](../../reviews/external/README.md) s. 6). The daily count changes neither.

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

- **What counts:** open issues of kind `fault`. Critical counts as High. Every other kind does not count.
- **Shown apart, not counted:** Highs of kind `legal` or `release`, because a fix batch cannot solve them. Each must be closed before the first live release. Faults with no rating yet (no `severity:` label) are also shown apart, and each is put to {{OWNER}} for rating.
- **When the count is missing or old.** The newest row's `counted_at` may be more than 24 hours ago, or its `fault_*` cells empty. The coordinator then counts the open issues of kind `fault` on GitHub itself, and tells {{OWNER}} that the daily count did not run. A High filed or fixed since the row was written is taken into account as well.

## The count, each morning

1. Bring `main` up to date. Read the open issues, without pull requests, and the open, close and label events since the last row.
2. Open each new issue without a kind and sort it into `issue-kinds.csv`. Remove the rows of closed issues. The sorting is Claude's, and the page says so.
3. Compare the findings in the files of outside reviews (`docs/reviews/external/`) with `findings.csv`; add the missing rows.
4. Add yesterday's row to `daily.csv`, and rows for days that are missing before it.
5. Run `npm run trace -- --write`. This is the only place that writes `docs/verification/trace-matrix.md`. When a gate fails, undo the new matrix with `git checkout -- docs/verification/trace-matrix.md` and name the gate in the morning line. The only other run is the first one at set-up (SETUP.md step 2).
6. Commit the matrix and the three files straight to `main`, in one docs commit that holds nothing else. SETUP.md step 4 keeps such a commit from deploying.
7. Redraw the page, a Claude Artifact, from `daily.csv` and publish it again under the same link: opened, closed and open per day; open by severity; the distance to the limit; the findings without a ticket. Beside them, list the open Highs of kind `legal` and `release` from step 1.
8. Refresh Door of roses ([vv-method](../../verification/vv-method.md) s. 12), when anything but this folder and the trace matrix changed on `main` since the commit its page names. Run `npm run roses`, then publish `dist/door-of-roses.html` again under the same link, private to {{OWNER}}.
9. Refresh the page of the testing questions ([test-questions.md](../../verification/test-questions.md) s. 4), when that file or `testing-strategy.md` changed since the commit its page names. Run `npm run questions`, then publish `dist/test-questions.html` again under the same link, private to {{OWNER}}. When the command names a row that breaks the form, it writes no page: name the row in the morning line.
10. Refresh the page of the role questions ([role-questions.md](../../requirements/role-questions.md) s. 5) in the same way, when that file changed since the commit its page names. Run `npm run role-questions`, then publish `dist/role-questions.html`.
11. Refresh the page of the outside reviews ([external reviews](../../reviews/external/README.md) s. 7) in the same way, when `docs/reviews/external/`, `docs/requirements/norms.md`, `closed-tickets.csv` or `findings.csv` changed since the commit its page names. Run `npm run outside-reviews`, then publish `dist/outside-reviews.html`.
12. Refresh {{OWNER}}'s card ([incidents.md](../incidents.md) s. 8) in the same way, when that file or the platform package's `recovery.md` changed since the commit its page names. Run `npm run incident-card`, then publish `dist/incident-card.html`. When a step for {{OWNER}} changed, the morning line asks them to print it again.
13. The coordinator posts one line to {{OWNER}}: issues opened, closed and still open. It adds the pause, when the limit is passed. From Tuesday on it adds "weekly run missing" when the week has no run log issue. A count that failed says so in the same line: "FAIL", with the step.

## Rules for the count

- An empty cell means "not counted", never 0.
- A past day is rebuilt only from GitHub's open, close and label events. What cannot be known is left empty, not estimated.
- A jump that is not a new fault gets a note on that day, such as old findings that receive their tickets.
- A cell that holds a comma is quoted.
- In team mode the count runs in {{OWNER}}'s project only. The other coordinators read `daily.csv` on `main`.
