# A budget: what the project may cost, what it costs by plan, and what was paid

Thread: "Add risk and cost pages". Status: asked for by the kit's owner on 2026-12-30; prepared on the coordinator's word. It takes effect with the merge of its pull request.

## The kit owner's words

- 2026-12-30, 11:43 CET: "ok what I miss is ecosystem (dev tools, software tools) and budget / costs and risk tables".
- 2026-12-30, 11:43 CET: "so for a set of MD files, we have a human readable html".

## Facts given before

- The kit limits and records the app's paid calls: NF-COST1, the caps, the usage ledger, step R6 of the weekly run.
- No file said what the project may cost, what a month costs, or what each tool adds. The only prices stood in a table of SETUP.md.
- Prices read on 2026-12-30 differ from what that table suggested in two points. GitHub now gives free machine time as an amount of money, not as minutes. Cloudflare offers a spending limit for Workers, which stops the app when it is reached.

## Decisions

1. **One file, `docs/operations/budget.md`, holds every price.** The list of tools names none. Not chosen: a price column in the list of tools, because one bill can cover seven tools, and some costs belong to no tool.
2. **Three kinds of amount stay apart:** planned, highest possible, and paid. "Paid" says whether it was billed or measured. Not chosen: one column "cost", because nobody could then tell an estimate from a bill.
3. **Each cost says what stops it.** A plan of 5 a month with no stop is a different decision from a plan of 5 with a stop at 20.
4. **"Not known" is allowed and counted.** The page then says "at least". Not chosen: a guessed amount.
5. **A limit asks, it does not stop.** Passing it puts a point before the owner. The stops are settings at the providers.
6. **Each tool in use needs a cost, also a free one.** The check compares both files where the project has a list of tools.

## Choices beyond the decisions, to confirm

- **The file and its five costs** are Claude's: the Claude plan, Cloudflare, GitHub, the free programs, the app's calls to Claude.
- **The currency is US dollars,** because all five sellers name their prices in it. A project changes one line.
- **No limit is set.** A new project therefore starts with three points that wait: the monthly limit, the price of the Claude plan, and Cloudflare.
- **A payment above the plan waits for the owner,** also when it is small.
- **A yearly payment counts as one twelfth** in its month and the eleven that follow.
- **The amounts are written once a month,** by the Method round, from the owner's account check. Not chosen: a tool that reads the bills, because it would need access to the accounts.
- **Hours of people and income are left out.**
- **Paths in the table of rules s. 1 are shorter,** to make room for the new row.

## Norms and risks touched

NF-OPS37 (new). RSK-7 (repeated paid calls, or a higher price): the monthly comparison is a further way to notice it; its rating stays. RSK-10: the rules file stays under 50,000 bytes. Harms: none; the kit has no app.
