# Lessons

One file per lesson: the measured fact, the failure mode, its root cause and the step that avoids it. Method: [pdca.md](../pdca.md) (rules s. 16). The lessons are the input of the Act step: a Method thread turns them into rule, gate or test changes, each with a decision record. Template: [templates/lesson.md](../../templates/lesson.md).

Triggers: T1 finding with a process cause, T2 escaped defect, T3 failed or misleading step, T4 recurrence. Status: Open, Adopted, Knowledge, Withdrawn.

The table below is checked against the files by `checks/lessons.test.mjs` (NF-OPS2). Add a row in the same commit as the file. Keep the title, trigger and status equal to the file's. L001 to L011 are inherited from the first project of the loop.

<!-- index: start -->
| ID | Lesson | Trigger | Status |
|---|---|---|---|
| [L001](L001-d1-compound-select.md) | D1 refuses a long compound SELECT | T3 | Adopted |
| [L002](L002-cloud-clone-shallow.md) | The cloud clone is shallow, so history checks see a fake root | T3 | Adopted |
| [L003](L003-requirement-row-with-its-test.md) | A requirement row must land in the same PR as its test label | T3 | Adopted |
| [L004](L004-mocks-answer-badly-too.md) | A model refusal was read as an unreadable answer | T2 | Adopted |
| [L005](L005-second-entry-point-missed-guard.md) | A new entry point skipped the guard of the old one | T2 | Adopted |
| [L006](L006-assert-the-stored-result.md) | A button only closed its notice and changed no data | T2 | Adopted |
| [L007](L007-connector-no-assets.md) | The deployed-code read holds the Worker script only, not the page assets | T3 | Adopted |
| [L008](L008-docs-commit-rebuilds.md) | Every docs commit on main redeploys the Worker | T3 | Adopted |
| [L009](L009-merges-share-one-build.md) | Quick merges can share one build, so an earlier merge commit has no build check | T3 | Adopted |
| [L010](L010-jitter-preload-flakes.md) | Async call-order flakes need a delay to reproduce | T1 | Adopted |
| [L011](L011-threads-cannot-reach-previews.md) | Cloud threads could not reach the Preview host, so prelive checks could not run | T3 | Adopted |
<!-- index: end -->
