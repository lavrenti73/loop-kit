# One thread, one pull request, and a handoff in place of the transcript

Thread: Method, "Add thread handoff after PRs to loop-kit". Status: decided on 2026-12-19, 10:27 CET, by the kit's owner; limits and RSK-18 confirmed at 11:18 CET. In an app, it takes effect with the kit's rules; an app's owner may correct any choice below.

Edited once, on 2027-01-02, on the kit owner's word: measured figures of another project became words ([record](2027-01-02-figures-of-other-projects.md)). Nothing else changed.

## The kit owner's words

- 2026-12-19, 10:26 CET: "Something about the loop we learned: thread context size is growing and consuming [most] of tokens. We need to implement a role of stoping a thread after a PR and handing over the context (not full ofc). Ideas?"
- The coordinator proposed: one thread per pull request; a fixed handoff template; the repository as the memory; the thread writes the handoff and the coordinator checks it; a soft budget near 60% of the context.
- 2026-12-19, 10:27 CET: "yes"
- 2026-12-19, 11:18 CET, to the merge word, the limits of 600 words, 60%, 200,000 tokens, one working day and two review rounds, and the treatment of RSK-18: "approved"

## Facts given before the questions

- The kit owner's measure, from the usage page of the first project of the loop (screenshot of 2026-12-19, 09:07 CET):
  - Nearly all tokens were cache reads.
  - Two Build threads, each with many pull requests, took more than half.
  - One thread that checked a preview took a notable share and opened no pull request.
  - The coordinator chat is not among the largest entries.
- Claude's reading: almost all tokens are re-reads of context already in the cache, by threads that ran on through many pull requests. That is the pattern of decision 1. A check thread without a pull request was among the largest, so the budget of decision 6 must also hold for threads that never open one.
- Each turn sends the whole conversation to the model again. A thread of n turns, each adding k tokens, reads about k x n x n / 2 input tokens. The cost grows with the square of the length.
- Claude's estimate, not measured: 100 turns of 2,000 tokens read about 10.1 million tokens. Four threads of 25 turns, each starting from a 1,000-token handoff, read about 2.7 million. That is about 3.7 times less. System prompt and cache are left out.
- Prompt caching lowers the price of a re-read but not its shape. A cache read costs 0.1 times the base input price as a rule. Exceptions: 0.05 for Claude Opus 5.5 and Sonnet 5.5, 0.025 for Claude Fable 5.2. The cache lives 5 minutes by default, and writing it costs 1.25 times the base price (Claude docs, "Prompt caching", read 2026-12-19). A thread that waits hours for a review pays to write its whole context again on the next turn.
- Quality falls as the input grows. Hong, Troynikov and Huber tested 18 models: "performance grows increasingly unreliable as input length grows" (Chroma, "Context Rot", 14 July 2025, read 2026-12-19).
- Anthropic's guidance on agents treats context as "a finite resource with diminishing marginal returns". It names compaction and notes kept outside the context as the remedies. Sub-agents return "a condensed, distilled summary of its work (often 1,000-2,000 tokens)" (Anthropic, "Effective context engineering for AI agents", read 2026-12-19).
- Automatic compaction writes a free summary. Nobody chooses what it keeps, and it stays in the chat, where a colleague's project cannot read it (rules s. 19).

## Decisions

1. **One thread, one deliverable.** A Build thread takes no new work once its pull request is open. Review fixes, the deploy check and the docs update stay in it. Not chosen: a thread that runs on through follow-ups, which is the cause measured above. Not chosen: a new thread for each review round, which loses context that the fixes still need.
2. **A handoff in a fixed form, at most 600 words.** Six fields; seven sections: goal, what changed, decisions and why, options rejected, open items, risks, pointers. Not chosen: a free summary, which drifts and grows. Not chosen: no handoff, which makes the successor read the old chat or guess.
3. **The handoff lives in git, in `docs/handoffs/`.** Not chosen: the pull request body, which threads without a pull request do not have, and which the PR report already fills. Not chosen: project memory or files, which other people's projects cannot read.
4. **Durable content stays in its own record.** Decisions in decision records, lessons in lessons, risks in the register, open work in issues. The handoff points to them and is never the authority.
5. **The thread writes it; the coordinator checks it.** The thread writes it as its last step, while it still holds the whole context. The coordinator reads it on `main` before it calls the thread done or starts a successor.
6. **A checkpoint at about 60% of the context, and at most 200,000 tokens.** Same template, reason `checkpoint`, at the next safe point. The successor continues on the same branch. A percentage alone does not bound cost: 60% of a window of one million tokens is 600,000 tokens read on each turn. Where the session shows no context use, the coordinator asks for a checkpoint after one working day or the second review round. Compaction is the last signal. A handoff written after it is weaker, because the summary has already dropped detail. Not chosen: compaction as the only signal.
7. **The coordinator has the same budget.** It keeps no state only in its chat, writes its own handoff, and {{OWNER}} starts a new project chat. In the measure above, the coordinator chat is not among the largest entries.
8. **A thread that ended without a handoff** gets one from its successor, reason `stopped`, written from the branch, pull request, commits and issues.
9. **A check in `npm run check`** (NF-OPS17, `checks/handoffs.test.mjs`) holds the form. The strongest step of rules s. 16 is a gate or test; a rule alone is forgotten.

## Norms and risks touched

NF-OPS17 (new). RSK-18 (new, AP M): what a handoff leaves out is lost.

## Choices beyond the decisions, to confirm

- The limit of 600 words, about 800 tokens of English. It sits at the top of the coordinator's range of 300 to 800 tokens, because the form has seven sections.
- The cap of 200,000 tokens. Claude's proposal, not measured: a fixed cap bounds the cost of each turn, whatever the size of the window.
- The proxies of one working day and the second review round, where context use is not shown. Claude's proposal, not measured.
- The threshold of 60%. Claude's proposal, not measured: it leaves room to write the handoff before compaction. Chroma found no length that is safe, so the value is a judgement to check against real threads.
- A Build thread's handoff rides in the docs commit that sets M4, so it causes no extra deploy (lesson L008).
- The reconciler's reading does not compare handoffs, because a snapshot that is out of date would raise false alarms (RSK-17).
- `reconcile changes` lists new handoffs in their own group, so a coordinator in team mode sees them at the daily sync.
- RSK-18 is rated AP M. Its acceptance, or the treatment proposed in the register, is the owner's (rules s. 17).
