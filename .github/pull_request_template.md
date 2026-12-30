<!-- Open as a draft before the first code commit with the stop point filled (rules s. 7).
     Fill the report before marking it ready. The workflow "PR gates" checks the headings. -->

Spec: <link to docs/specs/...>. Feature: F0xx, pull request <n> of <m> of its feature slice. Fixes #<n> (for a finding).

Claims: <team mode only: the line that `npm run claim` printed, or "none" with a reason; otherwise delete this line>

Open faults: <for a feature: date of the daily count that was read, or "counted on GitHub" with the time, fault_high, fault_medium (rules s. 8); otherwise delete this line>

Merge word: <before the merge: the owner or the coordinator, date and time, a link to the message or "rules s. 3", for commit <id>>

Prelive check: <before the merge: "run at <id>", or "skipped by <name>, because <reason>, tested after the merge by <what>">

## Stop point

1. Truth table. <each input condition, each combination that matters, the expected result>
2. Who else calls this. <every caller of each changed function, and what it expects>
3. Which two mutations should fail. <the remove mutation and the narrow mutation>
4. What the comments promise. <each comment or doc line touched that states a behaviour>
5. Boundary card. <a change across a component or a contract: fill the four facts; otherwise put one line here: No boundary crossed, a colon, and the reason>
   - Owner of the rule: <the document and section, or the module, that states the rule this change touches>
   - Expected impact: <what changes on the other side, and what stays the same>
   - Proof: <the test or check on each side that shows it>
   - Uncertainty: <what was not checked, or none>

## What changed

<in the words of the page or the user>

## Tests

<commands run and their counts; the mutation block of each fix>

Real counterpart: <for each new or changed call between two of our own parts, the test that runs the called part's real code; or "no such call">

Visible result: <for each button on a changed screen, the browser test that proves its result is visible; or "no changed screen">

Broken on purpose: <each new or changed protection, the change that removed it, and the test that failed; name a layer that no test sees; or "no protection changed">

Next step: <the test that goes one step past the event: the next message, the second file, the retry, the next day; or "no step follows">

Count in, count out: <for an alert, a job or a measurement, the number sent and the number found; or "none changed">

Simulator limits: <what each simulator used here cannot show, and where that is tested or open; or "no simulator">

Harm rows: <the new text of each row of docs/verification/must-never-happen.md that this changes; or "none touched">

## Trace

<the rows of `npm run trace` that this PR touches>

## Screenshots

<before and after at each width of loop.config.json, for a page change; or "No visible change:" with a reason>

## Suites not run

<and why>

## Migrations

<file, SHA-256, applied to prelive (time, count after), applied to live (time, count after); or "None">

## Not in the slice

## Choices to confirm

## Not covered by the tests

Diagrams not affected: <a reason, or delete this line and change the diagram (rules s. 18)>
