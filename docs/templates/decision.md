# <Title: what was decided, in plain words>

Thread: <type and title>. Status: decided on <date, time, {{TZ_LABEL}}>.

## {{OWNER}}'s words

Quote each message that asked or answered, with its time.

## Facts given before the questions

What the owner was told before choosing, each with its source (file and line, page and date read, measurement and conditions).

## Decisions

1. <What was chosen.> Not chosen: <the other options, one line each>.
2. ...

## Aim

Only for a feature. {{OWNER}} answers the middle four lines (gate A, [phase-gates.md](../verification/phase-gates.md) s. 3 and 8).

- Size: <small, normal or sensitive>, because <the harm it can do, and whether it can be undone>
- Should change: <what is different for whom when this works>
- By: <the date or the event at which we look>
- Not worth it if: <the observation that would show it>
- Without it: <what happens if nothing is built>
- Cannot: <what the app will never do here, and what it can never know>

## Needs

Only for a feature (rules s. 13). Each need is falsifiable.

| ID | Need | Acceptance criterion | Not met if |
|---|---|---|---|
| F0xx-N1 | <What the app must do for the owner> | <How the owner will know it holds> | <The observation, by a named person, check or measure, that shows it unmet> |

Roles the feature serves, and questions they ask that were missing: <new rows of `docs/requirements/role-questions.md`, or "none">.

## Qualities

Only for a feature, and not for a small one. Each line names a need, an NF row, a line of `docs/requirements/quality-map.md` (`QM-4`), or the reason why there is none.

| Characteristic | Need, NF row or reason |
|---|---|
| Functional suitability | |
| Performance efficiency | |
| Compatibility | |
| Interaction capability | |
| Reliability | |
| Security | |
| Maintainability | |
| Flexibility | |
| Safety | |

## Gates

Only for a feature. The row is written when the gate is passed, by the thread that read it. Until then, delete it.

| Gate | Passed | Read by | Read | Sent back | False alarms | Accepted as risk | Does not apply |
|---|---|---|---|---|---|---|---|
| F0xx A | <yyyy-mm-dd> | <thread, model> | Aim | <criteria, or none> | <criteria, or none> | <A5: RSK-n, or none> | <A4: reason, or none> |

## Norms and risks touched

The norm rows (rules s. 15) and risk rows (rules s. 17) this decision adds or changes. For a feature, also the harms it can cause: new rows of `docs/verification/must-never-happen.md`, or "none" with a reason.

## Choices beyond the decisions, to confirm

Claude's choices, each with the reason. The owner may correct any of them.
