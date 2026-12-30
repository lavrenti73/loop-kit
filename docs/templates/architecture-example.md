# Example: the five views of an invented cake shop

Everything here is invented: the shop, the numbers and the providers. It shows how full each view should be. The method is in [views.md](../architecture/views.md). In a project each part stands in its own file of `docs/architecture/`.

People order a cake on a web page and pay online. The bakers see today's cakes on a tablet in the kitchen.

## Logical view

### DG-1: context

```mermaid
flowchart LR
  customer["C1.Customer<br/>orders and pays"]
  baker["C1.Baker<br/>bakes, hands over"]
  app["C1.App<br/>Cake shop"]
  pay["C1.Pay<br/>payment provider"]
  mail["C1.Mail<br/>mail provider"]
  customer -->|"orders"| app
  baker -->|"reads and marks today's cakes"| app
  app -->|"charges"| pay
  app -->|"sends confirmations"| mail
```

### DG-2: containers

```mermaid
flowchart LR
  customer["C1.Customer"]
  baker["C1.Baker"]
  subgraph app[C1.App]
    direction LR
    kitchen["C2.Kitchen<br/>kitchen screen, keeps today's list"]
    shop["C2.Shop<br/>order page, API and jobs"]
    db[("C2.Db<br/>orders")]
  end
  pay["C1.Pay"]
  mail["C1.Mail"]
  customer -->|"K-1 place an order"| shop
  baker --> kitchen
  kitchen -->|"K-6 today's list, K-9 load, K-10 marks"| shop
  shop -->|"K-2 orders, K-7 open work"| db
  shop -->|"K-3 charge, K-4 ask again"| pay
  shop -->|"K-5 confirmation"| mail
```

### DG-8: states of an order

```mermaid
stateDiagram-v2
  [*] --> open: placed
  open --> paid: charge confirmed
  open --> unclear: no answer in 8 s
  unclear --> paid: provider says charged
  unclear --> cancelled: provider says not charged
  unclear --> paid: baker settles after 30 min
  unclear --> cancelled: baker settles after 30 min
  open --> cancelled: charge refused
  paid --> ready: baked
  ready --> collected: handed over
```

DG-6 (tables) is left out of this example.

## Process view

### DG-12: units and calls

```mermaid
flowchart LR
  customer["C1.Customer"]
  subgraph kitchen[C2.Kitchen]
    screen["screen<br/>one per tablet"]
  end
  subgraph shop[C2.Shop]
    direction TB
    req["requests<br/>many at once"]
    jobs["jobs<br/>one at a time, each minute"]
  end
  db[("C2.Db")]
  pay["C1.Pay"]
  mail["C1.Mail"]
  customer -->|"K-1 waits"| req
  screen -->|"K-6 waits"| req
  req -->|"K-2 waits"| db
  req -->|"K-3 waits"| pay
  jobs -->|"K-7 waits"| db
  jobs -->|"K-4 waits"| pay
  jobs -->|"K-5 waits"| mail
  db -->|"K-8 does not wait"| standby[("standby of C2.Db")]
  screen -->|"K-9 waits"| req
  screen -->|"K-10 waits"| req
```

| Unit or store | Container | Starts when | How many at once | Two at the same time on one record |
|---|---|---|---|---|
| requests | C2.Shop | A request arrives | Up to 50 | The last free place of a day: the database counts and stores in one transaction, so the second order is refused |
| jobs | C2.Shop | Each minute | One | A second run finds the lock and stops |
| screen | C2.Kitchen | The tablet is on | One per tablet | Two tablets mark one cake ready: the version number refuses the second |
| database, standby | C2.Db | Always there | One takes writes | Each write is a transaction |

| No. | From, to | Waits | Time limit | Repeated | When it fails or is late |
|---|---|---|---|---|---|
| K-1 | C1.Customer, C2.Shop | Yes | 15 s | Yes, one key per opened form | The page says "We do not know yet, do not order again", and asks for the state |
| K-2 | requests, C2.Db | Yes | 2 s | No | Nothing is stored; the page says "Not ordered" |
| K-3 | requests, C1.Pay | Yes | 8 s | No, K-4 asks instead | The order becomes `unclear` |
| K-4 | jobs, C1.Pay | Yes | 8 s | Each minute for 30 minutes | The baker gets the order on a list "Call the customer" and settles it as paid or cancelled |
| K-5 | jobs, C1.Mail | Yes, but the customer does not | 10 s | 5 times in one hour | The order page still shows the confirmation |
| K-6 | screen, requests | Yes | 5 s | Every 30 s | The screen keeps the last list and shows its age |
| K-7 | jobs, C2.Db | Yes | 2 s | With the next run | After 10 minutes without a run, the watch reports it |
| K-8 | C2.Db, its standby | No | None | By itself | The standby falls behind. The watch reports more than one minute |
| K-9 | screen, requests | Yes | 10 s | By the baker | The version loaded before stays open |
| K-10 | screen, requests: mark ready or collected, settle an unclear order | Yes | 5 s | When the line is back; the version number makes a second one harmless | The screen says "Not sent yet" and keeps the mark |

The arrow from the baker to the kitchen screen in DG-2 has no number: a person reads a screen, and no program calls another.

When data centre A is lost, the standby takes over within about one minute. Until then K-2, K-6, K-7 and K-10 fail as the table says.

K-8 does not wait, so the last orders may be missing on the standby, although they are paid. After the switch, the jobs ask C1.Pay for all charges of the last 10 minutes (K-4). A charge without an order goes on the list "Call the customer".

The customer waits for the payment, but not for the mail. The order is stored first with the mark "mail to send", then K-5 sends it.

## Development view

### DG-3: components and layers

```mermaid
flowchart LR
  subgraph interface[Interface]
    routes["C3.src/routes.js"]
    timer["C3.src/timer.js"]
  end
  subgraph application[Application]
    order["C3.src/place-order.js"]
    settle["C3.src/settle-payment.js"]
    confirm["C3.src/send-confirmation.js"]
    today["C3.src/todays-list.js"]
    mark["C3.src/mark-order.js"]
  end
  subgraph domain[Domain]
    rules["C3.src/order.js<br/>price, free places, states"]
  end
  subgraph adapters[Adapters]
    store["C3.src/store.js"]
    provider["C3.src/pay.js"]
    post["C3.src/mail.js"]
  end
  list["C3.kitchen/list.js<br/>in C2.Kitchen, keeps the last list"]
  routes --> order
  timer --> settle
  order --> rules
  settle --> rules
  timer --> confirm
  routes --> today
  today --> rules
  routes --> mark
  mark --> rules
  confirm --> rules
  adapters -->|"fulfil the interfaces of"| application
  list -.->|"K-6, K-10"| routes
```

A check fails when `order.js` imports anything outside the domain (STD-A3, STD-A4).

## Deployment view

### DG-4: environments

```mermaid
flowchart LR
  repo["Repository<br/>main and branches"]
  subgraph test[Test]
    direction TB
    shopt["C2.Shop, new version"]
    dbt[("C2.Db, made-up orders")]
    payt["Simulators of C1.Pay and C1.Mail"]
    tabt["C2.Kitchen, on the test tablet"]
  end
  subgraph live[Live]
    direction TB
    shopl["C2.Shop, two copies"]
    dbl[("C2.Db, and a standby")]
    tab["C2.Kitchen, on the tablet"]
  end
  repo -->|"push to a branch"| shopt
  repo -->|"merge to main"| shopl
  shopl -->|"serves the screen's version"| tab
```

| Container | Environment | Runs on | Place | How a version gets there | Way back |
|---|---|---|---|---|---|
| C2.Shop | Test | One small server | PL-2 | A push to a branch | Push again |
| C2.Db | Test | A small database | PL-2 | A migration | Load the made-up orders again |
| C2.Kitchen | Test | The browser of a second, older tablet | PL-3 | The screen loads it from the Test copy of C2.Shop (K-9) | Open the page again |
| C2.Shop | Live | Two copies, one per data centre | PL-2 | A merge to `main`, one copy after the other | The version before, in 2 minutes |
| C2.Db | Live | A database and a standby | PL-2 | A migration that the old version also understands | A new migration; a backup of each night |
| C2.Kitchen | Live | The browser of the tablet | PL-3 | The screen loads it from C2.Shop (K-9) on Monday, before the shop opens | Open the page again after C2.Shop went back |
| C2.Shop, its order page | Test | The browser of the tester | PL-1 | With each visit | With C2.Shop |
| C2.Shop, its order page | Live | The browser of the customer | PL-1 | With each visit | With C2.Shop |

The repository stands in PL-6. The simulators run beside the Test copy of C2.Shop, in PL-2.

**How the environments differ.** Test has simulators for payment and mail, one copy and no standby. So the real refusal codes and the switch to the standby are seen only in a planned exercise.

## Physical view

### DG-11: places, machines, lines

```mermaid
flowchart LR
  subgraph pl1["PL-1 Customer"]
    phone["Phone"]
  end
  subgraph pl2["PL-2 Cloud, Frankfurt"]
    direction TB
    a["Data centre A<br/>C2.Shop, C2.Db"]
    b["Data centre B<br/>C2.Shop, standby of C2.Db"]
    a ---|"LN-5"| b
  end
  subgraph pl3["PL-3 Shop, kitchen"]
    direction TB
    router["Router<br/>one internet line"]
    tablet["Tablet<br/>C2.Kitchen"]
    tablet ---|"LN-3 Wi-Fi"| router
  end
  subgraph pl4["PL-4 Payment provider"]
    pay["C1.Pay"]
  end
  subgraph pl5["PL-5 Mail provider"]
    mail["C1.Mail"]
  end
  subgraph pl6["PL-6 Code host"]
    repo["Repository"]
  end
  phone ---|"LN-1 mobile"| pl2
  router ---|"LN-2 internet"| pl2
  pl2 ---|"LN-4 internet"| pl4
  pl2 ---|"LN-6 internet"| pl5
  pl2 ---|"LN-7 internet"| pl6
```

| ID | Place | Whose | Country or jurisdiction | Runs or holds | Limit known | Fails together | What still works without it |
|---|---|---|---|---|---|---|---|
| PL-1 | The customer's phone; in Test the tester's | Customer | Any | The order page | None | One customer | Everything for the others |
| PL-2 | Cloud, two data centres | Cloud provider | Germany | C2.Shop, C2.Db, all of Test but its tablet | 200 orders a minute | One centre: orders pause for about a minute, and the last ones are checked by hand. Both: the shop | The kitchen screen, with its last list |
| PL-3 | The kitchen | The shop | Germany | C2.Kitchen on the tablet, the test tablet, the router | One live tablet | Power or internet of the building | Customers still order |
| PL-4 | Payment provider | A company | Ireland | C1.Pay | 20 charges a minute | All charges | The kitchen; orders become `unclear` or are refused |
| PL-5 | Mail provider | A company | Germany | C1.Mail | None reached | All mails | Everything; the order page confirms |
| PL-6 | Code host | A company | United States | The repository | None | Releases | The live shop, at its present version |

| ID | Between | Kind | Encrypted | Second way | When it is gone |
|---|---|---|---|---|---|
| LN-1 | PL-1, PL-2 | Mobile or Wi-Fi | Yes | The customer's other network | K-1 is late |
| LN-2 | PL-3, PL-2 | The shop's internet line | Yes | None: a finding, see SC-3 | K-6, K-9 and K-10 fail |
| LN-3 | Tablet, router | Wi-Fi in the kitchen | Yes | None | K-6, K-9 and K-10 fail |
| LN-4 | PL-2, PL-4 | Internet | Yes | The provider's | K-3 and K-4 fail |
| LN-5 | Both data centres | The provider's own line | Yes | The provider's | K-8 fails: the standby falls behind |
| LN-6 | PL-2, PL-5 | Internet | Yes | The provider's | K-5 fails |
| LN-7 | PL-6, PL-2 | Internet | Yes | None | No new version is deployed |

## Scenarios

| ID | Scenario | Logical | Process | Development | Deployment | Physical | Sequence | What it found |
|---|---|---|---|---|---|---|---|---|
| SC-1 | A customer orders a cake (the most used) | open, paid | K-1, K-2, K-3, K-7, K-5 | C3.src/place-order.js, C3.src/send-confirmation.js | Live: C2.Shop, C2.Db | PL-1, LN-1, PL-2, LN-4, PL-4, LN-6, PL-5 | F002-S1 | The shop can take 200 orders a minute, but the payment provider takes 20 charges |
| SC-2 | The payment answer gets lost (the worst harm: a customer pays twice) | open, unclear, paid | K-3, K-7, K-4 | C3.src/settle-payment.js | Test: the simulator drops the answer | LN-4, PL-4 | F002-S2 | The state `unclear` was missing |
| SC-3 | The kitchen's internet fails on a Saturday (a line is lost) | paid; the mark "ready" waits on the tablet | K-6, K-10 | C3.kitchen/list.js, C3.src/mark-order.js | Live: C2.Kitchen | LN-2, PL-3 | F003-S1 | A new order for the same day stays unseen. Decision: a SIM card in the router, or no orders for the same day |
| SC-4 | A bad version is taken back (a release) | Stays as it is: the customer should notice nothing | K-2, from two versions at once | C3.src/store.js | Live: C2.Shop, C2.Db | PL-2 | Written with the release steps | A migration must fit the old and the new version |

No single view shows the finding of SC-1. The limits are in the physical view, the waiting is in the process view, and only the scenario joins them.
