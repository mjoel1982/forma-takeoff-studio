// Forma finder for doors drawn without a swing arc: bypass (two sliding panels side by side),
// pocket (a panel sliding into the wall), barn (a panel hung on the outside face of the
// wall) and bifold (panels folded in a zig-zag). Pure functions, no DOM.
//
// walls: [x1, y1, x2, y2] wall lines; others: [x1, y1, x2, y2] every other straight line
// (not curves); scale: feet per pixel. Each door comes back with its kind, the opening
// (from, to), a centre on the opening, and its width in inches.

const r1 = v => Math.round(v * 10) / 10;
const prep = l => { const dx = l[2] - l[0], dy = l[3] - l[1], L = Math.hypot(dx, dy) || 1; return { a: [l[0], l[1]], b: [l[2], l[3]], L, ux: dx / L, uy: dy / L }; };
const along = (o, p) => (p[0] - o.a[0]) * o.ux + (p[1] - o.a[1]) * o.uy;
const across = (o, p) => -(p[0] - o.a[0]) * o.uy + (p[1] - o.a[1]) * o.ux;
const parallel = (o, q, tol = 0.03) => Math.abs(o.ux * q.uy - o.uy * q.ux) <= tol;
const distToSeg = (p, s) => { const t = Math.max(0, Math.min(s.L, along(s, p))); return Math.hypot(s.a[0] + s.ux * t - p[0], s.a[1] + s.uy * t - p[1]); };

export function findOtherDoors(walls, others, scale, { swingCenters = [] } = {}) {
  if (!(scale > 0)) return [];
  const pin = 1 / (scale * 12); // pixels per inch
  const W = walls.map(prep).filter(w => w.L >= 2 * pin);
  const O = others.map(prep).filter(o => o.L >= 4 * pin && o.L <= 60 * pin);
  const ALL = [...others.map(prep).filter(o => o.L >= 6 * pin), ...W];
  // a jamb: a short line square to the opening (the end of the wall), at point p
  const jambAt = (g, p) => ALL.some(o => Math.abs(o.ux * g.ux + o.uy * g.uy) < 0.1 && o.L >= 2 * pin && o.L <= 16 * pin && Math.abs(along(g, o.a) - along(g, p)) <= 4 * pin && Math.min(Math.abs(across(g, o.a)), Math.abs(across(g, o.b))) <= 10 * pin);
  // a window: lines run right across the opening (the wall and glass continue); a door opening is empty
  const spanned = (from, to, band, skip = [], pool = ALL) => { const g = prep([...from, ...to]); if (g.L < 1) return false; return pool.some(o => !skip.some(k => k.a === o.a || (Math.hypot(k.a[0] - o.a[0], k.a[1] - o.a[1]) < 0.5 && Math.hypot(k.b[0] - o.b[0], k.b[1] - o.b[1]) < 0.5)) && parallel(g, o) && Math.abs(across(g, o.a)) <= band && (t => t[1] - t[0] >= g.L * 0.8)([Math.max(0, Math.min(along(g, o.a), along(g, o.b))), Math.min(g.L, Math.max(along(g, o.a), along(g, o.b)))])); };
  const nearWall = (p, tol) => W.some(w => distToSeg(p, w) <= tol);
  // how much of a line lies inside a wall: between two parallel wall faces 3"-10" apart
  const inWall = o => { const m = [(o.a[0] + o.b[0]) / 2, (o.a[1] + o.b[1]) / 2]; let s1 = null, s2 = null; for (const w of W) { if (!parallel(o, w)) continue; const d = across(w, m); const t = along(w, m); if (t < -2 || t > w.L + 2) continue; if (d > 0 && d < 10 * pin && (!s1 || d < s1)) s1 = d; if (d < 0 && -d < 10 * pin && (!s2 || -d < s2)) s2 = -d; } return s1 !== null && s2 !== null && s1 + s2 >= 3 * pin; };
  const found = [], used = new Set();
  const push = (kind, from, to, extra = {}) => {
    const c = [r1((from[0] + to[0]) / 2), r1((from[1] + to[1]) / 2)], widthIn = Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / pin);
    if (swingCenters.some(s => Math.hypot(s[0] - c[0], s[1] - c[1]) < 18 * pin)) return; // already a swing door
    if (found.some(f => Math.hypot(f.center[0] - c[0], f.center[1] - c[1]) < 12 * pin)) return;
    found.push({ kind, from: from.map(r1), to: to.map(r1), center: c, widthIn, ...extra });
  };
  // Bypass: two parallel panels 18"-48" long, 1/2"-4" apart, overlapping each other a little
  // (or butting), together spanning the opening, with both outer ends at a wall or jamb.
  for (let i = 0; i < O.length; i++) for (let j = i + 1; j < O.length; j++) {
    const p = O[i], q = O[j];
    if (used.has(i) || used.has(j) || !parallel(p, q)) continue;
    if (p.L < 18 * pin || q.L < 18 * pin || p.L > 48 * pin || q.L > 48 * pin) continue;
    const off = Math.abs(across(p, q.a)); if (off < 0.5 * pin || off > 4 * pin) continue;
    const pa = 0, pb = p.L, qa = Math.min(along(p, q.a), along(p, q.b)), qb = Math.max(along(p, q.a), along(p, q.b));
    const overlap = Math.min(pb, qb) - Math.max(pa, qa); if (overlap < -1 * pin || overlap > 12 * pin) continue;
    const lo = Math.min(pa, qa), hi = Math.max(pb, qb);
    const from = [p.a[0] + p.ux * lo, p.a[1] + p.uy * lo], to = [p.a[0] + p.ux * hi, p.a[1] + p.uy * hi];
    if (!nearWall(from, 6 * pin) || !nearWall(to, 6 * pin)) continue;
    if (inWall(p) && inWall(q)) continue; // glass lines of a window sit inside the wall
    if (spanned(from, to, 9 * pin, [p, q], W)) continue;               // a window: the wall runs on right across it
    used.add(i); used.add(j);
    push('bypass', from, to, { panels: 2, panelIn: Math.round(Math.max(p.L, q.L) / pin) });
  }
  // Pocket: a panel 18"-42" long lying in the wall cavity (both wall faces alongside it), with
  // the wall stopping at the pocket's mouth; the opening runs from the mouth, one panel long,
  // to where the wall starts again (the far jamb).
  // (CAD often draws the panel with the wall pen, so wall lines are candidates too.)
  [...O.map((o, i) => [o, i]), ...W.map((w, j) => [w, 'w' + j])].forEach(([o, i]) => {
    if (used.has(i) || o.L < 18 * pin || o.L > 42 * pin) return;
    const side = sgn => W.filter(w => w !== o && parallel(o, w) && w.L >= 6 * pin && (d => sgn * d >= 1 * pin && sgn * d <= 7 * pin)(across(o, w.a)));
    const A = side(1), Bs = side(-1); if (!A.length || !Bs.length) return;
    // each end of the panel: do the faces on both sides stop near it (the mouth)?
    const span = w => [along(o, w.a), along(o, w.b)].sort((x, y) => x - y);
    for (const [endT, dir] of [[o.L, 1], [0, -1]]) {
      const stops = ws => ws.some(w => { const [lo, hi] = span(w); const inner = dir > 0 ? hi : lo, outer = dir > 0 ? lo : hi; return Math.abs(inner - endT) <= 4 * pin && (dir > 0 ? outer < endT - o.L * 0.6 : outer > endT + o.L * 0.6); });
      if (!stops(A) || !stops(Bs)) continue;
      const mouthT = (() => { const ends = [...A, ...Bs].map(span).map(([lo, hi]) => dir > 0 ? hi : lo).filter(t => Math.abs(t - endT) <= 4 * pin); return ends.reduce((x, y) => x + y, 0) / ends.length; })();
      const farT = mouthT + dir * o.L;
      // the far jamb: a wall face starts again about one panel further on
      const far = [...A, ...Bs].length && W.some(w => parallel(o, w) && Math.abs(across(o, w.a)) <= 7 * pin && (([lo, hi]) => Math.abs((dir > 0 ? lo : hi) - farT) <= 6 * pin)(span(w)));
      if (!far) continue;
      const pt = t => [o.a[0] + o.ux * t, o.a[1] + o.uy * t];
      if (spanned(pt(mouthT), pt(farT), 7 * pin, [o], W)) continue;
      used.add(i);
      push('pocket', pt(mouthT), pt(farT), { panelIn: Math.round(o.L / pin) });
      return;
    }
  });
  // Barn: a panel 24"-60" long, parallel to a wall and 1"-6" off its face, outside the wall,
  // over an opening in that wall (the wall face has a gap under part of the panel).
  O.forEach((o, i) => {
    if (used.has(i) || o.L < 24 * pin) return;
    const mate = O.findIndex((q, j) => { if (j === i || used.has(j) || !parallel(o, q) || Math.abs(q.L / o.L - 1) > 0.1) return false; const d = Math.abs(across(o, q.a)); if (d < 0.75 * pin || d > 3 * pin) return false; const t = [along(o, q.a), along(o, q.b)].sort((x, y) => x - y); return Math.min(o.L, t[1]) - Math.max(0, t[0]) >= o.L * 0.9; });
    if (mate < 0) return;
    const faces = W.filter(w => w.L >= 12 * pin && parallel(o, w) && Math.abs(across(w, o.a)) >= 1 * pin && Math.abs(across(w, o.a)) <= 6 * pin);
    if (!faces.length) return;
    const n = 16, hits = Array.from({ length: n }, (_, k) => { const t = o.L * (k + 0.5) / n, pt = [o.a[0] + o.ux * t, o.a[1] + o.uy * t]; return faces.some(w => { const s = along(w, pt); return s > 0 && s < w.L; }); });
    const gap = hits.filter(h => !h).length;
    if (gap < n * 0.4 || gap > n * 0.95) return;                             // covers an opening plus some wall
    if (inWall(o)) return;
    let s0 = hits.indexOf(false), s1 = hits.lastIndexOf(false);
    const from = [o.a[0] + o.ux * o.L * s0 / n, o.a[1] + o.uy * o.L * s0 / n], to = [o.a[0] + o.ux * o.L * (s1 + 1) / n, o.a[1] + o.uy * o.L * (s1 + 1) / n];
    const wf = faces[0], off = across(wf, from), back = [-wf.uy * off, wf.ux * off];
    const wfrom = [from[0] - back[0], from[1] - back[1]], wto = [to[0] - back[0], to[1] - back[1]];
    if (spanned(wfrom, wto, 8 * pin, [o, O[mate]])) return;          // a window behind it
    { const g = prep([...wfrom, ...wto]); if (!jambAt(g, wfrom) || !jambAt(g, wto)) return; } // a real opening has jambs at both ends
    used.add(i); used.add(mate);
    push('barn', from, to, { panelIn: Math.round(o.L / pin) });
  });
  // Bifold: short panels (6"-20") joined at their ends in a zig-zag (angle between 20° and
  // 160°), 2 or 4 panels, the outer ends at walls or jambs.
  const short = O.map((o, i) => ({ o, i })).filter(({ o, i }) => !used.has(i) && o.L >= 6 * pin && o.L <= 26 * pin && !parallel(o, { ux: 1, uy: 0 }, 0.02) && !parallel(o, { ux: 0, uy: 1 }, 0.02)); // drawn at an angle
  const joinTol = 1.5 * pin, chains = [];
  const seen = new Set();
  for (const s of short) {
    if (seen.has(s.i)) continue;
    const chain = [s]; seen.add(s.i);
    for (let grew = true; grew;) {
      grew = false;
      for (const t of short) {
        if (seen.has(t.i)) continue;
        const tends = [t.o.a, t.o.b];
        for (const at of [chain.length - 1, 0]) {
          const last = chain[at].o;
          if (![last.a, last.b].some(e => tends.some(f => Math.hypot(e[0] - f[0], e[1] - f[1]) <= joinTol))) continue;
          const cos = Math.abs(last.ux * t.o.ux + last.uy * t.o.uy);
          if (cos < 0.94 && cos > 0.17) { at ? chain.push(t) : chain.unshift(t); seen.add(t.i); grew = true; break; }
        }
      }
    }
    if (chain.length >= 2) chains.push(chain);
  }
  for (const ch of chains) {
    const pts = ch.flatMap(c => [c.o.a, c.o.b]);
    // the two outer ends: the pair of end points farthest apart
    let best = [pts[0], pts[1]], bd = 0;
    for (const p of pts) for (const q of pts) { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d > bd) { bd = d; best = [p, q]; } }
    if (bd < 18 * pin || bd > 96 * pin) continue;
    if (!nearWall(best[0], 6 * pin) || !nearWall(best[1], 6 * pin)) continue;
    push('bifold', best[0], best[1], { panels: ch.length });
  }
  return found;
}

export const otherDoorLabel = d => {
  if (d.fromLabel && d.label) return d.label; // the printed label's own description
  const w = d.widthIn, f = Math.floor(w / 12), i = Math.round(w - f * 12), size = `${f}/${i}`;
  const half = Math.round(w / 2), hs = `${Math.floor(half / 12)}/${half % 12}`;
  return d.kind === 'bypass' ? `Bypass door ${size} · (2) ${hs} panels` : d.kind === 'pocket' ? `Pocket door ${size}` : d.kind === 'barn' ? `Barn door ${size}` : `Bifold door ${size}${d.panels ? ` (${d.panels} panels)` : ''}`;
};

// Straight lines worth keeping for this finder (read once when the PDF is imported, before
// the scale is known): solid, not curves, not wall lines; rounded to half a pixel.
export function panelLines(segs, walls) {
  const key = s => s.slice(0, 4).map(v => Math.round(v * 2)).join(',');
  const wk = new Set((walls || []).map(key)), h = v => Math.round(v * 2) / 2;
  return segs.filter(s => { const L = Math.hypot(s[2] - s[0], s[3] - s[1]); return !s[5] && !s[6] && L >= 6 && L <= 600 && !wk.has(key(s)); }).map(s => [h(s[0]), h(s[1]), h(s[2]), h(s[3])]);
}

// SVG mark for one of these doors, drawn on its opening.
export function otherDoorSvg(d, color, sw) {
  if (!d?.from || !d.to) return '';
  const [x1, y1] = d.from, [x2, y2] = d.to, L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L, nx = -uy, ny = ux;
  const P = (t, o = 0) => `${(x1 + ux * t + nx * o).toFixed(1)},${(y1 + uy * t + ny * o).toFixed(1)}`;
  const ln = (a, b, w, dash = '') => `<polyline points="${a} ${b}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round"${dash ? ` stroke-dasharray="${dash}"` : ''} pointer-events="none"/>`;
  const open = ln(P(0), P(L), sw * 0.6, `${sw * 1.5} ${sw}`), o = Math.max(sw * 1.5, L * 0.05);
  if (d.kind === 'bypass') return open + ln(P(0, -o), P(L * 0.55, -o), sw * 1.4) + ln(P(L * 0.45, o), P(L, o), sw * 1.4);
  if (d.kind === 'pocket') return open + ln(P(-L), P(0), sw * 1.4, `${sw * 2} ${sw * 1.2}`) + ln(P(0, -o * 0.6), P(0, o * 0.6), sw * 1.2);
  if (d.kind === 'barn') return open + ln(P(-L * 0.1, o * 1.6), P(L * 1.1, o * 1.6), sw * 2) + ln(P(-L * 0.15, o * 2.4), P(L * 1.15, o * 2.4), sw * 0.6);
  const n = d.panels || 4, amp = L / n * 0.9;
  return open + `<polyline points="${Array.from({ length: n + 1 }, (_, k) => P(L * k / n, k % 2 ? amp : 0)).join(' ')}" fill="none" stroke="${color}" stroke-width="${sw * 1.4}" stroke-linejoin="round" pointer-events="none"/>`;
}
