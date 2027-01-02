# Incident <yyyy-mm-dd>: <what people notice, in plain words>

The body of a GitHub issue, labels `finding`, `severity: critical`, `activity: run`. Method: docs/operations/incidents.md. Counts, row numbers and versions only: no name, no address, no content of a person's data, no secret.

## At once

| Fact | Value |
|---|---|
| Reported | <time, {{TZ_LABEL}}>, by <who>: "<their words, without personal data>" |
| We became aware | <time: the first moment when harm was reasonably certain> |
| Live version at that moment | <version id, commit> |
| Position of the database at that moment | <bookmark, and the time it was read> |
| Leads | <thread>, which did not build the suspected release |

## The five steps

| Step | Done at | What was done | Read back |
|---|---|---|---|
| 1 Stop | | <the switch, its value before and after> | <the harm has stopped: the number or request that shows it> |
| 1 {{OWNER}} told | | | |
| 2 Go back | | <version before, version after; or "not a release"> | <the version that is live> |
| 2 Releases since fit the data | | <each release read, and what it changed in the database> | |
| 2 Releases blocked | | <commit of `release-block.json`; told to each open thread> | <the build was refused; the version is still live> |
| 3 Look | | <what is damaged, since when, how many, still growing or not> | <the queries> |
| 4 Repair | | <{{OWNER}}'s choice, with time and link; what was restored> | <count expected, count found, rows compared> |
| 4 Repeated after the restore | | <erasures; jobs, mails and payments compared> | |
| 4 Opened | | <{{OWNER}}'s word, with time and link> | |
| 5 Correction live | | <pull request; it removed `release-block.json`; without a correction: the word of {{OWNER}} that ended the block> | <live equals `main`> |

## Personal data

<"None involved", with the reason. Or: what kind, how many people, lost or seen by whom, the likely risk, and {{OWNER}}'s decision with its time: told or not told, and why.>

## What we learned

- Lesson: <link>
- Risk row: <RSK-n, old and new rating>
- Harm: <MN-n, or the new row>
- What in docs/operations/incidents.md did not hold: <or "nothing">
