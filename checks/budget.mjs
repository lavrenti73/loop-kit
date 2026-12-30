// The budget (docs/operations/budget.md): `readBudget` parses limits, costs and payments and adds them up, `formErrors`
// says which rows break the form (these fail `npm run check` and `npm run trace`), `notes` says what a person may want
// to look at. Tools are compared with docs/architecture/ecosystem.md where the project has that file. NF-OPS37.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { col, tables } from './trace/model.mjs';
import { plain } from './questions.mjs';

export const FILE = 'docs/operations/budget.md', TOOLS = 'docs/architecture/ecosystem.md';
export const LIMIT = { ID: 'id', 'Limit on': 'on', Amount: 'amount', 'What it covers': 'covers', Decided: 'decided' };
export const COST = {
  ID: 'id', Cost: 'name', 'What we get for it': 'gives', Tools: 'tools', Paid: 'paid', Planned: 'planned', 'At most': 'most',
  'What stops it': 'stop', Basis: 'basis', Read: 'read', State: 'state', Decided: 'decided',
};
export const PAYMENT = { Month: 'month', Cost: 'cost', Amount: 'amount', 'How we know': 'how', 'Where it was read': 'where' };
export const STATES = ['Proposed', 'Approved', 'Free', 'Ended'], PAID = ['Each month', 'Each year', 'One time'];
const LIMITS = ['Each month', 'One time'], BASIS = /^(List price|Estimate|Contract|Invoice)\b/, OLD = 180;

/** An amount as whole cents, so that sums are exact; null when the cell holds no amount. */
const cents = (cell) => (/^\d+(\.\d\d?)?$/.test(cell) ? Math.round(Number(cell) * 100) : null);
const sum = (list) => list.reduce((a, b) => a + b, 0);
const isDay = (x) => /^\d{4}-\d\d-\d\d$/.test(x) && !Number.isNaN(Date.parse(x));

/** The rows of the table with these columns, and the columns that it lacks. */
function rowsOf(all, columns) {
  const names = Object.keys(columns), score = (t) => names.filter((x) => col(t, x) >= 0).length;
  const t = all.reduce((best, x) => (score(x) > (best ? score(best) : 1) ? x : best), null);
  if (!t) return { rows: [], missing: names };
  const rows = t.rows.map(({ cells, line }) => ({ ...Object.fromEntries(names.map((x) => [columns[x], plain(cells[col(t, x)] ?? '')])), line, broken: cells.length !== t.headers.length }));
  return { rows, missing: names.filter((x) => col(t, x) < 0) };
}

/** The tools of the project: [{ id, name, active }]; null when the project has no such file. */
function toolsOf(root) {
  if (!existsSync(join(root, TOOLS))) return null;
  return tables(readFileSync(join(root, TOOLS), 'utf8')).filter((t) => ['ID', 'Tool', 'State'].every((x) => col(t, x) >= 0))
    .flatMap((t) => t.rows.map(({ cells }) => ({ id: plain(cells[col(t, 'ID')]), name: plain(cells[col(t, 'Tool')]), active: /^(In use|On trial)\b/.test(plain(cells[col(t, 'State')])) })));
}

/** Everything the page and the checks need. Amounts are whole cents. `owner` replaces the placeholder of `npm run init`. */
export function readBudget(root, owner = '') {
  const raw = existsSync(join(root, FILE)) ? readFileSync(join(root, FILE), 'utf8') : '';
  const text = owner ? raw.replaceAll('{{' + 'OWNER}}', owner) : raw, all = tables(text), tools = toolsOf(root);
  const limits = rowsOf(all, LIMIT), costs = rowsOf(all, COST), payments = rowsOf(all, PAYMENT);
  const paid = payments.rows.map((p) => ({ ...p, cents: cents(p.amount) }));
  /** What one cost took in one month: the bill, or else the ledger. */
  const spent = (id, month) => {
    const here = paid.filter((p) => p.cost === id && p.month === month), of = (how) => here.find((p) => p.how === how)?.cents ?? null;
    return { month, billed: of('Billed'), measured: of('Measured'), cents: of('Billed') ?? of('Measured') ?? 0 };
  };
  const rows = costs.rows.map((c) => {
    const months = [...new Set(paid.filter((p) => p.cost === c.id).map((p) => p.month))].sort().reverse().map((m) => spent(c.id, m));
    const planned = cents(c.planned), took = c.paid === 'One time' ? sum(months.map((m) => m.cents)) : months[0]?.cents ?? 0;
    const over = c.state !== 'Ended' && planned !== null && took > planned ? took : 0;
    const ids = c.tools.match(/\bTOOL-\d+\b/g) ?? [];
    return {
      ...c, plan: planned, cap: cents(c.most), ids, months, over, waits: c.state === 'Proposed' || over > 0,
      uses: ids.map((id) => tools?.find((t) => t.id === id)?.name ?? id),
    };
  });
  const live = rows.filter((c) => c.state !== 'Ended'), each = live.filter((c) => c.paid !== 'One time'), once = live.filter((c) => c.paid === 'One time');
  const share = (c, amount) => (c.paid === 'Each year' ? Math.round(amount / 12) : amount);
  /** The plan of some costs: the sum, how many have no amount, and the highest sum, or null when nothing bounds it. */
  const planOf = (list) => ({
    count: list.length,
    sum: sum(list.map((c) => share(c, c.plan ?? 0))),
    unknown: list.filter((c) => c.plan === null).length,
    most: list.every((c) => c.cap !== null) ? sum(list.map((c) => share(c, c.cap))) : null,
  });
  const number = (month) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5));
  /** What a repeated cost adds to one month. A yearly payment counts as a twelfth in its month and the 11 that follow. */
  const adds = (c, month) => {
    if (c.paid === 'Each month') return spent(c.id, month).cents;
    const inYear = c.months.filter((m) => number(month) - number(m.month) >= 0 && number(month) - number(m.month) < 12);
    return Math.round(sum(inYear.map((m) => m.cents)) / 12);
  };
  const months = [...new Set(paid.map((p) => p.month))].sort().reverse()
    .map((month) => ({ month, cents: sum(rows.filter((c) => c.paid !== 'One time').map((c) => adds(c, month))) }));
  const plans = { 'Each month': planOf(each), 'One time': planOf(once) };
  const bounds = limits.rows.map((l) => {
    const plan = plans[l.on] ?? planOf([]), amount = cents(l.amount);
    const took = l.on === 'One time' ? sum(once.flatMap((c) => c.months.map((m) => m.cents))) : months[0]?.cents ?? 0;
    const why = !plan.count ? '' : amount === null ? 'unset' : plan.sum > amount ? 'plan' : took > amount ? 'paid' : '';
    return { ...l, cents: amount, plan, took, why, waits: why !== '' };
  });
  const missing = [['limits', limits], ['costs', costs], ['payments', payments]].filter(([, t]) => t.missing.length).map(([name, t]) => `the table of the ${name} lacks the columns ${t.missing.join(', ')}`);
  return { currency: text.match(/^Currency: ([A-Z]{3})$/m)?.[1] ?? '', limits: bounds, costs: rows, payments: paid, plans, months, tools, missing };
}

/** Every point that waits for the owner: a limit or a cost. */
export const waiting = (q) => [...q.limits, ...q.costs].filter((x) => x.waits);

/** The rows that break the form: one sentence each, with file and line. An empty list is a pass. */
export function formErrors({ currency, limits, costs, payments, tools, missing }) {
  if (missing.length) return missing.map((x) => `${FILE}:1 ${x}`);
  const out = currency ? [] : [`${FILE}:1 has no line "Currency: " with a code of three letters, such as USD`], seen = new Map();
  const say = (x, text) => out.push(`${FILE}:${x.line} ${x.id ?? `${x.month} ${x.cost}`} ${text}`);
  const once = (x, key) => {
    if (seen.has(key)) say(x, `is given twice, first in line ${seen.get(key)}`);
    else seen.set(key, x.line);
  };
  const day = (x) => { if (!/\b\d{4}-\d\d-\d\d\b/.test(x.decided)) say(x, 'has an amount that somebody decided, but no day under "Decided"'); };
  const whole = (x) => { if (x.broken) say(x, 'has too many or too few cells'); return !x.broken; };
  for (const l of limits.filter(whole)) {
    once(l, l.id);
    if (!/^LIM-[1-9]\d*$/.test(l.id)) say(l, 'is not of the form LIM-<number>');
    if (!LIMITS.includes(l.on)) say(l, `limits "${l.on}", which is none of: ${LIMITS.join(', ')}`);
    else once(l, l.on);
    if (l.cents !== null) day(l);
    else if (l.amount !== 'Not set') say(l, `has the amount "${l.amount}", which is neither a number such as 25 or 25.50 nor "Not set"`);
  }
  for (const on of LIMITS) if (!limits.some((l) => l.on === on)) out.push(`${FILE}:1 has no limit on "${on}"`);
  for (const c of costs.filter(whole)) {
    once(c, c.id);
    if (!/^COST-[1-9]\d*$/.test(c.id)) say(c, 'is not of the form COST-<number>');
    for (const [name, key] of [['Cost', 'name'], ['What we get for it', 'gives'], ['What stops it', 'stop']]) if (!c[key]) say(c, `has nothing under "${name}"`);
    if (!PAID.includes(c.paid)) say(c, `is paid "${c.paid}", which is none of: ${PAID.join(', ')}`);
    if (!STATES.includes(c.state)) say(c, `has the state "${c.state}", which is none of: ${STATES.join(', ')}`);
    if (c.plan === null && c.planned !== 'Not known') say(c, `is planned with "${c.planned}", which is neither a number such as 25 or 25.50 nor "Not known"`);
    if (c.cap === null && !['No cap', 'Not known'].includes(c.most)) say(c, `has "${c.most}" under "At most", which is neither a number, "No cap" nor "Not known"`);
    if (c.cap !== null && c.plan !== null && c.cap < c.plan) say(c, 'is planned above its own "At most"');
    if (!BASIS.test(c.basis)) say(c, 'has a basis that does not start with List price, Estimate, Contract or Invoice');
    if (!isDay(c.read)) say(c, `was read on "${c.read}", which is no date of the form 2027-01-31`);
    if (c.state === 'Free' && c.plan !== 0) say(c, 'is free, but its planned amount is not 0');
    if (c.state === 'Approved') {
      day(c);
      if (c.planned === 'Not known') say(c, 'is approved, but its amount is not known');
    }
    if (!c.ids.length && c.tools !== 'none') say(c, 'names no tool; write "none" when the cost belongs to none');
    for (const id of tools ? c.ids.filter((x) => !tools.some((t) => t.id === x)) : []) say(c, `names ${id}, which is not in ${TOOLS}`);
  }
  for (const p of payments.filter(whole)) {
    once(p, `${p.month} ${p.cost} ${p.how}`);
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(p.month)) say(p, 'has a month that is not of the form 2027-01');
    if (!costs.some((c) => c.id === p.cost)) say(p, 'names a cost that has no row');
    if (p.cents === null) say(p, `has the amount "${p.amount}", which is no number such as 25 or 25.50`);
    if (!['Billed', 'Measured'].includes(p.how)) say(p, `is known as "${p.how}", which is neither Billed nor Measured`);
    if (!p.where) say(p, 'does not say where the amount was read');
  }
  const named = new Set(costs.filter((c) => c.state !== 'Ended').flatMap((c) => c.ids));
  for (const t of tools ?? []) if (t.active && !named.has(t.id)) out.push(`${FILE}:1 has no cost that names ${t.id} (${t.name}), which is in use; a free tool needs a row too`);
  return out;
}

/** What a person may want to look at. It fails nothing. */
export function notes(q, today = new Date().toISOString().slice(0, 10)) {
  const ids = (list) => list.map((x) => x.id).join(', '), live = q.costs.filter((c) => c.state !== 'Ended');
  const last = new Date(`${today.slice(0, 7)}-01T00:00:00Z`);
  last.setUTCMonth(last.getUTCMonth() - 1);
  const month = last.toISOString().slice(0, 7);
  const old = live.filter((c) => /^List price/.test(c.basis) && (Date.parse(today) - Date.parse(c.read)) / 86400000 > OLD);
  const unpaid = live.filter((c) => c.paid === 'Each month' && c.state === 'Approved' && c.plan > 0 && !c.months.some((m) => m.month === month));
  const open = live.filter((c) => c.plan !== 0 && c.most === 'No cap'), waits = waiting(q);
  return [
    waits.length && `${waits.length} wait for the owner's decision: ${ids(waits)}`,
    old.length && `list price read more than ${OLD} days ago: ${ids(old)}`,
    unpaid.length && `no amount paid in ${month}: ${ids(unpaid)}`,
    open.length && `nothing stops the spending: ${ids(open)}`,
  ].filter(Boolean);
}
