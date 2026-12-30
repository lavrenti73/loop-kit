// The page of the ecosystem: a map of the suppliers, what happens without each one, and every tool with its reach.
{
  const now = D.tools.filter((t) => t.now);
  const of = (name) => now.filter((t) => t.supplier === name);
  const suppliers = D.suppliers.filter((s) => of(s.name).length).sort((a, b) => of(b.name).length - of(a.name).length);
  const live = (list) => list.filter((t) => t.live === 'Yes').length;
  const cell = (text) => md(text, D.file);
  const facts = (list) => `<dl>${list.map(([name, html]) => `<dt>${name}</dt><dd>${html}</dd>`).join('')}</dl>`;
  /** A tool's name as a link to its entry. */
  const link = (t) => `<a href="#${esc(t.id)}">${esc(t.name)}</a>`;

  $('#app').textContent = D.app;
  if (D.home) $('nav').insertAdjacentHTML('afterbegin', `<a href="${esc(D.home)}">All pages</a>`);
  $('#state').textContent = `${many(now.length, 'tool')} from ${many(suppliers.length, 'supplier')}. ${live(now)} of them can change the live app or its data.`;
  $('#map').innerHTML = suppliers.map((s) => `<a href="#supplier-${D.suppliers.indexOf(s)}"><span>${esc(s.name)}</span><span class="sq">${of(s.name).map((t) => `<i${t.live === 'Yes' ? ' class="full"' : ''}></i>`).join('')}</span></a>`).join('');

  const never = suppliers.filter((s) => s.tried === 'Never').length;
  $('#tried').textContent = never ? `The way out was never tried for ${never} of ${many(suppliers.length, 'supplier')}. Until then it is an idea, not a plan.` : 'Every way out was tried at least once.';
  $('#who').innerHTML = suppliers.map((s) => `<details id="supplier-${D.suppliers.indexOf(s)}"><summary><small>${esc(s.name)}</small><b>${cell(s.closes)}</b></summary>
<div class="in">${facts([
    ['If it closes', cell(s.closes)],
    ['If it gets too expensive', cell(s.price)],
    ['If it changes its terms', cell(s.terms)],
    ['What we keep outside it', cell(s.outside)],
    ['The way out', cell(s.exit)],
    ['Way out tried', esc(s.tried)],
    ['Its tools', of(s.name).map(link).join('<br>')],
  ])}</div></details>`).join('');

  const row = (t) => `<details id="${esc(t.id)}"><summary><small>${esc(t.name)}</small><b>${cell(t.why)}${t.state === 'On trial' ? '<em>On trial</em>' : ''}${t.live === 'Yes' ? '<em class="live">Can change the live app</em>' : ''}</b></summary>
<div class="in">${facts([
    ['Supplier', esc(t.supplier)],
    ['What it can reach', cell(t.reach)],
    ['Data it sees', cell(t.data)],
    ...(t.credentials.length ? [['Its keys', `${esc(t.credentials.join(', '))}, in ${md('[the list of keys](/docs/operations/credential-inventory.md)', '')}`]] : []),
    ...(t.risks.length ? [['Its risks', `${esc(t.risks.join(', '))}, in ${md('[the list of risks](/docs/risk/risk-register.md)', '')}`]] : []),
    ['Read on', esc(t.read)],
    ['Its number', esc(t.id)],
  ])}</div></details>`;
  const groups = [...new Set(now.map((t) => t.use))].map((use) => [use, now.filter((t) => t.use === use)]);
  for (const state of ['Planned', 'Ended']) groups.push([state === 'Planned' ? 'Planned, not in use yet' : 'No longer in use', D.tools.filter((t) => t.state === state)]);
  $('#what').innerHTML = groups.filter(([, list]) => list.length).map(([name, list]) => `<h3>${esc(name)}</h3>${list.map(row).join('')}`).join('');

  $('#told').innerHTML = D.news.length ? D.news.map((n) => `<div class="news"><h3>${esc(n.supplier)}</h3><p>${cell(n.what)}.</p><p><b>What we do:</b> ${cell(n.answer)}.</p><p>${cell(n.source)}, read ${esc(n.date)}</p></div>`).join('') : '<p>Nothing noted yet.</p>';
  $('#source').innerHTML = `This page is made from ${md(`[the list of tools and suppliers](/${D.file})`, '')}${D.commit ? `, at commit <code>${esc(D.commit.slice(0, 7))}</code>${D.commitDate ? ` of ${esc(D.commitDate.slice(0, 10))}` : ''}` : ''}${D.changed ? ' with changes that are not saved in Git' : ''}.`;

  /** A link to an entry opens it. */
  const open = () => {
    const at = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (at?.tagName === 'DETAILS') {
      at.open = true;
      at.scrollIntoView();
    }
  };
  window.addEventListener('hashchange', open);
  open();
}
