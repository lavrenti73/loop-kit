// The page of the budget: what differs from the shared page with a list (scripts/page/questions.js).
{
  const ANSWERS = [
    ['Your decision', 'You have not said yes yet, no amount is known, more was paid than planned, or a variable cost has no cap.', 'red'],
    ['Decided', 'You set this limit or approved this amount.', 'full'],
    ['Free', 'By plan it costs nothing. Its line says what would change that.', 'empty'],
    ['Nothing to decide', 'A limit on something that nobody buys yet, or a cost that has ended.', 'dots'],
  ];
  const WHY = { unset: 'You have set no limit yet', plan: 'The plan is above this limit', paid: 'More was paid than this limit allows' };
  const EVERY = { 'Each month': 'a month', 'Each year': 'a year', 'One time': 'once' };
  const money = (cents) => new Intl.NumberFormat('en-US', { style: 'currency', currency: D.currency, minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);
  const share = (c) => (c.paid === 'Each year' ? Math.round(c.plan / 12) : c.plan ?? 0);
  const SIDES = [['DEV', 'to build something new'], ['RUN', 'to keep the app live']];
  /** The part of a monthly amount that belongs to DEV or RUN. The check cuts it the same way. */
  const part = (c, side) => {
    const dev = Math.round((share(c) * c.dev) / 100);
    return side === 'DEV' ? dev : share(c) - dev;
  };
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
    tag: (x) => [[answerOf(x), `${amount(x)}${x.kind === 'cost' ? `, ${x.dev === 100 ? 'DEV' : x.dev === 0 ? 'RUN' : 'DEV and RUN'}, ${x.grows.toLowerCase()}` : ''}`]],
    sub: (x) => (x.kind === 'limit' ? (x.why === 'paid' && x.over.month ? `${money(x.over.cents)} was paid in ${month(x.over.month)}, more than this limit allows` : WHY[x.why] ?? '') : x.why === 'paid' ? `${money(x.over.cents)} was paid ${x.paid === 'One time' ? 'in all' : `in ${month(x.over.month)}`}, more than planned` : x.why === 'loose' ? 'It can grow, and nothing stops it' : x.gives),
    views(x) {
      if (x.kind === 'limit') return ['Set it to the amount that I write below', 'Explain this'];
      if (x.state === 'Ended') return ['Explain this'];
      if (x.why === 'loose') return ['Set the cap that I write below', 'I accept it without a cap', 'Explain this'];
      if (x.waits && x.plan === null) return ['I write the amount below', 'Do we need this?', 'Explain this'];
      if (x.why === 'new' && x.grows === 'Variable' && x.cap === null) return ['I approve it with the cap that I write below', 'I approve it without a cap', 'Look for something cheaper', 'Do we need this?', 'Explain this'];
      return x.waits ? ['I approve this amount', 'Look for something cheaper', 'Do we need this?', 'Explain this'] : ['Look for something cheaper', 'Do we need this?', 'Explain this'];
    },
    facts: (x) => (x.kind === 'limit' ? [
      ['Covers', x.covers],
      ['Planned today', x.plan.count ? planned(x.plan, x.on === 'One time' ? 'once' : 'a month') : 'Nothing'],
      ['Bought and ended', x.gone ? `${money(x.gone)}, which counts too` : ''],
      ['Paid', x.took ? `${money(x.took)}${x.on === 'One time' ? ' in all' : ' in the last month that we know'}` : ''],
      ['Decided', x.decided],
    ] : [
      ['What we get', x.gives],
      ['DEV or RUN', x.dev === 100 ? 'DEV: it builds something new, and can stop at any time' : x.dev === 0 ? 'RUN: we owe it for as long as the app is live' : `${x.side}: a part stays for as long as the app is live`],
      ['Fixed or variable', x.grows === 'Variable' ? 'Variable: more users, more data or more calls make it dearer' : 'Fixed: one agreed price'],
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
        SIDES.map(([side, why]) => `${side}, ${why}: ${planned(D.sides['Each month'][side], 'a month')}.`).join(' '),
        limit?.cents == null ? 'You have set no limit yet.' : `Your limit is ${money(limit.cents)}.`,
        once.count ? `One-time costs: ${planned(once, 'in all')}.` : '',
        waits ? `${many(waits, 'point')} ${waits === 1 ? 'waits' : 'wait'} for your decision.` : 'Nothing waits for your decision.',
      ].filter(Boolean).join(' ');
    },
    /** DEV, then RUN: one bar per monthly cost and their sum. Then both against the limit, and what was paid. The longest bar is the scale. */
    map({ ALL }) {
      const costs = ALL.filter((x) => x.kind === 'cost' && x.state !== 'Ended' && x.paid !== 'One time' && x.plan !== 0);
      const limit = ALL.find((x) => x.kind === 'limit' && x.on === 'Each month')?.cents ?? null, paid = D.months.slice(0, 6), plan = D.plans['Each month'];
      const scale = Math.max(limit ?? 0, plan.sum, ...paid.map((m) => m.cents), 1);
      const bar = (cents, kind = '') => `<span class="bar"><i class="${kind}" style="width:${((cents / scale) * 100).toFixed(1)}%"></i>${limit === null ? '' : `<b style="left:${((limit / scale) * 100).toFixed(1)}%"></b>`}</span>`;
      const line = (name, cents, text, kind) => `<div><span>${esc(name)}</span>${bar(cents, kind)}<span>${esc(text)}</span></div>`;
      const atLeast = (x) => `${x.unknown ? 'At least ' : ''}${money(x.sum)}`, once = D.sides['One time'];
      const split = (x) => `Fixed ${money(x.sum - x.variable)}, variable ${money(x.variable)}${x.unknown ? ', as far as known' : ''}.`;
      /** What was paid in one month: DEV full, RUN striped, end to end. */
      const both = (m) => `<div><span>${esc(month(m.month))}</span>${bar(m.DEV, 'full').replace('</i>', `</i><i class="run" style="left:${((m.DEV / scale) * 100).toFixed(1)}%;width:${((m.RUN / scale) * 100).toFixed(1)}%"></i>`)}<span>${money(m.cents)}</span></div>`;
      const block = ([side, why]) => `<h2>${side}, ${why}</h2>${costs.filter((c) => (side === 'DEV' ? c.dev > 0 : c.dev < 100)).map((c) => `<button type="button" data-go="${esc(c.id)}"><span>${esc(c.question)}${c.dev % 100 ? ` (${side === 'DEV' ? c.dev : 100 - c.dev} %)` : ''}</span>${bar(part(c, side), c.waits ? 'red' : side === 'DEV' ? 'full' : 'run')}<span>${c.plan === null ? 'Not known' : money(part(c, side))}</span></button>`).join('')}
${line(`${side} together`, D.sides['Each month'][side].sum, atLeast(D.sides['Each month'][side]), side === 'DEV' ? 'full' : 'run')}<p>${split(D.sides['Each month'][side])}</p>`;
      const free = ALL.filter((x) => x.kind === 'cost' && x.state !== 'Ended' && x.plan === 0).length;
      return `${SIDES.map(block).join('')}
<h2>Both, each month</h2>${line('Planned', plan.sum, atLeast(plan), 'full')}${paid.map(both).join('')}
${paid.length ? '<p>Months show what was paid: DEV full, RUN striped.</p>' : '<p>No payment is written down yet.</p>'}
${D.plans['One time'].count ? `<p>Bought once, planned: ${SIDES.filter(([side]) => once[side].count).map(([side]) => `${side} ${planned(once[side], 'in all')}`).join('; ')}.</p>` : ''}
${free ? `<p>${many(free, 'more cost')} ${free === 1 ? 'is' : 'are'} free by plan.</p>` : ''}
${limit === null ? '' : `<p>The upright line is your limit, ${money(limit)} a month for DEV and RUN together.</p>`}`;
    },
  });
  sourceLine([['the budget', D.file]]);
}
