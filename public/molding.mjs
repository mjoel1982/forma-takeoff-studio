// Forma molding takeoff: door casing, window casing/stool/apron and cabinet crown,
// worked out from the door and window schedules and the cabinet elevations.
// Pure functions, no DOM. Lengths are in inches unless named otherwise.

import { parseDim } from './cabinets.mjs';

export const DEFAULTS = {
  casingWidth: 3.5,     // face width of the casing, inches
  waste: 10,            // percent added to every line
  windowStyle: 'stool', // 'stool' = casing on 3 sides + stool & apron, 'frame' = casing on 4 sides
  stoolHorn: 1.5,       // how far the stool runs past the casing at each end
  crownReturn: 12,      // crown return at each end of an upper run (cabinet depth)
  crownReturns: true,
};

export function settingsOf(s) {
  const out = { ...DEFAULTS, ...(s || {}) };
  for (const k of ['casingWidth', 'waste', 'stoolHorn', 'crownReturn']) { const v = Number(out[k]); out[k] = Number.isFinite(v) && v >= 0 ? v : DEFAULTS[k]; }
  out.windowStyle = out.windowStyle === 'frame' ? 'frame' : 'stool';
  out.crownReturns = out.crownReturns !== false;
  return out;
}

// How many faces of a door opening get casing.
export function doorSides(row) {
  const t = `${row.desc || ''} ${row.comments || ''}`;
  if (/(shwr|shower)/i.test(t)) return { sides: 0, why: 'shower door' };
  if (/(o\.?\s*h\.?\s*dr|overhead|garage)/i.test(t)) return { sides: 0, why: 'garage door' };
  if (/exterior/i.test(t) || row.category === 'Exterior doors') return { sides: 1, why: 'exterior: inside face' };
  if (/(\bc\.?\s*o\.?\b|cased?\s+opening)/i.test(t)) return { sides: 2, why: 'cased opening: both faces' };
  return { sides: 2, why: 'interior: both faces' };
}

// Casing for one face of a door: two legs (opening height + casing width) and a head
// (opening width + two casing widths).
export function doorCasingPerSide(w, h, cw) { return 2 * (h + cw) + (w + 2 * cw); }

export function doorCasing(rows, settings) {
  const s = settingsOf(settings);
  return rows.map(r => {
    const w = parseDim(r.width), h = parseDim(r.height), { sides, why } = doorSides(r);
    const per = w && h ? doorCasingPerSide(w, h, s.casingWidth) : 0;
    return { mark: r.mark, desc: r.desc, width: r.width, height: r.height, count: r.count, sides, why, perSide: per, inches: per * sides * r.count, ok: !!(w && h) };
  });
}

// Window rows from a window schedule table.
export function windowRows(table) {
  const f = table.fields;
  return table.rows.map(r => {
    const count = f.count ? parseInt(r[f.count], 10) : 1;
    return { mark: r[f.mark], type: r[f.desc] || '', width: r[f.width] || '', height: r[f.height] || '', count: Number.isFinite(count) && count > 0 ? count : 1 };
  });
}

// Interior trim of each window: either casing on all four sides ('frame'), or casing on
// the sides and head plus a stool and an apron ('stool').
export function windowTrim(rows, settings) {
  const s = settingsOf(settings), cw = s.casingWidth;
  return rows.map(r => {
    const w = parseDim(r.width), h = parseDim(r.height), ok = !!(w && h);
    let casing = 0, stool = 0, apron = 0;
    if (ok && s.windowStyle === 'frame') casing = 2 * (h + 2 * cw) + 2 * (w + 2 * cw);
    else if (ok) { casing = 2 * (h + cw) + (w + 2 * cw); stool = w + 2 * cw + 2 * s.stoolHorn; apron = w + 2 * cw; }
    return { ...r, ok, casing: casing * r.count, stool: stool * r.count, apron: apron * r.count };
  });
}

// Crown along the top of each upper cabinet run, plus a return at each end.
export function cabinetCrown(elevations, settings) {
  const s = settingsOf(settings);
  const out = [];
  for (const e of elevations) for (const r of e.rows) {
    if (r.row !== 'upper' || !(r.runInches > 0)) continue;
    const returns = s.crownReturns ? 2 * s.crownReturn : 0;
    out.push({ view: e.view, sheetName: e.sheetName || '', run: r.runInches, returns, inches: r.runInches + returns });
  }
  return out;
}

// Estimate lines, in linear feet with waste added.
export function moldingLines({ doors = [], windows = [], crown = [] }, settings) {
  const s = settingsOf(settings), f = 1 + s.waste / 100, ft = v => Math.round(v / 12 * f * 100) / 100;
  const sum = (a, k) => a.reduce((t, x) => t + (x[k] || 0), 0);
  const lines = [
    { key: 'door-casing', name: 'Door casing', category: 'Casing', inches: sum(doors, 'inches'), detail: `${doors.filter(d => d.sides).reduce((t, d) => t + d.count, 0)} openings` },
    { key: 'window-casing', name: s.windowStyle === 'frame' ? 'Window casing (4 sides)' : 'Window casing (sides & head)', category: 'Casing', inches: sum(windows, 'casing'), detail: `${windows.reduce((t, w) => t + w.count, 0)} windows` },
    { key: 'window-stool', name: 'Window stool', category: 'Casing', inches: sum(windows, 'stool'), detail: '' },
    { key: 'window-apron', name: 'Window apron', category: 'Casing', inches: sum(windows, 'apron'), detail: '' },
    { key: 'cabinet-crown', name: 'Cabinet crown', category: 'Crown molding', inches: sum(crown, 'inches'), detail: `${crown.length} upper run${crown.length === 1 ? '' : 's'}${s.crownReturns ? ' with end returns' : ''}` },
  ];
  return lines.filter(l => l.inches > 0).map(l => ({ ...l, netFeet: Math.round(l.inches / 12 * 100) / 100, feet: ft(l.inches), waste: s.waste }));
}

export function moldingCsv(project, { doors = [], windows = [], crown = [] }, settings) {
  const s = settingsOf(settings), cell = v => '"' + String(v ?? '').replace(/"/g, '""').replace(/^[=+@-]/, "'$&") + '"', ft = v => Math.round(v / 12 * 100) / 100;
  const rows = [[project], [`Casing width ${s.casingWidth} in; waste ${s.waste}% (not included below); windows: ${s.windowStyle === 'frame' ? 'casing on 4 sides' : 'casing on sides and head, plus stool and apron'}`],
    ['Item', 'Mark / run', 'Description', 'Size', 'Count', 'Faces', 'Casing LF', 'Stool LF', 'Apron LF', 'Crown LF', 'Note']];
  for (const d of doors) rows.push(['Door', d.mark, d.desc, `${d.width} x ${d.height}`, d.count, d.sides, ft(d.inches), '', '', '', d.why]);
  for (const w of windows) rows.push(['Window', w.mark, w.type, `${w.width} x ${w.height}`, w.count, 1, ft(w.casing), ft(w.stool), ft(w.apron), '', '']);
  for (const c of crown) rows.push(['Cabinet crown', c.view, c.sheetName, '', 1, '', '', '', '', ft(c.inches), c.returns ? `includes ${ft(c.returns)} LF of returns` : '']);
  return rows.map(r => r.map(cell).join(',')).join('\r\n');
}

// Casing from the door lines in the estimate (when the plans have no door schedule): one
// group per door size and kind. items: count lines with name like "Door 2/8 RH",
// "Door (2) 3/0 pair", "Bypass door 5/4 · (2) 2/8 panels", "Pocket door 3/0"; exterior
// doors (category) get casing on the inside face only. Doors are 6/8 tall unless doorHeight
// says otherwise.
export function doorItemWidth(item) {
  if (item.slide?.widthIn > 0) return item.slide.widthIn;
  const m = /(\(2\)\s*)?(\d)\/(\d{1,2})(\s*pair)?/.exec(item.name || '');
  if (!m) return 0;
  const w = +m[2] * 12 + +m[3];
  return m[1] || m[4] ? 2 * w : w;
}
export function doorItemKind(item) {
  const k = item.slide?.kind || (/^(bypass|pocket|barn|bifold)/i.exec(item.name || '')?.[1] || '').toLowerCase();
  return k || (/pair/i.test(item.name || '') ? 'double' : 'swing');
}
export function itemDoorCasing(items, settings) {
  const s = settingsOf(settings), h = Number(settings?.doorHeight) > 0 ? Number(settings.doorHeight) : 80, groups = new Map();
  for (const it of items) {
    const w = doorItemWidth(it); if (!w) continue;
    const kind = doorItemKind(it), ext = /exterior/i.test(it.category || ''), sides = ext ? 1 : 2;
    const ft = Math.floor(w / 12), inch = w - ft * 12, size = `${ft}/${inch}`;
    const label = kind === 'swing' ? `${size} door` : kind === 'double' ? `${size} pair` : `${size} ${kind}`;
    const key = `${label}${ext ? ' ext' : ''}`;
    if (!groups.has(key)) groups.set(key, { key, label, kind, widthIn: w, heightIn: h, sides, exterior: ext, perSide: doorCasingPerSide(w, h, s.casingWidth), items: [] });
    groups.get(key).items.push(it);
  }
  return [...groups.values()].map(g => ({ ...g, count: g.items.length, inches: g.perSide * g.sides * g.items.length }));
}
