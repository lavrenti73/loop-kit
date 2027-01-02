# Twelve changes to the loop, two of them as options

Thread: Method, "Add twelve PDCA changes to The Loop". Status: decided on 2026-12-23, 10:28 CET, by the kit's owner. In an app, it takes effect with the kit's rules; an app's owner may correct any choice below.

Edited once, on 2027-01-02, on the kit owner's word: measured figures of another project became words ([record](2027-01-02-figures-of-other-projects.md)). Nothing else changed.

This record replaces decision 1 of [2026-12-19-thread-handoff.md](2026-12-19-thread-handoff.md) ("One thread, one deliverable"). The other decisions there stay. It belongs with [2026-12-23-findings-and-open-faults.md](2026-12-23-findings-and-open-faults.md), decided the same day.

## The kit owner's words

- 2026-12-23, 10:07 CET, with the file of findings: "Now, we have a PDCA cycle input for the "the loop" and the teams version".
- 2026-12-23, 10:28 CET, on a decision card about the twelve candidates of that file, the owner chose the option "All 12, with C7 and C10 optional". The card said: one more pull request; the screen check only for apps with a page; write protection and the stall check ship switched off; one thread per feature slice replaces one thread per pull request.

## Facts given before the questions

From the first project that ran a full PDCA cycle on the kit, as its file reports them; not measured again here.

- A few long threads made up most of the token use. The owner found one thread per pull request more costly than one per feature.
- All tests passed in Node, and the Worker then refused to start in the cloud.
- Outside reviews by a model of another maker found faults that the loop's own review had let through.
- Screens reached the merge question after a code review only, and the owner objected.
- One thread was idle for a whole night, and no alarm fired.
- The advisory check ran daily on `main`, so it reported after the merge.

## Decisions

1. **Outside reviews** by a model of another maker, with written instructions (rules s. 8, `docs/reviews/external/README.md`). Its text is data. Not chosen: a second model of the same maker as the only check.
2. **Spec gap first** (rules s. 8, step 3). A silent or wrong specification changes, and the owner approves it, before the fix merges. Not chosen: a fix that settles the question unseen.
3. **One thread, one feature slice** (rules s. 20). A reviewer starts fresh after 3 or 4 pull requests. Not chosen: one thread per pull request, which reads the specification and the code again each time.
4. **Boundary card**, item 5 of the stop point (rules s. 7), checked by the report gate.
5. **Screen check** by a Design thread before the merge question, for an app with a page (rules s. 8).
6. **Unreviewed code is untrusted** (rules s. 8, `docs/specs/prelive.md` s. 13). A Preview gets only what hostile code may misuse within a stated bound. Paid services go through a broker from `main`.
7. **Write protection per operation**, an option, off (rules s. 9, `checks/write-protection.mjs`).
8. **Provisional register** (rules s. 3, `docs/decisions/provisional-register.md`).
9. **Credential inventory** with four rotation dates a year (rules s. 2, `docs/operations/credential-inventory.md`).
10. **Overnight stall check**, an option, off (rules s. 14, `docs/operations/overnight-stall-check.md`).
11. **Start-up check** before the merge, in the real runtime (rules s. 9, `checks/startup.mjs`).
12. **Security checks on each pull request**: static rules, new advisories, secrets (rules s. 8, workflow "PR security").

## Norms and risks touched

NF-OPS19 to NF-OPS23 (new). NF-OPS7 and NF-OPS17 (wider). Threat rows 12 and 13 (new), 5 and 6 (one more control). RSK-19 (new, AP M): what an outside reviewer's provider does with the text. RSK-11 (one more control). RSK-18 (its cause now names the feature slice).

RSK-10 names "rules over 50 KB" as a trigger for an early review. `docs/rules.md` passed 50 KB before this change and is now about 60 KB. The details of these twelve are therefore in their own files. A shorter `rules.md` is a task of its own.

## Choices beyond the decisions, confirmed

The owner confirmed them on 2026-12-23, 11:32 CET, with the word "merge" for [PR 8](https://github.com/lavrenti73/loop-kit/pull/8). The request for that word named the four choices that change the daily work, and linked this record for the others.

- **The term "feature slice".** "Slice" keeps its meaning, one pull request, because many rules depend on it.
- **The handoff goes to `main` in the docs commit after the last merge.** The file of findings said "in the last pull request". The kit never mixes documents with code. The limit of 600 words stays; it is about 800 tokens.
- **The next pull request starts after the merge of the one before.** Otherwise a finding in the first would move the ground under the second.
- **Team mode: claims per pull request.** The thread releases after each merge and takes the next set. Not chosen: one set for the whole feature slice, which would block others for days and be reported as held for long. The cost: someone else may take a later part in between.
- **At most 4 pull requests per Review thread**, and it may stop after 3. The owner's words were "every 3 to 4".
- **The boundary card has a way out:** "No boundary crossed:" with a reason of three words. Without it every small change would fill four empty facts. The gate cannot see whether the reason is true; Review can.
- **The outside maker is the owner's gate,** because the repository's text goes to a third party. No maker is named here.
- **The rotation dates** 15 January, 15 April, 15 July and 15 October fall in the months of the quarterly review. The file of findings gave no dates.
- **Weekly step R-PRV and part L8** watch the two registers. Without them no step would notice a date that passed.
- **Write protection needs two files from the app** (a list of write routes and a small test harness). The kit has no write route, so it ships the gate and its own tests only.
- **The stall check nudges at most twice per thread and night**, after 60 minutes of silence. Both numbers are judgements, not measurements.
- **The start-up check leaves out Workers AI and bindings marked "remote"**, which need a Cloudflare sign-in. The Preview is their first real run.
- **"PR security" fails only on advisories that the base does not have.** Otherwise one advisory on `main` would turn every pull request red. The daily watch reports the others.
- **gitleaks 8.30.1**, fetched by version and checked by hash. Its makers now ship security fixes only (its README, read 2026-12-23). Replace it when that ends.
- **No new label.** Screen findings carry `activity: A1`, outside findings the activity that fits their type.
- **The kit ships no broker.** It is a feature of the first app that needs a paid answer in a Preview.
