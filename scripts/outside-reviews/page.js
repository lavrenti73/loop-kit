// The page of the outside reviews: one entry per type, with the words that start it.
{
  const FACTS = [['When it is worth it', 'when'], ['What must be ready', 'before'], ['What comes back', 'back'], ['What it cannot show', 'blind']];
  const said = (t) => {
    const [last] = t.done;
    return last ? `Last done ${last.date}, ${many(last.findings, 'finding')}` : 'Never done';
  };
  /** Where the reader names the subject: a list of the norms, or a line to write in. */
  const field = (t, i) => {
    if (!t.subject) return '';
    const label = `<label for="subject-${i}">${esc(t.subject)}</label>`;
    if (t.subject !== 'Norm' || !D.norms.length) return `${label}<div class="row"><input id="subject-${i}" data-subject="${i}" autocomplete="off" placeholder="Its short name"></div>`;
    const options = D.norms.map((n) => `<option value="${esc(n.id)}">${esc(n.norm)}${/^yes\b/i.test(n.applies) ? '' : ' (not yet decided that it applies)'}</option>`).join('');
    return `${label}<div class="row"><select id="subject-${i}" data-subject="${i}"><option value="">Choose one</option>${options}</select></div>`;
  };
  /** The words for the project chat; '' while the subject is missing. */
  const words = (i) => {
    const t = D.types[i], subject = t.subject ? $(`#subject-${i}`).value.trim() : '';
    if (t.subject && !subject) return '';
    return `Prepare the outside review: ${t.name}.${subject ? ` ${t.subject}: ${subject}.` : ''}`;
  };
  const show = (i) => {
    $(`#words-${i}`).textContent = words(i) || `First name the ${D.types[i].subject.toLowerCase()}.`;
    $(`#said-${i}`).textContent = '';
  };
  $('#app').textContent = D.app;
  if (D.home) $('nav').insertAdjacentHTML('afterbegin', `<a href="${esc(D.home)}">All pages</a>`);
  $('#list').innerHTML = D.types.map((t, i) => `<details id="type-${esc(t.name)}"><summary><small>${esc(t.name)}</small><b>${md(t.question, `${D.dir}/${t.file}`)}</b><span>${esc(said(t))}</span></summary>
<div class="in"><dl>${FACTS.filter(([, key]) => t[key] !== 'Nothing more').map(([name, key]) => `<dt>${name}</dt><dd>${md(t[key], `${D.dir}/${t.file}`)}</dd>`).join('')}<dt>Its instructions</dt><dd>${md(`[${t.file}](${t.file})`, `${D.dir}/${t.file}`)}</dd>${t.done.length ? `<dt>Done so far</dt><dd>${t.done.map((d) => `${md(`[${d.date}](${d.name})`, `${D.dir}/${d.name}`)}, ${many(d.findings, 'finding')}`).join('<br>')}</dd>` : ''}</dl>
<div class="start">${field(t, i)}<p class="for">For the project chat</p><p class="words" id="words-${i}"></p><div class="row"><button type="button" class="main" data-copy="${i}">Copy</button><span class="said" id="said-${i}" role="status"></span></div></div></div></details>`).join('');
  D.types.forEach((_, i) => show(i));

  const done = D.types.filter((t) => t.done.length).length;
  $('#state').textContent = done ? `${done} of ${many(D.types.length, 'kind')} of review ${done === 1 ? 'was' : 'were'} done at least once.` : `None of the ${D.types.length} kinds was done yet.`;
  $('#waiting').textContent = D.waiting ? `${many(D.waiting, 'closed ticket')} ${D.waiting === 1 ? 'waits' : 'wait'} for this second look, by the last list.` : 'The last list holds no closed ticket that waits.';
  $('#line').innerHTML = `Claude fills in the type and the version of the project: <code>${esc(D.line)}</code>`;
  $('#source').innerHTML = `This page is made from ${md(`[the instructions of the reviews](/${D.dir}/README.md)`, '')}${D.commit ? `, at commit <code>${esc(D.commit.slice(0, 7))}</code>${D.commitDate ? ` of ${esc(D.commitDate.slice(0, 10))}` : ''}` : ''}${D.changed ? ' with changes that are not saved in Git' : ''}.`;

  document.addEventListener('input', ({ target }) => {
    if (target.dataset?.subject) show(Number(target.dataset.subject));
  });
  document.addEventListener('click', async ({ target }) => {
    const b = target.closest('button');
    if (!b?.dataset.copy) return;
    const text = words(Number(b.dataset.copy)), answer = $(`#said-${b.dataset.copy}`);
    if (!text) return void (answer.textContent = 'Nothing to copy yet');
    try {
      await navigator.clipboard.writeText(text);
      answer.textContent = 'Copied';
    } catch {
      answer.textContent = 'Not copied. Select the words above and copy them yourself';
    }
  });
}
