// Forma cabinet finder that learns from the owner's outlines. Pure functions, no DOM.
//
// Plans draw cabinets in their own pen: on many plans the counter edge is a solid line in one
// colour, uppers are dashed in the same colour, and an island is a closed rectangle. When the
// owner outlines one cabinet run, cabinetStyle() reads the lines inside the outline and keeps
// what it learned: the pen colour, solid or dashed, the depth, and whether it stands against a
// wall or free (an island). findCabinets() then finds every run drawn the same way, on any sheet.
//
// colorLines(segs) keeps the straight, square-to-the-sheet lines of a PDF page with their colour,
// compact enough to store with the sheet: {pal:[colour...], L:[[x1,y1,x2,y2,colourIndex]...]}.

const r1 = v => Math.round(v * 10) / 10;

export function colorLines(segs) {
  const pal = [], idx = new Map(), L = [];
  for (const s of segs || []) {
    if (s[6] || s[5]) continue;                                   // curves and light lines
    const dx = s[2] - s[0], dy = s[3] - s[1], len = Math.hypot(dx, dy);
    if (len < 1.5 || (Math.abs(dx) > len * 0.03 && Math.abs(dy) > len * 0.03)) continue;
    const c = s[7] || '0,0,0';
    if (!idx.has(c)) { idx.set(c, pal.length); pal.push(c); }
    L.push([r1(s[0]), r1(s[1]), r1(s[2]), r1(s[3]), idx.get(c)]);
  }
  return { pal, L };
}

// Join the pieces of each line (dashes too) into runs: {h, c, a, b, color, solid}.
// h: horizontal; c: its y (or x for vertical); a..b: its extent; solid: share of a..b drawn.
export function runsOf(lines, { gap = 9, dash = 10 } = {}) {
  const groups = new Map();
  for (const [x1, y1, x2, y2, ci] of lines?.L || []) {
    const h = Math.abs(y2 - y1) <= Math.abs(x2 - x1), c = h ? (y1 + y2) / 2 : (x1 + x2) / 2;
    const a = h ? Math.min(x1, x2) : Math.min(y1, y2), b = h ? Math.max(x1, x2) : Math.max(y1, y2);
    const k = `${h ? 'h' : 'v'}|${ci}|${Math.round(c)}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push([a, b, c]);
  }
  const runs = [];
  for (const [k, list] of groups) {
    const [hv, ci] = k.split('|'), color = lines.pal[+ci];
    list.sort((p, q) => p[0] - q[0]);
    // solid pieces first (touching lines), then short pieces in a row become one dashed run
    const pieces = [];
    for (const [a, b, c] of list) { const last = pieces.at(-1); if (last && a <= last.b + 1.5) { last.b = Math.max(last.b, b); continue; } pieces.push({ a, b, c }); }
    let cur = null;
    const flush = () => { if (cur) runs.push(cur); cur = null; };
    for (const pc of pieces) {
      const short = pc.b - pc.a < dash;
      if (cur && cur.dashy && short && pc.a <= cur.b + gap) { cur.drawn += pc.b - pc.a; cur.b = pc.b; continue; }
      flush();
      cur = { h: hv === 'h', c: pc.c, a: pc.a, b: pc.b, color, drawn: pc.b - pc.a, dashy: short };
    }
    flush();
  }
  for (const r of runs) { r.solid = r.dashy && r.b - r.a > dash * 2 ? Math.min(0.79, r.drawn / (r.b - r.a)) : 1; delete r.drawn; delete r.dashy; }
  return runs;
}

const wallRuns = walls => (walls || []).map(([x1, y1, x2, y2]) => {
  const h = Math.abs(y2 - y1) <= Math.abs(x2 - x1);
  return Math.abs(x2 - x1) > 1 && Math.abs(y2 - y1) > 1 ? null : { h, c: h ? (y1 + y2) / 2 : (x1 + x2) / 2, a: h ? Math.min(x1, x2) : Math.min(y1, y2), b: h ? Math.max(x1, x2) : Math.max(y1, y2) };
}).filter(Boolean);
const overlap = (p, q) => Math.max(0, Math.min(p.b, q.b) - Math.max(p.a, q.a));
const onWall = (r, walls) => walls.some(w => w.h === r.h && Math.abs(w.c - r.c) <= 1.5 && overlap(w, r) >= (r.b - r.a) * 0.6);

// What one outline teaches. rect: [x0, y0, x1, y1] in sheet pixels; scale in feet per pixel.
export function cabinetStyle(rect, { lines, walls, scale }) {
  const pin = 1 / (scale * 12), [x0, y0, x1, y1] = [Math.min(rect[0], rect[2]), Math.min(rect[1], rect[3]), Math.max(rect[0], rect[2]), Math.max(rect[1], rect[3])];
  const m = 4, W = wallRuns(walls), inside = r => (r.h ? r.c >= y0 - m && r.c <= y1 + m && r.a >= x0 - m && r.b <= x1 + m : r.c >= x0 - m && r.c <= x1 + m && r.a >= y0 - m && r.b <= y1 + m);
  const runs = runsOf(lines).filter(r => r.b - r.a >= 6 * pin && inside(r) && !onWall(r, W));
  if (!runs.length) return null;
  // the pen of the longest line running the length of the outline: the counter edge, not the
  // sink or appliances drawn inside it
  const wide0 = x1 - x0 >= y1 - y0, along = runs.filter(r => r.h === wide0).sort((p, q) => (q.b - q.a) - (p.b - p.a));
  if (!along.length) return null;
  const color = along[0].color, mine = runs.filter(r => r.color === color);
  const len = mine.reduce((t, r) => t + r.b - r.a, 0), solid = mine.reduce((t, r) => t + r.solid * (r.b - r.a), 0) / len;
  const wide = x1 - x0 >= y1 - y0, depthPx = wide ? y1 - y0 : x1 - x0;
  // against a wall when a wall face runs along one long side of the outline
  const sides = wide ? [y0, y1] : [x0, x1], a = wide ? x0 : y0, b = wide ? x1 : y1;
  const wallSide = W.some(w => w.h === wide && sides.some(s => Math.abs(w.c - s) <= 6 * pin) && overlap(w, { a, b }) >= (b - a) * 0.5);
  return { color, dashed: solid < 0.8, depthIn: r1(depthPx / pin), island: !wallSide, lengthIn: r1((b - a) / pin) };
}

// Every run drawn like the taught styles. Returns [{style, from, to, lengthIn, depthIn, outline}].
export function findCabinets({ lines, walls, scale }, styles, { skip = [] } = {}) {
  if (!(scale > 0) || !lines?.L?.length || !styles?.length) return [];
  const pin = 1 / (scale * 12), W = wallRuns(walls), all = runsOf(lines), out = [];
  const taken = (pts) => skip.some(poly => pts.every(p => inPoly(p, poly)) || inPoly(mid(pts), poly));
  for (const st of styles) {
    const runs = all.filter(r => r.color === st.color && (st.dashed ? r.solid < 0.8 : r.solid >= 0.8) && r.b - r.a >= 9 * pin && !onWall(r, W));
    const tol = Math.max(3, st.depthIn * 0.15) * pin, depth = st.depthIn * pin;
    if (st.island) {
      const used = new Set();
      for (const p of runs) for (const q of runs) {
        if (p === q || used.has(p) || used.has(q) || p.h !== q.h || q.c <= p.c) continue;
        const d = q.c - p.c;
        if (Math.abs(d - depth) > Math.max(4 * pin, depth * 0.2)) continue;
        const ov = overlap(p, q);
        if (ov < (p.b - p.a) * 0.8 || ov < (q.b - q.a) * 0.8) continue;
        const a = Math.min(p.a, q.a), b = Math.max(p.b, q.b);
        const closed = e => all.some(r => r.color === st.color && r.h !== p.h && Math.abs(r.c - e) <= 3 * pin && r.a <= p.c + 3 * pin && r.b >= q.c - 3 * pin);
        if (!closed(a) || !closed(b)) continue;
        if (W.some(w => w.h === p.h && (Math.abs(w.c - p.c) <= 6 * pin || Math.abs(w.c - q.c) <= 6 * pin) && overlap(w, { a, b }) > (b - a) * 0.3)) continue;
        used.add(p); used.add(q);
        const rect = p.h ? [[a, p.c], [b, p.c], [b, q.c], [a, q.c]] : [[p.c, a], [p.c, b], [q.c, b], [q.c, a]];
        if (taken(rect)) continue;
        const ends = p.h ? [[a, (p.c + q.c) / 2], [b, (p.c + q.c) / 2]] : [[(p.c + q.c) / 2, a], [(p.c + q.c) / 2, b]];
        out.push({ style: st, from: ends[0].map(r1), to: ends[1].map(r1), lengthIn: r1((b - a) / pin), depthIn: r1(d / pin), outline: rect.map(pt => pt.map(r1)) });
      }
      continue;
    }
    const based = [];
    for (const r of runs) {
      // the wall this run stands in front of, one cabinet depth away
      let best = null;
      for (const w of W) {
        if (w.h !== r.h) continue;
        const d = Math.abs(w.c - r.c);
        if (d > depth + tol || overlap(w, r) < (r.b - r.a) * 0.5) continue;
        // the nearest wall face behind the front edge is the back of the cabinets
        if (!best || d < best.d) best = { w, d };
      }
      if (best && best.d >= depth - tol) based.push({ r, best });
    }
    for (const { r, best } of based) {
      // a corner: another run of this pen meets this one square at an end, so the cabinets
      // carry on to the wall there
      let a = r.a, b = r.b;
      for (const { r: o } of based) {
        if (o.h === r.h || o === r) continue;
        const reaches = o.a <= r.c + 3 * pin && o.b >= r.c - 3 * pin;
        if (!reaches) continue;
        if (Math.abs(o.c - r.a) <= 3 * pin) a = Math.min(a, cornerWall(W, r, r.a, -1, depth + tol, best.w.c) ?? a);
        if (Math.abs(o.c - r.b) <= 3 * pin) b = Math.max(b, cornerWall(W, r, r.b, 1, depth + tol, best.w.c) ?? b);
      }
      const back = best.w.c, front = r.c;
      const rect = r.h ? [[a, front], [b, front], [b, back], [a, back]] : [[front, a], [front, b], [back, b], [back, a]];
      if (taken(rect)) continue;
      const ends = r.h ? [[a, back], [b, back]] : [[back, a], [back, b]];
      out.push({ style: st, from: ends[0].map(r1), to: ends[1].map(r1), lengthIn: r1((b - a) / pin), depthIn: r1(best.d / pin), outline: rect.map(pt => pt.map(r1)) });
    }
  }
  // one suggestion per place: drop runs that sit inside a longer one already kept
  out.sort((p, q) => q.lengthIn - p.lengthIn);
  const kept = [];
  for (const c of out) if (!kept.some(k => boxOverlap(c.outline, k.outline) > 0.5 * boxArea(c.outline))) kept.push(c);
  return kept;
}

// the wall face just past a run end, where an L-shaped run turns the corner
function cornerWall(W, r, end, sign, reach, back) {
  let best = null;
  for (const w of W) {
    if (w.h === r.h) continue;
    const d = (w.c - end) * sign;
    if (d <= 0 || d > reach) continue;
    if (!(w.a <= Math.max(r.c, back) + 2 && w.b >= Math.min(r.c, back) - 2)) continue;
    if (!best || d < best.d) best = { d, c: w.c };
  }
  return best?.c ?? null;
}
const box = poly => { const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
const boxArea = poly => { const [a, b, c, d] = box(poly); return (c - a) * (d - b); };
const boxOverlap = (p, q) => { const [a, b, c, d] = box(p), [e, f, g, h] = box(q); return Math.max(0, Math.min(c, g) - Math.max(a, e)) * Math.max(0, Math.min(d, h) - Math.max(b, f)); };
const mid = pts => [pts.reduce((t, p) => t + p[0], 0) / pts.length, pts.reduce((t, p) => t + p[1], 0) / pts.length];
export function inPoly(pt, poly) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
