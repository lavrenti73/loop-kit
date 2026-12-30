# Handoff: Review ecosystem of tools for The Loop

- Thread: Review, "Review ecosystem of tools for The Loop", no link
- Holder: none
- Ended: 2026-12-30 12:21 CET
- Reason: merged
- Pull request: https://github.com/lavrenti73/loop-kit/pull/41
- Next: a Build thread fixes F22 and F23 of issue 46, with the remark on SETUP.md; a new Review thread looks at it. This thread reviewed one pull request and takes no other.

## Goal

Review pull request 41, the ecosystem of tools and suppliers, on a model other than the builder's (Claude Fable 5.2; the builder was Claude Opus 5.6). Three questions of the builder: are the answers per supplier true to the mechanism, does every duty have a doer and a starting event, does the text claim more than the check holds.

## What changed

Nothing by this thread: it read, ran and reported. Through its findings the pull request gained rows for the two registries (npm, PyPI), true wording on how Semgrep and Gitleaks are fetched, the monthly step L9 for what only the owner can see, a check that also reads the page folder, real dates, and unknown table heads as a failure.

## Decisions and why

- Three rounds, 23 findings (issue 46): 4 proposed Medium, 19 Low. F1 to F21 were fixed and confirmed.
- After round three the loop stopped (rules s. 8, "Stops"). The owner chose on a card to accept with F22 and F23 planned.
- Cleared `2623b15421c61e51ed819518c56d1c552f5c1759`; merged as `ef2f3d31776aae8495f43f6395a44d14e656466c`.
- Each merge of `main` was checked by comparing the pull request's own changes before and after, because two of the three joins were settled by hand.
- The builder's counts of breaks were not taken over. I broke the check myself each round, and each time some breaks went unnoticed that its count called noticed.

## Options rejected

- Clearing in round two or three with Low findings open: the rule asks for a review that finds nothing, or the owner's word.
- Filing the tickets myself: this thread had no write access to GitHub. The builder filed issue 46 from my rows.

## Open items

- F22: the check drops a whole link tag and every `xmlns = "…"`, so an address in another attribute of a link is not seen. Planned; owed by the next Build thread; issue 46.
- F23: three breaks without a test (JSX value in braces; `srcset` without `i`; without `s`). Planned; issue 46.
- Remark: in `SETUP.md` the sentence on R9 and L9 stands inside the paragraph "Check" of the next morning. Goes with F22.
- The four findings proposed as Medium (F1, F2, F6, F11) are fixed; the owner has not rated them.
- I could not read the description and comments of the pull request (no API access). The builder said no comment stood on it.

## Risks

- RSK-10: `docs/rules.md` is at 49,988 bytes of 50,000. The next rule needs a cut first.
- The check of the tools still has blind spots, listed in `docs/architecture/ecosystem.md` s. 5; activity A8 and the steps R9 and L9 cover them by hand.

## Step 6, after the merge

No deploy exists for the kit, so A9 has nothing to compare. The merge commit has the two parents `086318a` and `2623b15`, and its tree equals the automatic merge of the two. It differs from the cleared commit by one decision record of another pull request. On `main` at `bff9b79`: 413 tests, 409 pass, 0 fail, 4 skipped; lint, sast and trace exit 0.

## Pointers

- https://github.com/lavrenti73/loop-kit/issues/46
- `docs/architecture/ecosystem.md`, `checks/ecosystem.mjs`, `checks/ecosystem.test.mjs`
- `docs/decisions/2026-12-30-ecosystem-of-tools-and-suppliers.md`
- `docs/operations/run-process.md`, rows R9 and L9; `docs/improvement/pdca.md` s. 8, step 14
