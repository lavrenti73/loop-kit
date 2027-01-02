# Everything before the first live release

The body of a GitHub issue, label `severity: high`, kind `release` (SETUP.md, step 9). It joins what other documents ask for on that day, and adds no rule. Real users are all people except {{OWNER}}.

A Review thread fills the last column when {{OWNER}} names a time for the release: a link, a date, or "left out" with {{OWNER}}'s word. The coordinator shows the list to {{OWNER}} before the first real user gets access. It closes when no cell is empty.

| What | Asked for by | Done, or left out by whom |
|---|---|---|
| The other issues of kind `release` or `legal` are closed | rules s. 8 | |
| No High or Critical fault is open in running code | rules s. 8 | |
| No risk of priority C is open for a part that goes live. Each row with severity 8 or more is rated again | docs/risk/risk-management.md s. 5.4 | |
| No norm says "To set", and each norm that applies has its level | docs/requirements/norms.md s. 3 | |
| No line of the map of qualities is open with the point `Live`, unless {{OWNER}} accepted its risk | docs/requirements/quality-map.md s. 1 | |
| The list of harms is filled, and each empty cell is known to {{OWNER}} | docs/verification/must-never-happen.md | |
| Load test, stress test, attack test, forced fault, restore rehearsal: run as decided | docs/verification/testing-strategy.md s. 4 | |
| People from outside confirmed the calculation, the law and the ease of use | docs/verification/testing-strategy.md s. 4 | |
| Activities A6, A12, A13 and A15 are done | docs/verification/code-checks.md, "Rhythm" | |
| Outside reviews, each at {{OWNER}}'s word: architecture, code, compliance, security, traceability, verification. Calculation, when the app has one that matters | docs/reviews/external/README.md s. 2 | |
| {{OWNER}} has the page "When something goes wrong live" on paper or on a phone | docs/operations/incidents.md s. 8 | |
