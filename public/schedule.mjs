// Forma schedule reader: reads a door schedule table and door tags from the text
// layer of CAD-exported PDFs (Revit, ArchiCAD, Chief Architect...). Pure functions,
// no DOM, so they can be unit-tested in Node.
//
// A text item is [s, x, y, w, h] in sheet image pixels: x = left edge, y = baseline,
// w = width, h = font height. (Compact so it can be stored with each sheet.)

const S = 0, X = 1, Y = 2, W = 3, H = 4;
const cx = t => t[X] + t[W] / 2;

// Convert pdf.js getTextContent() items to compact image-pixel items.
export function compactText(items, viewport) {
  const out = [];
  for (const it of items) {
    const s = (it.str || '').trim();
    if (!s) continue;
    const [x, y] = viewport.convertToViewportPoint(it.transform[4], it.transform[5]);
    const h = Math.hypot(it.transform[2], it.transform[3]) * viewport.scale;
    const w = (it.width || 0) * viewport.scale;
    out.push([s.slice(0, 200), r1(x), r1(y), r1(w), r1(h)]);
  }
  return out;
}
const r1 = v => Math.round(v * 10) / 10;

// Group items into text lines (same baseline within tolerance), top to bottom.
function lines(items, tol) {
  const sorted = [...items].sort((a, b) => a[Y] - b[Y]);
  const out = [];
  for (const t of sorted) {
    const last = out.at(-1);
    if (last && Math.abs(last.y - t[Y]) <= tol) { last.items.push(t); }
    else out.push({ y: t[Y], items: [t] });
  }
  for (const l of out) l.items.sort((a, b) => a[X] - b[X]);
  return out;
}

const FIELDS = [
  ['mark', /^(mark|tag|no\.?|number|door\s*(no|#|mark)\.?)$/i],
  ['desc', /(desc|type|item|size|style)/i],
  ['width', /^width$/i],
  ['height', /^height$/i],
  ['hand', /(hand|swing)/i],
  ['count', /^(count|qty\.?|quantity)$/i],
  ['comments', /(comment|remark|note|location|room|use)/i],
];

// Find and parse every table titled "... Door Schedule" on a sheet.
export function parseDoorSchedules(items) {
  return parseSchedules(items, /door\s+schedule/i);
}

// Any schedule table (door, window...) whose title matches titleRe.
export function parseSchedules(items, titleRe) {
  const titles = items.filter(t => titleRe.test(t[S]) && t[S].length < 40 && !/schedules$/i.test(t[S]));
  return titles.map(title => parseTableBelow(items, title)).filter(Boolean);
}

function parseTableBelow(items, title) {
  const h = title[H] || 10;
  const below = items.filter(t => t !== title && t[Y] > title[Y] && t[Y] < title[Y] + h * 200);
  const ls = lines(below, h * 0.45);
  // Header: first line (within a few lines of the title) that has a Mark-like heading.
  const hi = ls.slice(0, 4).findIndex(l => l.items.some(t => FIELDS[0][1].test(t[S])));
  if (hi < 0) return null;
  const header = ls[hi].items;
  const left = header[0][X] - h * 3, right = header.at(-1)[X] + header.at(-1)[W] + h * 3;
  const cols = header.filter(t => t[X] >= left && t[X] <= right).map(t => ({ name: t[S], c: cx(t), field: FIELDS.find(([, re]) => re.test(t[S]))?.[0] || null }));
  const markCol = cols.find(c => c.field === 'mark');
  if (!markCol) return null;
  const rows = [];
  let total = null, lastY = ls[hi].y, step = null;
  for (const l of ls.slice(hi + 1)) {
    const cells = l.items.filter(t => t[X] >= left && t[X] <= right);
    if (!cells.length) continue;
    const gap = l.y - lastY;
    if (step && gap > step * 3.5) break; // table ended
    const text = cells.map(t => t[S]).join(' ');
    if (/grand\s+total|^total\b/i.test(text)) { const m = text.match(/(\d+)\s*$/); total = m ? +m[1] : null; break; }
    const row = {};
    for (const t of cells) {
      const col = cols.reduce((a, b) => (Math.abs(b.c - cx(t)) < Math.abs(a.c - cx(t)) ? b : a));
      row[col.name] = row[col.name] ? row[col.name] + ' ' + t[S] : t[S];
    }
    if (!row[markCol.name]) continue;
    rows.push(row);
    step = step ? Math.min(step, gap) : gap;
    lastY = l.y;
  }
  return { title: title[S], columns: cols.map(c => c.name), fields: Object.fromEntries(cols.filter(c => c.field).map(c => [c.field, c.name])), rows, total };
}

export function doorCategory(desc = '', comments = '') {
  const t = desc + ' ' + comments;
  if (/(exterior|garage|o\.?h\.?\s*dr|overhead|entry)/i.test(t)) return 'Exterior doors';
  if (/(shwr|shower|\bc\.?o\.?\b|cased?\s+opening)/i.test(t)) return 'Other';
  return 'Interior doors';
}

// One entry per schedule row, with the fields Forma uses.
export function doorRows(table) {
  const f = table.fields;
  return table.rows.map(r => {
    const desc = r[f.desc] || '', comments = r[f.comments] || '';
    const count = f.count ? parseInt(r[f.count], 10) : 1;
    return { mark: r[f.mark], desc, width: r[f.width] || '', height: r[f.height] || '', hand: r[f.hand] || '', comments, count: Number.isFinite(count) && count > 0 ? count : 1, category: doorCategory(desc, comments) };
  });
}

// Door tags on a plan sheet: text items exactly equal to a schedule mark. Tags share a
// text size, so items whose height differs from the most common tag height are dropped
// (grid bubbles, notes and the schedule table itself use other sizes).
export function findTags(items, marks, tagHeight) {
  const set = new Set(marks);
  const hits = items.filter(t => set.has(t[S]));
  if (!hits.length) return { tags: [], height: tagHeight ?? null };
  let h = tagHeight;
  if (!h) {
    const freq = new Map();
    for (const t of hits) { const k = Math.round(t[H] * 2) / 2; freq.set(k, (freq.get(k) || 0) + 1); }
    h = [...freq].sort((a, b) => b[1] - a[1])[0][0];
  }
  const tags = hits.filter(t => Math.abs(t[H] - h) <= h * 0.15).map(t => ({ mark: t[S], x: cx(t), y: t[Y] - t[H] * 0.35 }));
  return { tags, height: h };
}

// Choose the sheets that look like the door plans: enough tags of the shared tag size.
export function suggestSheets(perSheet, scheduleTotal) {
  const min = Math.max(6, Math.round(scheduleTotal * 0.1));
  return perSheet.filter(p => !p.hasSchedule && p.tags.length >= min).map(p => p.sheetId);
}

// Compare schedule counts with tags found on the chosen sheets.
export function reconcile(rows, tags) {
  const found = {};
  for (const t of tags) found[t.mark] = (found[t.mark] || 0) + 1;
  return rows.map(r => ({ ...r, found: found[r.mark] || 0, ok: (found[r.mark] || 0) === r.count }));
}

export function doorListCsv(project, reconciled) {
  const cell = v => '"' + String(v ?? '').replace(/"/g, '""').replace(/^[=+@-]/, "'$&") + '"';
  const head = ['Mark', 'Description', 'Width', 'Height', 'Hand', 'Comments', 'Category', 'Schedule count', 'Tags found on plans', 'Check'];
  const body = reconciled.map(r => [r.mark, r.desc, r.width, r.height, r.hand, r.comments, r.category, r.count, r.found, r.ok ? 'OK' : 'CHECK']);
  return [[project], head, ...body].map(r => r.map(cell).join(',')).join('\r\n');
}
