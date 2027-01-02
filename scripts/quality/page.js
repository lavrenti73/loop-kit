// The page of the map of qualities: what differs from the shared page of questions (scripts/page/questions.js).
{
  const ANSWERS = [
    ['Open', 'Nobody has decided yet. The line says who decides, and before which point.', 'red'],
    ['Needed, no test', 'A requirement covers it. No running test shows all of it: a person looks, or the test is still missing.', 'half'],
    ['Needed, by a rule', 'A rule of the standards covers it, alone or with tested requirements. A tool or a reviewer asks for the rule at each change.', 'rule'],
    ['Needed, tested', 'Each requirement behind it has a test that runs.', 'full'],
    ['Not needed', 'The line gives the reason, and the event that asks the question again.', 'line'],
    ['Not asked yet', 'Nobody has looked.', 'dots'],
  ];
  const look = (q) => ANSWERS.find(([name]) => name === q.state)?.[2];
  const VIEWS = ['I agree', 'I doubt it', 'Do this first', 'We do not need this'];
  const cover = (c) => [
    [c.id, c.text],
    [/^F/.test(c.id) ? 'Fails if' : 'Measure', c.rule ? '' : c.measure],
    ['State', c.state],
    ['Shown by', c.tested ? 'A test that runs' : c.shown],
  ].map(([name, text]) => [esc(name), text]);
  const short = (n) => n.id.replace('NORM-', ''), lines = D.topics.flatMap((t) => t.questions);
  const MUST = D.norms.filter((n) => n.applies === 'yes'), UNDECIDED = D.norms.filter((n) => n.applies === 'open');
  const asking = (list, q) => list.filter((n) => n.qualities.includes(q.id));
  const linked = (list, q) => asking(list, q).map((n) => onPage('norms.html', n.id, short(n))).join(', ');
  const must = (n) => {
    const qualities = lines.filter((q) => n.qualities.includes(q.id)).map((q) => q.quality).join(', ');
    return `<li><b>${md(onPage('norms.html', n.id, short(n)), '')}</b> ${esc(n.title)}<small>${esc(n.kind)}. ${qualities ? `Asks for: ${esc(qualities)}` : 'No quality is named for it'}</small></li>`;
  };
  $('#must').innerHTML = `<h2>Laws and norms that apply</h2>
<p><b>These are requirements, not a quality.</b> The app must meet each one, however good we decide that the rest has to be.</p>
${MUST.length ? `<ul>${MUST.map(must).join('')}</ul>` : '<p>None is marked as applying so far.</p>'}
<p>${UNDECIDED.length ? `<b>Not decided yet (${UNDECIDED.length}):</b> ${esc(UNDECIDED.map(short).join(', '))}. ` : ''}${md(D.home ? 'Reasons, gaps and dates: [Which laws and norms apply](norms.html).' : 'Reasons, gaps and dates stand on the page "Which laws and norms apply".', '')}</p>`;
  const facts = (q) => [...answer(q), ['Required by', linked(MUST, q)], ['Required too, if it applies', linked(UNDECIDED, q)]];
  const answer = (q) => {
    if (q.answer === 'Needed') return [['Covered by', q.why], ...q.covers.flatMap(cover), ['Look again when', q.when]];
    return [[q.answer === 'Open' ? 'Undecided' : 'Why not', q.why], [q.answer === 'Open' ? 'Settle before' : 'Look again when', q.when]];
  };
  questionPage({
    key: 'quality',
    title: 'My remarks on the map of qualities',
    every: 'All qualities',
    file: D.file,
    answers: ANSWERS,
    answerOf: (q) => q.state,
    tag: (q) => [[q.state, `${q.quality}: ${q.state.toLowerCase()}`]],
    views: (q) => (q.answer === 'Not asked yet' ? VIEWS.slice(2) : VIEWS), // no answer: nothing to agree with
    facts,
    empty: (q) => (q.answer === 'Not asked yet' ? 'Nobody has looked.' : ''),
    map: () => D.topics.map((t) => `<div><h2>${esc(t.name)}</h2>${t.questions.map((q) => `<button type="button" class="${look(q)}" data-go="${esc(q.id)}">${esc(q.quality)}<small>${esc(q.state)}</small>${asking(MUST, q).length ? `<small>Required by ${esc(asking(MUST, q).map(short).join(', '))}</small>` : ''}</button>`).join('')}</div>`).join(''),
    head({ ALL, total }) {
      const waiting = total('Not asked yet'), tested = total('Needed, tested'), ruled = total('Needed, by a rule'), bare = total('Needed, no test');
      $('#title').textContent = waiting === ALL.length ? 'How good does this app have to be? Nobody has looked yet' : `${many(total('Open') + waiting, 'quality').replace(/ys$/, 'ies')} without an answer, of ${ALL.length}`;
      $('#lead').textContent = waiting === ALL.length
        ? 'Each part of each quality gets one answer before the first specification: needed, not needed with a reason, or open until a set point.'
        : `${tested + ruled + bare} needed: ${tested} shown by tests, ${ruled} held by a rule, ${bare} without a test. ${total('Not needed')} not needed, each with a reason. ${total('Open')} open, ${waiting} not asked yet.`;
    },
  });
  sourceLine([['the map of qualities', D.file]]);
}
