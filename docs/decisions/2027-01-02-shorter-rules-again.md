# The rules file loses its repeats, and keeps every rule

Thread: Method, "Review all of The Loop". Status: preparation approved on 2027-01-02, 17:06 CET, by the kit's owner. Merged on 2027-01-02, 17:12 CET, on the owner's word.

## The kit owner's words

- 2027-01-02, 17:06 CET, on the card "Shorten the rules file of The Loop as its own step?": "Yes, after the document map".
- 2027-01-02, 17:12 CET, on the merge card for [PR 67](https://github.com/lavrenti73/loop-kit/pull/67): "Merge it". The card named the choice below.

## Facts given before the question

- `docs/rules.md` held 49,996 bytes. Threads treated 50,000 as a wall, and cut words of older rules to fit in new ones. The number is only the size at which somebody looks again (RSK-10).
- Sections 8, 19 and 20 repeated what the linked documents say. The estimate was about 3,500 bytes.

## Decisions

1. **Repeats leave, rules stay.** The file holds 47,370 bytes now. Less went than estimated, because some sentences that looked like repeats say what every thread must obey.

## Where each text is now

Old text: `git show c12fb61:docs/rules.md`. Section numbers, headings and the numbered steps are the same.

| Left `docs/rules.md` | Stands in |
|---|---|
| s. 8, Prelive: fields of the migration record; the guard at the live deploy; the broker is deployed from `main` | `packages/cloudflare/prelive.md` s. 7, 3 and 13 (already) |
| s. 8, limit on open faults: when features restart | `docs/operations/progress/README.md`, "The limit on open faults" (moved) |
| s. 19: components are never locked | `docs/team-work.md` s. 3 (already) |
| s. 19: all or nothing, and how to widen a set; the line `Claims:`; one set for each pull request; `external`, `wait`, `resume` | `docs/team-work.md` s. 4 (already; "then do not make the change" moved) |
| s. 19: the hours without work; what renews a claim; `--settled`; a claim held for more than four leases; the owner may move a claim | `docs/team-work.md` s. 5 (already) |
| s. 19: each person has their own Claude project | `docs/team-guide.md` s. 2 (already) |
| s. 19: a thread reads the changed part again; the instructions version | `docs/team-work.md` s. 9 (already) |
| s. 19: what the Great Reconciler reports, and under which label | `docs/team-work.md` s. 10 (already) |
| s. 20: the next pull request starts after the merge and deploy check | rules s. 7, "The slice" (already) |
| s. 20: when each type of thread ends; how a thread knows its budget; the owner may keep a thread open; where the coordinator's state is | `docs/handoffs/README.md`, "When a thread ends" and "The budget" (moved) |
| s. 20: where a handoff disagrees with a record, the record wins | `docs/handoffs/README.md`, "A snapshot, not an authority" (already) |

## Norms and risks touched

RSK-10, whose trigger is 50 KB, is further away. No row changes.

## Choices beyond the decision, confirmed with the merge

- In team mode, `docs/team-work.md` binds like the rules file. The old text called it "the method in full"; now it says so plainly, because some rules stand only there.
