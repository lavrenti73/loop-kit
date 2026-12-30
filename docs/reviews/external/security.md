# The security review

One type of outside review. The rules for every type stand in [README.md](README.md). This file adds the task.

| About this type | |
|---|---|
| The question | Who can read, change or spend what they should not? Does each control we wrote down exist? |
| When | Before the first live release with real users. After a change of sign-in, rights, payment or stored personal data |
| Before it starts | Nothing more |
| Add to the line | Nothing |
| You get back | One file: a verdict for each control, and the holes found, each with its attack |
| What it cannot show | That nobody can break in. The reviewer reads code and attacks nothing |

## 1. What to read, in this order

1. [threat-model.md](../../risk/threat-model.md): each row is a threat, with its control and what verifies it.
2. The row NORM-ASVS of [norms.md](../../requirements/norms.md) s. 3, for the level. If the level is "To set", take level 1 and say so.
3. `src/`, `migrations/`, `prelive/`, `wrangler.jsonc`, `package.json`, `package-lock.json`, `.github/workflows/`, `checks/rules.yaml` and `packages/*/checks/`.
4. The decision records on access, secrets and personal data.

## 2. Part 1: does each control exist?

Take every row of the threat model. Find the control in the code, then the test that proves it.

| Verdict | Use it when |
|---|---|
| Holds | You found the code and a test that would fail without it |
| Partly | You found the code without such a test, or only a part of the control |
| Missing | The row says that it holds, and you found nothing |
| Planned | The row says that it is open or not built, and that is true |
| Overstated | The row claims more than the code does |

- Partly, Missing and Overstated are findings. Planned is a finding only when a live path already depends on the control. The verdict stays Planned, and the finding names the path.
- A control that is a cloud setting or a habit of people cannot be seen in the code. Write "Cannot be seen here", and name the proof that is missing under "Questions".
- Then list the chapters of OWASP ASVS that apply to this app and have no row. Take the names of the chapters from the published standard.

## 3. Part 2: twelve areas

Look for a hole in each area, whether or not a row names it. An area that the app does not have gets the words "Not in this app". For a route of the API, use the OWASP API Security Top 10 of 2023 too.

1. **Rights and objects.** Can a caller read or change what belongs to somebody else, by its number, token or link?
2. **Writes.** Does the server check each write: who may do it, which fields, which limits? Does it leave a trace? A limit that stands only in the page is a finding.
3. **Routes without sign-in.** Limits for each caller and object, repeated calls, guessing of numbers and tokens.
4. **Secrets.** In the repository, a log line, an error answer, test data or a build result. How keys are compared and changed.
5. **Personal data.** Where does it lie outside the store that is meant for it: logs, caches, queues, statistics? Can it be deleted for one person?
6. **Tokens and links.** Signature, end date, intended reader, second use, tokens in an address.
7. **AI features.** Can text from outside steer the model? Does it leak the prompt, or another person's chat? Does it decide what code must decide? Is its output shown without encoding? Is its cost without a limit? Use the OWASP Top 10 for LLM Applications of 2025.
8. **The browser.** Security headers, cookies, calls from other sites, HTML built from data, scripts of third parties.
9. **Injection and parsing.** SQL, paths, headers and templates built from text; patterns that hang on long input.
10. **Supply chain.** Vulnerable or loose package versions, install scripts, actions that are not pinned by hash. Rights of the build. Generated files that differ from their source.
11. **Test and live.** A route, a setting or a store for tests that the live app does not refuse in code. Name the guard you looked for.
12. **Traces and alarms.** An event that matters for security and leaves no log or alarm; a log that holds a secret or personal data.

## 4. Rules for this type

- Read and reason. Attack nothing, also not with a harmless request (README s. 5).
- A secret that you find is cited by path and line only.
- Each finding tells the attack in one or two sentences: who the caller is, what they send, what they get.
- A hole that exists only on the copy before live is Medium at most. Name the guard that keeps it off live.

## 5. What the file adds

These two parts stand before "Closed tickets":

```
## Controls

| Row | Control | Code (path and line) | Test (path and line) | Verdict |
|---|---|---|---|---|

ASVS chapters without a row: <chapter, and why it applies>

## Areas

| Area | What you read | Findings, "none found" or "Not in this app" |
|---|---|---|
```

Each finding also has the line `- Attack: <who, what they send, what they get>`.

## 6. For the loop's threads: after the review

Beside README s. 6:

1. The Review thread corrects the rows of the threat model that a confirmed verdict touches: "Control in place", "Verified by" and "State".
2. A confirmed hole that no row names becomes a new row, under a new number.
3. "Cannot be seen here" is answered with a cloud read, in the row.
