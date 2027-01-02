# Approved versions are records, and closed tickets are checked again

Thread: Method, "Generalise improvements for The Loop". Status: decided on 2026-12-23, 20:59 CET, by the kit's owner. In an app, it takes effect with the kit's rules; an app's owner may correct any choice below.

Edited once, on 2027-01-02, on the kit owner's word: measured figures of another project became words ([record](2027-01-02-figures-of-other-projects.md)). Nothing else changed.

## The kit owner's words

- 2026-12-23, 20:59 CET, on a card that offered two rules from that evening's review of the first project: "Both, after the six rules". The six rules are in [2026-12-23-six-rules.md](2026-12-23-six-rules.md).

## Facts given before the questions

From the first project that runs the loop, as its records report them; not measured again here.

- Its approved mockups were links to pages. A page can be published again at the same address, and some approved versions could not be found again.
- An outside reviewer looked again at closed tickets. By its count most were fixed or rightly closed, a few were not or only partly fixed, and some lacked proof. That project had not yet repeated these verdicts.

## Decisions

1. **An approved version is a record** (rules s. 6, [records/README.md](../records/README.md)). It is stored in the commit that writes the approval down, never edited, never deleted. Not chosen: only the link to the page.
2. **Every outside review checks closed tickets again** (rules s. 8, [external reviews](../reviews/external/README.md) s. 3a and 6). Not chosen: waiting until the first project has confirmed its first results.

## Norms and risks touched

NF-OPS27 (records) and NF-OPS28 (list of closed tickets) are new. No norm row and no risk row changes.

## Choices beyond the decisions, to confirm

1. **A test compares each stored file with its checksum** in `npm run check`. The first project runs commands by hand once a week.
2. **The list of closed tickets is written before an outside review**, by `npm run closed-tickets`, and not every morning. Nothing reads it in between.
3. **The weekly run is the separate reviewer** of test methods, operating instructions and lessons. These texts go straight to `main`, so it reads them within a week after they take effect.
4. **The place of the archive is each app's choice.** Nothing is due in the first 12 months.
5. **Instructions version 7.** An app that updates once pastes only the newest version.

The same pull request fixes two low findings of [PR 14](https://github.com/lavrenti73/loop-kit/pull/14) and four of [PR 15](https://github.com/lavrenti73/loop-kit/pull/15).
