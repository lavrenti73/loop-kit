// A page with a list for a person: the map, the filter, the list and the reader's remarks. The pages of the testing
// questions, the role questions, the qualities, the laws and norms and the risks share it; each one's page.js says what
// differs. Texts of the project are escaped.
const $ = (s) => document.querySelector(s);
const D = JSON.parse($('#data').textContent);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** A link of a file, as an address on GitHub. Anything but https, or a page without a repository, gives ''. Another
 *  page of the same folder stays as it is. */
const address = (href, file) => {
  if (/^https:\/\//.test(href) || (D.home && /^[a-z-]+\.html(#[\w-]+)?$/.test(href))) return href;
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
/** A link to one item of another page, in Markdown. A page that stands alone has no other page beside it: the text. */
const onPage = (file, id, text) => (D.home ? `[${text}](${file}#${id})` : text);
const many = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/**
 * Fills the page. `o` says what differs between the pages:
 * key, title, every  the name of the store, the first words of the copied remarks, and "All topics"
 * answers            [[name, meaning, class of its square]]
 * answerOf(q)        the answer that the map, the filter and the counts use
 * tag(q)             the answer as the list and the remarks show it: [[square's answer, text]]
 * views(q)           the views that a reader can choose for a question
 * facts(q)           [[name, text]] of an opened question; file is the file they come from
 * empty(q)           what an opened question says when it has no facts
 * head()             fills the title and the lead; called again when `answerOf` changes
 * sub(q)             a second line under the question, if the page has one
 * word               what one item is called; "question" if not given
 * map({ALL, square}) the picture in the head, if it is not one line of squares per topic; a button
 *                    with data-go opens that item
 */
function questionPage(o) {
  const word = o.word ?? 'question';
  const ALL = D.topics.flatMap((t, topic) => t.questions.map((q) => ({ ...q, topic })));
  const square = (answer) => `<i class="${o.answers.find(([name]) => name === answer)?.[2]}"></i>`;
  const total = (answer) => ALL.filter((q) => o.answerOf(q) === answer).length;
  const KEY = `${o.key}:${D.app}`;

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
      return `- ${q.id} (${o.tag(q).map((x) => x[1]).join(', ')}) ${q.question}\n  ${[view, note.trim()].filter(Boolean).join(': ')}`;
    });
    if (mine.missing.trim()) lines.push(`- Missing ${word}: ${mine.missing.trim()}`);
    const from = D.commit ? `, page of commit ${D.commit.slice(0, 7)}` : '';
    return lines.length ? `${o.title} of ${D.app}${from}:\n${lines.join('\n')}` : '';
  };

  /* ---------- the list ---------- */
  const row = (q) => {
    const facts = o.facts(q).filter(([, text]) => text).map(([name, text]) => `<dt>${name}</dt><dd>${md(text, o.file)}</dd>`).join('');
    return `<details id="${esc(q.id)}"><summary><small>${esc(q.id)}</small><b>${esc(q.question)}${o.sub?.(q) ? `<em>${esc(o.sub(q))}</em>` : ''}<em class="mine" data-mine="${esc(q.id)}"></em></b><span>${o.tag(q).map(([answer, text]) => `<span>${square(answer)}${esc(text)}</span>`).join('')}</span></summary>
<div class="in">${facts ? `<dl>${facts}</dl>` : ''}${o.empty(q) ? `<p>${esc(o.empty(q))}</p>` : ''}
<div class="say" role="group" aria-label="My view">${o.views(q).map((v) => `<button type="button" data-q="${esc(q.id)}" data-view="${v}" aria-pressed="${mine.q[q.id]?.view === v}">${v}</button>`).join('')}</div>
<label for="note-${esc(q.id)}">What I know about it</label><textarea id="note-${esc(q.id)}" data-note="${esc(q.id)}" rows="2">${esc(mine.q[q.id]?.note)}</textarea></div></details>`;
  };
  $('#app').textContent = D.app;
  if (D.home) $('nav').insertAdjacentHTML('afterbegin', `<a href="${esc(D.home)}">All pages</a>`);
  $('#list').innerHTML = D.topics.map((t, i) => `<div data-group="${i}"><h3>${esc(t.name)}</h3><p class="about">${esc(t.about)}</p>${t.questions.map(row).join('')}</div>`).join('');
  $('#topic').innerHTML = `<option value="">${o.every}</option>${D.topics.map((t, i) => `<option value="${i}">${esc(t.name)}</option>`).join('')}`;
  $('#meaning').innerHTML = o.answers.map(([name, text]) => `<dt>${square(name)}${name}</dt><dd>${text}</dd>`).join('');

  const show = { answer: -1, only: false };
  /** The questions that the reader chose. */
  const chosen = () => {
    const topic = $('#topic').value, words = $('#find').value.toLowerCase().split(/\s+/).filter(Boolean);
    return ALL.filter((q) => {
      const text = [q.id, q.question, ...o.facts(q).map((x) => x[1])].join(' ').toLowerCase();
      return (topic === '' || q.topic === Number(topic)) && (show.answer < 0 || o.answerOf(q) === o.answers[show.answer][0])
        && (!show.only || has(q.id)) && words.every((w) => text.includes(w));
    });
  };
  /** Opens one item, whatever the filter was. */
  const openItem = (id) => {
    reset();
    $(`#${id}`).open = true;
    $(`#${id}`).scrollIntoView();
  };
  const filter = () => {
    const seen = new Set(chosen().map((q) => q.id));
    for (const x of document.querySelectorAll('#list details')) x.hidden = !seen.has(x.id);
    for (const x of document.querySelectorAll('[data-group]')) x.hidden = !ALL.some((q) => q.topic === Number(x.dataset.group) && seen.has(q.id));
    for (const x of document.querySelectorAll('[data-answer]')) x.setAttribute('aria-pressed', Number(x.dataset.answer) === show.answer);
    $('#only').setAttribute('aria-pressed', show.only);
    $('#count').textContent = seen.size === ALL.length ? `All ${many(ALL.length, word)}` : `${seen.size} of ${many(ALL.length, word)}`;
  };
  /** Everything that follows `answerOf`: the head, the map and the answer buttons. */
  const draw = () => {
    o.head({ ALL, total });
    $('#map').innerHTML = o.map ? o.map({ ALL, square }) : D.topics.map((t, i) => `<button type="button" data-topic="${i}"><span>${esc(t.name)}</span><span class="sq">${t.questions.map((q) => square(o.answerOf(q))).join('')}</span></button>`).join('');
    $('#answers').innerHTML = o.answers.map(([name], i) => `<button type="button" data-answer="${i}" aria-pressed="false"${total(name) ? '' : ' hidden'}>${square(name)}${name} ${total(name)}</button>`).join('');
    if (show.answer >= 0 && !total(o.answers[show.answer][0])) show.answer = -1; // its button is hidden now
    filter();
  };
  /** Shows what the person wrote, and keeps it. */
  const keep = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(mine));
    } catch { /* no storage */ }
    $('#text').value = remarks();
    $('#text').placeholder = `Nothing yet. Open a ${word} and write a remark.`;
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
  /** Copies a text, or selects it in its field where the browser refuses. */
  const copy = async (text, field, said) => {
    try {
      await navigator.clipboard.writeText(text);
      $(said).textContent = 'Copied';
    } catch {
      $(field).select();
      $(said).textContent = 'Not copied. The text is selected: copy it yourself';
    }
  };
  /** Shows all questions, or those of one topic. */
  const reset = (topic = '') => {
    $('#topic').value = topic;
    $('#find').value = '';
    Object.assign(show, { answer: -1, only: false });
    filter();
  };

  document.addEventListener('click', async ({ target }) => {
    const b = target.closest('button');
    if (!b) return;
    const { topic, answer, q, view, go } = b.dataset;
    if (topic) {
      reset(topic);
      $('#questions').scrollIntoView();
    } else if (go) {
      openItem(go);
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
      await copy(remarks(), '#text', '#said');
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

  draw();
  fill();
  const linked = window.location?.hash.slice(1); // another page leads to one item
  if (ALL.some((q) => q.id === linked)) openItem(linked);
  const hot = window.claude?.hot; // a republished page reloads: Claude's page frame hands the remarks over
  hot?.snapshot?.(() => mine);
  hot?.ready?.((x) => {
    if (!x?.q) return;
    take(x);
    fill();
    filter();
  });
  return { ALL, chosen, copy, draw };
}

/** "Last answered", the files and the commit that the page is made from. */
function sourceLine(files) {
  const day = D.commitDate ? ` of ${D.commitDate.slice(0, 10)}` : '';
  const from = files.map(([name, file]) => md(`[${name}](/${file})`, '')).join(' and ');
  $('#source').innerHTML = `${D.answered === undefined ? '' : `Last answered: ${md(D.answered, files[0][1])}. `}This page is made from ${files.length === 1 ? 'one file' : `${files.length} files`}${D.commit ? `, at commit <code>${esc(D.commit.slice(0, 7))}</code>${esc(day)}` : ''}${D.changed ? ' with changes that are not saved in Git' : ''}: ${from}.`;
}
