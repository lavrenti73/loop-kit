// The page of the risks: what differs from the shared page with a list (scripts/page/questions.js).
{
  const NAMES = { C: 'Critical', H: 'High', M: 'Medium', L: 'Low' };
  const ANSWERS = [
    ['Critical', 'Other people would lose their data, their money or their privacy for good. Nobody may accept it: that part stays off until it has a stop, an alarm and a plan for the first hour.', 'red ring'],
    ['High', 'Something must be done, or you write down why today\'s protection is enough.', 'red'],
    ['Medium', 'Something should be done, or you accept it with a reason.', 'full'],
    ['Low', 'Nothing has to be done. A thread may accept it.', 'empty'],
  ];
  const { bad: BAD, often: OFTEN } = D.bands; // [from this rating on, its name]
  const band = (list, n) => list.reduce((best, x) => (n >= x[0] && x[0] > (best?.[0] ?? 0) ? x : best), null);
  const rated = (n, text) => `**${n} of 10.** On this scale, ${n} means: ${text}`;

  questionPage({
    key: 'risks',
    title: 'My remarks on the risks',
    word: 'risk',
    every: 'All states',
    file: D.file,
    answers: ANSWERS,
    answerOf: (r) => NAMES[r.ap],
    tag: (r) => [[NAMES[r.ap], NAMES[r.ap]]],
    sub: (r) => r.means,
    views(r) {
      if (r.state === 'Closed') return ['Open it again', 'Explain this'];
      if (r.ap === 'C') return ['Do this first', 'Explain this'];
      const plan = r.plan ? !/^Nothing more\b/.test(r.plan) : !/^(Accept|Detection built)\b/.test(r.treatment); // else the plan is to accept what is left
      return r.waits ? ['I accept this risk', plan ? 'Do what is planned' : 'I want more protection', 'Explain this'] : ['I do not agree', 'Do this first', 'Explain this'];
    },
    facts: (r) => [
      ['What protects us today', r.guard || r.controls],
      ['What is planned', r.plan || r.treatment],
      ['How bad', rated(r.s, r.effect)],
      ['How often', rated(r.o, r.often)],
      ['How late we notice', rated(r.d, r.noticed)],
      ['How we would notice', r.notice],
      ['Accepted by', r.by],
      ['State', r.stateText === r.state ? '' : r.stateText],
      ['Looked at again', [r.next ? `On ${r.next}` : `Every ${r.interval.replace(/^1 /, '')}`, r.triggers && `or earlier: ${r.triggers}`].filter(Boolean).join(', ')],
      ['What it would harm', r.harms.join(', ')],
      ['Kind', r.category],
      ['For the threads: the risk', r.title && r.risk],
      ['For the threads: controls', r.guard && r.controls],
      ['For the threads: treatment', r.plan && r.treatment],
      ['Comes from', r.source],
      ...r.more.map(([name, text]) => [esc(name), text]),
    ],
    empty: () => '',
    head({ ALL }) {
      const waits = ALL.filter((r) => r.waits), critical = waits.filter((r) => r.ap === 'C').length, high = waits.filter((r) => r.ap === 'H').length, open = ALL.filter((r) => r.state !== 'Closed');
      $('#title').textContent = waits.length ? `${many(waits.length, 'risk')} ${waits.length === 1 ? 'waits' : 'wait'} for your decision` : 'No risk waits for your decision';
      $('#lead').textContent = `${critical ? `${critical} of them ${critical === 1 ? 'is' : 'are'} critical, and nobody may accept ${critical === 1 ? 'it' : 'them'}. ` : ''}${high ? `${high} ${critical ? '' : 'of them '}${high === 1 ? 'is' : 'are'} high${critical ? '' : ': start there'}. ` : ''}${many(open.length, 'risk')} ${open.length === 1 ? 'is' : 'are'} open in all.`;
    },
    map: ({ ALL }) => BAD.map(([bad, name]) => `<span>${name}</span>${OFTEN.map(([often]) => `<div>${ALL.filter((r) => r.state !== 'Closed' && band(BAD, r.s)[0] === bad && band(OFTEN, r.o)[0] === often)
      .map((r) => `<button type="button" class="${ANSWERS.find(([x]) => x === NAMES[r.ap])[2]}" data-go="${esc(r.id)}" title="${esc(r.question)}" aria-label="${esc(`${r.id}, ${NAMES[r.ap]}: ${r.question}`)}">${esc(r.id.slice(4))}</button>`).join('')}</div>`).join('')}`).join('')
      + `<span></span>${OFTEN.map(([, name]) => `<small>${name}</small>`).join('')}`,
  });
  sourceLine([['the risk register', D.file], ['the method with its scales', D.method]]);
}
