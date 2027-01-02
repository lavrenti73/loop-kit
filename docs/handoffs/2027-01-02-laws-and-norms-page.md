# Handoff: Show laws and norms that apply

- Thread: Build, Show laws and norms that apply, no link
- Holder: none
- Ended: 2027-01-02 15:36 CET
- Reason: merged
- Pull request: [PR 59](https://github.com/lavrenti73/loop-kit/pull/59)
- Next: nothing in this thread; the first real app that uses the kit decides its norms on the page

## Goal

A person sees which laws and norms the app must meet, what covers them, and what is missing. The page of the qualities says that they are requirements, not a quality.

## What changed

- `npm run norms` writes the page "Which laws and norms apply"; `npm run pages` includes it.
- The page of the qualities names the laws and norms that apply at its top, and at each quality. The two pages link to each other.
- The register in `docs/requirements/norms.md` has a last column, "Qualities".
- `npm run check` and `npm run trace` fail when the page would miss a norm, a clause or a file, or show one wrongly.
- A quality that an applying norm names cannot be "Not needed".

## Decisions and why

[2027-01-02-laws-and-norms-page.md](../decisions/2027-01-02-laws-and-norms-page.md), with the choices to confirm.

## Options rejected

- Laws as a tenth quality: the owner chooses how good the app is, but not whether a law holds.
- "Covered partly" as a state: it read as covered. Such a clause is a gap.
- A late gap that fails the check: it would stop the push that closes it.

## Open items

- All ten norms of the kit say "To set"; each project decides them.
- Existing projects get the page with their next update: `docs/operations/update-from-kit.md` s. 3, step 20.
- ASVS at Level 2 needs QM-24 in its cell "Qualities"; `norms.md` s. 3 says so.

## Risks

- Which qualities a norm asks for is Claude's reading, not legal advice.
- Not tried on a real app, nor in Safari or Firefox.

## Pointers

- `checks/norms.mjs`, `checks/norms.test.mjs`, `scripts/norms/`
- [Issue 60](https://github.com/lavrenti73/loop-kit/issues/60), the 11 findings of the review, all fixed
