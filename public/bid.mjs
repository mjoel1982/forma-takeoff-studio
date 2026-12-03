// Forma bid summary: the estimate grouped by trade (door store, cabinet shop, trim), with
// the checks to clear before a bid goes out. Pure functions, no DOM.

const TRADES = [
  { trade: 'Door store', categories: ['Interior doors', 'Exterior doors'] },
  { trade: 'Cabinet shop', categories: ['Base cabinets', 'Upper cabinets', 'Tall cabinets', 'Cabinet doors', 'Drawer fronts', 'Toe kick', 'Closet shelving'] },
  { trade: 'Trim & molding', categories: ['Casing', 'Baseboard', 'Crown molding'] },
];
const categoryOf = i => i.category || 'Other';
const tradeOf = i => {
  if (i.molding === 'cabinet-crown') return 'Cabinet shop';
  const c = categoryOf(i);
  return TRADES.find(t => t.categories.includes(c))?.trade || 'Other';
};
const net = i => Math.max(0, (Number(i.qty) || 0) - (Number(i.deduction) || 0));
const r2 = v => Math.round(v * 100) / 100;

export function buildBid(project) {
  const items = project.items || [], sheets = new Map((project.sheets || []).map(s => [s.id, s]));
  const trades = [...TRADES.map(t => t.trade), 'Other'].map(trade => ({ trade, categories: [], total: 0, unpriced: 0 }));
  for (const i of items) {
    const t = trades.find(x => x.trade === tradeOf(i));
    let c = t.categories.find(x => x.category === categoryOf(i));
    if (!c) t.categories.push(c = { category: categoryOf(i), lines: [], qty: {}, total: 0, unpriced: 0 });
    // Same name, unit and rate → one line (e.g. every "E · 2/8 8/0 R" door tag).
    const key = i.name + '|' + i.unit + '|' + (Number(i.rate) || 0);
    let line = c.lines.find(l => l.key === key);
    if (!line) c.lines.push(line = { key, name: i.name, unit: i.unit, rate: Number(i.rate) || 0, qty: 0, total: 0, pieces: 0, sheets: new Set() });
    line.qty += net(i); line.total += net(i) * line.rate; line.pieces++;
    const sh = sheets.get(i.sheetId); if (sh) line.sheets.add(sh.name.replace(/^.*·\s*/, 'p. '));
    c.qty[i.unit] = (c.qty[i.unit] || 0) + net(i);
    c.total += net(i) * line.rate; t.total += net(i) * line.rate;
    if (!(Number(i.rate) > 0)) { c.unpriced++; t.unpriced++; }
  }
  for (const t of trades) {
    const order = TRADES.find(x => x.trade === t.trade)?.categories || [];
    t.categories.sort((a, b) => (order.indexOf(a.category) + 1 || 99) - (order.indexOf(b.category) + 1 || 99));
    for (const c of t.categories) { c.total = r2(c.total); for (const u in c.qty) c.qty[u] = r2(c.qty[u]); for (const l of c.lines) { l.qty = r2(l.qty); l.total = r2(l.total); l.sheets = [...l.sheets]; delete l.key; } }
    t.total = r2(t.total);
  }
  const used = trades.filter(t => t.categories.length);
  return { project: project.name, trades: used, grand: r2(used.reduce((a, t) => a + t.total, 0)), waiting: waitingOnPlans(project), checks: bidChecks(project) };
}

// Suggestions marked on the plans but not accepted yet, by category. They are not in the
// totals; accepting them beside the plan adds them to the estimate and the bid.
function pendingRecords(project) {
  const inEst = new Set((project.items || []).map(i => i.id));
  return (project.learningExamples || []).filter(e => ['ai', 'schedule'].includes(e.source) && !['rejected', 'superseded'].includes(e.status) && !inEst.has(e.sourceItemId));
}
export function waitingOnPlans(project) {
  const sheets = new Map((project.sheets || []).map(s => [s.id, s])), out = new Map();
  for (const e of pendingRecords(project)) {
    const cat = e.corrected?.category || 'Other', unit = e.corrected?.unit || 'EA', q = Number(e.corrected?.quantity) || 0;
    let w = out.get(cat); if (!w) out.set(cat, w = { category: cat, count: 0, qty: {}, sheets: new Set() });
    w.count++; w.qty[unit] = r2((w.qty[unit] || 0) + q);
    const sh = sheets.get(e.sheetId); if (sh) w.sheets.add(sh.name.replace(/^.*·\s*/, 'p. '));
  }
  return [...out.values()].map(w => ({ ...w, sheets: [...w.sheets] }));
}

// Things to clear before sending the bid.
export function bidChecks(project) {
  const items = project.items || [], out = [];
  const unpriced = items.filter(i => !(Number(i.rate) > 0));
  if (unpriced.length) out.push({ level: 'warn', text: `${unpriced.length} line${unpriced.length === 1 ? ' has' : 's have'} no rate yet.` });
  const pending = pendingRecords(project);
  if (pending.length) {
    const kinds = {};
    for (const e of pending) { const k = e.reader === 'cabinets' ? 'cabinet runs' : e.reader === 'rooms' ? 'room baseboard' : e.source === 'schedule' ? 'door tags' : 'AI suggestions'; kinds[k] = (kinds[k] || 0) + 1; }
    out.push({ level: 'warn', text: `${pending.length} suggestion${pending.length === 1 ? ' is' : 's are'} on the plans but not in the bid: ${Object.entries(kinds).map(([k, v]) => `${v} ${k}`).join(', ')}. Accept them beside the plan to add them (see Waiting on the plans).` });
  }
  const traced = new Set(items.filter(i => ['length', 'area'].includes(i.type) && !i.fixedQty).map(i => i.sheetId));
  const unchecked = (project.sheets || []).filter(s => traced.has(s.id) && !/checked|calibrated/.test(s.scaleSource || ''));
  if (unchecked.length) out.push({ level: 'warn', text: `Traced lengths or areas on ${unchecked.length} sheet${unchecked.length === 1 ? '' : 's'} use a scale that has not been checked (${unchecked.map(s => s.name.replace(/^.*·\s*/, 'p. ')).join(', ')}). Run Check scale.` });
  const door = (project.scheduleReads || []).at(-1);
  if (door?.mismatches?.length) out.push({ level: 'warn', text: `Door schedule and plans disagree on ${door.mismatches.map(m => `${m.mark} (schedule ${m.schedule}, plans ${m.found})`).join(', ')}.` });
  const cab = (project.cabinetReads || []).at(-1);
  if (cab?.mismatches?.length) out.push({ level: 'warn', text: `Cabinet runs that don't add up to their printed overall: ${cab.mismatches.map(m => m.view).join(', ')}.` });
  const ms = project.moldingSettings;
  if (ms && items.some(i => i.molding)) out.push({ level: 'info', text: `Molding lines include ${ms.waste}% waste (casing ${ms.casingWidth}″, windows: ${ms.windowStyle === 'frame' ? 'casing on 4 sides' : 'stool & apron'}).` });
  if (!out.some(c => c.level === 'warn')) out.push({ level: 'good', text: 'No open checks.' });
  return out;
}

const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = x => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(x || 0);
const num = x => (Math.round(x * 100) / 100).toLocaleString('en-US');

// A printable page (standalone HTML) for the bid.
export function bidHtml(bid, { date = new Date(), company = '' } = {}) {
  const day = date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  const qty = c => Object.entries(c.qty).map(([u, v]) => `${num(v)} ${esc(u)}`).join(' + ');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Bid summary · ${esc(bid.project)}</title><style>
:root{--ink:#1c2321;--muted:#5f6b66;--line:#d9dfdc;--soft:#f3f6f4;--green:#28785a;--warn:#8a5a00;--warnbg:#fff6dc}
*{box-sizing:border-box}body{margin:0;background:#fff;color:var(--ink);font:14px/1.45 system-ui,-apple-system,Segoe UI,sans-serif}
.page{max-width:900px;margin:0 auto;padding:32px 24px}header{display:flex;justify-content:space-between;gap:16px;align-items:flex-end;border-bottom:3px solid var(--green);padding-bottom:12px;margin-bottom:20px}
h1{margin:0;font-size:26px}h2{font-size:18px;margin:26px 0 8px;display:flex;justify-content:space-between;border-bottom:1px solid var(--line);padding-bottom:4px}small,.muted{color:var(--muted)}
table{width:100%;border-collapse:collapse;margin:6px 0 10px}th,td{text-align:left;padding:5px 8px;border-bottom:1px solid var(--line);vertical-align:top}th{font-size:12px;color:var(--muted);font-weight:600}td.n,th.n{text-align:right;white-space:nowrap}
tr.cat td{background:var(--soft);font-weight:600}.totals{margin-top:24px;border-top:3px solid var(--ink)}.totals td{font-size:16px}.grand td{font-size:20px;font-weight:700}
.checks{list-style:none;padding:0;margin:8px 0}.checks li{padding:6px 10px;border-radius:6px;margin:4px 0}.checks .warn{background:var(--warnbg);color:var(--warn)}.checks .info{background:var(--soft)}.checks .good{background:#e6f4ec;color:var(--green)}
.tools{display:flex;gap:8px;justify-content:flex-end;margin-bottom:8px}.tools button{font:inherit;padding:6px 14px;border-radius:6px;border:1px solid var(--line);background:#fff;cursor:pointer}.tools button.primary{background:var(--green);color:#fff;border-color:var(--green)}
@media print{.tools{display:none}.page{padding:0}h2{break-after:avoid}tr{break-inside:avoid}}
@media (max-width:600px){header{flex-direction:column;align-items:flex-start}th:nth-child(2),td:nth-child(2){display:none}}
</style></head><body><div class="page"><div class="tools"><button onclick="window.print()" class="primary">Print or save as PDF</button></div>
<header><div><small>${company ? esc(company) + ' · ' : ''}BID SUMMARY</small><h1>${esc(bid.project)}</h1></div><div class="muted">${esc(day)}</div></header>
<h2><span>Before sending</span></h2><ul class="checks">${bid.checks.map(c => `<li class="${c.level}">${esc(c.text)}</li>`).join('')}</ul>
${bid.waiting?.length ? `<h2><span>Waiting on the plans</span><span class="muted">not in the totals</span></h2><p class="muted">Marked on the plans but not accepted yet. Open the sheet, click Review beside plan, then Accept all.</p><table><thead><tr><th>Category</th><th>Sheets</th><th class="n">Items</th><th class="n">Quantity</th></tr></thead><tbody>${bid.waiting.map(w => `<tr><td>${esc(w.category)}</td><td><small>${esc(w.sheets.join(', '))}</small></td><td class="n">${w.count}</td><td class="n">${Object.entries(w.qty).map(([u, v]) => `${num(v)} ${esc(u)}`).join(' + ')}</td></tr>`).join('')}</tbody></table>` : ''}
${bid.trades.map(t => `<h2><span>${esc(t.trade)}</span><span>${money(t.total)}</span></h2><table><thead><tr><th>Item</th><th>Sheets</th><th class="n">Quantity</th><th class="n">Rate</th><th class="n">Total</th></tr></thead><tbody>${t.categories.map(c => `<tr class="cat"><td>${esc(c.category)}</td><td></td><td class="n">${qty(c)}</td><td></td><td class="n">${money(c.total)}</td></tr>${c.lines.map(l => `<tr><td>${esc(l.name)}${l.pieces > 1 ? ` <small>× ${l.pieces}</small>` : ''}</td><td><small>${esc(l.sheets.join(', '))}</small></td><td class="n">${num(l.qty)} ${esc(l.unit)}</td><td class="n">${l.rate ? money(l.rate) : '<small>no rate</small>'}</td><td class="n">${money(l.total)}</td></tr>`).join('')}`).join('')}</tbody></table>`).join('')}
<table class="totals"><tbody>${bid.trades.map(t => `<tr><td>${esc(t.trade)}</td><td class="n">${money(t.total)}</td></tr>`).join('')}<tr class="grand"><td>Total</td><td class="n">${money(bid.grand)}</td></tr></tbody></table>
<p class="muted">Quantities are from the plans (schedules, dimensions and wall lines) and reviewed in Forma Takeoff Studio. Excludes tax and markup. Verify field dimensions before ordering.</p></div></body></html>`;
}
