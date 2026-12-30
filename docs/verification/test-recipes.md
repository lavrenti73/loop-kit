# {{APP}}: recipes for the load, stress, attack and fault tests

How to run the four tests that `npm run check` cannot replace. What each method can and cannot show: [testing-strategy.md](testing-strategy.md) s. 1. {{OWNER}} reads the table below on the web page of `npm run questions`.

**The numbers are Claude's starting values.** They are not measured, and no norm asks for them. The project confirms or changes each one in its decision (testing-strategy.md s. 4).

## 1. In short

| Recipe | It passes when | It stops at once when | Tool | Who runs it |
|---|---|---|---|---|
| Load test (load testing) | At the busiest hour expected, 95 of 100 answers come within the agreed time. Fewer than 1 in 100 fail, and none is wrong | An answer is wrong | k6 | A Review thread that did not build the app |
| Stress test (stress testing) | Up to twice the busiest hour everything still holds. Beyond that the app says clearly "not now", gives no wrong answer and loses nothing. Five minutes after the rush it works as before | An answer is wrong. It does not even start when it would send more calls than agreed | k6 | A Review thread that did not build the app |
| Attack test (penetration testing) | No open finding is Critical or High. {{OWNER}} has decided each Medium one. The tester has tried each repaired hole again | The tester reaches real data, the live app or somebody else's system | The tester's choice. Threads prepare with ZAP | A person or firm that did not build the app |
| Forced fault (fault injection testing) | For each fault the app reaches the safe state that was named before. Nothing is lost in silence, and somebody notices in time | The fault reaches anything outside the copy | A switch in the simulator | A Build thread writes the faults, a Review thread runs them |

## 2. Rules for all four

1. **Never on the live app.** They run on a prelive copy with made-up data. The script of recipes 1 and 2 asks the copy first, and sends nothing unless it answers "prelive" (NF-OPS39). It also stops when k6 is told to skip that question, or to follow another plan. For recipes 3 and 4 this is a rule that a person or thread must keep.
2. **{{OWNER}}'s word first** when a run costs money, and always before an attack test. Three gates of rules s. 3 carry it: a spending limit, the Access policy for the tester, and a step that no tool reaches: {{OWNER}}'s signature (section 5, step 2). The card names the most calls the run may send, and the most it may cost.
3. **Paid and outside services stay simulated.** Nobody may load or attack a company that did not agree to it.
4. **The copy is free.** All pull requests may share one prelive database. No other check and no migration runs on it at the same time. Afterwards it is reset.
5. **The copy is like live where it matters.** It holds as many made-up rows as live will hold in a year. A simulator answers as slowly as the real service does.
6. **The limits are written down before the run.** A limit chosen after the result proves nothing.
7. **The result** is a file in `docs/reviews/`: date, commit, copy, limits, figures, what was not tested. Each failed limit is a finding with a ticket (rules s. 8). The questions TQ-29 to TQ-34 get their new answers.
8. **What the platform allows** is read before the first run: for Cloudflare, [heavy-tests.md](../../packages/cloudflare/heavy-tests.md).

## 3. Recipe 1: load test (load testing)

The question: is the app fast enough in the busiest hour we expect?

1. **Agree on three numbers** with {{OWNER}}: the calls per second in the busiest hour, the slowest acceptable answer, and the most calls of one run. Without real figures, take the expected users of that hour, times the calls of one visit, divided by 3600.
2. **Copy** [load-test.js](../templates/load-test.js) to `checks/load/`. Replace its list of calls by the app's three to five main ones, with their shares. Say for each what a right answer holds, taken from the requirement.
3. **Install [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/)** on the machine that sends. It is no package of the app. In a thread, the environment must allow `github.com` with its release files, or `dl.k6.io`. Where neither is allowed, k6 is built from its source: `git clone https://github.com/grafana/k6`, then `GOFLAGS=-mod=vendor go build`. The first use of k6 or ZAP sets its row in [ecosystem.md](../architecture/ecosystem.md) to "In use" and adds its supplier there.
4. **Try it with `RATE=1`** for five minutes, then stop it by hand. This shows whether the calls arrive at all. In a thread they pass the environment's proxy, which has a speed and limits of its own. Nobody has measured them yet. When the figures of a run went through a proxy, the result says so.
5. **Run it** with `KIND=load`. It takes 35 minutes: 5 at half the rate, then 30 at the full rate. An app with few calls needs longer: each measured step holds at least 300 calls, and the script lengthens it. With fewer, one failed call would decide the result.
6. **Add no other options.** With `--no-thresholds`, k6 checks no limit and does not stop at a wrong answer. Such a run does not count.
7. **Count.** `accepted_writes` in the summary equals the new rows in the copy's database.
8. **Read the summary.** Exit code 0 means that every limit held. If `dropped_iterations` fails, the sending machine was too weak. The run then says nothing about the app.

| Limit | Starting value |
|---|---|
| 95 of 100 answers | Within 1 second |
| Answers that fail or are refused, both together | Fewer than 1 in 100 |
| Wrong answers | None |
| Accepted writes that are missing in the database | None |

**It cannot tell** how fast the app is for a person far away or on a weak phone. It also cannot tell how a real outside service behaves under load.

## 4. Recipe 2: stress test (stress testing)

The question: where does the app break, and does it break safely? It runs only after the load test has passed.

ISO/IEC/IEEE 29119-1 names two ways to stress an app: more load than expected, and fewer resources than needed. This recipe does the first. The second is a row of recipe 4.

1. **Run the same script** with `KIND=stress`. It goes to 2, 3, 4, 6, 8 and 10 times the busiest hour, two minutes each, or longer for an app with few calls (recipe 1, step 5). Then it rests for 5 minutes and sends the normal rate again, also for 5 minutes.
2. **Find the breaking point:** the first step whose line in the summary passes the time limit, or where 1 in 100 answers is refused or broken (`refused_or_broken`). "Not reached at 10 times" is a result too.
3. **Name the part that gave way first:** the database, a limit of the platform, or an outside service. The copy's logs show it.
4. **Check how it broke.** *Refused* is a clear "not now" (status 429 or 503). *Broken* is an error or no answer within 10 seconds.
5. **Count in equals count out.** `accepted_writes` equals the new rows. No task is left half done, and none was done twice.
6. **Check the alarm.** Did somebody get a message while answers were refused or broken? Note after how many minutes.

| Limit | Starting value |
|---|---|
| The app still meets the limits of recipe 1 | Up to 2 times the busiest hour |
| Beyond the breaking point | More refused than broken; no wrong answer; no accepted write lost |
| Back to the limits of recipe 1, without help | Within 5 minutes after the rush |
| The alarm | Within 5 minutes after the first refused answer |

The script fails on the first row, the wrong answers and the third row. The other limits are read by the thread.

**It cannot tell** what happens under an attack from thousands of machines. That is the platform's protection, and one machine cannot imitate it.

## 5. Recipe 3: attack test (penetration testing)

The question: can somebody break in who really tries?

**When.** Before the first live release with real users, then once a year, and after a new way to sign in. Real users are all people except {{OWNER}}. So the first of them is the "second user" of [code-checks.md](code-checks.md), and both words mean the same day.

**Who.** A person or a firm that did not build the app. A thread or a scanner prepares, and does not replace this person.

1. **Prepare, by a Review thread.** Activities A6, A12, A13 and A15 are done, and their findings have an end. The passive scan of [ZAP](https://www.zaproxy.org/docs/docker/baseline-scan/) runs on the copy. Its active scan attacks: it comes under the same rules as the person.
2. **Write the rules of engagement,** the agreement that NIST SP 800-115 asks for before a test. {{OWNER}} and the tester sign it; no thread does. It holds:
   - the address of the copy, the days and hours, and the tester's own addresses;
   - what is allowed, and what is not: no flood of calls, no tricks on people, no other customer of the platform, no live app;
   - the test accounts: two people of each role, so that the tester can try to see another's data;
   - whom to call, day and night, and the word that stops the test;
   - how findings are sent, and when the tester deletes what they hold.
3. **Name the measure.** The tester follows the OWASP [Web Security Testing Guide](https://owasp.org/www-project-web-security-testing-guide/). They check against OWASP ASVS, at the level that [norms.md](../requirements/norms.md) sets.
4. **Test.** Seeing the code and the [threat model](../risk/threat-model.md) saves the tester time. {{OWNER}} decides whether they may.
5. **File the findings.** Each one gets a ticket with its severity (code-checks.md, "Severity"). While a hole is open, its description never stands in a public repository or a public issue.
6. **Repair and try again.** The tester repeats each attack after the repair. Each repaired hole gets a test in `npm run check`.
7. **Close.** The report names what was not tested. The test accounts are deleted, and the tester's access ends the same day.

**It cannot tell** that no hole is left. It shows what one skilled person found in a few days.

## 6. Recipe 4: forced fault (fault injection testing)

The question: when a part breaks, does the app fail safely?

1. **Name the safe state first,** for each fault: what the user sees, what is stored, what is not done. It comes from the specification or the [list of harms](must-never-happen.md), never from what the app happens to do.
2. **Build the switch.** The simulator of each outside service can be told to fail. Our own parts fail through one wrapper around the binding. Both obey only when `APP_ENV` is `prelive`. A test in `npm run check` shows that live ignores them.
3. **Cause each fault** below that the app can have, one at a time, during a normal task. Then do the next task too: many faults show only there.
4. **Check three things:** the safe state is reached; what went in is stored or named; an alarm reached a person.
5. **Keep it.** A fault that `npm run check` can cause becomes a test there, so it runs with each pull request.

| Fault | How to cause it | A safe state, for example |
|---|---|---|
| An outside service is down | The simulator answers 500, or not at all | The user is told, and nothing is charged |
| It is slow | The simulator waits 30 seconds | The app stops waiting and says so |
| It answers with nothing, or with nonsense | An empty body; a wrong currency | The answer is refused, not stored |
| It sends the same message twice, or late | Repeat a stored message; send it after the task has ended | It counts once |
| The database refuses a write | The wrapper fails the second of two writes | Both are stored, or neither |
| The program stops halfway | The wrapper ends the call between two steps | The task is finished later, or undone, and the user knows |
| A scheduled job does not run, or runs twice | Skip one run; start it twice | Somebody hears of the missing one; the second changes nothing |
| Too little of a resource | A small limit for storage, queue or time | New work is refused clearly; stored work is safe |

| Limit | Starting value |
|---|---|
| Faults that reach their safe state | All |
| Records lost without a trace | None |
| A person hears of it | Within 15 minutes; for money or safety, within 5 |

**Where it ends.** This recipe ends when the app is in its safe state. Going back to the version before, restoring data and practising both with a clock belong to the plan for incidents, `docs/operations/incidents.md`. The kit does not have that plan yet.

**It cannot tell** anything about a fault that nobody thought of.

## 7. Sources

Read on 2026-12-30:

- ISO/IEC/IEEE 29119-1:2022, terms 3.43 (load testing) and 3.79 (stress testing), in the publisher's preview.
- ISTQB, Advanced Level Technical Test Analyst, syllabus 4.0: s. 4.4.4 fault injection, s. 4.4.5 backup and restore, s. 4.5.6 load and stress testing.
- NIST glossary: "penetration testing" and "rules of engagement", both from SP 800-115.
- k6 documentation, version 2.4: test types, thresholds. ZAP documentation: baseline scan and full scan. OWASP: the Testing Guide's stable version is 4.2.

The steps, the order and the limits are Claude's adaptation.
