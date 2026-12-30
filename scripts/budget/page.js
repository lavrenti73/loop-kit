// The page of the budget: what differs from the shared page with a list (scripts/page/questions.js).
{
  const ANSWERS = [
    ['Your decision', 'You have not said yes yet, no amount is known, or more was paid than planned.', 'red'],
    ['Decided', 'You set this limit or approved this amount.', 'full'],
    ['Free', 'By plan it costs nothing. Its line says what would change that.', 'empty'],
    ['Nothing to decide', 'A limit on something that nobody buys yet, or a cost that has ended.', 'dots'],
  ];
  const WHY = { unset: 'You have set no limit yet', plan: 'The plan is above this limit', paid: 'More was paid than this limit allows' };
  const EVERY = { 'Each month': 'a month', 'Each year': 'a year', 'One time': 'once' };
  const money = (cents) => new Intl.NumberFormat('en-US', { style: 'currency', currency: D.currency, minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);
  const share = (c) => (c.paid === 'Each year' ? Math.round(c.plan / 12) : c.plan ?? 0);
  const month = (m) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  /** A plan in words: "$25 a month, and 1 price is not known". */
  const planned = ({ sum, unknown }, every) => (sum || !unknown ? `${money(sum)} ${every}${unknown ? `, and ${many(unknown, 'price')} ${unknown === 1 ? 'is' : 'are'} not known` : ''}` : `${many(unknown, 'price')} not known yet`);
  const answerOf = (x) => {
    if (x.waits) return 'Your decision';
    if (x.kind === 'limit') return x.cents === null ? 'Nothing to decide' : 'Decided';
    return { Approved: 'Decided', Free: 'Free', Ended: 'Nothing to decide' }[x.state];
  };
  const amount = (x) => {
    if (x.kind === 'limit') return x.cents === null ? 'No limit set' : money(x.cents);
    if (x.plan === null) return 'Not known';
    return x.plan ? `${money(x.plan)} ${EVERY[x.paid]}` : 'Free';
  };
  const paidLine = (m) => `${month(m.month)}: ${money(m.cents)}${m.billed === null ? ', by the app\'s own count' : m.measured === null || m.measured === m.billed ? '' : ` by the bill, ${money(m.measured)} by the app's own count`}`;

  questionPage({
    key: 'budget',
    title: 'My decisions on the budget',
    word: 'point',
    every: 'Everything',
    file: D.file,
    answers: ANSWERS,
    answerOf,
    tag: (x) => [[answerOf(x), amount(x)]],
    sub: (x) => (x.kind === 'limit' ? WHY[x.why] ?? '' : x.over ? `${money(x.over)} was paid, more than planned` : x.gives),
    views(x) {
      if (x.kind === 'limit') return ['Set it to the amount that I write below', 'Explain this'];
      if (x.state === 'Ended') return ['Explain this'];
      if (x.waits && x.plan === null) return ['I write the amount below', 'Do we need this?', 'Explain this'];
      return x.waits ? ['I approve this amount', 'Look for something cheaper', 'Do we need this?', 'Explain this'] : ['Look for something cheaper', 'Do we need this?', 'Explain this'];
    },
    facts: (x) => (x.kind === 'limit' ? [
      ['Covers', x.covers],
      ['Planned today', x.plan.count ? planned(x.plan, x.on === 'One time' ? 'once' : 'a month') : 'Nothing'],
      ['Paid', x.took ? `${money(x.took)}${x.on === 'One time' ? ' in all' : ' in the last month that we know'}` : ''],
      ['Decided', x.decided],
    ] : [
      ['What we get', x.gives],
      ['Planned', x.plan === null ? 'The amount is not known' : `${money(x.plan)} ${EVERY[x.paid]}${x.paid === 'Each year' ? `, so ${money(share(x))} a month` : ''}`],
      ['Could rise to', x.cap !== null ? `${money(x.cap)} ${EVERY[x.paid]}` : x.most === 'No cap' ? 'Any amount: nothing stops it by itself' : 'Not known'],
      ['What stops it', x.stop],
      ['Paid so far', x.months.slice(0, 6).map(paidLine).join('; ')],
      ['How we know the price', `${x.basis} (read on ${x.read})`],
      ['Belongs to', x.uses.join(', ')],
      ['Decided', x.decided],
    ]),
    empty: () => '',
    head({ ALL }) {
      const waits = ALL.filter((x) => x.waits).length, plan = D.plans['Each month'], once = D.plans['One time'];
      $('#title').textContent = plan.sum || !plan.unknown ? `The plan is ${plan.unknown ? 'at least ' : ''}${money(plan.sum)} a month` : 'No price is known yet';
      const limit = ALL.find((x) => x.kind === 'limit' && x.on === 'Each month');
      $('#lead').textContent = [
        plan.sum && plan.unknown ? `${many(plan.unknown, 'price')} ${plan.unknown === 1 ? 'is' : 'are'} missing in that sum.` : '',
        limit?.cents == null ? 'You have set no limit yet.' : `Your limit is ${money(limit.cents)}.`,
        once.count ? `One-time costs: ${planned(once, 'in all')}.` : '',
        waits ? `${many(waits, 'point')} ${waits === 1 ? 'waits' : 'wait'} for your decision.` : 'Nothing waits for your decision.',
      ].filter(Boolean).join(' ');
    },
    /** One bar per monthly cost, then the sum against the limit, then what was paid. The longest bar is the scale. */
    map({ ALL }) {
      const costs = ALL.filter((x) => x.kind === 'cost' && x.state !== 'Ended' && x.paid !== 'One time' && x.plan !== 0);
      const limit = ALL.find((x) => x.kind === 'limit' && x.on === 'Each month')?.cents ?? null, paid = D.months.slice(0, 6), plan = D.plans['Each month'];
      const scale = Math.max(limit ?? 0, plan.sum, ...paid.map((m) => m.cents), 1);
      const bar = (cents, kind = '') => `<span class="bar"><i class="${kind}" style="width:${((cents / scale) * 100).toFixed(1)}%"></i>${limit === null ? '' : `<b style="left:${((limit / scale) * 100).toFixed(1)}%"></b>`}</span>`;
      const line = (name, cents, text, kind) => `<div><span>${esc(name)}</span>${bar(cents, kind)}<span>${esc(text)}</span></div>`;
      const free = ALL.filter((x) => x.kind === 'cost' && x.state !== 'Ended' && x.plan === 0).length;
      return `<h2>Planned each month</h2>${costs.map((c) => `<button type="button" data-go="${esc(c.id)}"><span>${esc(c.question)}</span>${bar(share(c), c.waits ? 'red' : 'full')}<span>${c.plan === null ? 'Not known' : money(share(c))}</span></button>`).join('')}
${line('All together', plan.sum, `${plan.unknown ? 'At least ' : ''}${money(plan.sum)}`, 'full')}${free ? `<p>${many(free, 'more cost')} ${free === 1 ? 'is' : 'are'} free by plan.</p>` : ''}
${paid.length ? `<h2>Paid</h2>${paid.map((m) => line(month(m.month), m.cents, money(m.cents), limit !== null && m.cents > limit ? 'red' : 'full')).join('')}` : '<p>No payment is written down yet.</p>'}
${limit === null ? '' : `<p>The upright line is your limit, ${money(limit)} a month.</p>`}`;
    },
  });
  sourceLine([['the budget', D.file]]);
}
