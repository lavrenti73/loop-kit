# Design FMEA: the failure walk of a specification

Thread: "Design quality gates between phases". Status: asked for by the kit's owner on 2026-12-30. It took effect with [PR 49](https://github.com/lavrenti73/loop-kit/pull/49).

## The kit owner's words

- 2026-12-30, 11:59 CET: "design FMEA: take each step of a process and ask how it can fail, what happens then, and how we'd notice."
- 2026-12-30, 12:00 CET, on keeping design FMEA (the app) and process FMEA (our own work) apart: "better".
- 2026-12-30, 13:49 CET, on the card "Merge the design FMEA (PR 49) into The Loop?": "Merge it, skip the prelive check". The card named the choice on low failures.

## Facts given before

- The kit has the ratings of FMEA, the Action Priority and a risk register. Nothing walked through a design with them.
- The design review checked that the named risks are rated. It did not ask whether a failure was missing.
- A detection rating of 1 to 3 could stand in a design without any requirement behind it.

## Decisions

1. **Design FMEA comes into the kit** as a walk along the steps of a design, ending in rows of the risk register: [failure-walk.md](../risk/failure-walk.md).
2. **Two names stay apart.** Design FMEA is for the app, process FMEA for the steps of our own work. The second is a possible next part and is not here.

## Choices beyond the decisions, to confirm

- **The step is a message of a sequence diagram.** The drawings exist already, and a changed drawing shows at once which step was not asked. Not chosen: a list of parts, which says nothing about order and repetition.
- **Five words**, none, twice, late, wrong, too many. They are Claude's selection from the guide words of HAZOP.
- **A low O or D names a requirement.** O 1 or 2 and D 1 to 3 are promises, so a test must show them. D 4 or 5 names the step of the weekly run or the `check` issue.
- **Low failures stay in the specification.** Rules s. 17 ask for a register row for each risk. This choice reads a failure of priority L and severity 7 or less as recorded by its row of the walk. It gets a register row when it happens live. Not chosen: every row in the register, which would fill it with failures that nobody needs to decide on.
- **Severity 8 and more always goes to the register**, also at priority L. The scale of the kit rates a breached norm as 8, and before the first data of another person every such row is rated again.
- **A small feature** walks only the steps that reach outside the app.
- **It fails from M3 on.** Before that, the open questions are only reported.
- **F001**, the kit's example, was designed before the walk. It only reads.
- **One sentence was shortened** in rules s. 5, to keep the file under its limit. Section 8 holds the same rule.

## Norms and risks touched

NF-OPS40 (new). NORM table: IEC 61882 joins the row of the FMEA sources. RSK-10: the rules stay under 50 KB. Harms: none; the kit has no app.
