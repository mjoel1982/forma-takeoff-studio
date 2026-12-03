// Forma cabinet reader: reads cabinet runs from the dimension strings on interior
// elevations in CAD-exported PDFs. Pure functions, no DOM, so they can be unit-tested.
//
// Text items are [s, x, y, w, h] in sheet image pixels (see schedule.mjs).
// On a cabinet elevation, the box widths are written as one chain of dimensions on a
// shared baseline (e.g. 1'-0" 2'-6" 3'-0" ...), usually with an overall dimension just
// below or above it. The chain spacing must match the drawing scale, which is how a
// real chain is told apart from unrelated dimensions that happen to line up.

const S = 0, X = 1, Y = 2, W = 3, H = 4;
const cx = t => t[X] + t[W] / 2;

// Feet-inch text to inches: 9' - 0", 5' - 8 1/2", 10 1/4", 0", 1/2". Otherwise null.
export function parseDim(s) {
  const m = String(s).trim().match(/^(?:(\d+)'\s*-?\s*)?(?:(\d+)(?:\s+(\d+)\/(\d+))?|(\d+)\/(\d+))\s*"$/);
  if (!m) return null;
  const ft = +(m[1] || 0);
  const inch = m[2] !== undefined ? +m[2] + (m[3] ? m[3] / m[4] : 0) : m[5] / m[6];
  const v = ft * 12 + inch;
  return Number.isFinite(v) ? v : null;
}

export function fmtIn(v) {
  const r = Math.round(v * 8) / 8, ft = Math.floor(r / 12), rest = r - ft * 12, whole = Math.floor(rest), frac = rest - whole;
  const f = frac ? ' ' + ({ 0.125: '1/8', 0.25: '1/4', 0.375: '3/8', 0.5: '1/2', 0.625: '5/8', 0.75: '3/4', 0.875: '7/8' }[frac]) : '';
  return `${ft}' - ${whole}${f}"`;
}

// Scale label such as 1/2" = 1'-0" or 3/4" = 1'-0": paper inches per real foot.
export function parseScale(s) {
  const m = String(s).trim().match(/^(\d+(?:\s+\d+\/\d+)?|\d+\/\d+)\s*"\s*=\s*1'\s*-?\s*0"$/);
  if (!m) return null;
  const v = parseDim(m[1] + '"');
  return v > 0 ? v : null;
}

const FILLER = /^(.+")\s*fill(?:er)?$/i;
const APPLIANCE = /^(dw|d\.w\.|dishwasher|ref\.?|refrig\.?|refrigerator|fridge|freez\.?|freezer|u\.c\.|range|microwave|wine|ice|beverage)$/i;

// View titles: any text sitting directly above a scale label (the way CAD title marks
// are drawn). Returns {name, x, y, h, scale}.
export function findViews(items) {
  const scales = items.filter(t => parseScale(t[S]));
  const views = [];
  for (const sc of scales) {
    const title = items.filter(t => t !== sc && !parseScale(t[S]) && t[Y] < sc[Y] && sc[Y] - t[Y] <= sc[H] * 2.5 && Math.abs(t[X] - sc[X]) <= sc[H] * 2 && /[a-z]/i.test(t[S]))
      .sort((a, b) => b[Y] - a[Y])[0];
    if (title) views.push({ name: title[S], x: title[X], y: title[Y], h: title[H], scale: parseScale(sc[S]) });
  }
  return views;
}

// A cabinet elevation: titled "... Elevation ..." and drawn at 3/8" = 1'-0" or larger
// (building elevations are usually 1/4" or smaller and are skipped).
export const isCabinetElevation = v => /elevation/i.test(v.name) && v.scale >= 0.375;

// Dimension chains on one sheet. pxPerPaperInch is the sheet's pixels per paper inch.
export function findChains(items, pxPerPaperInch, scales) {
  const dims = items.map(t => ({ t, v: parseDim(t[S]) })).filter(d => d.v !== null);
  const groups = [];
  for (const d of [...dims].sort((a, b) => a.t[Y] - b.t[Y] || a.t[X] - b.t[X])) {
    const g = groups.find(g => Math.abs(g.y - d.t[Y]) <= 1.5 && Math.abs(g.h - d.t[H]) <= 0.6);
    if (g) g.items.push(d); else groups.push({ y: d.t[Y], h: d.t[H], items: [d] });
  }
  const chains = [];
  for (const g of groups) {
    const line = g.items.sort((a, b) => a.t[X] - b.t[X]);
    if (line.length < 2) continue;
    let best = [];
    for (const sc of scales) {
      const k = pxPerPaperInch * sc / 12; // pixels per real inch in this view
      let cur = [line[0]];
      const runs = [];
      for (let i = 1; i < line.length; i++) {
        const a = cur.at(-1), b = line[i];
        // Neighbouring boxes must meet: the gap left over after both half-widths is at
        // most a few inches (a filler strip), never a whole cabinet.
        const gap = (cx(b.t) - cx(a.t)) / k - (a.v + b.v) / 2;
        if (Math.abs(gap) <= 3.5) cur.push(b);
        else { runs.push(cur); cur = [b]; }
      }
      runs.push(cur);
      const found = runs.filter(r => r.length >= 2).map(r => ({ k, scale: sc, items: r }));
      if (found.reduce((a, r) => a + r.items.length, 0) > best.reduce((a, r) => a + r.items.length, 0)) best = found;
    }
    for (const r of best) {
      const boxes = r.items.map(d => ({ inches: d.v, text: d.t[S], x0: cx(d.t) - r.k * d.v / 2, x1: cx(d.t) + r.k * d.v / 2, cx: cx(d.t) }));
      chains.push({ y: g.y, h: g.h, k: r.k, scale: r.scale, boxes, x0: boxes[0].x0, x1: boxes.at(-1).x1, used: new Set(r.items.map(d => d.t)) });
    }
  }
  return chains;
}

// Read every cabinet elevation on a sheet.
export function readCabinetSheet(items, pxPerPaperInch) {
  if (!items?.length || !(pxPerPaperInch > 0)) return [];
  const views = findViews(items);
  const scales = [...new Set(views.map(v => v.scale))];
  if (!scales.length) return [];
  const chains = findChains(items, pxPerPaperInch, scales);
  const used = new Set(chains.flatMap(c => [...c.used]));
  const dims = items.filter(t => parseDim(t[S]) !== null && !used.has(t));
  const fillers = items.filter(t => FILLER.test(t[S])).map(t => ({ t, v: parseDim(t[S].match(FILLER)[1]) })).filter(f => f.v);
  const appliances = items.filter(t => APPLIANCE.test(t[S]));
  // Each chain belongs to the view title below it and to its lower left (closest wins).
  const byView = new Map();
  for (const c of chains) {
    let best = null, score = Infinity;
    for (const v of views) {
      if (v.y <= c.y || v.x > c.x1 + v.h * 4 || v.scale !== c.scale) continue;
      const sc = (v.y - c.y) + Math.abs(v.x - c.x0);
      if (sc < score) { score = sc; best = v; }
    }
    if (!best || !isCabinetElevation(best)) continue;
    if (!byView.has(best)) byView.set(best, []);
    byView.get(best).push(c);
  }
  const out = [];
  for (const [v, cs] of byView) {
    cs.sort((a, b) => a.y - b.y || a.x0 - b.x0);
    const baseY = Math.max(...cs.map(c => c.y)) - cs[0].h * 3;
    const rows = cs.map(c => {
      const near = t => t[X] + t[W] >= c.x0 - c.h * 3 && t[X] <= c.x1 + c.h * 3;
      const fill = fillers.filter(f => Math.abs(f.t[Y] - c.y) <= c.h * 4 && near(f.t));
      const fillIn = fill.reduce((a, f) => a + f.v, 0);
      const boxIn = c.boxes.reduce((a, b) => a + b.inches, 0);
      const overallItem = dims.filter(t => Math.abs(t[Y] - c.y) <= c.h * 5 && cx(t) >= c.x0 && cx(t) <= c.x1)
        .map(t => ({ t, v: parseDim(t[S]) })).filter(o => o.v > boxIn * 0.6)
        .sort((a, b) => Math.abs(a.t[Y] - c.y) - Math.abs(b.t[Y] - c.y))[0];
      const overall = overallItem?.v ?? null;
      const runIn = boxIn + fillIn;
      const ok = overall === null ? null : Math.abs(overall - runIn) <= 0.26 || Math.abs(overall - boxIn) <= 0.26;
      // Appliance labels drawn above a box of the bottom row (within ~7 ft of the dimension line).
      const isBottom = c.y >= baseY;
      const boxes = c.boxes.map(b => {
        const lab = isBottom ? appliances.find(a => { const ax = cx(a); return ax >= b.x0 && ax <= b.x1 && a[Y] < c.y && c.y - a[Y] <= c.k * 84; }) : null;
        return { inches: b.inches, text: b.text, x0: b.x0, x1: b.x1, appliance: lab ? lab[S] : null };
      }).filter(b => b.inches > 0);
      const cabIn = boxes.filter(b => !b.appliance).reduce((a, b) => a + b.inches, 0) + fillIn;
      return {
        row: isBottom ? 'base' : 'upper', y: c.y, x0: c.x0, x1: c.x1, k: c.k, boxes,
        fillers: fill.map(f => f.v), runInches: runIn, cabinetInches: cabIn, overall, ok,
      };
    });
    // A chain of only two numbers with no overall dimension is usually two unrelated
    // dimensions that happen to line up (e.g. a ceiling height on each side).
    const kept = rows.filter(r => r.boxes.length > 2 || r.ok === true);
    if (!kept.length) continue;
    const room = v.name.replace(/\s*-\s*elevation.*$/i, '').trim() || v.name;
    out.push({ view: v.name, room, x: v.x, y: v.y, scale: v.scale, rows: kept });
  }
  return out.sort((a, b) => a.y - b.y || a.x - b.x);
}

export function cabinetTotals(elevations) {
  const t = { base: 0, upper: 0, baseBoxes: 0, upperBoxes: 0, appliances: 0, checks: 0 };
  for (const e of elevations) for (const r of e.rows) {
    t[r.row] += r.cabinetInches;
    t[r.row + 'Boxes'] += r.boxes.filter(b => !b.appliance).length;
    t.appliances += r.boxes.filter(b => b.appliance).length;
    if (r.ok === false) t.checks++;
  }
  return t;
}

export function cabinetListCsv(project, elevations) {
  const cell = v => '"' + String(v ?? '').replace(/"/g, '""').replace(/^[=+@-]/, "'$&") + '"';
  const head = ['Sheet', 'Elevation', 'Row', 'Position', 'Width (in)', 'Width', 'Appliance space', 'Doors', 'Drawers', 'Run length', 'Overall on plan', 'Check'];
  const body = [];
  for (const e of elevations) for (const r of e.rows) {
    r.boxes.forEach((b, i) => body.push([e.sheetName || '', e.view, r.row === 'base' ? 'Base' : 'Upper', i + 1, Math.round(b.inches * 100) / 100, fmtIn(b.inches), b.appliance || '', b.doors ?? '', b.drawers ?? '', fmtIn(r.runInches), r.overall === null ? '' : fmtIn(r.overall), r.ok === null ? 'no overall' : r.ok ? 'OK' : 'CHECK']));
    r.fillers.forEach(f => body.push([e.sheetName || '', e.view, r.row === 'base' ? 'Base' : 'Upper', 'filler', f, fmtIn(f), '', '', '', fmtIn(r.runInches), r.overall === null ? '' : fmtIn(r.overall), '']));
  }
  return [[project], head, ...body].map(r => r.map(cell).join(',')).join('\r\n');
}

// ---------------------------------------------------------------------------
// Doors and drawers. These are not in the text layer, so they are read from the
// PDF's line work once, when the PDF is read, and kept as a small list of shapes:
//   pulls:    small closed shapes [cx, cy, w, h] (door pulls are tall, drawer pulls wide)
//   chevrons: door swing marks, a "<" or ">" of two lines meeting at the latch side,
//             stored as [apexX, apexY, hingeX, top, bottom]
// All in sheet image pixels.

// Stroked line segments from a pdf.js operator list:
// [x1, y1, x2, y2, width in px, light (1 = grey/coloured light line), curve (1 = chord of a curve), colour 'r,g,b'].
export function segmentsFromOps(fnArray, argsArray, OPS, viewport) {
  let ctm = [1, 0, 0, 1, 0, 0], cur = null, start = null, pending = [], lw = 1, light = 0, color = '';
  const stack = [], segs = [];
  const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
  const pt = (x, y) => viewport.convertToViewportPoint(ctm[0] * x + ctm[2] * y + ctm[4], ctm[1] * x + ctm[3] * y + ctm[5]);
  for (let i = 0; i < fnArray.length; i++) {
    const f = fnArray[i], a = argsArray[i];
    if (f === OPS.save) stack.push([ctm, lw, light, color]);
    else if (f === OPS.restore) [ctm, lw, light, color] = stack.pop() || [ctm, lw, light, color];
    else if (f === OPS.setLineWidth) lw = a[0];
    else if (f === OPS.setStrokeRGBColor || f === OPS.setStrokeGray) { const v = typeof a[0] === 'string' ? [1, 3, 5].map(i => parseInt(a[0].slice(i, i + 2), 16)) : Array.from(a).map(x => (x <= 1 && f === OPS.setStrokeGray ? x * 255 : x)); light = v.length && v.every(x => x > 100) ? 1 : 0; color = v.length === 1 ? [v[0], v[0], v[0]].join(',') : v.slice(0, 3).map(Math.round).join(','); }
    else if (f === OPS.transform) ctm = mul(ctm, a);
    else if (f === OPS.constructPath) {
      const [ops, c] = a; let k = 0;
      for (const op of ops) {
        if (op === OPS.moveTo) { cur = start = pt(c[k], c[k + 1]); k += 2; }
        else if (op === OPS.lineTo) { const q = pt(c[k], c[k + 1]); k += 2; if (cur) pending.push([cur[0], cur[1], q[0], q[1], 0]); cur = q; }
        else if (op === OPS.rectangle) {
          const x = c[k], y = c[k + 1], w = c[k + 2], h = c[k + 3]; k += 4;
          const p = [pt(x, y), pt(x + w, y), pt(x + w, y + h), pt(x, y + h)];
          for (let j = 0; j < 4; j++) pending.push([p[j][0], p[j][1], p[(j + 1) % 4][0], p[(j + 1) % 4][1], 0]);
          cur = start = p[0];
        }
        else if (op === OPS.curveTo || op === OPS.curveTo2 || op === OPS.curveTo3) {
          k += op === OPS.curveTo ? 6 : 4; const q = pt(c[k - 2], c[k - 1]);
          if (cur) pending.push([cur[0], cur[1], q[0], q[1], 1]); cur = q; // a curve kept as its chord
        }
        else if (op === OPS.closePath) { if (cur && start) pending.push([cur[0], cur[1], start[0], start[1], 0]); cur = start; }
      }
    }
    else if (f === OPS.stroke || f === OPS.closeStroke || f === OPS.fillStroke || f === OPS.eoFillStroke || f === OPS.closeFillStroke || f === OPS.closeEOFillStroke) {
      const w = lw * Math.hypot(ctm[0], ctm[1]) * (viewport.scale || 1);
      for (const p of pending) segs.push([p[0], p[1], p[2], p[3], w, light, p[4], color]);
      pending = [];
    }
    else if (f === OPS.endPath || f === OPS.fill || f === OPS.eoFill) pending = [];
  }
  return segs;
}

const r1 = v => Math.round(v * 10) / 10;

export function shapeFeatures(segs) {
  // Pulls: small connected shapes made of a few segments.
  const id = new Map(), par = [];
  const find = i => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
  const node = (x, y) => { const key = Math.round(x * 2) + ',' + Math.round(y * 2); let v = id.get(key); if (v === undefined) { v = par.length; id.set(key, v); par.push(v); } return v; };
  const ends = segs.map(s => { const a = node(s[0], s[1]), b = node(s[2], s[3]); par[find(a)] = find(b); return a; });
  const comps = new Map();
  segs.forEach((s, i) => { const c = find(ends[i]); let b = comps.get(c); if (!b) comps.set(c, b = { n: 0, x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }); b.n++; b.x0 = Math.min(b.x0, s[0], s[2]); b.x1 = Math.max(b.x1, s[0], s[2]); b.y0 = Math.min(b.y0, s[1], s[3]); b.y1 = Math.max(b.y1, s[1], s[3]); });
  const pulls = [];
  for (const b of comps.values()) {
    const w = b.x1 - b.x0, h = b.y1 - b.y0, long = Math.max(w, h), short = Math.min(w, h);
    if (b.n >= 3 && b.n <= 80 && long >= 5 && long <= 90 && short >= 0.4 && short <= long / 3.5) pulls.push([r1((b.x0 + b.x1) / 2), r1((b.y0 + b.y1) / 2), r1(w), r1(h)]);
  }
  // Chevrons: join dashed diagonal pieces into lines (a dash continues the one before it:
  // same direction, starting just past its end), then pair lines meeting at an apex.
  const diag = [];
  for (const s of segs) {
    const dx = s[2] - s[0], dy = s[3] - s[1], len = Math.hypot(dx, dy);
    if (len < 1 || Math.abs(dx) < len * 0.15 || Math.abs(dy) < len * 0.15) continue;
    diag.push({ s, len, ux: dx / len, uy: dy / len });
  }
  const dpar = diag.map((_, i) => i), dfind = i => { while (dpar[i] !== i) { dpar[i] = dpar[dpar[i]]; i = dpar[i]; } return i; };
  const grid = new Map(), cell = (x, y) => Math.floor(x / 6) + ',' + Math.floor(y / 6);
  diag.forEach((d, i) => { for (const e of [0, 2]) { const key = cell(d.s[e], d.s[e + 1]); if (!grid.has(key)) grid.set(key, []); grid.get(key).push(i); } });
  diag.forEach((d, i) => {
    for (const e of [0, 2]) {
      const ex = d.s[e], ey = d.s[e + 1], cx0 = Math.floor(ex / 6), cy0 = Math.floor(ey / 6);
      for (let gx = cx0 - 1; gx <= cx0 + 1; gx++) for (let gy = cy0 - 1; gy <= cy0 + 1; gy++) for (const j of grid.get(gx + ',' + gy) || []) {
        if (j <= i) continue;
        const o = diag[j];
        if (Math.abs(d.ux * o.uy - d.uy * o.ux) > 0.1) continue; // not parallel
        for (const f of [0, 2]) {
          const fx = o.s[f], fy = o.s[f + 1];
          if (Math.hypot(fx - ex, fy - ey) > 6) continue;
          if (Math.abs(-d.uy * (fx - d.s[0]) + d.ux * (fy - d.s[1])) > 1) continue; // off the line
          dpar[dfind(i)] = dfind(j);
        }
      }
    }
  });
  const sets = new Map();
  diag.forEach((d, i) => { const r = dfind(i); if (!sets.has(r)) sets.set(r, []); sets.get(r).push(d); });
  const lines = [];
  for (const set of sets.values()) {
    const ref = set.reduce((p, q) => (q.len > p.len ? q : p));
    let lo = null, hi = null, tlo = Infinity, thi = -Infinity, len = 0;
    for (const d of set) {
      len += d.len;
      for (const e of [0, 2]) { const t = ref.ux * d.s[e] + ref.uy * d.s[e + 1]; if (t < tlo) { tlo = t; lo = [d.s[e], d.s[e + 1]]; } if (t > thi) { thi = t; hi = [d.s[e], d.s[e + 1]]; } }
    }
    const ext = Math.hypot(hi[0] - lo[0], hi[1] - lo[1]);
    if (ext >= 12 && len >= ext * 0.35) lines.push({ a: lo, c: hi, up: (hi[1] - lo[1]) * (hi[0] - lo[0]) < 0 });
  }
  // Two lines of opposite slope form a door mark when they meet (allowing for dashes
  // that stop short of the corner) and their other ends line up vertically.
  const found = [];
  const ups = lines.filter(l => l.up), downs = lines.filter(l => !l.up);
  const cross = (u, d) => {
    const r = [u.c[0] - u.a[0], u.c[1] - u.a[1]], q = [d.c[0] - d.a[0], d.c[1] - d.a[1]], den = r[0] * q[1] - r[1] * q[0];
    if (Math.abs(den) < 1e-6) return null;
    const t = ((d.a[0] - u.a[0]) * q[1] - (d.a[1] - u.a[1]) * q[0]) / den;
    return [u.a[0] + t * r[0], u.a[1] + t * r[1]];
  };
  const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  for (const u of ups) for (const d of downs) {
    if (Math.abs(Math.min(u.a[0], u.c[0]) - Math.min(d.a[0], d.c[0])) > 8 && Math.abs(Math.max(u.a[0], u.c[0]) - Math.max(d.a[0], d.c[0])) > 8) continue;
    const apex = cross(u, d); if (!apex) continue;
    const nu = dist(u.a, apex) < dist(u.c, apex) ? u.a : u.c, nd = dist(d.a, apex) < dist(d.c, apex) ? d.a : d.c;
    if (dist(nu, apex) > 8 || dist(nd, apex) > 8) continue;
    const fu = nu === u.a ? u.c : u.a, fd = nd === d.a ? d.c : d.a;
    if (Math.abs(fu[0] - fd[0]) > 6 || Math.abs(fu[1] - fd[1]) < 10) continue;
    const top = Math.min(fu[1], fd[1]), bottom = Math.max(fu[1], fd[1]);
    if (apex[1] <= top || apex[1] >= bottom || Math.abs(apex[0] - fu[0]) < 6) continue;
    found.push({ ch: [r1(apex[0]), r1(apex[1]), r1((fu[0] + fd[0]) / 2), r1(top), r1(bottom)], score: dist(nu, apex) + dist(nd, apex) });
  }
  // Door panels never overlap: keep the cleanest marks first, drop any that overlap a kept one
  // (e.g. the ">" formed between two stacked doors).
  const chevrons = [];
  const area = c => Math.abs(c[0] - c[2]) * (c[4] - c[3]);
  const overlap = (a, b) => Math.max(0, Math.min(Math.max(a[0], a[2]), Math.max(b[0], b[2])) - Math.max(Math.min(a[0], a[2]), Math.min(b[0], b[2]))) * Math.max(0, Math.min(a[4], b[4]) - Math.max(a[3], b[3]));
  for (const { ch } of found.sort((a, b) => a.score - b.score)) if (!chevrons.some(o => overlap(o, ch) > 0.25 * Math.min(area(o), area(ch)))) chevrons.push(ch);
  return { pulls, chevrons };
}

// Count doors and drawers for each box of each elevation row from the sheet's shapes.
// Each row carries k, its pixels per real inch.
export function countFronts(elevations, shapes) {
  if (!shapes) return elevations;
  for (const e of elevations) {
    const ups = e.rows.filter(r => r.row === 'upper');
    for (const r of e.rows) {
      const k = r.k;
      for (const b of r.boxes) {
        if (b.appliance) { b.doors = 0; b.drawers = 0; continue; }
        let top, bottom;
        if (r.row === 'base') {
          const overlapsUpper = ups.some(u => u.x0 < b.x1 && u.x1 > b.x0);
          bottom = r.y + 2; top = r.y - k * (overlapsUpper ? 46 : 100);
        } else {
          const base = e.rows.find(x => x.row === 'base' && x.x0 < b.x1 && x.x1 > b.x0);
          top = r.y - 2; bottom = base ? base.y - k * 56 : r.y + k * 54; // uppers hang about 54" above the floor
        }
        const inside = (x, y) => x > b.x0 + 1 && x < b.x1 - 1 && y > Math.min(top, bottom) && y < Math.max(top, bottom);
        // Pulls on a base row are only trusted below counter height (sinks, faucets and
        // window hardware sit above it); taller doors are found from their swing marks.
        const pulls = shapes.pulls.filter(p => inside(p[0], p[1]) && (r.row !== 'base' || p[1] >= r.y - k * 45) && Math.max(p[2], p[3]) >= k * 2 && Math.max(p[2], p[3]) <= k * 15 && Math.min(p[2], p[3]) <= k * 1.5);
        const vert = pulls.filter(p => p[3] > p[2]), horiz = pulls.filter(p => p[2] >= p[3]).sort((a, c) => a[1] - c[1]);
        const drawerRows = []; for (const p of horiz) if (!drawerRows.length || p[1] - drawerRows.at(-1) > k * 2) drawerRows.push(p[1]);
        const lo = Math.min(top, bottom) - 3, hi = Math.max(top, bottom) + 3;
        const chev = shapes.chevrons.filter(c => Math.min(c[0], c[2]) >= b.x0 - 3 && Math.max(c[0], c[2]) <= b.x1 + 3 && c[3] >= lo && c[4] <= hi && Math.abs(c[0] - c[2]) >= k * 6 && c[4] - c[3] >= k * 6);
        b.doors = Math.max(chev.length, vert.length);
        b.drawers = drawerRows.length;
      }
    }
  }
  return elevations;
}

export function frontTotals(elevations) {
  const t = { doors: 0, drawers: 0, baseDoors: 0, baseDrawers: 0, upperDoors: 0, upperDrawers: 0 };
  for (const e of elevations) for (const r of e.rows) for (const b of r.boxes) {
    t.doors += b.doors || 0; t.drawers += b.drawers || 0;
    t[r.row + 'Doors'] += b.doors || 0; t[r.row + 'Drawers'] += b.drawers || 0;
  }
  return t;
}
