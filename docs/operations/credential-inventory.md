# {{APP}}: credential inventory

Every key, token and secret the project uses, by name and purpose. **Never a value, nor a part of one.** Rule: [rules.md](../rules.md) s. 2. A credential that nobody lists has no owner, and nobody ends it.

## Rotation

- **Four fixed dates a year: 15 January, 15 April, 15 July, 15 October.** Everything in the table with "Rotates: yes" gets a new value in the week from each of them, whatever its age. A fixed date needs no calendar per credential.
- **At once,** outside these dates, when a value may have been seen: in a commit, a log, a chat or a review, on a lost computer, or by a person who leaves the project.
- **Who.** Values are {{OWNER}}'s step (rules s. 2). The first weekly run on or after each date opens one `check` issue, L8, with one line per credential and its steps. {{OWNER}} ticks each line; the run thread writes the date here.
- **Order for one credential:** make the new value; put it where it is used; run the check of its row; end the old value; read back that the old one is refused.

## Inventory

| ID | Name | Purpose | Kind, and who can use it | Where the value lives | Holder | Rotates | How to rotate, and the check | Last rotated |
|---|---|---|---|---|---|---|---|---|
| CR-1 | Workers Builds token | Builds and deploys the Worker from GitHub | Cloudflare API token; Workers Builds | Cloudflare, build settings of the Worker | {{OWNER}} | Yes | New token in the build settings; a push to a test branch builds a Preview | |
| CR-2 | `{{slug}}-prelive-threads` | Lets the project's threads open Previews | Access service token; every thread, and possibly the code of a Preview ([prelive.md](../../packages/cloudflare/prelive.md) s. 13) | The Claude environment, as a network secret | {{OWNER}} | Yes | Zero Trust, Access, Service credentials: "Rotate secret", with a grace period unless it leaked. Then the network secret. A thread's `GET /api/health` on a Preview answers; live refuses | |
| CR-3 | `ANTHROPIC_API_KEY` | The app's calls to the model. Delete this row when the app calls none | API key; the live Worker only | Worker secret, production | {{OWNER}} | Yes | New key in the Anthropic Console; `npx wrangler secret put ANTHROPIC_API_KEY`; one paid call answers; delete the old key | |
| CR-4 | Cloudflare connector | Threads read and change cloud settings | Sign-in grant of {{OWNER}}; every thread of the project | claude.ai, connectors | {{OWNER}} | Yes | Disconnect and connect again, with the scopes of SETUP.md step 6; a thread lists the Workers | |
| CR-5 | GitHub connection | Threads push branches and open pull requests | Sign-in grant and app installation; every thread | claude.ai and the Claude GitHub App | {{OWNER}} | Yes | Disconnect and connect again, on this repository only; a thread reads an issue | |
| CR-6 | GitHub Actions token | Workflows read the repository and write issues | Made by GitHub for each run; ends with it | Nowhere | GitHub | No: it lives for one run | None | |

- **Not listed:** passwords and two-factor devices of people. Part L of the weekly run looks at those (L2, L7).
- **Add a row before first use**, in the same docs commit or pull request that brings the credential in. Give it the smallest scope and, where the provider offers one, an end date just after the next rotation date.
- **"Last rotated" starts with the date the value was made**, entered with the row, or at SETUP for the rows above. An empty cell on a credential in use is a finding of R-PRV.
- **Remove nothing.** A credential that ended keeps its row, with "ended" and the date in "Last rotated".
- In team mode, each person's own connector is a row of its own, with that person as holder.
- Weekly step R-PRV compares this table with what the connector can list: Worker secrets by name, Access service tokens, build tokens. A name without a row is a finding.
