// The page of the daily figures: what holds now, one small chart per figure, the night runs and a table of every day.
{
  const DAY = 864e5, days = D.days, last = days.at(-1);
  const number = (x) => (x === '' || x === undefined ? null : Number(x));
  /** The newest day on which a figure was counted. */
  const newest = (key) => days.findLast((d) => number(d[key]) !== null);
  const value = (key) => number(newest(key)?.[key]);
  const shown = (n) => (n === null ? 'not counted' : n.toLocaleString('en'));
  const date = (day) => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const start = days.length ? Date.parse(days[0].date) : 0, span = days.length ? (Date.parse(last.date) - start) / DAY + 1 : 1;
  /** The middle of a day, in days since the first one. */
  const at = (d) => (Date.parse(d.date) - start) / DAY + 0.5;

  /** One figure over all days. A level is a line that breaks at a gap; an amount per day is a bar. */
  const chart = ([key, name, about, bars]) => {
    const points = days.map((d) => [at(d), number(d[key])]), top = Math.max(1, ...points.map(([, y]) => y ?? 0));
    const y = (v) => 104 - (v / top) * 98;
    let path = '', before = null;
    for (const [x, v] of points) {
      if (v !== null) path += `${before !== null && x - before === 1 ? 'L' : 'M'}${x} ${y(v)}`;
      before = v === null ? null : x;
    }
    const drawn = points.filter(([, v]) => v !== null);
    const marks = bars ? drawn.map(([x, v]) => `<rect class="bar" x="${x - 0.4}" y="${y(v)}" width="0.8" height="${110 - y(v)}"/>`).join('')
      : `<path class="line" d="${path}"/>${(drawn.length < 15 ? drawn : drawn.slice(-1)).map(([x, v]) => `<path class="dot" d="M${x} ${y(v)}h0"/>`).join('')}`;
    const now = newest(key);
    return `<figure data-key="${key}"><h3>${name}</h3><p>${about}</p>${now ? `<strong>${shown(value(key))}</strong><output>${date(now.date)}</output>
<svg viewBox="0 0 ${span} 110" preserveAspectRatio="none" tabindex="0" role="img" aria-label="${name}: ${shown(value(key))} on ${date(now.date)}, at most ${shown(top)}. The table below holds every day."><path class="top" d="M0 6H${span}"/>${marks}<path class="at" d=""/></svg>
<div class="ends"><span>${date(days[0].date)}</span><span>top line: ${shown(top)}</span><span>${date(last.date)}</span></div>` : '<strong>Not counted yet</strong>'}</figure>`;
  };
  /** What a number of answered questions is a part of. */
  const of = (key, about) => `${about}${value(key) === null ? '' : ` Out of ${shown(value(key))}.`}`;
  const charts = {
    open: [
      ['open', 'Open issues', 'All that is open, not only faults.'],
      ['opened', 'Opened', 'New issues of each day.', true],
      ['closed', 'Closed', 'Issues closed on each day.', true],
      ['fault_medium', 'Medium faults', 'In running code. These count for the limit.'],
      ['fault_high', 'High and Critical faults', 'In running code. One is enough to pause new features.'],
      ['findings_without_issue', 'Findings without an issue', 'From outside reviews. It must be 0.'],
    ],
    runs: [
      ['tests', 'Tests', 'How many ran in the night.'],
      ['test_minutes', 'Minutes of the tests', 'How long they took together.'],
      ['check_minutes', 'Minutes of the checks at GitHub', 'Billed minutes of each day, for a private repository.', true],
    ],
    asked: [
      ['test_questions_proven', 'Testing questions with a proof', of('test_questions', 'What is tested, and how do we know?')],
      ['role_questions_yes', 'Questions of people that our data answers', of('role_questions', 'What a user, support, finance or an auditor asks.')],
    ],
    found: [
      ['own_findings', 'Findings of our own reviews', 'All since the start.'],
      ['own_findings_open', 'Of these, still open', 'Planned, or without an end yet.'],
      ['past_own_review', 'Got past our own review', 'Faults rated Medium or higher that an outside review found first. All since the start.'],
      ['findings', 'Findings of outside reviews', 'All since the start, of every rating.'],
    ],
  };
  for (const [id, list] of Object.entries(charts)) $(`#${id}`).innerHTML = list.map(chart).join('');

  $('#app').textContent = D.app;
  if (D.home) $('nav').insertAdjacentHTML('afterbegin', `<a href="${esc(D.home)}">All pages</a>`);
  /** A figure of the newest day only: null when that day has none, however good an older one is. */
  const today = (key) => number(last?.[key]);
  const night = last?.night_run, good = night === 'green';
  $('#title').textContent = !last ? 'No day is counted yet' : today('open') === null ? 'Day by day' : `${many(today('open'), 'issue')} ${today('open') === 1 ? 'is' : 'are'} open`;
  $('#state').textContent = !last ? 'The first count runs in the morning after the project is set up.'
    : `The newest day here is ${date(last.date)}. ${!night ? 'The night run after it is not counted.' : good ? 'All checks of the night after it passed.' : `The night run after it was not green: ${night}.`}`;
  $('#now').innerHTML = [
    ['fault_high', 'High or Critical faults in running code'], ['fault_medium', `Medium faults; the limit is ${D.limit}`],
    ['tests', 'tests in the night run'], ['past_own_review', 'faults got past our own review'],
  ].map(([key, text]) => `<div><dt>${value(key) === null ? '–' : shown(value(key))}</dt><dd>${esc(text)}${newest(key) && newest(key) !== last ? `, on ${date(newest(key).date)}` : ''}</dd></div>`).join('');

  const high = today('fault_high'), medium = today('fault_medium');
  $('#limit').textContent = high === null || medium === null ? `New features pause while a High fault is open, or more than ${D.limit} Medium faults. The faults of the newest day are not counted.`
    : high || medium > D.limit ? `New features pause: ${high ? `${many(high, 'High or Critical fault')} open` : `${medium} Medium faults are open, and the limit is ${D.limit}`}.`
      : `New features may go on: no High fault is open, and the Medium faults are within the limit of ${D.limit}.`;
  const highs = last?.highs_before_live;
  const issue = (n) => (D.repo ? `<a href="${esc(`${D.repo}/issues/${n}`)}">#${esc(n)}</a>` : `#${esc(n)}`);
  $('#highs').innerHTML = !highs ? 'Not counted on the newest day.' : highs === 'none' ? 'No legal or release issue rated High is open.'
    : `These issues do not count for the limit. Each must be closed before real users come: ${highs.split(' ').map(issue).join(', ')}.`;

  $('#nights').innerHTML = days.map((d) => `<i class="${!d.night_run ? 'dots' : d.night_run === 'green' ? 'full' : 'red'}" title="after ${esc(date(d.date))}: ${esc(d.night_run || 'not counted')}"></i>`).join('');
  const bad = days.filter((d) => d.night_run && d.night_run !== 'green').reverse();
  $('#bad').innerHTML = bad.length ? `<dl>${bad.slice(0, 10).map((d) => `<dt>after ${date(d.date)}</dt><dd>${esc(d.night_run)}${number(d.tests_failed) ? `, ${many(number(d.tests_failed), 'test')}` : ''}</dd>`).join('')}</dl>` : '';
  const unsorted = today('past_unsorted');
  $('#unsorted').textContent = unsorted ? `${many(unsorted, 'issue')} of outside reviews ${unsorted === 1 ? 'is' : 'are'} not sorted yet, so the number that got past us can still rise.` : '';

  const all = Object.values(charts).flat();
  $('#all').innerHTML = days.length ? `<details><summary><b>Every day as a table</b></summary><div class="scroll"><table><thead><tr><th>Day</th>${all.map(([, name]) => `<th>${name}</th>`).join('')}<th>Night run after it</th></tr></thead>
<tbody>${[...days].reverse().map((d) => `<tr><td>${date(d.date)}</td>${all.map(([key]) => `<td>${number(d[key]) === null ? '–' : shown(number(d[key]))}</td>`).join('')}<td>${esc(d.night_run || '–')}</td></tr>`).join('')}</tbody></table></div></details>` : '';
  sourceLine([['the daily count', D.files[0]], ['the figures of the script', D.files[1]]]);

  /** Pointing at a chart, or the arrow keys on it, show the figure of one day. */
  for (const figure of document.querySelectorAll('figure[data-key]')) {
    const svg = figure.querySelector('svg'), { key } = figure.dataset;
    if (!svg) continue;
    let chosen = days.length - 1;
    const show = (n) => {
      chosen = Math.min(days.length - 1, Math.max(0, n));
      const d = days[chosen];
      figure.querySelector('output').textContent = `${date(d.date)}: ${shown(number(d[key]))}`;
      figure.querySelector('.at').setAttribute('d', `M${at(d)} 0V110`);
    };
    svg.addEventListener('pointermove', (e) => {
      const box = svg.getBoundingClientRect(), x = ((e.clientX - box.left) / box.width) * span;
      show(days.reduce((best, d, n) => (Math.abs(at(d) - x) < Math.abs(at(days[best]) - x) ? n : best), 0));
    });
    svg.addEventListener('keydown', (e) => {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (step) { e.preventDefault(); show(chosen + step); }
    });
  }
}
