# Code, screens and architecture get numbered standards in three layers

Thread: "Bring the design and coding standards into the loop". Status: text approved on 2026-12-23, 21:53 CET, by the kit's owner. It takes effect with [PR 22](https://github.com/lavrenti73/loop-kit/pull/22).

## The kit owner's words

- 2026-12-23, 21:47 CET: "ok because we did a lot of work [in the first project of the loop] about design standards and coding standards".
- 2026-12-23, 21:53 CET, on the card "Use this draft as the text of The Loop's standards?": "Yes, use the draft".

The card said of that option: "Once you also approve the packages design, I open one pull request with these texts and have it reviewed. I ask you again before the merge."

- 2026-12-24, 11:14 CET, on the card "Merge the design, coding and architecture standards (PR 22) into The Loop's template?": "Merge it".

## Facts given before the question

- The kit had rules for the process. It had none for good code, a good screen or a good architecture.
- A trial on the kit's own code at 69cbc1a, tests left out: 65 nested ifs, 13 nested `?:`, 4 functions over 50 lines, 1,005 lines over 100 characters.
- Five parts were new to the owner:
  - the reviewer's points on code;
  - the four layers with one typed contract;
  - the six kinds of control;
  - "Size to the project";
  - the pages that sell.

## Decisions

1. **Three core standards:** [code](../standards/code.md), [screens and forms](../standards/design.md), [architecture](../standards/architecture.md). They name no platform.
2. **The packages say how a core rule reads:** [JavaScript](../../packages/javascript/standards.md) and [Cloudflare](../../packages/cloudflare/standards.md).
3. **The project keeps its own values, words, rules and exceptions** in [project.md](../standards/project.md).
4. **Old code is not rewritten.** The standard holds for new and changed code.

## Choices beyond the decisions

The owner allowed the merge on the card above. The message with it named three: versions and history only where needed, 100 lines for a page component, and a row for each exception. The others stand in the pull request, and the owner may still correct any of them.

- **Rule numbers.** STD-C, STD-S and STD-A for the core, JS and CF for the packages. The draft's numbers were in use for other things here, such as A1 for a review activity.
- **The reviewer checks what no tool checks.** The draft named tools that block a breach. The kit has none for most of these rules. A checker is a later pull request.
- **An exception to any numbered rule needs a row in `project.md`.** The draft allowed a comment on one line for a rule of a package. The packages design asks for a row, and the stricter rule holds. A tool's own rule keeps the comment, also the tool rules named in JS-6 to JS-9.
- **HTTP rules stand with architecture, SQL rules with code,** because both hold on every platform.
- **`docs/rules.md` was cut** to stay under 50,000 bytes (RSK-10). Two sentences went: where the reasons stand, and where the visible result is tested. Section 9 still holds that test. Three phrases of sections 7 and 8 got shorter with the same meaning. The widths now come from `pr.widths` in sections 7 and 9.
- **Findings of the first review changed the draft's text** in some places:
  - the version and history rules, and the HTTP rules, start only where section 7 of the architecture standard says so;
  - D1 got a row on a save that matches no row;
  - a page component has its own length limit, named in the core;
  - "dead button", "pill" and other figures of speech became plain words.

## Norms and risks touched

NF-OPS29 (wider): a rule number given twice, or cited without a rule, fails `npm run check`. RSK-10 (same limit).
