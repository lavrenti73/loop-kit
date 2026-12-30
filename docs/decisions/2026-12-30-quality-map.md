# A map of the product's qualities, after ISO/IEC 25010:2023

Thread: "Use the ISO 25010 quality model". Status: asked for by the kit's owner on 2026-12-30. It took effect with [PR 52](https://github.com/lavrenti73/loop-kit/pull/52).

## The kit owner's words

- 2026-12-30, 11:50 CET, with a picture of the quality model: "i love it".
- 2026-12-30, 11:57 CET, on the card "Prepare the quality map for The Loop as one pull request?": "Yes, prepare the map". The card said: 40 qualities answered once per app, nine per feature, and nothing merged without a second word.
- 2026-12-30, 19:31 CET, on the card "Merge the quality map (PR 52) into The Loop?": "Merge it, skip the prelive check". The card named two strict rules: an overdue open quality fails the check, and once an app is live only the owner can leave a quality open.

## Facts given before

- The kit named the nine characteristics twice: as a sweep in step NL2 of norms.md, and as the table "Qualities" of a feature (gate B). It named none of the 40 parts.
- Nothing recorded that a quality was rejected, so a forgotten one looked the same.
- For the kit's own rules, 15 of the 40 parts had something, 21 had it in part, and 4 were never asked (Claude's count on the proposal page).

## Decisions

1. **One map for the whole app,** with a line for each of the 40 parts: needed, not needed with a reason, or open until a set point. File: [quality-map.md](../requirements/quality-map.md).
2. **Nine lines per feature** stay as they are, in the decision record of the feature.

## Choices beyond the decisions, to confirm

- **Four lines more** than the model has: cost, privacy, licences and terms, honesty of an AI.
- **A needed line names a row and copies nothing.** The measure and the test stay in one place.
- **A rule of the standards counts as cover** (`STD-A3`), as the honest answer for parts about the build. The page says "by a rule", never "tested".
- **"Not asked yet" fails** when the first feature that the gates cover reaches M3. Before that it fails nothing.
- **An open line** is settled before Build or Live, or it needs an accepted risk with a row under "Uncertainties that passed a gate". That table now also takes `QM-20`.
- **An open line cannot stay open unnoticed.** Each needs a risk of its own. When its date passes, the next push of documents fails until somebody settles it or accepts it again.
- **Once a feature is live, only the owner can accept an open line,** whatever its priority. Before that, the usual rule of the risk register holds.
- **Three contradictions fail:** safety against a harm to a person, inclusivity or user assistance against an accessibility norm, confidentiality or privacy against the GDPR.
- **No score.** A percentage would reward filled cells.
- **Six new areas of NF rows:** FUN, PERF, COMP, REL, MNT, FLEX.
- **At most ten questions to the owner.** A thread drafts the rest.

## Not known

The definitions of the 40 parts stand in the text that ISO sells. The names were read in public lists; the questions are our own words. Somebody with the text should compare them once.

## Norms and risks touched

NF-OPS41 (new). NORM table: the row of ISO/IEC 25010:2023 points to the map. Risks and harms: none.
