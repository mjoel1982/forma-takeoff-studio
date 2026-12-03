// Forma door finder: finds swing doors in a plan's line work, even when the PDF has no
// readable text. A swing door is drawn as a leaf (a straight line from the hinge, as long as
// the door is wide) and a quarter arc from the leaf's tip back to the wall. The opening
// runs from the hinge to where the arc meets the wall, so the door's mark goes in the
// middle of that opening, right on the door. Pure functions, no DOM.
//
// Step 1 (when the PDF is read, scale not known yet): swingCandidates(segs) keeps every
// leaf + quarter-arc pair as {hinge, strike, tip, r} in sheet pixels.
// Step 2 (once the sheet has a scale): doorsFromSwings(candidates, scale) keeps door-sized
// ones, gives each a width, and joins double doors.

const near = (a, b, tol) => Math.abs(a[0] - b[0]) <= tol && Math.abs(a[1] - b[1]) <= tol;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const r1 = v => Math.round(v * 10) / 10;

// Centre and radius of the circle through three points (null when they lie on one line).
function circleOf(a, b, c) {
  const D = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]));
  if (Math.abs(D) < 1e-9) return null;
  const a2 = a[0] ** 2 + a[1] ** 2, b2 = b[0] ** 2 + b[1] ** 2, c2 = c[0] ** 2 + c[1] ** 2;
  const center = [(a2 * (b[1] - c[1]) + b2 * (c[1] - a[1]) + c2 * (a[1] - b[1])) / D, (a2 * (c[0] - b[0]) + b2 * (a[0] - c[0]) + c2 * (b[0] - a[0])) / D];
  return { center, r: dist(center, a) };
}
// Degrees swept at the centre from a to b.
const sweepDeg = (c, a, b, r) => Math.acos(Math.max(-1, Math.min(1, ((a[0] - c[0]) * (b[0] - c[0]) + (a[1] - c[1]) * (b[1] - c[1])) / (r * r)))) * 180 / Math.PI;

// Join curve pieces that share end points into arcs (CAD often splits a quarter arc).
function arcs(segs, tol) {
  const curves = segs.filter(s => s[6]).map(s => ({ a: [s[0], s[1]], b: [s[2], s[3]] }));
  const grid = new Map(), G = 8, key = p => Math.floor(p[0] / G) + ',' + Math.floor(p[1] / G);
  curves.forEach((c, i) => { for (const p of [c.a, c.b]) { const k = key(p); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); } });
  const touching = p => { const out = [], gx = Math.floor(p[0] / G), gy = Math.floor(p[1] / G); for (let x = gx - 1; x <= gx + 1; x++) for (let y = gy - 1; y <= gy + 1; y++) out.push(...(grid.get(x + ',' + y) || [])); return out; };
  const used = new Set(), out = [];
  for (let i = 0; i < curves.length; i++) {
    if (used.has(i)) continue;
    used.add(i); const pts = [curves[i].a, curves[i].b];
    for (let grew = true; grew && pts.length < 40;) {
      grew = false;
      for (const end of ['tail', 'head']) {
        const p = end === 'tail' ? pts.at(-1) : pts[0];
        for (const j of touching(p)) {
          if (used.has(j)) continue;
          const c = curves[j], other = near(p, c.a, tol) ? c.b : near(p, c.b, tol) ? c.a : null;
          if (!other) continue;
          // keep going only in the same direction: two swings of a double door meet at the
          // middle, where the curve would turn back on itself
          const prev = end === 'tail' ? pts.at(-2) : pts[1];
          const ux = p[0] - prev[0], uy = p[1] - prev[1], vx = other[0] - p[0], vy = other[1] - p[1];
          if ((ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy) || 1) < 0.5) continue;
          used.add(j); end === 'tail' ? pts.push(other) : pts.unshift(other); grew = true; break;
        }
      }
    }
    out.push(pts);
  }
  return out;
}

// Distance from a point to a wall segment [x1, y1, x2, y2].
function wallDist(p, s) {
  const [x1, y1, x2, y2] = s, dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy;
  const t = L2 ? Math.max(0, Math.min(1, ((p[0] - x1) * dx + (p[1] - y1) * dy) / L2)) : 0;
  return Math.hypot(p[0] - (x1 + t * dx), p[1] - (y1 + t * dy));
}
// An arc has two ends. The closed leaf lies along the opening, so the end that sits on a wall is the strike.
// When walls are known, try that orientation first; otherwise keep the order given.
function endOrder([A, B], walls) {
  if (!walls?.length) return [[A, B], [B, A]];
  const onWall = p => walls.some(w => wallDist(p, w) <= 4);
  // each pair is [tip, wallEnd]: the wall end goes second, so it is tried as the strike
  return onWall(A) && !onWall(B) ? [[B, A], [A, B]] : [[A, B], [B, A]];
}
const midOf = h => [(h.hinge[0] + h.strike[0]) / 2, (h.hinge[1] + h.strike[1]) / 2];

// Every leaf + arc pair: a straight leaf from the arc's centre (the hinge) as long as the arc's radius,
// and an arc from the leaf's tip to the wall. A door can be open at any angle from 15 to 120 degrees
// (the leaf is not always square to the opening). minPx/maxPx bound the door radius in pixels.
// When misses is an array, door-shaped arcs with no leaf are added to it, so they can be checked by hand.
export function swingCandidates(segs, minPx = 8, maxPx = 400, misses = null, walls = null) {
  const DOOR_MAX_COS = Math.cos(15 * Math.PI / 180), DOOR_MIN_COS = Math.cos(120 * Math.PI / 180);
  const tol = 2;
  const lines = segs.filter(s => !s[6] && !s[5]).map(s => [[s[0], s[1]], [s[2], s[3]]]).filter(([p, q]) => { const L = dist(p, q); return L >= minPx * 0.85 && L <= maxPx * 1.15; });
  const G = 6, grid = new Map(), key = (x, y) => Math.floor(x / G) + ',' + Math.floor(y / G);
  lines.forEach((l, i) => { for (const e of [0, 1]) { const k = key(l[e][0], l[e][1]); if (!grid.has(k)) grid.set(k, []); grid.get(k).push([i, e]); } });
  const linesAt = (p, rad = tol) => { const out = [], gx = Math.floor(p[0] / G), gy = Math.floor(p[1] / G); for (let x = gx - 1; x <= gx + 1; x++) for (let y = gy - 1; y <= gy + 1; y++) for (const [i, e] of grid.get(x + ',' + y) || []) if (dist(lines[i][e], p) <= rad) out.push([i, e]); return out; };
  const found = [];
  for (const pts of arcs(segs, tol)) {
    const A = pts[0], B = pts.at(-1), chord = dist(A, B);
    if (chord < minPx * 0.5 || chord > maxPx * 2.3) continue;   // any angle from 15 to 120 degrees fits
    const mid = pts[Math.floor(pts.length / 2)];
    let hit = null;
    for (const [tip, wallEnd] of endOrder([A, B], walls)) {
      for (const [i, e] of linesAt(tip, 6)) {
        const H = lines[i][1 - e], r = dist(H, tip), rb = dist(H, wallEnd);
        if (dist(lines[i][e], tip) > Math.max(tol, Math.min(6, 0.12 * r))) continue;   // the leaf meets the arc within 12% of the radius: CAD drawings often stop a few pixels short
        if (r < minPx * 0.85 || r > maxPx * 1.15 || Math.abs(rb / r - 1) > 0.12) continue;           // leaf = radius, arc centred on the hinge
        const cos = ((tip[0] - H[0]) * (wallEnd[0] - H[0]) + (tip[1] - H[1]) * (wallEnd[1] - H[1])) / (r * rb);
        if (cos > DOOR_MAX_COS || cos < DOOR_MIN_COS) continue;                             // open 15 to 120 degrees from the closed position
        if (pts.length > 2 && Math.abs(dist(H, mid) / r - 1) > 0.15) continue;              // a real arc, not a straight chord
        hit = { hinge: H.map(r1), strike: wallEnd.map(r1), tip: tip.map(r1), r: r1(r) }; break;
      }
      if (hit) break;
    }
    if (hit) {
      if (!found.some(o => dist(midOf(o), midOf(hit)) < Math.max(3, 0.15 * hit.r))) found.push(hit);
    } else if (misses && pts.length > 2) {
      const c = circleOf(A, mid, B);
      if (c && c.r >= minPx * 0.85 && c.r <= maxPx * 1.15) {
        const span = sweepDeg(c.center, A, B, c.r);
        if (span >= 15 && span <= 120 && !found.some(f => dist(f.hinge, c.center) < 3) && !misses.some(o => dist(o.center, c.center) < 3))
          misses.push({ center: c.center.map(r1), r: r1(c.r), a: A.map(r1), b: B.map(r1), span: Math.round(span) });
      }
    }
  }
  return found;
}

// Door-sized swings at this scale (feet per pixel), with widths, centres and double doors.
export function doorsFromSwings(cands, scale, { minIn = 15, maxIn = 51 } = {}) {
  if (!(scale > 0) || !cands?.length) return [];
  const pxPerIn = 1 / (scale * 12);
  const singles = cands.filter(c => c.r / pxPerIn >= minIn && c.r / pxPerIn <= maxIn).map(c => ({ ...c, widthIn: Math.round(c.r / pxPerIn), center: [r1((c.hinge[0] + c.strike[0]) / 2), r1((c.hinge[1] + c.strike[1]) / 2)] }));
  const out = [], taken = new Set();
  for (const d of singles) {
    if (taken.has(d)) continue;
    const pair = singles.find(o => o !== d && !taken.has(o) && dist(o.strike, d.strike) <= Math.max(4, pxPerIn * 3));
    if (pair) {
      taken.add(d); taken.add(pair);
      const center = [r1((d.hinge[0] + pair.hinge[0]) / 2), r1((d.hinge[1] + pair.hinge[1]) / 2)];
      out.push({ kind: 'double', center, hinge: d.hinge, strike: pair.hinge, tip: [r1((d.tip[0] + pair.tip[0]) / 2), r1((d.tip[1] + pair.tip[1]) / 2)], widthIn: d.widthIn + pair.widthIn, leaves: [d.widthIn, pair.widthIn], parts: [{ hinge: d.hinge, strike: d.strike, tip: d.tip }, { hinge: pair.hinge, strike: pair.strike, tip: pair.tip }] });
    } else { taken.add(d); out.push({ kind: 'single', center: d.center, hinge: d.hinge, strike: d.strike, tip: d.tip, widthIn: d.widthIn, parts: [{ hinge: d.hinge, strike: d.strike, tip: d.tip }] }); }
  }
  return out;
}

// Door hand. rule 'push' (the default, the way Forma Cabinetry's door store hands doors): stand
// on the side the door swings AWAY from you and look at the door; hinges on your right = RH.
// rule 'pull': stand on the side it opens toward you; hinges on your right = RH. The two
// rules give opposite answers for the same door.
export function doorHand(d, rule = 'push') {
  const h = pullHand(d);
  return !h ? null : rule === 'pull' ? h : h === 'RH' ? 'LH' : 'RH';
}
function pullHand(d) {
  if (!d?.hinge || !d.tip || d.kind === 'double') return null;
  const c = [(d.hinge[0] + d.strike[0]) / 2, (d.hinge[1] + d.strike[1]) / 2];
  const vx = -(d.tip[0] - d.hinge[0]), vy = -(d.tip[1] - d.hinge[1]);   // looking from the swing side toward the wall
  const rx = -vy, ry = vx;                                                // your right, in sheet pixels (y points down)
  return (d.hinge[0] - c[0]) * rx + (d.hinge[1] - c[1]) * ry > 0 ? 'RH' : 'LH';
}

// Nearest door opening to a point (a door tag, an AI guess), within maxFt.
export function nearestDoor(doors, pt, scale, maxFt = 6) {
  let best = null, bd = maxFt / scale;
  for (const d of doors) { const dd = dist(d.center, pt); if (dd < bd) { bd = dd; best = d; } }
  return best;
}

// 2/8 style size label from inches.
export const doorSizeLabel = inches => { const f = Math.floor(inches / 12), i = Math.round(inches - f * 12); return `${f}/${i}`; };

// SVG for a door's swing: leaf from the hinge, quarter arc to the strike side, opening line.
export function swingSvg(parts, color, sw) {
  return (parts || []).map(({ hinge: H, strike: S, tip: T }) => {
    const r = Math.hypot(T[0] - H[0], T[1] - H[1]), cross = (T[0] - H[0]) * (S[1] - H[1]) - (T[1] - H[1]) * (S[0] - H[0]);
    return `<line x1="${H[0]}" y1="${H[1]}" x2="${S[0]}" y2="${S[1]}" stroke="${color}" stroke-width="${sw * 0.6}" stroke-dasharray="${sw * 1.5} ${sw}" pointer-events="none"/>` +
      `<line x1="${H[0]}" y1="${H[1]}" x2="${T[0]}" y2="${T[1]}" stroke="${color}" stroke-width="${sw * 1.4}" stroke-linecap="round" pointer-events="none"/>` +
      `<path d="M ${T[0]} ${T[1]} A ${r} ${r} 0 0 ${cross > 0 ? 1 : 0} ${S[0]} ${S[1]}" fill="${color}18" stroke="${color}" stroke-width="${sw * 0.9}" pointer-events="none"/>`;
  }).join('');
}
