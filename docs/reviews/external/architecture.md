# The architecture review

One type of outside review. The rules for every type stand in [README.md](README.md). This file adds the task.

| About this type | |
|---|---|
| The question | Is the app built the way we decided, and does each rule have one owner? |
| When | Before the first live release. After a part was added or split off, and once a year |
| Before it starts | Nothing more |
| Add to the line | Nothing |
| You get back | One file: decisions that the code does not follow, rules with two owners, and what breaks when a part fails |
| What it cannot show | How the app behaves under real load. Nothing is run |

## 1. What to read, in this order

1. [components.md](../../architecture/components.md), [diagrams.md](../../architecture/diagrams.md), [dfd.md](../../architecture/dfd.md): the parts and calls that we say exist.
2. `docs/decisions/` and `docs/specs/`: what was decided, and why.
3. [architecture.md](../../standards/architecture.md): the standard. Its section 7 says which rules a small app needs. Do not ask for more.
4. `wrangler.jsonc`, `src/` and `migrations/`: what exists.

## 2. Part 1: decisions against the code

Take each decision record that says how the app is built. Start with those on access, money, personal data and stored data, then take the newest first. Say where you stopped.

| Verdict | Use it when |
|---|---|
| Followed | The code does what the record says |
| Not followed | The code does something else. That is a finding |
| Replaced in silence | The code follows a later choice that no record holds. That is a finding |
| Cannot be seen | Only a cloud setting or a person can tell |

Compare the drawings in the same way: a part, a call or a store that exists on one side only is a finding.

## 3. Part 2: who owns each rule?

Take the rules that decide something for a person: who may, how much, until when. For each one ask:

- In how many places is it decided? Two places are a finding, also when they agree today.
- **If this rule changes tomorrow, which parts should stay as they are, and would they?**
- Does a screen, a job or a message work it out again instead of asking?

## 4. Part 3: five areas

| Area | Ask |
|---|---|
| Security and law | Where does each kind of data lie, who can reach it, and is that still needed? |
| Failure | What does a person see when this part, or this outside service, is down or slow? What is lost? Where is the way back? |
| Speed and growth | What grows with each user, each day or each record? What stops first? |
| Change and operation | What must be changed together? What can nobody see from outside when it goes wrong? |
| Documents | Could a new person rebuild the reason for each part from the records? |

## 5. Rules for this type

- A finding names the harm: what goes wrong, for whom, and when. "This is unusual" is not a finding.
- A proposal for another design goes under "Questions", with what it would make better and what it would cost.

## 6. What the file adds

These three parts stand before "Closed tickets":

```
## Decisions

| Record | What it decides | What the code does (path and line) | Verdict |
|---|---|---|---|

## Owners

| Rule | Where it is decided (path and line) | Who works it out again | One owner? |
|---|---|---|---|

## When a part fails

| Part or service | What a person sees | What is lost | Way back (path and line), or none |
|---|---|---|---|
```

## 7. For the loop's threads: after the review

Beside README s. 6:

1. "Not followed": an Architecture thread works out which side is right, and asks {{OWNER}} when the choice was theirs (rules s. 3). Then a Build thread changes the code, or the Architecture thread writes a new decision record that replaces the old one. A record is never rewritten to fit the code.
2. "Replaced in silence" gets the missing record from an Architecture thread, and {{OWNER}} sees it when the choice was theirs (rules s. 3).
3. A failure without a way back: the Review thread adds a row to the [risk register](../../risk/risk-register.md).
