// The page of the laws and norms: what differs from the shared page with a list (scripts/page/questions.js).
{
  const ANSWERS = [
    ['Not decided yet', 'Nobody has said whether it applies. That is your decision alone.', 'red'],
    ['Applies, with gaps', 'It applies, and at least one clause has nothing that covers it. The line names each gap and its date.', 'half'],
    ['Applies, not worked out', 'It applies, and nobody has listed what its clauses ask of this app.', 'dots'],
    ['Applies, no gap listed', 'It applies, and each clause on our list is covered, or does not concern this app.', 'full'],
    ['Does not apply', 'The line gives the reason, and the event that asks the question again.', 'line'],
  ];
  const ORDER = ['Gap', 'Covered', 'Not applicable'], NAMES = { Gap: 'Missing', Covered: 'Covered', 'Not applicable': 'Does not concern us' };
  const count = (n, state) => n.clauses.filter((c) => c.state === state).length;
  /** What the cell "State" says after its state. */
  const reason = (c) => c.said.slice(c.state.length).replace(/^[:.,\s]+/, '').replace(/^./, (x) => x.toUpperCase());
  const clause = (c) => [esc(`${NAMES[c.state]}: ${c.clause}`), {
    Gap: `${c.title}. **${c.deadline ? `${c.late ? 'Late since' : 'To close by'} ${c.deadline}` : 'No date set'}.** ${reason(c)}`,
    Covered: `${c.title}. Covered by ${c.cover}`,
    'Not applicable': `${c.title}. ${reason(c)}`,
  }[c.state]];
  const sum = (n) => (n.applies !== 'yes' ? '' : [[count(n, 'Gap'), 'missing'], [count(n, 'Covered'), 'covered']].filter(([x]) => x).map((x) => x.join(' ')).join(', '));
  questionPage({
    key: 'norms',
    title: 'My remarks on the laws and norms',
    word: 'line',
    every: 'All states',
    file: D.file,
    answers: ANSWERS,
    answerOf: (n) => n.state,
    tag: (n) => [[n.state, n.state]],
    sub: (n) => [n.kind, sum(n)].filter(Boolean).join('. '),
    views: (n) => [...(n.applies === 'open' ? ['It applies', 'It does not apply'] : ['I agree', 'I do not agree']), 'Explain this'],
    facts: (n) => [
      ['Does it apply?', n.applies === 'open' ? 'Not decided yet' : n.said],
      [n.applies === 'open' ? 'What Claude reads' : 'Why', n.why],
      ['Level or scope', n.level],
      ...(n.applies === 'yes' ? ORDER.flatMap((state) => n.clauses.filter((c) => c.state === state)).map(clause) : []),
      ['Requirements that come from it', n.rows.join(', ')],
      ['Qualities it asks for', n.qualities.map((x) => `${onPage('quality.html', x.id, x.name)} (${x.state.toLowerCase()})`).join(', ')],
      ['Look again when', n.again],
      ['Last look', n.last],
      ['Next look', n.next],
    ],
    empty: (n) => (n.state === 'Applies, not worked out' ? 'Nobody has listed yet what its clauses ask of this app. So nobody knows what is missing.' : ''),
    map: () => D.topics.map((t) => `<div><h2>${esc(t.name)}</h2>${t.questions.map((n) => `<button type="button" class="${ANSWERS.find(([x]) => x === n.state)[2]}" data-go="${esc(n.id)}">${esc(n.id.replace('NORM-', ''))}<small>${esc(n.question)}</small>${sum(n) ? `<small>${sum(n)}</small>` : ''}</button>`).join('')}</div>`).join(''),
    head({ ALL, total }) {
      const open = total('Not decided yet'), gaps = ALL.reduce((n, x) => n + (x.applies === 'yes' ? count(x, 'Gap') : 0), 0), late = ALL.reduce((n, x) => n + (x.applies === 'yes' ? x.clauses.filter((c) => c.late).length : 0), 0);
      const yes = ALL.filter((n) => n.applies === 'yes').length, no = total('Does not apply');
      const norms = (n) => (n === 1 ? '1 law or norm' : `${n} laws and norms`);
      $('#title').textContent = open ? `${norms(open)} ${open === 1 ? 'waits' : 'wait'} for your decision` : `${norms(yes)} ${yes === 1 ? 'applies' : 'apply'} to this app`;
      $('#lead').textContent = `The app must meet each one that applies. ${yes} ${yes === 1 ? 'applies' : 'apply'}, ${no} ${no === 1 ? 'does' : 'do'} not, ${open} not decided yet. ${gaps ? `${many(gaps, 'clause')} ${gaps === 1 ? 'has' : 'have'} nothing that covers ${gaps === 1 ? 'it' : 'them'}${late ? `, ${late} of them late` : ''}.` : yes ? 'No gap is listed.' : ''}`.trim();
    },
  });
  $('#other').innerHTML = md(D.home ? 'The other page: [How good the app has to be](quality.html).' : 'The qualities have a page of their own, "How good the app has to be".', '');
  sourceLine([['the register of norms', D.file], ['the clause maps', D.maps]]);
}
