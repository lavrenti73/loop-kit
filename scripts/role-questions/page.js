// The page of the role questions: what differs from the shared page of questions (scripts/page/questions.js).
{
  const ANSWERS = [
    ['Yes', 'A query answers it for every case. For today, a test shows it.', 'full'],
    ['Partly', 'Something is missing, or it holds for some cases only. The question names it.', 'half'],
    ['No', 'Nothing answers it.', 'red'],
    ['Left open', 'The owner decided not to answer it. The question gives the reason.', 'empty'],
    ['Not asked yet', 'Nobody has looked.', 'dots'],
    ['Does not apply', 'The app does not have this. The question gives the reason.', 'line'],
  ];
  const VIEWS = ['I need this', 'Not needed here', 'Do this first', 'The answer is wrong'];
  let time = 'today';
  const tag = (q) => (q.today === q.later ? [[q.today, q.today]] : [[q.today, `Today: ${q.today}`], [q.later, `With approved designs: ${q.later}`]]);
  const page = questionPage({
    key: 'role-questions',
    title: 'My remarks on the questions of each role',
    every: 'All roles',
    file: D.file,
    answers: ANSWERS,
    answerOf: (q) => q[time],
    tag,
    views: (q) => (q.today === 'Not asked yet' ? VIEWS.slice(0, 3) : VIEWS), // no answer: none can be wrong
    facts: (q) => [['How they want to see it', q.form], ['What answers it', q.by], ['What is missing, or why not', q.missing]],
    empty: (q) => (q.by || q.missing ? '' : ANSWERS.find(([name]) => name === q.today)?.[1]),
    head({ ALL, total }) {
      const yes = total('Yes'), waiting = total('Not asked yet'), counted = ALL.length - total('Does not apply');
      const none = waiting === ALL.length;
      $('#title').textContent = none ? 'What does each person want to know? Nobody has looked yet' : `Our data ${time === 'today' ? 'answers' : 'will answer'} ${yes} of ${many(counted, 'question')}`;
      $('#lead').textContent = none
        ? 'These are the questions to start with. You can already say which ones this app needs, and take the list into a talk with a real person of each role.'
        : `${total('Partly')} in part, ${total('No')} not at all, ${total('Left open')} left open on purpose, ${waiting} not asked yet.`;
      for (const x of document.querySelectorAll('[data-time]')) x.setAttribute('aria-pressed', x.dataset.time === time);
    },
  });

  const roles = D.topics.filter((t) => !t.none), silent = roles.filter((t) => /^nobody\b/i.test(t.spoken));
  $('#spoken').innerHTML = `${silent.length === roles.length ? 'No real person of these roles was asked.' : `${many(roles.length - silent.length, 'role')} of ${roles.length} ${roles.length - silent.length === 1 ? 'was' : 'were'} asked in person.`} Claude wrote the first questions.`;
  $('#people').innerHTML = D.topics.map((t) => `<dt>${esc(t.name)}</dt><dd>${md(t.none ? `This app has no such role: ${t.none}` : t.spoken, D.file)}</dd>`).join('');

  /** The gaps, or the wishes: each one opens, and its questions lead to the list. */
  const links = (text) => page.ALL.filter((q) => (text.match(/\bRQ-\d+\b/g) ?? []).includes(q.id)).map((q) => `<button type="button" class="go" data-go="${esc(q.id)}">${esc(q.question)}</button>`).join('');
  const rows = (list, how) => list.map((g) => `<details><summary><b>${md(g.name, D.file)}<em>${md(g.why, D.file)}</em></b></summary><div class="in"><dl><dt>Questions</dt><dd>${links(g.questions)}</dd><dt>${how}</dt><dd>${md(g.proposal, D.file)}</dd><dt>Decision</dt><dd>${md(g.decision || 'Not decided yet', D.file)}</dd></dl></div></details>`).join('');
  $('#gaps').innerHTML = rows(D.gaps, 'Proposal') || '<p>No gap is written down yet. The thread that answers the questions writes them.</p>';
  $('#wishes').innerHTML = rows(D.wishes, 'A way to hold both');

  /** The questions of the chosen role as text, without any answer, for a talk or a letter. */
  const sheet = () => {
    const list = page.chosen(), parts = D.topics.map((t, i) => {
      const own = list.filter((q) => q.topic === i);
      return own.length && !t.none ? `${t.name}\n\n${own.map((q) => `${q.id}  ${q.question}\n  Shown as: ${q.form}\n  I need this (yes, no, how often):\n  What is wrong or missing:\n`).join('\n')}` : '';
    }).filter(Boolean);
    return parts.length ? `What do you want to know from ${D.app}?\nThese questions are a draft. Please correct them.\nAsked (role and date):\n\n${parts.join('\n\n')}\nWhich question is missing here?\n` : '';
  };
  document.addEventListener('click', async ({ target }) => {
    const b = target.closest('button');
    if (b?.dataset.time) {
      time = b.dataset.time;
      page.draw();
    } else if (b?.id === 'sheet') {
      const text = sheet();
      $('#sheettext').value = text;
      $('#sheettext').hidden = !text;
      if (text) await page.copy(text, '#sheettext', '#sheetsaid');
      else $('#sheetsaid').textContent = 'No question is chosen';
    }
  });
  sourceLine([['the questions of each role', D.file]]);
}
