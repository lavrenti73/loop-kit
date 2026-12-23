# Handoffs

One file per thread that ended: what a successor thread needs instead of the transcript. Rule: [rules.md](../rules.md) s. 20. Template: [templates/handoff.md](../templates/handoff.md). Check: `checks/handoffs.test.mjs` (NF-OPS17).

- **Name.** `<yyyy-mm-dd>-<slug>.md`, the date of "Ended" and the thread's slug, for example `2026-12-19-build-f003-orders.md`.
- **Form.** The fields and the seven sections of the template, in its order, at most 600 words. An empty section says "None.".
- **Pull request.** The link of each pull request the thread opened, separated by commas, or `none`.
- **Reason.** `merged` (every pull request of the thread), `done` (on `main` without a merge), `checkpoint` (the context budget came first) or `stopped`. A thread is `stopped` by {{OWNER}}, or when it ended without a handoff and its successor writes one.
- **Committed** straight to `main` as a docs commit. A Build thread puts it in the docs commit that sets M4, after the last pull request of its feature slice (rules s. 7), so it costs no extra deploy. Any other handoff redeploys the same code once (lesson L008).
- **A snapshot, not an authority.** A handoff is never rewritten. Where it disagrees with a decision record, a specification or the code, those win. The reconciler's reading does not compare handoffs.
- **Read only the one you need.** A successor reads its predecessor's handoff, not the folder.
