// The testing questions as a page for a person. Every text of the project is escaped before it joins the page.
{
  const $ = (s) => document.querySelector(s);
  const D = JSON.parse($('#data').textContent);
  const ANSWERS = [
    ['Proven', 'A check exists, and it failed when the protection was taken out. Or somebody measured the thing.'],
    ['In part', 'A check exists, but it leaves out something that matters. The question names it.'],
    ['No proof', 'The thing exists, and nothing proves it.'],
    ['Not built', 'There is nothing to check yet.'],
    ['Not asked yet', 'Nobody has looked.'],
    ['Does not apply', 'The app does not have this. The question gives the reason.'],
  ];
  const VIEWS = ['I agree', 'I doubt it', 'Do this first', 'We do not have this'];
  const viewsOf = (q) => (q.answer === 'Not asked yet' ? VIEWS.slice(2) : VIEWS); // no answer: nothing to agree with
  const KEY = `test-questions:${D.app}`;
  const ALL = D.topics.flatMap((t, topic) => t.questions.map((q) => ({ ...q, topic })));

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  /** A link of a file, as an address on GitHub. Anything but https, or a page without a repository, gives ''. */
  const address = (href, file) => {
    if (/^https:\/\//.test(href)) return href;
    if (!D.repo || /^[a-z][a-z0-9+.-]*:/i.test(href)) return '';
    const u = new URL(href, `https://x/${file}`);
    return `${D.repo}/blob/${D.commit}${u.pathname}${u.hash}`;
  };
  /** The Markdown that a cell may hold: links, bold and code. The text is escaped first. */
  const md = (s, file) => esc(s)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, text, href) => {
      const to = address(href.replace(/&#38;/g, '&'), file);
      return to ? `<a href="${esc(to)}">${text}</a>` : text;
    })
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
  const kind = (answer) => ANSWERS.findIndex(([name]) => name === answer);
  const square = (answer) => `<i class="a${kind(answer)}"></i>`;
  const total = (answer) => ALL.filter((q) => q.answer === answer).length;
  const many = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

  /* ---------- what the person wrote: kept in this browser only ---------- */
  let mine = { q: {}, missing: '' };
  const take = (x) => {
    if (x && typeof x === 'object') mine = { q: { ...x.q }, missing: String(x.missing ?? '') };
  };
  try {
    take(JSON.parse(localStorage.getItem(KEY)));
  } catch { /* no storage: the remarks last until the page closes */ }
  const has = (id) => Boolean(mine.q[id]?.view || mine.q[id]?.note?.trim());
  /** The remarks as text for the project chat. */
  const remarks = () => {
    const lines = ALL.filter((q) => has(q.id)).map((q) => {
      const { view = '', note = '' } = mine.q[q.id];
      return `- ${q.id} (${q.answer}) ${q.question}\n  ${[view, note.trim()].filter(Boolean).join(': ')}`;
    });
    if (mine.missing.trim()) lines.push(`- Missing question: ${mine.missing.trim()}`);
    const from = D.commit ? `, page of commit ${D.commit.slice(0, 7)}` : '';
    return lines.length ? `My remarks on the testing questions of ${D.app}${from}:\n${lines.join('\n')}` : '';
  };

  /* ---------- the head and the map ---------- */
  const proven = total('Proven'), waiting = total('Not asked yet'), counted = ALL.length - total('Does not apply');
  $('#app').textContent = D.app;
  $('#title').textContent = waiting === ALL.length ? 'What do our checks prove? Nobody has looked yet' : `${proven} of ${many(counted, 'question')} ${proven === 1 ? 'has' : 'have'} a proof`;
  $('#lead').textContent = waiting === ALL.length
    ? 'These are the questions to start with. A review thread answers them before the first live release. You can already say what this app does not have.'
    : `${many(total('In part'), 'question')} proven in part, ${total('No proof')} without a proof, ${total('Not built')} about parts that are not built, ${waiting} not asked yet.`;
  $('#map').innerHTML = D.topics.map((t, i) => `<button type="button" data-topic="${i}"><span>${esc(t.name)}</span><span class="sq">${t.questions.map((q) => square(q.answer)).join('')}</span></button>`).join('');

  /* ---------- the list ---------- */
  const row = (q) => {
    const file = D.files.questions, line = (name, text) => (text ? `<dt>${name}</dt><dd>${md(text, file)}</dd>` : '');
    const facts = line('What we know', q.know) + line('What is missing', q.missing) + line('Links', q.links);
    return `<details id="${esc(q.id)}"><summary><small>${esc(q.id)}</small><b>${esc(q.question)}<em class="mine" data-mine="${esc(q.id)}"></em></b><span>${square(q.answer)}${esc(q.answer)}</span></summary>
<div class="in">${facts ? `<dl>${facts}</dl>` : `<p>${esc(ANSWERS[kind(q.answer)]?.[1])}</p>`}
<div class="say" role="group" aria-label="My view">${viewsOf(q).map((v) => `<button type="button" data-q="${esc(q.id)}" data-view="${v}" aria-pressed="${mine.q[q.id]?.view === v}">${v}</button>`).join('')}</div>
<label for="note-${esc(q.id)}">What I know about it</label><textarea id="note-${esc(q.id)}" data-note="${esc(q.id)}" rows="2">${esc(mine.q[q.id]?.note)}</textarea></div></details>`;
  };
  $('#list').innerHTML = D.topics.map((t, i) => `<div data-group="${i}"><h3>${esc(t.name)}</h3><p class="about">${esc(t.about)}</p>${t.questions.map(row).join('')}</div>`).join('');
  $('#answers').innerHTML = ANSWERS.map(([name], i) => `<button type="button" data-answer="${i}" aria-pressed="false"${total(name) ? '' : ' hidden'}>${square(name)}${name} ${total(name)}</button>`).join('');
  $('#topic').innerHTML = `<option value="">All topics</option>${D.topics.map((t, i) => `<option value="${i}">${esc(t.name)}</option>`).join('')}`;

  const show = { answer: -1, only: false };
  const filter = () => {
    const topic = $('#topic').value, words = $('#find').value.toLowerCase().split(/\s+/).filter(Boolean);
    const seen = new Set(ALL.filter((q) => {
      const text = `${q.id} ${q.question} ${q.know} ${q.missing} ${q.links}`.toLowerCase();
      return (topic === '' || q.topic === Number(topic)) && (show.answer < 0 || kind(q.answer) === show.answer)
        && (!show.only || has(q.id)) && words.every((w) => text.includes(w));
    }).map((q) => q.id));
    for (const x of document.querySelectorAll('#list details')) x.hidden = !seen.has(x.id);
    for (const x of document.querySelectorAll('[data-group]')) x.hidden = !ALL.some((q) => q.topic === Number(x.dataset.group) && seen.has(q.id));
    for (const x of document.querySelectorAll('[data-answer]')) x.setAttribute('aria-pressed', Number(x.dataset.answer) === show.answer);
    $('#only').setAttribute('aria-pressed', show.only);
    $('#count').textContent = seen.size === ALL.length ? `All ${many(ALL.length, 'question')}` : `${seen.size} of ${many(ALL.length, 'question')}`;
  };
  /** Shows what the person wrote, and keeps it. */
  const keep = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(mine));
    } catch { /* no storage */ }
    $('#text').value = remarks();
    $('#text').placeholder = 'Nothing yet. Open a question and write a remark.';
    for (const x of document.querySelectorAll('[data-mine]')) {
      const m = mine.q[x.dataset.mine];
      x.textContent = has(x.dataset.mine) ? `My remark: ${[m.view, m.note?.trim()].filter(Boolean).join(': ')}` : '';
    }
    for (const x of document.querySelectorAll('[data-view]')) x.setAttribute('aria-pressed', mine.q[x.dataset.q]?.view === x.dataset.view);
  };
  const fill = () => {
    for (const x of document.querySelectorAll('[data-note]')) x.value = mine.q[x.dataset.note]?.note ?? '';
    $('#missing').value = mine.missing;
    keep();
  };

  document.addEventListener('click', async ({ target }) => {
    const b = target.closest('button');
    if (!b) return;
    const { topic, answer, q, view } = b.dataset;
    if (topic) {
      $('#topic').value = topic;
      Object.assign(show, { answer: -1, only: false });
      $('#find').value = '';
      filter();
      $('#questions').scrollIntoView();
    } else if (answer) {
      show.answer = show.answer === Number(answer) ? -1 : Number(answer);
      filter();
    } else if (view) {
      const m = (mine.q[q] ??= {});
      m.view = m.view === view ? '' : view;
      keep();
    } else if (b.id === 'only') {
      show.only = !show.only;
      filter();
    } else if (b.id === 'copy') {
      if (!remarks()) return void ($('#said').textContent = 'There is no remark yet');
      try {
        await navigator.clipboard.writeText(remarks());
        $('#said').textContent = 'Copied';
      } catch {
        $('#text').select();
        $('#said').textContent = 'Not copied. The text is selected: copy it yourself';
      }
    } else if (b.id === 'clear') {
      if (b.dataset.sure) {
        mine = { q: {}, missing: '' };
        fill();
        filter();
      }
      b.textContent = b.dataset.sure ? 'Clear my remarks' : 'Press again to clear all';
      if (b.dataset.sure) delete b.dataset.sure;
      else b.dataset.sure = '1';
    }
  });
  document.addEventListener('input', ({ target }) => {
    if (target.id === 'topic' || target.id === 'find') filter();
    else if (target.id === 'missing') {
      mine.missing = target.value;
      keep();
    } else if (target.dataset?.note) {
      (mine.q[target.dataset.note] ??= {}).note = target.value;
      keep();
    }
  });

  /* ---------- the methods, the meaning of each answer, the source ---------- */
  const steps = [...new Set(D.methods.map((m) => m.step))];
  $('#steps').innerHTML = steps.map((s) => `<div class="step"><h3>${esc(s)}</h3><div>${D.methods.filter((m) => m.step === s).map((m) => {
    const file = D.files.strategy;
    return `<details><summary><b>${md(m.method, file)}<em>${md(m.asks, file)}</em></b></summary><div class="in"><dl><dt>When</dt><dd>${md(m.when, file)}</dd><dt>Cannot tell</dt><dd>${md(m.blind, file)}</dd><dt>Held by</dt><dd>${md(m.held, file)}</dd><dt>More</dt><dd>${md(m.detail, file)}</dd></dl></div></details>`;
  }).join('')}</div></div>`).join('');
  $('#meaning').innerHTML = ANSWERS.map(([name, text]) => `<dt>${square(name)}${name}</dt><dd>${text}</dd>`).join('');
  const day = D.commitDate ? ` of ${D.commitDate.slice(0, 10)}` : '';
  $('#source').innerHTML = `Last answered: ${md(D.answered, D.files.questions)}. This page is made from two files${D.commit ? `, at commit <code>${esc(D.commit.slice(0, 7))}</code>${esc(day)}` : ''}${D.changed ? ' with changes that are not saved in Git' : ''}: ${md(`[the questions](/${D.files.questions})`, '')} and ${md(`[the testing strategy](/${D.files.strategy})`, '')}.`;

  fill();
  filter();
  const hot = window.claude?.hot; // a republished page reloads: Claude's page frame hands the remarks over
  hot?.snapshot?.(() => mine);
  hot?.ready?.((x) => {
    if (!x?.q) return;
    take(x);
    fill();
    filter();
  });
}
