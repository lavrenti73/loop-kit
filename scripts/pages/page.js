// The start page: one line per page for a person, those that wait for the owner first.
{
  const waits = D.pages.reduce((n, p) => n + p.waits, 0), asking = D.pages.filter((p) => p.waits).length;
  const plural = (n, what) => `${n} ${n === 1 ? what : what.split(' or ').map((x) => `${x}s`).join(' or ')}`;
  $('#app').textContent = D.app;
  $('#title').textContent = waits ? `${plural(waits, 'point')} ${waits === 1 ? 'waits' : 'wait'} for your decision` : 'Nothing on these pages waits for you';
  $('#lead').textContent = waits ? `They stand on ${asking === 1 ? 'one page' : `${asking} pages`}, listed first.` : 'Open a page to see how things stand.';
  $('#pages').innerHTML = [...D.pages].sort((a, b) => Boolean(b.waits) - Boolean(a.waits)).map((p) => `<a href="${esc(p.file)}"><div><h2>${esc(p.title)}</h2><p>${esc(p.asks)}</p></div>
<div>${p.waits ? `<strong>${esc(plural(p.waits, p.what))} to decide</strong>` : ''}<p>${esc(p.says)}</p></div></a>`).join('');
  const links = [
    [D.daily, 'Open and closed issues', 'The graphs of each day'],
    [D.repo && `${D.repo}/issues?q=is%3Aopen+label%3Acheck`, 'Your checks', 'What you should try out on a device'],
    [D.repo && `${D.repo}/issues?q=is%3Aopen+label%3Afinding`, 'Findings', 'Faults and weak points that a review found'],
    [D.repo && `${D.repo}/tree/${D.commit}/docs/decisions`, 'Decisions', 'What you decided, with your words and the date'],
  ].filter(([to]) => /^https:\/\//.test(to));
  $('#links').innerHTML = links.map(([to, name, text]) => `<dt><a href="${esc(to)}">${name}</a></dt><dd>${text}</dd>`).join('');
  $('#files').innerHTML = D.pages.map((p) => `<dt>${esc(p.title)}</dt><dd>${p.sources.map((x) => md(`[${x}](/${x})`, '')).join(', ')}</dd>`).join('');
  $('#source').innerHTML = D.commit ? `Made at commit <code>${esc(D.commit.slice(0, 7))}</code> of ${esc(D.commitDate.slice(0, 10))}${D.changed ? ', with changes that are not saved in Git' : ''}.` : '';
}
