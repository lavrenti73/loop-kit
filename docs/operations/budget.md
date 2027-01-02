# {{APP}}: budget and costs

What {{APP}} may cost, what each part of it costs by plan, and what was really paid. Threads read this file. {{OWNER}} reads the page that `npm run budget` makes from it (section 6).

Currency: USD

## 1. How to read and change it

- **One row per cost**, in section 3. A cost is anything that somebody pays, or would pay without a free plan: a subscription, a cloud service, calls to a model, a device, an audit by a person.
- **Prices stand only here.** The list of tools names no price. The column "Tools" names the tools by their ID (`TOOL-n` of `docs/architecture/ecosystem.md`), or `none`. Each tool in use or on trial stands in at least one row, also when it is free.
- **DEV or RUN.** `DEV` builds something new; it can stop at any time. `RUN` is owed for as long as {{APP}} is live. One question decides: would we still pay this if {{APP}} stayed live and nobody built anything new? Yes means `RUN`, no means `DEV`.
  - DEV: threads that build, the place of the code, test copies, a paid outside review, a security test before the first launch.
  - RUN: hosting, the web address, mail, the app's own calls to a model, the daily count and the weekly run, a yearly security test, a yearly trial restore. **The repair of a fault in the live app is RUN.**
- **A cost that serves both** is split: `DEV 80 %, RUN 20 %`. The two parts give 100 %, and "Basis" says how they were found. A bill that would stay the same without the DEV part is RUN as a whole. **A split never changes in its row,** because every past month is cut by it. End the row, and add a new one with the new split from the next month on.
- **Fixed or variable.** `Variable` when more users, more data or more calls make it dearer; `Fixed` for one agreed price. A variable cost needs an amount under "At most". Without one it waits for {{OWNER}}, who sets a cap, or accepts it with the words `no cap accepted` and the day in "Decided". A new cost of this kind asks for both answers at once: the amount and the cap.
- **Paid.** `Each month`, `Each year` or `One time`. A yearly amount counts as one twelfth in the monthly plan.
- **One bill for several projects.** Write the share of this project, and say under "Basis" how the bill was cut. Otherwise each project counts the whole bill.
- **Planned.** The amount that we expect, for one payment. `Not known` is an honest answer; `0` means free.
- **At most.** The amount at which something stops the spending by itself. `No cap` when nothing does. "What stops it" says what that is.
- **Basis.** Where the planned amount comes from. It starts with `List price`, `Estimate`, `Contract` or `Invoice`. An estimate says whose it is. List prices are without tax.
- **Read.** The date on which somebody last looked at that source.
- **State.** `Proposed` waits for {{OWNER}}. `Approved` needs the day in "Decided". `Free` costs nothing by plan. `Ended` is no longer paid; the row and its number stay. What an ended one-time cost took still counts against LIM-2.

**Who decides.** Only {{OWNER}} sets a limit and approves a cost (rules s. 3). A thread may add a row as `Proposed`, correct a price it has read, and write down what was paid. A higher amount for an approved row makes it `Proposed` again.

**Who sees it.** Amounts are visible to everybody who can read the repository. Never write an account number, a card or the text of an invoice here.

**What it does not hold:** the hours of people, and income.

## 2. Limits

| ID | Limit on | Amount | What it covers | Decided |
|---|---|---|---|---|
| LIM-1 | Each month | Not set | Everything that is paid each month, and one twelfth of each yearly payment | |
| LIM-2 | One time | Not set | Everything that is bought once, all together, ended purchases included | |

These limits stop nothing by themselves: they are the line at which {{OWNER}} is asked. The stops are in section 3, and the daily cap of the app's paid calls is in its settings (NF-COST1).

## 3. Costs

| ID | Cost | What we get for it | DEV or RUN | Tools | Paid | Planned | At most | Fixed or variable | What stops it | Basis | Read | State | Decided |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| COST-1 | The Claude plan | The threads that plan, write and review the app | DEV | TOOL-1 | Each month | Not known | Not known | Fixed | The plan has a fixed price. Usage beyond it is charged only when {{OWNER}} allows it in the account | List price: [Claude plans](https://claude.com/pricing). Pro 20, Max 100, Ultra 200, Team 25 per person, billed monthly. At the first live release, end this row and add one with a split: repairs, the daily count and the weekly run are RUN | 2026-12-30 | Proposed | |
| COST-2 | Cloudflare, Workers Paid plan | The running app: its program, database, files, sign-in and test copies | RUN | TOOL-10, TOOL-11, TOOL-12, TOOL-13, TOOL-14, TOOL-15, TOOL-16 | Each month | 5 | No cap | Variable | Nothing, until somebody sets a [spending limit](https://developers.cloudflare.com/workers/platform/spend-management/). It covers the program only, not the files or the database, and Cloudflare calls it no exact maximum. Once reached, the app stops answering | List price: [Workers](https://developers.cloudflare.com/workers/platform/pricing/). The plan includes 10 million requests a month; more is paid by use | 2026-12-30 | Proposed | |
| COST-3 | GitHub, free plan | The place of the code, the documents and the tickets, and the machines that run the checks | DEV | TOOL-2, TOOL-3, TOOL-5 | Each month | 0 | 0 | Variable | Without a payment method, GitHub stops the checks once the free amount is used | List price: [GitHub Actions](https://docs.github.com/en/billing/concepts/product-billing/github-actions). A private repository has machine time worth 12 a month. At 0.006 a minute that is about 2,000 minutes (calculated) | 2026-12-30 | Free | |
| COST-4 | Free programs and registries | The checks of the code and the drawing of the diagrams | DEV | TOOL-4, TOOL-6, TOOL-7, TOOL-8, TOOL-9, TOOL-19, TOOL-20 | Each month | 0 | 0 | Fixed | They have no account and no bill | List price: open programs without a fee | 2026-12-30 | Free | |
| COST-5 | Calls of the app to Claude | Answers of a model inside the app | RUN | TOOL-17 | Each month | 0 | 0 | Variable | The app has no key yet. Later: credit paid in advance, with automatic reload off | Estimate: the app makes no call yet (Claude). The first specification with a call sets the amount. The plans Max, Ultra and Team include [credit for such calls](https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers) | 2026-12-30 | Free | |

## 4. What was paid

One row per month and cost, newest first. "How we know": `Billed` is read from an invoice or an account page. `Measured` is the sum of the app's own ledger (run-process.md, query Q2, over the month). When a month has both, the bill counts, and the page shows the difference. An estimate never stands here. A payment above the plan or the limit waits for {{OWNER}} until "Decided" names a day in a later month. A new month below the plan does not end the wait.

| Month | Cost | Amount | How we know | Where it was read |
|---|---|---|---|---|

## 5. What keeps this true

| When | Who | What |
|---|---|---|
| A specification with a cost | Architecture | Section 11 of the specification names the row, or adds one as `Proposed` |
| A new tool | The thread that brings it | Its row here, in the same change as its row in the list of tools |
| Each change | `npm run check` and `npm run trace` | They fail on a row that breaks the form, on a cost that is neither DEV nor RUN or neither fixed nor variable, a payment of an unknown cost, and a tool in use that no row names |
| Each month | Method round ([pdca.md](../improvement/pdca.md) s. 8) | Writes what the last month cost. Reads each list price again that is older than 180 days |

**What the check cannot see:** whether an amount is right, and whether something is paid that nobody wrote down. The account pages show that (run-process.md, L5 and L6).

The amounts also set the scale of the cost risks: [risk-management.md](../risk/risk-management.md) s. 5.1.

## 6. The page for people

`npm run budget` writes `dist/budget.html`: DEV and RUN with a sum each, the plan against the limit, what waits for {{OWNER}}, and what was paid. `npm run budget -- --notes` lists what to look at and writes nothing. It stands behind the start page ([docs/README.md](../README.md), "Files for threads, pages for people").
