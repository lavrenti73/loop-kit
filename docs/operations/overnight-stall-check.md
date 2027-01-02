# {{APP}}: overnight stall check

An option. It runs only while `options.overnightStallCheck` is `true` in `loop.config.json`, because it uses tokens each night. Rule: [rules.md](../rules.md) s. 14.

## 1. Why

A thread works only while one of its turns runs. A thread that writes "next I will run the tests" and ends its turn does nothing until something wakes it. No alarm shows this, so the work can stand still for a whole night.

## 2. What counts as stalled

All four hold:

1. The thread is open, and its last message announces a next step of its own, or its checklist has an unfinished step.
2. It does not wait for a person: no open question, no gate, no decision card, no merge word.
3. It waits for nothing that will wake it: a subscribed pull request, a scheduled check, a run in the background.
4. Its last activity is more than 60 minutes old.

A thread that waits for {{OWNER}} is not stalled. When in doubt it is left alone and named in the morning line.

## 3. One check

The scheduled task "{{APP}} stall check" wakes the coordinator twice in the night, for example at 00:30 and 04:30 in {{OWNER}}'s time zone.

1. Read `options.overnightStallCheck` on `main`. Not `true`: stop here.
2. List the project's open threads with their last activity. Read the last message only of those that are older than 60 minutes.
3. Send each stalled thread one message: "You announced: <its own words>. No turn has run since <time>. Go on with that step, or say what you wait for."
4. **At most two nudges per thread and night.** Count them in the thread itself, not from memory. A thread that is still silent after two is left for the morning.
5. Say nothing to {{OWNER}} at night. The morning line (rules s. 4) adds: nudged, moving again, still silent.

## 4. What a nudge is not

- It gives no approval, answers no question and changes no scope. A thread at a gate stays at its gate.
- It starts no new thread and takes no work from the queue. The limits on threads and on open faults hold at night too.
- It is not work evidence for a claim ([team-work.md](../team-work.md) s. 5).

## 5. Team mode

Each person's coordinator runs its own check on its own threads. Nobody sees another person's threads. What the team sees of a silent holder is the claim that runs out, and the reconciler reports that. The nudges of the night go to that person in one morning line of their own coordinator (rules s. 4).

## 6. Turning it on and off

- **On:** {{OWNER}}'s word, a pull request that sets the option to `true`, and the scheduled task of SETUP.md step 9.
- **Off:** the option back to `false`, and the scheduled task deleted. The option alone stops the nudges; the task would still wake the coordinator.
- **Is it worth it?** After two weeks, compare the nudges that got a thread moving with the nights it ran. The monthly Method round proposes to keep it or turn it off.
- **Cost.** Two short coordinator turns a night, plus the reading of the last messages. Not measured. The coordinator's whole chat is read again on each wake, so the cost grows with that chat.

## 7. Limits

- It sees what a thread wrote, not what it meant. A thread that stops without announcing anything is found only by its unfinished checklist.
- A thread whose machine stopped may not answer. After two nudges the coordinator starts a successor in the morning (rules s. 20).
