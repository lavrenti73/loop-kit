// The page of the testing questions: what differs from the shared page of questions (scripts/page/questions.js).
{
  const ANSWERS = [
    ['Proven', 'A check exists, and it failed when the protection was taken out. Or somebody measured the thing.', 'full'],
    ['In part', 'A check exists, but it leaves out something that matters. The question names it.', 'half'],
    ['No proof', 'The thing exists, and nothing proves it.', 'red'],
    ['Not built', 'There is nothing to check yet.', 'empty'],
    ['Not asked yet', 'Nobody has looked.', 'dots'],
    ['Does not apply', 'The app does not have this. The question gives the reason.', 'line'],
  ];
  const VIEWS = ['I agree', 'I doubt it', 'Do this first', 'We do not have this'];
  const facts = (q) => [['What we know', q.know], ['What is missing', q.missing], ['Links', q.links]];
  questionPage({
    key: 'test-questions',
    title: 'My remarks on the testing questions',
    every: 'All topics',
    file: D.files.questions,
    answers: ANSWERS,
    answerOf: (q) => q.answer,
    tag: (q) => [[q.answer, q.answer]],
    views: (q) => (q.answer === 'Not asked yet' ? VIEWS.slice(2) : VIEWS), // no answer: nothing to agree with
    facts,
    empty: (q) => (facts(q).some((x) => x[1]) ? '' : ANSWERS.find(([name]) => name === q.answer)?.[1]),
    head({ ALL, total }) {
      const proven = total('Proven'), waiting = total('Not asked yet'), counted = ALL.length - total('Does not apply');
      $('#title').textContent = waiting === ALL.length ? 'What do our checks prove? Nobody has looked yet' : `${proven} of ${many(counted, 'question')} ${proven === 1 ? 'has' : 'have'} a proof`;
      $('#lead').textContent = waiting === ALL.length
        ? 'These are the questions to start with. A review thread answers them before the first live release. You can already say what this app does not have.'
        : `${many(total('In part'), 'question')} proven in part, ${total('No proof')} without a proof, ${total('Not built')} about parts that are not built, ${waiting} not asked yet.`;
    },
  });

  const steps = [...new Set(D.methods.map((m) => m.step))];
  $('#steps').innerHTML = steps.map((s) => `<div class="step"><h3>${esc(s)}</h3><div>${D.methods.filter((m) => m.step === s).map((m) => {
    const file = D.files.strategy;
    return `<details><summary><b>${md(m.method, file)}<em>${md(m.asks, file)}</em></b></summary><div class="in"><dl><dt>When</dt><dd>${md(m.when, file)}</dd><dt>Cannot tell</dt><dd>${md(m.blind, file)}</dd><dt>Held by</dt><dd>${md(m.held, file)}</dd><dt>More</dt><dd>${md(m.detail, file)}</dd></dl></div></details>`;
  }).join('')}</div></div>`).join('');
  $('#recipe-list').innerHTML = `<div class="step"><h3>Only on a copy</h3><div>${D.recipes.map((r) => {
    const file = D.files.recipes;
    return `<details open><summary><b>${md(r.recipe, file)}</b></summary><div class="in"><dl><dt>It passes when</dt><dd>${md(r.passes, file)}</dd><dt>It stops at once when</dt><dd>${md(r.stops, file)}</dd><dt>Tool</dt><dd>${md(r.tool, file)}</dd><dt>Who runs it</dt><dd>${md(r.who, file)}</dd></dl></div></details>`;
  }).join('')}</div></div>`;
  sourceLine([['the questions', D.files.questions], ['the testing strategy', D.files.strategy], ['the recipes', D.files.recipes]]);
}
