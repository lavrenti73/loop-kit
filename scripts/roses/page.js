// The page of Door of roses (vv-method s. 12). scripts/roses.mjs puts this file, page.css and the
// data of checks/trace/map.mjs into page.html, so that the result is one file. Every text of the
// project passes through esc() before it becomes HTML. The text of a drawing goes to Mermaid, which
// removes scripts; the policy in page.html keeps it from loading a picture or a style from outside.
{
  const $ = (s) => document.querySelector(s);
  const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESCAPES[c]);
  const uniq = (xs) => [...new Set(xs)];
  const D = JSON.parse($('#data').textContent);

  /* ---------- the map: nodes, links in both directions ---------- */
  const N = new Map(D.nodes.map((n) => [n.id, n]));
  const SLUG = new Map(D.nodes.map((n) => [n.slug, n.id]));
  const VIEW = new Map(D.views.map((v) => [v.id, v]));
  const OUT = Map.groupBy(D.links, (l) => l.from);
  const IN = Map.groupBy(D.links, (l) => l.to);
  const node = (id) => N.get(id);
  const outs = (id, t) => (OUT.get(id) ?? []).filter((l) => l.type === t).map((l) => l.to);
  const ins = (id, t) => (IN.get(id) ?? []).filter((l) => l.type === t).map((l) => l.from);

  const KIND = {
    feature: 'Feature',
    need: 'Need',
    requirement: 'Requirement',
    nfr: 'Non-functional requirement',
    'component.c1': 'C1 context element',
    'component.c2': 'C2 container',
    'component.c3': 'C3 component (module)',
    diagram: 'Architecture or design drawing',
    sequence: 'Sequence diagram',
    state_machine: 'State machine',
    table: 'Data table',
    activity_step: 'Activity step',
    code: 'Code',
    check: 'Test or check',
  };
  const LAYERS = {
    Need: ['feature', 'need'],
    Requirement: ['requirement', 'nfr'],
    Architecture: ['component.c1', 'component.c2', 'component.c3'],
    Design: ['sequence', 'state_machine', 'diagram', 'activity_step', 'table'],
    Code: ['code'],
    Checks: ['check'],
  };
  const layerOf = (n) => Object.keys(LAYERS).find((l) => LAYERS[l].includes(n.kind));
  const ICON = {
    sequence: 'i-seq',
    state_machine: 'i-state',
    activity_step: 'i-act',
    diagram: 'i-dia',
  };
  /** How far a requirement reaches (checks/trace/map.mjs, "chain"): the short word and the full one. */
  const CHAIN = {
    full: ['full', 'Named in a drawing, and reaches code'],
    code: ['code', 'Reaches code'],
    container: ['container', 'Stops at a container'],
    person: ['person', 'No code: verified by a person'],
    none: ['none', 'Reaches no code'],
  };
  /** Link type: the heading on the element it starts from, and on the one it points to. */
  const REL = {
    derives_from: ['Derives from', 'Requirements derived from it'],
    allocated_to: ['Allocated to', 'Requirements allocated to it'],
    refined_by: ['Zoom in: refined by', 'Refines (zoom out to)'],
    zoom_out: ['Zoom out to (parent)', 'Contains (zoom in to)'],
    realises: ['Realises', 'Realised by (design)'],
    implements: ['Implements', 'Implemented by (code)'],
    describes: ['Describes table', 'Described by state machine'],
    moves: ['Moves state machine', 'Moved by sequences'],
    verifies: ['Verifies', 'Verified by (tests and checks)'],
  };

  const isItem = (n) => n.kind === 'requirement' || n.kind === 'nfr';
  const isComponent = (n) => n.kind.startsWith('component');
  const short = (id) => id.replace(/^(code|check|table|drawing):/, '');
  const svg = (name) => `<svg aria-hidden="true"><use href="#${name}"/></svg>`;
  const chainDot = (n) => (n.chain ? `<span class="dot ${n.chain}"></span>` : '');

  function sourceUrl(file, line, dir) {
    if (!D.repo) return '';
    const path = file.split('/').map(encodeURIComponent).join('/');
    return `${D.repo}/${dir ? 'tree' : 'blob'}/${D.commit}/${path}${line ? `#L${line}` : ''}`;
  }
  function sourceLink(n) {
    if (!n.file) return '';
    const label = esc(n.file + (n.line > 1 ? `:${n.line}` : ''));
    const url = sourceUrl(n.file, n.line, n.dir);
    if (!url) return `<span class="btn">${label}</span>`;
    return `<a class="btn" target="_blank" rel="noopener" href="${esc(url)}">${svg('i-gh')}${label}</a>`;
  }

  /** The components above a component, nearest first. */
  function ancestors(id) {
    const seen = new Set();
    let level = [id];
    while (level.length) {
      const up = level.flatMap((x) => outs(x, 'zoom_out')).filter((x) => isComponent(node(x)));
      level = uniq(up).filter((x) => !seen.has(x) && x !== id);
      level.forEach((x) => seen.add(x));
    }
    return [...seen];
  }
  /** The drawings that open an element, its own first. */
  function drawingsOf(id) {
    const own = node(id).views?.length ? [id] : [];
    return uniq([...own, ...outs(id, 'refined_by')]).filter((x) => node(x).views?.length);
  }

  /* ---------- small pieces of HTML ---------- */
  function openButton(id) {
    const n = node(id),
      text = `Open ${KIND[n.kind]} ${n.id}: ${n.title}`;
    return (
      `<button data-view="${esc(n.slug)}" title="${esc(text)}" aria-label="${esc(text)}">` +
      `${svg(ICON[n.kind] ?? 'i-dia')}</button>`
    );
  }
  function chip(id, { icons = true, weak = false } = {}) {
    const n = node(id),
      all = icons ? drawingsOf(id) : [],
      more = all.length - 3;
    const rest =
      more > 0 ? `<button data-go="${esc(n.slug)}" title="${more} more">+${more}</button>` : '';
    return (
      `<span class="n${weak ? ' weak' : ''}"><a href="#${esc(n.slug)}" ` +
      `title="${esc(`${KIND[n.kind]}: ${n.title}`)}">${esc(short(n.id))}</a>` +
      `${all.slice(0, 3).map(openButton).join('')}${rest}</span>`
    );
  }
  let folds = 0;
  function chips(ids, options, max = 24) {
    const all = uniq(ids).filter(node),
      one = (id) => chip(id, options);
    const head = all.slice(0, max).map(one).join('');
    if (all.length <= max) return head;
    const id = `more-${folds++}`;
    return (
      `${head}<span id="${id}" hidden>${all.slice(max).map(one).join('')}</span>` +
      `<button class="more" data-more="${id}">Show ${all.length - max} more</button>`
    );
  }
  const gap = (text) => `<div class="gap">${text}</div>`;
  const empty = (text) => `<p class="empty">${text}</p>`;
  const section = (title, body, hint = '') =>
    `<section class="rel"><h3>${title}</h3>` +
    `${hint ? `<p class="h">${hint}</p>` : ''}${body}</section>`;

  /* ---------- the trace line ---------- */
  /** The needs, requirements and features that an item, a need or a feature stands for. */
  function family(n) {
    if (n.kind === 'feature') {
      const inside = ins(n.id, 'zoom_out').map(node);
      const pick = (test) => inside.filter(test).map((x) => x.id);
      return { needs: pick((x) => x.kind === 'need'), reqs: pick(isItem), feats: [n.id] };
    }
    const feats = outs(n.id, 'zoom_out');
    if (n.kind === 'need') return { needs: [n.id], reqs: ins(n.id, 'derives_from'), feats };
    return { needs: outs(n.id, 'derives_from'), reqs: [n.id], feats };
  }
  /** The code of components: a row reaches the files of its C3 components, as "chain" in map.mjs. */
  function codeOf(arch) {
    const files = (test) => uniq(arch.filter(test).flatMap((a) => ins(a, 'implements')));
    const isModule = (a) => node(a).kind === 'component.c3';
    return { code: files(isModule), codeOfContainer: files((a) => !isModule(a)) };
  }
  /** Everything a need, requirement or feature reaches, one list per stop. */
  function traceOf(id) {
    const n = node(id),
      { needs, reqs, feats } = family(n);
    const arch = uniq(reqs.flatMap((r) => outs(r, 'allocated_to')));
    const start = n.kind === 'feature' ? [...reqs, id] : reqs;
    const named = uniq(start.flatMap((r) => ins(r, 'realises')));
    const byFeature = uniq(feats.flatMap((f) => ins(f, 'realises'))).filter(
      (x) => !named.includes(x),
    );
    const around = arch.flatMap((a) => [a, ...ancestors(a)]);
    const weak = uniq(around.flatMap((a) => outs(a, 'refined_by')));
    const byPart = weak.filter((x) => !named.includes(x) && !byFeature.includes(x));
    const { code, codeOfContainer } = codeOf(arch);
    const checks = uniq(reqs.flatMap((r) => ins(r, 'verifies')));
    return { needs, reqs, feats, arch, named, byFeature, byPart, code, codeOfContainer, checks };
  }
  /** Which stops a reader may expect: an NF row has no need and no drawing of its own. */
  function expects(n) {
    const nf = n.class === 'NF',
      person = n.chain === 'person';
    return {
      need: !nf,
      design: !nf,
      arch: !person,
      code: !person,
      checks: /\bTest\b/.test(n.verified),
    };
  }
  function designStop(t, expected) {
    const none = expected ? gap('Named by no drawing') : empty('None expected for this row.');
    const list = (title, ids) => (ids.length ? empty(title) + chips(ids, { weak: true }, 8) : '');
    return (
      (t.named.length ? chips(t.named) : none) +
      list('Realises its feature:', t.byFeature) +
      list('Shows one of its elements (weaker):', t.byPart)
    );
  }
  const weaker = (title, ids) =>
    ids.length ? empty(title) + chips(ids, { icons: false, weak: true }, 8) : '';
  function codeStop(t, expected) {
    if (t.code.length) return chips(t.code, { icons: false });
    const none = expected ? gap('No code reached') : empty('None expected for this row.');
    return none + weaker('The file of its container (weaker):', t.codeOfContainer);
  }
  function traceLine(n) {
    const t = traceOf(n.id),
      want = isItem(n) ? expects(n) : { need: true, design: true, arch: true, code: true, checks: true };
    const missing = (wanted, text) => (wanted ? gap(text) : empty('None expected for this row.'));
    const stop = (title, count, body) =>
      `<div><h4>${title}<small>${count}</small></h4>${body}</div>`;
    const plain = { icons: false },
      needs = [...t.feats, ...t.needs];
    return `<div class="trace"><h3>Trace line</h3><div class="tl">
      ${stop('Need', needs.length, chips(needs, plain) || missing(want.need, 'No need recorded'))}
      ${stop('Requirement', t.reqs.length, chips(t.reqs, plain) || gap('No requirement yet'))}
      ${stop('Architecture', t.arch.length, chips(t.arch) || missing(want.arch, 'Not allocated'))}
      ${stop('Design', t.named.length + t.byFeature.length + t.byPart.length, designStop(t, want.design))}
      ${stop('Code', t.code.length, codeStop(t, want.code))}
      ${stop('Checks', t.checks.length, chips(t.checks, plain) || missing(want.checks, 'Named by no check'))}
      </div></div>`;
  }

  /* ---------- the page of one element ---------- */
  /** The requirements an element carries: [heading, IDs]. */
  function carried(n) {
    const items = (ids) => uniq(ids.flatMap((x) => ins(x, 'allocated_to')));
    if (isComponent(n)) {
      const direct = items([n.id]);
      const parts = ins(n.id, 'zoom_out').filter((x) => isComponent(node(x)));
      const via = items(parts).filter((x) => !direct.includes(x));
      return [
        ['Allocated to it', direct],
        ['Allocated to its parts', via],
      ];
    }
    if (n.kind === 'code')
      return [['Through the components it implements', items(outs(n.id, 'implements'))]];
    return [];
  }
  function carriedHtml(n) {
    if (!isComponent(n) && n.kind !== 'code') return '';
    const groups = carried(n).filter(([, ids]) => ids.length);
    const body = groups.map(
      ([title, ids]) => `<p class="h">${title}</p>${chips(ids, { icons: false }, 40)}`,
    );
    return section('Requirements it carries', body.join('') || empty('None.'));
  }
  /** The code behind an element that has no code link of its own. */
  function codeHtml(n) {
    const parts = isComponent(n) ? [n.id, ...ins(n.id, 'zoom_out')] : outs(n.id, 'zoom_out');
    if (!isComponent(n) && n.kind !== 'sequence') return '';
    const code = uniq(parts.flatMap((x) => ins(x, 'implements')));
    const hint =
      n.kind === 'sequence' ? 'The code of its participants.' : 'Its own, and that of its parts.';
    return code.length ? section('Code', chips(code, { icons: false }, 40), hint) : '';
  }
  function facts(n) {
    const rows = [
      ['Feature', n.feature && node(n.feature) && chip(n.feature, { icons: false })],
      ['Class', n.class && (n.class === 'F' ? 'Functional (F)' : 'Non-functional (NF)')],
      ['Area', esc(n.area)],
      ['State', esc(n.state)],
      ['Verified by', esc(n.verified)],
      ['Chain', n.chain && chainDot(n) + esc(CHAIN[n.chain][1])],
      ['Code anchor', n.anchor && n.anchor !== 'none' && `<code>${esc(n.anchor)}</code>`],
      ['States', esc(n.states?.join(', '))],
    ].filter(([, value]) => value);
    return rows.length
      ? `<dl class="facts">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`
      : '';
  }
  const table = (heads, rows) =>
    `<div class="scroll"><table><thead><tr>` +
    `${heads.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>` +
    `${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  function messagesTable(n) {
    const who = (id) => (node(id) ? chip(id, { icons: false }) : esc(id));
    const rows = n.messages.map((m) => [
      m.line,
      who(m.from),
      who(m.to),
      esc(m.call) + (m.answer ? ' <span class="empty">(answer)</span>' : ''),
    ]);
    return table(['Line', 'From', 'To', 'Call'], rows);
  }
  const transitionsTable = (n) =>
    table(
      ['From', 'To', 'When'],
      n.transitions.map((t) => [esc(t.from), esc(t.to), esc(t.label)]),
    );
  function innerTable(n) {
    if (n.messages) return section('Messages', messagesTable(n));
    if (n.transitions) return section('Transitions', transitionsTable(n));
    return '';
  }
  /** Every link in both directions, grouped by type. */
  function relations(n) {
    const group = (title, ids) =>
      ids.length
        ? section(`${title} <small class="empty">(${ids.length})</small>`, chips(ids, {}, 40))
        : '';
    return Object.entries(REL)
      .map(([type, [from, to]]) => {
        const shownAbove = type === 'allocated_to' && isComponent(n);
        return group(from, outs(n.id, type)) + (shownAbove ? '' : group(to, ins(n.id, type)));
      })
      .join('');
  }
  function buttons(n) {
    const open = drawingsOf(n.id)
      .slice(0, 12)
      .map((id) => {
        const d = node(id),
          text = id === n.id ? 'Open the drawing' : esc(d.id);
        return `<button class="btn zin" data-view="${esc(d.slug)}">${svg(ICON[d.kind] ?? 'i-dia')}${text}</button>`;
      });
    const up = outs(n.id, 'zoom_out').map(
      (id) =>
        `<a class="btn zout" href="#${esc(node(id).slug)}" ` +
        `title="${esc(`Zoom out to ${node(id).title}`)}">${svg('i-out')}${esc(id)}</a>`,
    );
    return `<div class="btns">${sourceLink(n)}${open.join('')}${up.join('')}</div>`;
  }
  let current = null,
    history = [];
  function trail() {
    if (history.length < 2) return '';
    const links = history.slice(1).map((id) => `<a href="#${esc(node(id).slug)}">${esc(id)}</a>`);
    return `<div class="crumbs"><span>Your recent pages:</span> ${links.join(' · ')}</div>`;
  }
  function show(id) {
    const n = node(id),
      layered = isItem(n) || n.kind === 'need' || n.kind === 'feature';
    current = id;
    history = [id, ...history.filter((x) => x !== id)].slice(0, 8);
    if (layerOf(n) !== layer && !query()) {
      layer = layerOf(n);
      tab = 'all';
      drawList();
    }
    $('#detail').innerHTML =
      `<div class="kind"><span class="pill">${layerOf(n)}</span>${esc(KIND[n.kind])}</div>
      <h2>${esc(short(n.id))}</h2><p class="title">${esc(n.title)}</p>${facts(n)}${buttons(n)}
      ${layered ? traceLine(n) : ''}${carriedHtml(n)}${codeHtml(n)}${innerTable(n)}${relations(n)}${trail()}`;
    window.scrollTo({ top: Math.min(window.scrollY, $('main').offsetTop) });
    markCurrent();
  }

  /* ---------- the list on the left ---------- */
  const kindIs =
    (...kinds) =>
    (n) =>
      kinds.includes(n.kind);
  const classIs = (name) => (n) => n.class === name;
  const stopsEarly = (n) => ['container', 'none'].includes(n.chain);
  const TABS = {
    Need: {
      all: ['All'],
      feature: ['Features', kindIs('feature')],
      need: ['Needs', kindIs('need')],
    },
    Requirement: {
      all: ['All'],
      f: ['Functional', classIs('F')],
      nf: ['Non-functional', classIs('NF')],
      gap: ['Stops before code', stopsEarly],
    },
    Architecture: {
      all: ['All'],
      c1: ['C1 context', kindIs('component.c1')],
      c2: ['C2 containers', kindIs('component.c2')],
      c3: ['C3 modules', kindIs('component.c3')],
    },
    Design: {
      all: ['All'],
      seq: ['Sequences', kindIs('sequence')],
      state: ['States', kindIs('state_machine')],
      table: ['Tables', kindIs('table')],
      draw: ['Drawings', kindIs('diagram', 'activity_step')],
    },
    Code: { all: ['All'] },
    Checks: { all: ['All'] },
  };
  let layer = 'Requirement',
    tab = 'all';
  const query = () => $('#q').value.trim().toLowerCase();
  const inTab = (l, t) =>
    D.nodes.filter((n) => LAYERS[l].includes(n.kind) && (TABS[l][t][1]?.(n) ?? true));
  function found(words) {
    const text = (n) =>
      [n.id, n.title, n.area, n.feature, KIND[n.kind], n.file].join(' ').toLowerCase();
    return D.nodes.filter((n) => words.every((w) => text(n).includes(w)));
  }
  function featureGroup(state) {
    if (/^(Dropped|Removed|Parked)/i.test(state)) return 'Features dropped, removed or parked';
    return /^(M4|Built|Done|Live)/i.test(state)
      ? 'Features built or live'
      : 'Features not built yet';
  }
  const GROUP = {
    feature: (n) => featureGroup(n.state),
    need: (n) => `${n.feature} needs`,
    requirement: (n) => `${n.feature} requirements`,
    nfr: (n) => `Non-functional, area ${n.area}`,
    code: (n) => n.file.split('/').slice(0, -1).join('/') || 'Top level',
  };
  const groupOf = (n) => (query() ? KIND[n.kind] : (GROUP[n.kind]?.(n) ?? KIND[n.kind]));

  /** Closed groups are remembered in this browser. It works without that memory too. */
  const MEMORY = 'door-of-roses-closed';
  const closed = new Set(remembered());
  function remembered() {
    try {
      return JSON.parse(localStorage.getItem(MEMORY) ?? '[]');
    } catch {
      return [];
    }
  }
  function remember() {
    try {
      localStorage.setItem(MEMORY, JSON.stringify([...closed]));
    } catch {
      /* no storage here */
    }
  }
  const listItem = (n) =>
    `<button class="item" data-go="${esc(n.slug)}" data-id="${esc(n.id)}">` +
    `<span class="id">${chainDot(n)}${esc(short(n.id))}</span><span class="t">${esc(n.title)}</span></button>`;
  function drawList() {
    const words = query().split(/\s+/).filter(Boolean);
    const groups = Map.groupBy(words.length ? found(words) : inTab(layer, tab), groupOf);
    const html = [...groups].map(([name, nodes]) => {
      const open = words.length || !closed.has(name) ? 'open' : '';
      return (
        `<details ${open} data-group="${esc(name)}"><summary class="grp"><span>${esc(name)}</span>` +
        `<span>${nodes.length}</span></summary>${nodes.map(listItem).join('')}</details>`
      );
    });
    $('#items').innerHTML = html.join('') || empty('Nothing matches.');
    drawTabs(words.length > 0);
    markCurrent();
  }
  function drawTabs(searching) {
    const tabs = Object.entries(TABS[layer]).map(
      ([key, [name]]) =>
        `<button role="tab" data-tab="${key}" ` +
        `aria-selected="${key === tab}">${name} <small>${inTab(layer, key).length}</small></button>`,
    );
    const matrix = `<a class="btn mx" href="#matrix">${svg('i-dia')}Open the trace matrix</a>`;
    $('#chips').innerHTML = searching
      ? '<p class="seg-note">Search covers every layer. Clear it to browse.</p>'
      : `<div class="seg" role="tablist">${tabs.join('')}</div>${layer === 'Requirement' ? matrix : ''}`;
    $('#line').innerHTML = Object.keys(LAYERS)
      .map(
        (l) =>
          `<button class="stop" data-layer="${l}" ` +
          `aria-pressed="${l === layer && !searching}"><b></b><span>${l}</span>` +
          `<small>${inTab(l, 'all').length}</small></button>`,
      )
      .join('');
  }
  function markCurrent() {
    document.querySelectorAll('.item').forEach((e) => {
      e.setAttribute('aria-current', e.dataset.id === current);
    });
  }

  /* ---------- the trace matrix ---------- */
  /** The stops of a row: the heading, the list in traceOf(), the name in expects(), what it counts. */
  const STOPS = [
    ['Need', 'needs', 'need', 'needs it comes from'],
    ['Architecture', 'arch', 'arch', 'parts of the system that must fulfil it'],
    ['Drawings', 'named', 'design', 'design drawings that name it, such as a sequence diagram'],
    ['Code', 'code', 'code', 'code files of those parts'],
    ['Checks', 'checks', 'checks', 'test files that name it'],
  ];
  /** A row with the length of each list, and the headings where the chain breaks. */
  function countsOf(n) {
    const t = traceOf(n.id),
      want = expects(n);
    const cells = STOPS.map(([name, list, key]) => ({
      name,
      count: t[list].length,
      broken: want[key] && !t[list].length,
    }));
    return { n, cells, breaks: cells.filter((c) => c.broken).map((c) => c.name) };
  }
  function matrixCell({ count, broken }) {
    if (broken) return '<td class="mgap">0</td>';
    return `<td>${count || '<span class="empty">n/a</span>'}</td>`;
  }
  function matrixRow({ n, cells }) {
    return `<tr data-go="${esc(n.slug)}"><td><a href="#${esc(n.slug)}"><b>${esc(n.id)}</b></a></td>
      <td class="mt">${esc(n.title)}</td>${cells.map(matrixCell).join('')}
      <td title="${esc(CHAIN[n.chain][1])}">${chainDot(n)}${CHAIN[n.chain][0]}</td></tr>`;
  }
  /** The stop whose breaks the matrix shows; '' shows every row. */
  let only = '';
  function breakFilter(rows) {
    const button = (key, text, count) =>
      `<button class="chip" data-only="${key}" aria-pressed="${key === only}">${text} (${count})</button>`;
    const breaks = STOPS.map(([name]) => [name, rows.filter((r) => r.breaks.includes(name))]);
    const found = breaks.filter(([name, broken]) => broken.length || name === only);
    return (
      `<div class="filter" role="group" aria-label="Show only the rows that break at a stop">` +
      button('', 'Every row', rows.length) +
      found.map(([name, broken]) => button(name, `Red in ${name}`, broken.length)).join('') +
      '</div>'
    );
  }
  function matrix() {
    current = null;
    if (!query()) {
      layer = 'Requirement';
      tab = 'all';
      drawList();
    }
    const heads = ['ID', 'Requirement', ...STOPS.map(([name]) => name), 'Chain'];
    const rows = D.nodes.filter(isItem).map(countsOf);
    const chosen = rows.filter((r) => !only || r.breaks.includes(only));
    const chain = Object.values(CHAIN).map(([word, text]) => `${word}: ${text.toLowerCase()}`);
    const legend = [
      ...STOPS.map(([name, , , text]) => [name, `Number of ${text}.`]),
      ['Chain', `How far the row reaches. ${chain.join('. ')}.`],
      ['Red 0', 'Something is expected here, and nothing is linked.'],
      ['n/a', 'Nothing is expected here. A non-functional row needs no need and no drawing.'],
    ].map(([term, text]) => `<dt>${term}</dt><dd>${text}</dd>`);
    $('#detail').innerHTML =
      `<div class="kind"><span class="pill">Requirement</span>Trace matrix</div>
      <h2>Every requirement, stop by stop</h2>
      <p class="title">A red cell is where the chain breaks. Click a row to open it.</p>
      <details open><summary class="grp"><span>What each column means</span></summary><dl class="facts">${legend.join('')}</dl></details>
      ${breakFilter(rows)}
      <div class="scroll"><table class="mtx"><thead><tr>${heads.map((h) => `<th>${h}</th>`).join('')}</tr></thead>
      <tbody>${chosen.map(matrixRow).join('')}</tbody></table></div>`;
    markCurrent();
  }

  /* ---------- a drawing ---------- */
  /** Starts the drawing library once, when the first drawing opens. The page holds it as plain text. */
  function loadMermaid() {
    if (window.mermaid) return window.mermaid;
    const script = document.createElement('script');
    script.textContent = $('#library').textContent;
    document.head.append(script);
    window.mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'default' });
    return window.mermaid;
  }
  let shown = null,
    scale = 1,
    renders = 0;
  async function openDrawing(id, index = 0) {
    const n = node(id),
      view = VIEW.get(n.views[index]),
      mine = (shown = { id });
    const wasOpen = $('#diag').classList.contains('on');
    drawFrame(n, view, index);
    if (!wasOpen) $('#dclose').focus();
    const canvas = $('#canvas');
    canvas.innerHTML = empty('Drawing…');
    try {
      const { svg: picture } = await loadMermaid().render(`drawing-${renders++}`, view.source);
      if (shown !== mine) return;
      canvas.innerHTML = picture;
      linkBoxes(canvas.querySelector('svg'), id);
      fit();
    } catch (error) {
      if (shown !== mine) return;
      canvas.innerHTML =
        `${empty(`This drawing cannot be shown as a picture: ${esc(error.message)}`)}` +
        `<details><summary>Text of the drawing</summary><pre>${esc(view.source)}</pre></details>`;
    }
  }
  function drawFrame(n, view, index) {
    const up = outs(n.id, 'zoom_out').map(
      (id) =>
        `<a class="btn zout" href="#${esc(node(id).slug)}">` + `${svg('i-out')}${esc(id)}</a>`,
    );
    const tabs = n.views.map(
      (v, i) =>
        `<button class="chip" data-index="${i}" ` +
        `aria-pressed="${i === index}">${esc(VIEW.get(v).title || `Drawing ${i + 1}`)}</button>`,
    );
    $('#diag').classList.add('on');
    $('#dtitle').textContent = `${short(n.id)}: ${n.title}`;
    $('#dzo').innerHTML =
      `${up.join('')}<a class="btn zout" href="#${esc(n.slug)}">${svg('i-dia')}Details</a>`;
    $('#dgh').hidden = !D.repo;
    $('#dgh').href = sourceUrl(view.file, view.line);
    $('#dtabs').innerHTML = tabs.join('');
    $('#dtabs').hidden = tabs.length < 2;
    $('#dnote').textContent =
      'Click a participant, box or table to go to that element. ' +
      `Drag or scroll to move. Drawn from ${view.file}, line ${view.line}.`;
    const inner = innerTable(n);
    $('#dmsgs').innerHTML = inner;
    $('#dmsgs').hidden = !inner;
  }

  /** The text of a box, with a space where a line breaks. */
  function boxText(element) {
    const copy = element.cloneNode(true);
    copy.querySelectorAll('br').forEach((x) => x.replaceWith(' '));
    copy.querySelectorAll('tspan, p, div').forEach((x) => x.append(' '));
    return copy.textContent.trim();
  }
  /** Finds the element a box stands for: catalogue ID, table, module name, step or flow element. */
  function finder(owner) {
    const parts = D.nodes.filter(isComponent).map((n) => n.id);
    const files = Map.groupBy(
      parts.filter((x) => x.startsWith('C3.')),
      (x) => x.split('/').pop(),
    );
    const steps = ins(owner, 'zoom_out')
      .map(node)
      .filter((n) => n.kind === 'activity_step');
    return (text) => {
      const words = text.split(/[\s,;:()]+/).filter(Boolean),
        [first = ''] = words;
      const known = words.find((w) => parts.includes(w));
      const module = files.get(first)?.length === 1 ? files.get(first)[0] : null;
      const step = steps.find((s) => s.step === first)?.id;
      const inTable = N.has(`table:${first}`) ? `table:${first}` : null;
      return known ?? step ?? inTable ?? module ?? D.flow[first] ?? null;
    };
  }
  function linkBoxes(picture, owner) {
    const find = finder(owner);
    const mark = (box, label) => {
      const id = label && find(boxText(label));
      if (!id || id === owner || box.classList.contains('hit')) return;
      box.classList.add('hit');
      box.dataset.go = node(id).slug;
      box.setAttribute('role', 'link');
      box.setAttribute('tabindex', '0');
      box.setAttribute('aria-label', `Go to ${id}`);
    };
    picture.querySelectorAll('g.node').forEach((g) => mark(g, g));
    picture
      .querySelectorAll('g.cluster')
      .forEach((g) => mark(g, g.querySelector('.cluster-label')));
    picture.querySelectorAll('text.actor').forEach((t) => mark(t.closest('g') ?? t, t));
  }
  function setScale(value) {
    const picture = $('#canvas > svg');
    if (!picture) return;
    const box = picture.viewBox.baseVal;
    scale = Math.min(4, Math.max(0.1, value));
    picture.style.maxWidth = 'none';
    picture.setAttribute('width', box.width * scale);
    picture.setAttribute('height', box.height * scale);
  }
  function fit() {
    const canvas = $('#canvas'),
      box = $('#canvas > svg')?.viewBox.baseVal;
    if (!box) return;
    const wide = (canvas.clientWidth - 40) / box.width,
      high = (canvas.clientHeight - 40) / box.height;
    setScale(Math.min(1.5, Math.max(0.45, Math.min(wide, high))));
    canvas.scrollTo(0, 0);
  }
  function closeDrawing() {
    $('#diag').classList.remove('on');
    shown = null;
  }

  /* ---------- addresses and events ---------- */
  function route() {
    const hash = location.hash.slice(1),
      drawing = SLUG.get(hash.replace(/^d-/, ''));
    if (hash.startsWith('d-') && drawing && node(drawing).views?.length) {
      if (current !== drawing) show(drawing);
      openDrawing(drawing);
      return;
    }
    closeDrawing();
    if (hash === 'matrix') matrix();
    else if (SLUG.has(hash)) show(SLUG.get(hash));
  }
  const go = (hash) => {
    if (location.hash === `#${hash}`) route();
    else location.hash = hash;
  };
  const leaveDrawing = () => {
    if (shown) go(node(shown.id).slug);
  };

  const ACTIONS = {
    view: (slug) => go(`d-${slug}`),
    go,
    more: (id, button) => {
      document.getElementById(id).hidden = false;
      button.remove();
    },
    layer: (name) => {
      layer = name;
      tab = 'all';
      $('#q').value = '';
      drawList();
    },
    tab: (name) => {
      tab = name;
      drawList();
    },
    only: (name) => {
      only = name;
      matrix();
    },
    index: (i) => openDrawing(shown.id, Number(i)),
  };
  document.addEventListener('click', (e) => {
    if (e.target.closest('a[href]')) return;
    const names = Object.keys(ACTIONS),
      target = e.target.closest(names.map((x) => `[data-${x}]`).join());
    const name = target && names.find((x) => x in target.dataset);
    if (name) ACTIONS[name](target.dataset[name], target);
  });
  document.addEventListener('keydown', (e) => {
    const typing = e.target === $('#q');
    if (e.key === '/' && !typing && !shown) {
      e.preventDefault();
      $('#q').focus();
    }
    if (e.key === 'Escape') leaveDrawing();
    const { classList, dataset } = e.target;
    if (e.key === 'Enter' && classList.contains('hit')) go(dataset.go);
  });
  $('#items').addEventListener(
    'toggle',
    (e) => {
      const { group } = e.target.dataset;
      if (query()) return;
      if (e.target.open) closed.delete(group);
      else closed.add(group);
      remember();
    },
    true,
  );
  $('#q').addEventListener('input', drawList);
  $('#dclose').addEventListener('click', leaveDrawing);
  $('#zp').addEventListener('click', () => setScale(scale * 1.25));
  $('#zm').addEventListener('click', () => setScale(scale / 1.25));
  $('#zf').addEventListener('click', fit);
  window.addEventListener('hashchange', route);

  let drag = null;
  $('#canvas').addEventListener('pointerdown', (e) => {
    const { scrollLeft, scrollTop } = $('#canvas');
    if (!e.target.closest('.hit')) drag = { x: e.clientX + scrollLeft, y: e.clientY + scrollTop };
  });
  window.addEventListener('pointermove', (e) => {
    if (drag) $('#canvas').scrollTo(drag.x - e.clientX, drag.y - e.clientY);
  });
  window.addEventListener('pointerup', () => {
    drag = null;
  });

  /* ---------- start ---------- */
  function start() {
    const rows = D.nodes.filter(isItem),
      reach = rows.filter((n) => ['full', 'code'].includes(n.chain));
    const commit = `${esc(D.commit.slice(0, 7))}, ${esc(D.commitDate.slice(0, 10))}`;
    const built = D.repo
      ? `<a target="_blank" rel="noopener" href="${esc(`${D.repo}/commit/${D.commit}`)}">${commit}</a>`
      : commit;
    document.title = `Door of roses: ${D.app}`;
    const home = D.home ? `<a href="${esc(D.home)}">All pages</a> · ` : '';
    $('#meta').innerHTML =
      `${home}${esc(D.app)} · ${D.nodes.length} items, ${D.links.length} links, ` +
      `${D.views.length} drawings · ${reach.length} of ${rows.length} requirements reach code · built from ` +
      `${built}${D.changed ? ', with changes not committed' : ''}`;
    if (D.notes.length) {
      $('#notes').innerHTML = section(
        'What the map could not place',
        `<ul>${D.notes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`,
      );
    }
    drawList();
    route();
  }
  start();
}
