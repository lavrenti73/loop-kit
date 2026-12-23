# {{APP}}: register of recurring deletions

Rule: [rules.md](../rules.md) s. 2. A deletion of live data needs {{OWNER}}'s confirmation of that one change. A job that deletes on a schedule, a lifecycle rule and a time-to-live cannot ask each time. Each needs a yes from {{OWNER}} before it is built, a second before its first run on live data, and one row here. **What no row names is not covered.**

This file is the only place for these exceptions. Other documents link it and repeat no row, so that two copies cannot disagree.

## Register

| ID | What is deleted, and in which store | When | What must hold first, and what stops it | Record of each run | {{OWNER}}'s yes | State |
|---|---|---|---|---|---|---|

No row yet.

## How a row is kept

- **ID** `DEL-<n>`, given once, never reused.
- **What:** the exact tables, keys, buckets or prefixes, and the condition. "Old data" is no condition. The row also says what stays.
- **When:** the age or the date, and what the clock starts from.
- **What must hold first:** a check whose failure stops the run and raises an alarm. A job that cannot read what it must compare with deletes nothing.
- **Record:** each run leaves a line with OK or FAIL and its counts ([run-process.md](run-process.md) s. 4b). A platform rule runs without a line: it is read back after each change, and at each weekly run (R-DEL).
- **{{OWNER}}'s yes:** the date, the time and a link to the record with {{OWNER}}'s words.
- **State:** `Allowed`, `Running` with the date of the first run, or `Ended`.
- The first run on live data gets its own yes, after a dry run has shown the counts.
- A wider condition, a shorter time or another store is a new yes and a new row. Narrowing one needs none.
- The code names its row in a comment. Review reads the two side by side in A1; the weekly run reads each row again (R-DEL).
