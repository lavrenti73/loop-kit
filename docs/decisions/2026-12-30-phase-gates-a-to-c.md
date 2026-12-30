# Gates between business needs, product needs, system requirements and architecture

Thread: "Design quality gates between phases". Status: asked for by the kit's owner on 2026-12-30. It took effect with [PR 38](https://github.com/lavrenti73/loop-kit/pull/38).

## The kit owner's words

- 2026-12-30, 11:25 CET: "independently of the those req, there are rules (or whatever we want to call them) that gatekeep going from one to the next phase". All requirements "need to be complete, testable falsiviable, consice, understandbale"; "we can live with some degree of uncertaintity but that because a risk register entry". Among the tools: "What the system can nover do".
- 2026-12-30, 11:34 CET, on the card "Prepare the requirements gates first, as one pull request for The Loop?": "Yes, requirements first".
- 2026-12-30, 12:04 CET, on the card "Merge the requirements gates A to C (PR 38) into The Loop?": "Merge it, skip the prelive check".

## Facts given before

- The kit's gates G1 to G8 ask whether each link exists. Only G8 looks at a text, and only at "Fails if" of a requirement.
- Nothing stood between the owner's idea and the needs, or between the needs and the specification.
- Nothing said how an open point may go on, except as a default in the provisional register.
- Of 21 criteria for these three steps, 6 existed, 10 in part, 5 were new (Claude's count on the proposal page).

## Decisions

1. **Three gates, A to C**, with 21 criteria in one file, [phase-gates.md](../verification/phase-gates.md). They are the same for every feature. The gates for design, integration and code come later, each with its own word of the owner. Not chosen: all gates in one pull request.
2. **An unknown passes only as an accepted risk**, with the observation that settles it and the point before which it is settled. Not chosen: a free remark in the specification.

## Choices beyond the decisions, to confirm

- **Letters, not numbers**, because G1 to G10 are the trace gates.
- **One row per passed gate**, not one per criterion. The row names only what found a fault, raised a false one, was accepted or does not apply.
- **Six criteria can never pass as a risk:** A1, B2, B4, B6, C1 and C2. They are kinds of fault that time does not settle.
- **The list of uncertainties is a table of its own** in the risk register. The register's 18 columns stay as they are.
- **Four points to settle by:** Gate B, Gate C, Build, Live.
- **Three sizes by harm.** A small feature needs no table of qualities.
- **The nine qualities** are those of ISO/IEC 25010:2023.
- **Word lists only hint.** Open marks ("TBD") and a promise without a time do fail.
- **F001**, the kit's example, passed before the gates. A project lists its older features once, in its update, each with the last gate that its maturity stands for.
- **A norm "To set" is reported and stops nothing.** Not chosen: a failure, because one new candidate norm would then stop every push of documents.
- **The row of a gate names what was read,** so that a need added later cannot slip through. A changed wording is not noticed.
- **Updating the table "Gates" is no rewriting of a decision record.** Rules s. 6 say "A record is not rewritten". This choice reads that as the decisions and their reasons. The table is a log, so a gate that is passed again replaces its row there; git keeps the old one.
- **Three lines left the design review** in rules s. 8, because gate C holds them. One sentence on "Needs" left rules s. 5, because the template and s. 13 hold it.

## Norms and risks touched

NF-OPS34 (new). NF-OPS1: the trace model also reads "Not met if" of a need. RSK-10: the rules stay under 50 KB. Harms: none; the kit has no app.
