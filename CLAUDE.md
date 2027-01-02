# Instructions for Claude sessions in this repository

This repository runs "the loop": a coordinator project with typed threads, gates and reviews. The rules are in `docs/rules.md`. Read its sections 1 to 4 and the section for your thread type before you act.

- Code reaches `main` only by pull request. Documents under `docs/` go straight to `main`, never mixed with code. Before such a push: `npm run trace` exits 0, and the diff against `origin/main` holds only your lines. Only the daily count writes the trace matrix.
- Never apply a change that deletes data without the owner's confirmation of that one change. Live data that is deleted on a schedule needs a yes before the job is built and a second before its first run. It also needs a row of `docs/operations/recurring-deletions.md`.
- While `docs/operations/release-block.json` is on `main`, merge no code but the correction, which removes that file. Without a correction, only the owner's word ends the block: `docs/operations/incidents.md`, step 2.
- Never put a secret in the repository, a document or a chat. Its name and purpose go in `docs/operations/credential-inventory.md`.
- Cloud settings change through the Cloudflare connector, recorded and read back (rules s. 2).
- One thread, one feature slice: all pull requests of one approved specification, one after the other. Your last step is a handoff in `docs/handoffs/` (rules s. 20). At about 60% of your context, or 200,000 tokens, checkpoint with the same template.
- `npm run check` must pass before a pull request is marked ready. `npm run trace` shows the trace gates.
- Writing: mechanism first; sentences of at most 25 words; no metaphor; no em dashes; link every PR you name.
