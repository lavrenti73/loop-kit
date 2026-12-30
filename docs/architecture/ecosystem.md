# {{APP}}: ecosystem of tools and suppliers

Every tool that builds {{APP}} and every service it runs on, once, with what it can reach. Then, per supplier, what happens if it closes, gets too expensive or changes its terms. Threads read this file. {{OWNER}} reads the page that `npm run ecosystem` makes from it (section 6).

## 1. How to read and change it

- **One row per tool.** A tool is anything outside this repository that the work or the app cannot do without: a program, a package, a service, a connection.
- **State.** `In use`, `On trial`, `Planned` or `Ended`. A row stays when its tool ends; its number is never given again.
- **Can change live.** `Yes` when the tool holds a right to change the live app or its data, or when the live build runs or ships it. `No` is not "harmless": a program that runs on a thread's machine could misuse that thread's right to push (RSK-14). That is why versions are pinned.
- **Found as.** What names the tool in the repository: `package:<name>`, `action:<owner/name>`, `uvx:<name>`, `npx:<name>`, `download:<owner/name>`, `binding:<kind>` or `host:<name>`. `none` means that no file names it. Only the weekly run then finds out that it is missing or gone (section 5). The app's own address goes in the row of the tool that runs the app.
- **Read.** The date on which somebody last compared the row with the tool itself: its settings, its rights, its supplier. `Not read yet` is an honest answer.
- **No price.** Prices, plans and accounts of people do not stand here, because a repository can be public. When the project has a budget, they go there, under the ID of the tool.
- **Named, but no tool:** none. Here stand the addresses that the code or a page only names or links to and never calls, as `host:<name>`. The check then asks for no row.
- **Credentials** are rows of the [inventory](../operations/credential-inventory.md); **risks** are rows of the [register](../risk/risk-register.md). This file only names them.

Whoever brings in, changes or drops a tool changes its row **in the same change**. For a tool that code brings, that is the pull request of the code. For a service or a connection that no file names, the thread that asks {{OWNER}} for it writes the row. The coordinator writes it when {{OWNER}} says that something was connected. What nobody mentions is found by the weekly run or by the monthly account check L9, so up to a month late. A new supplier also gets its row in section 3.

## 2. Tools

### 2.1 Used to build

| ID | Tool | Supplier | State | What for | Can change live | What it can reach | Data it sees, and where it lies | Credentials | Risks | Found as | Read |
|---|---|---|---|---|---|---|---|---|---|---|---|
| TOOL-1 | Claude project: threads, memory, files, pages | Anthropic | In use | Plans, writes, reviews and records the work; runs the scheduled tasks | Yes | The repository, and through TOOL-11 the cloud account | All of the repository, the chats, prelive data; live data when a thread reads it. With the supplier | CR-2, CR-4, CR-5 | RSK-9, RSK-10, RSK-11, RSK-14, RSK-18 | `none` | Not read yet |
| TOOL-2 | GitHub: repository, issues, workflows | GitHub | In use | Keeps the code, the documents, the tickets and the run logs; runs the checks | Yes | `main`, which deploys the live app | All of the repository and its issues; no app data. With the supplier | CR-5, CR-6 | RSK-4, RSK-14 | `none` | Not read yet |
| TOOL-3 | GitHub's own actions: checkout, setup-node | GitHub | In use | Put the code and Node.js on the machine that runs a check | No | The machine of one run, and the token of that run | The repository, for the length of a run | CR-6 | None | `action:actions/checkout`, `action:actions/setup-node` | Not read yet |
| TOOL-4 | uv, and its action setup-uv | Astral | In use | Downloads and starts Semgrep | No | The machine that runs the checks | The repository, for the length of a run | CR-6 | None | `action:astral-sh/setup-uv` | Not read yet |
| TOOL-5 | npm registry | npm registry | In use | Delivers the packages; publishes the advisories that the daily watch reads | Yes | Every machine that installs. The lockfile holds a checksum of each package | The names of our packages. No code, no data | None | None | `none` | Not read yet |
| TOOL-6 | ESLint | ESLint project | In use | Reads the code for mistakes, in `npm run check` | No | The machine that runs the checks | The code, on that machine | None | None | `package:eslint`, `package:@eslint/js` | Not read yet |
| TOOL-7 | Mermaid, small edition | Mermaid project | In use | Draws the diagrams inside the page Door of roses | No | The browser that shows the page | The text of the diagrams, in that browser | None | None | `package:@mermaid-js/tiny` | Not read yet |
| TOOL-8 | Semgrep | Semgrep | In use | Runs the static security rules; its counters are switched off | No | The machine that runs the checks | The code, on that machine | None | None | `uvx:semgrep` | Not read yet |
| TOOL-9 | Gitleaks | Gitleaks project | In use | Searches the commits of each pull request for secrets | No | The machine of one run | The commits, on that machine | None | None | `download:gitleaks/gitleaks` | Not read yet |
| TOOL-10 | Wrangler | Cloudflare | In use | Starts the app on a test machine and puts it live | Yes | The cloud account, with the token of the build | The code. No app data in a build | CR-1 | RSK-3 | `package:wrangler` | Not read yet |
| TOOL-11 | Cloudflare connector | Cloudflare | In use | Lets the threads read and change the cloud settings | Yes | Everything its grant allows (SETUP.md, step 6) | Settings, logs, prelive and live data | CR-4 | RSK-14 | `none` | Not read yet |
| TOOL-12 | Workers Builds and Previews | Cloudflare | In use | Builds `main` and puts it live; makes a test copy of each branch | Yes | The Worker, with its own token | The code and the prelive data | CR-1, CR-2 | RSK-1, RSK-2, RSK-3 | `none` | Not read yet |
| TOOL-19 | PyPI, the Python registry | Python Software Foundation | In use | Delivers Semgrep and the 60 or more packages that it needs, anew on each run | No | Every machine that runs the checks | The names of what we fetch. No code, no data | None | None | `none` | Not read yet |
| TOOL-20 | globals, a list of known names | globals project | In use | Tells ESLint which names a browser, a Worker and Node.js know | No | The machine that runs the checks | None | None | None | `package:globals` | Not read yet |
| TOOL-18 | A model of another maker, for outside reviews | Not chosen | Planned | Reviews the repository, on {{OWNER}}'s word | No | It reads the repository and changes nothing | All of the repository. With the supplier that {{OWNER}} chooses | None | RSK-19 | `none` | Not read yet |
| TOOL-21 | k6 | Grafana Labs | Planned | Sends the calls of the load and stress tests ([test-recipes.md](../verification/test-recipes.md) s. 3 and 4) | No | The prelive copy. Our script refuses any other address | Prelive data, on the machine that sends | CR-2 | None | `none` | Not read yet |
| TOOL-22 | ZAP | ZAP project | Planned | Looks for known holes before an attack test ([test-recipes.md](../verification/test-recipes.md) s. 5) | No | The address it is given. Only a rule keeps it on the prelive copy | Prelive data, on the machine that scans | CR-2 | None | `none` | Not read yet |

### 2.2 Used by the app

| ID | Tool | Supplier | State | What for | Can change live | What it can reach | Data it sees, and where it lies | Credentials | Risks | Found as | Read |
|---|---|---|---|---|---|---|---|---|---|---|---|
| TOOL-13 | Workers | Cloudflare | In use | Runs the app | Yes | The database and the files of the app | Everything that passes through the app. Machines near the caller, in many countries | None | RSK-1 | `none` | Not read yet |
| TOOL-14 | D1 database | Cloudflare | In use | Keeps the rows of the app | Yes | Its own rows | All stored rows. The supplier can restore the last 30 days on a paid plan, 7 days on the free one | None | RSK-8 | `binding:d1_databases` | Not read yet |
| TOOL-15 | R2 bucket | Cloudflare | In use | Keeps the files of the app | Yes | Its own files | All stored files. In the EU, by the setting `jurisdiction` | None | RSK-8 | `binding:r2_buckets` | Not read yet |
| TOOL-16 | Access | Cloudflare | In use | Asks for a sign-in before the app answers | Yes | The door of the app and of its test copies | Email addresses and times of the people who sign in | CR-2 | RSK-5 | `none` | Not read yet |
| TOOL-17 | Claude API | Anthropic | Planned | Answers the app's calls to a model, once it makes any | No | Only what a call sends | The text of each call. With the supplier | CR-3 | RSK-6, RSK-7, RSK-12 | `none` | Not read yet |

## 3. Suppliers: what if

One row per supplier of a tool that is in use or on trial. "Tried" is the date on which somebody last walked the way out, or a part of it. `Never` means that the way out is an idea. After {{OWNER}}'s yes to a trial, the coordinator starts a thread for it. That thread writes the date and what it found.

| Supplier | If it closes | If it gets too expensive | If it changes its terms | What we keep outside it | Way out | Tried |
|---|---|---|---|---|---|---|
| Anthropic | The work stops. The live app runs on, except where it calls the Claude API | Fewer threads at a time; a smaller model for simple work | It could limit what threads may do, or how long it keeps the chats | Rules, decisions, code and records, in the repository. Chats, project memory and pages lie only there | Another coding assistant reads `docs/rules.md`. Scheduled tasks, connections and pages are made again. If the app calls the API, its calls are rewritten for another model | Never |
| Cloudflare | The app is gone, and so is its data: program, data and sign-in lie with one supplier | The app has no second place to run. We pay, or move | It could forbid a use, or change where data lies | The code and the shape of the database, in the repository. The data has no copy outside (RSK-8) | Only while it still answers: export the database as SQL and copy the files over the S3 interface. After that, only an empty app can be built again. Then rewrite the parts of the code that call the platform. Set up another sign-in | Never |
| GitHub | No merge, no check, and no deploy by the usual way. A person with a Cloudflare token can still deploy from a clone. The live app runs on | Run fewer checks on its machines, or run them on our own | It could limit private repositories, or what outside programs may read | Each clone holds the whole history of code and documents. Issues, pull requests and run logs lie only there | Push a clone to another Git host. Write the workflows again. Connect the build to the new host. Export the issues first | Never |
| npm registry | No new machine can install the packages, the live build included: no deploy. The live app runs on | It costs nothing today | It belongs to GitHub, so both can change together. It could remove a package or limit downloads | A checksum of each package, in the lockfile. Not the packages themselves | Point npm at another registry that holds the same packages. The checksums show whether they are the same | Never |
| Python Software Foundation | Semgrep cannot be fetched: the static rules do not run, and a pull request stays red | It costs nothing today | It could remove a package or limit downloads | The version of Semgrep, in `package.json`. Not the versions of the packages that it needs | Fetch Semgrep from another registry, or as the container image of its maker | Never |
| Astral | A new machine cannot fetch uv; the static rules do not run there | It costs nothing today. We would install Semgrep without it | A new licence would reach us at once. The action is pinned, but uv itself is not: each run takes the newest | Nothing is stored there | Install Semgrep with `pip`; change the workflows and two commands of `package.json` | Never |
| Semgrep | The pinned version runs on while PyPI holds it: each run fetches it anew. New faults in it stay | It costs nothing today. We would use another scanner | A new licence holds for new versions; ours is pinned. The packages that it needs are not pinned: each run takes the newest that fit | Our own rules, in `checks/rules.yaml` | Write the rules again for another scanner | Never |
| ESLint project | The locked version runs on while the npm registry holds it. New faults in it stay | It costs nothing | A new licence holds for new versions; the lockfile holds ours | The settings, in `eslint.config.js` | Another linter, with the same rules switched on | Never |
| globals project | The locked version runs on while the npm registry holds it | It costs nothing | A new licence holds for new versions; the lockfile holds ours | Nothing is stored there | Write the few names that we use into `eslint.config.js` | Never |
| Mermaid project | The locked version runs on while the npm registry holds it | It costs nothing | A new licence holds for new versions; the lockfile holds ours | The diagrams, as text in the documents | Draw the same text with another program, or show it as text | Never |
| Gitleaks project | Each run downloads the pinned version anew from the project's release page. If the page goes, the check on pull requests fails. While it stays, the version runs on and learns no new kind of secret | It costs nothing | A new licence holds for new versions; ours is pinned with its checksum | The checksum, in the workflow. Not the program | Another scanner of the same kind, in one step of one workflow | Never |

## 4. News about suppliers

What was read and matters for the rows above. Newest first. "What we do" is an answer, not a wish.

| Date read | Supplier | What happened | What we do | Source |
|---|---|---|---|---|
| 2026-12-30 | Gitleaks project | Its author calls it complete. It gets security fixes only; new work goes into a successor, Betterleaks | Keep it, because the pinned version does its work. We change when it misses a secret, or when the security fixes end | [Its README](https://github.com/gitleaks/gitleaks) |
| 2026-12-30 | Astral | OpenAI announced on 2026-03-19 that it buys Astral, and plans to support its open-source tools. We did not check whether the sale is complete | Keep it: the way out is short, and uv only starts Semgrep | [The announcement](https://openai.com/index/openai-to-acquire-astral) |

## 5. What keeps this true

| When | Who | What |
|---|---|---|
| Each change of code | `npm run check` and `npm run trace` | They fail when the repository uses something that no row in use or on trial names: a package of `package.json`, an action, a program started by `uvx` or `npx`, a download from a GitHub release, a kind of binding, an address that a text in `src/` or in the page folder (`pr.pageDir`) names. They also fail on a row in use whose sign is gone from the repository |
| Each week | Weekly run, step R9 | Compares the rows with what the connector lists. Reads each row in use that says `Not read yet`, or was read more than 180 days ago; `npm run ecosystem -- --notes` names them. It writes the date only for a row that it could read |
| Each month | {{OWNER}}, in the account check L9 | Looks at what no thread can see: the connections of the Claude project and what each was granted, and the GitHub apps. The run thread then writes the rows and their dates |
| Each month | Method round ([pdca.md](../improvement/pdca.md) s. 8, step 14) | Reads the news of each supplier with a tool that can change live, and of one other in turn. Names the way out that is worth trying |

**What the check cannot see:**

- A service or a connection that stands only in a setting.
- An address that the code puts together while it runs, reads from a table, or names in `scripts/` or in a `.json` file. An address that a page names only as the target of a link is left out on purpose.
- A program that a workflow fetches in another way: `pip install`, `npm install -g`, `npm exec`, `uv tool run`, a container, `curl` from another place than a GitHub release. Also what an own action under `.github/actions/` uses.
- A package that another package brings. The lockfile and the daily watch look after those of npm. Nothing looks after those of Semgrep.
- Whether a row tells the truth. Only reading it against the tool shows that.

A reviewer looks for these in activity A8 ([code-checks.md](../verification/code-checks.md)).

## 6. The page for people

`npm run ecosystem` writes `dist/ecosystem.html`: the suppliers, what happens without each one, and every tool with its reach. It stands behind {{OWNER}}'s start page ([docs/README.md](../README.md), "Files for threads, pages for people"), and the daily count publishes it again. `npm run ecosystem -- --notes` lists what to look at and writes nothing. A row that breaks the form stops the command before it writes a page.
