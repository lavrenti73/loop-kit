# Load, stress and attack tests on Cloudflare

What this platform adds to the recipes in [test-recipes.md](../../docs/verification/test-recipes.md). Facts from `developers.cloudflare.com`, read on 2026-12-30. Read them again before a run.

## Facts

| # | Fact | Page |
|---|---|---|
| HT1 | Customers may test their own assets without asking. Allowed targets are their own IP addresses, their own DNS entries and the public addresses that Cloudflare names. Cloudflare's own hosts are not allowed | Scans and penetration testing policy |
| HT2 | The policy does not mention `workers.dev`. Preview addresses end in it, and that domain is Cloudflare's | The same page |
| HT3 | Scans run at a reasonable rate and leave out `/cdn-cgi/` | The same page |
| HT4 | A simulated flood may only hit a property that is the customer's own and shared with nobody | Simulating test DDoS attacks |
| HT5 | One D1 database works on one query at a time. Queries of 1 ms allow about 1,000 per second, queries of 100 ms about 10. Too many wait in a queue; when it is full, D1 answers "overloaded" | D1 limits |
| HT6 | Before a penetration test of a zone, the policy asks for these settings: the Managed Ruleset; the OWASP Core Ruleset at its strictest level; rules on the attack score and on harmful uploads; bot protection; rate limits on the main routes | Scans and penetration testing policy |

## What follows

1. **The address (HT1, HT2).** Whether a Preview address may be attacked is not written anywhere we found. Before an attack test, the copy gets a host name on the project's own domain, behind Access, or Cloudflare's support confirms the Preview address in writing. {{OWNER}} decides, because it changes who can sign in (rules s. 3).
2. **The stress test is no flood (HT4).** It comes from one machine, at up to ten times the app's own busiest hour. A project that expects more than about 100 calls per second in that hour asks Cloudflare first (Claude's limit, not Cloudflare's).
3. **The first part to give way is probably D1 (HT5).** Compare the breaking point with the length of the slowest frequent query. D1's answer "overloaded" must reach the user as a clear 503, never as a success.
4. **Prelive is shared.** All Previews bind one database ([prelive.md](prelive.md) s. 2, PF3). During a run, no other Preview is checked and no migration is applied. Afterwards the database is reset (s. 8 there).
5. **Signing in.** Access guards the copy. The threads' environment adds the service token's headers to each call ([prelive.md](prelive.md) s. 6). A tester from outside gets an Access policy of their own, for the copy only and with an end date. That is {{OWNER}}'s word.
6. **The shield (HT6).** The zone of the test gets the settings of HT6 that its plan includes, and the report lists those that were on. With them on, the test shows the app and its shield together. A hole that only the shield stops is still a finding. {{OWNER}} decides on each setting that costs money (rules s. 3).
7. **Cost.** Each call counts against the plan, and so do the rows that D1 reads and writes. The card to {{OWNER}} gives the calls of the run beside what the plan still includes that month.

Not tried: none of these tests has run on a Preview yet.
