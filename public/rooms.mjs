// Forma room baseboard: click inside a room (or measure the whole floor) and Forma finds
// each room from the plan's wall lines, then measures the baseboard along its walls.
// Doorways and the fronts of base cabinets are left out. Pure functions, no DOM.
//
// Walls come from the PDF line work (heavier strokes than text, dimensions and hatching).
// Rooms are found by giving every open area at least 20" from any wall a "core", then
// sharing out the rest of the free space to the nearest core. Square steps keep square
// room corners square.

// From styled segments [x1, y1, x2, y2, width, light, curve]:
//   walls: wall-weight strokes (heavier than the most common, thin line weight)
//   doors: door swings (curve chords) and the door leaves touching them. They close
//          doorways while the room is found, but are never counted as wall.
export function wallLines(segs) {
  const freq = new Map();
  for (const s of segs) { const w = Math.round((s[4] || 0) * 100) / 100; freq.set(w, (freq.get(w) || 0) + 1); }
  const thin = [...freq].sort((a, b) => b[1] - a[1])[0]?.[0] || 0;
  const min = Math.max(thin * 1.5, 0.3);
  const dark = segs.filter(s => !s[5] && Math.hypot(s[2] - s[0], s[3] - s[1]) >= 1);
  const curves = dark.filter(s => s[6]);
  const key = (x, y) => Math.round(x) + ',' + Math.round(y);
  const ends = new Map();
  for (const c of curves) { const L = Math.hypot(c[2] - c[0], c[3] - c[1]); for (const k of [key(c[0], c[1]), key(c[2], c[3])]) ends.set(k, Math.max(ends.get(k) || 0, L)); }
  const touches = s => { for (const k of [key(s[0], s[1]), key(s[2], s[3])]) { const L = ends.get(k); if (L && Math.hypot(s[2] - s[0], s[3] - s[1]) <= L * 0.8) return true; } return false; };
  const doors = [], walls = [];
  for (const s of dark) {
    if (s[6] || touches(s)) doors.push([r1(s[0]), r1(s[1]), r1(s[2]), r1(s[3])]);
    else if ((s[4] || 0) >= min) walls.push([r1(s[0]), r1(s[1]), r1(s[2]), r1(s[3])]);
  }
  // Some CAD exports draw every line at one weight. If the weights don't pick out the walls
  // but the drawing uses colours (red dimensions, green hatching, magenta fixtures...), the
  // walls are the black or dark grey lines.
  if (walls.length < 30) {
    const len = new Map();
    for (const s of dark) if (s[7]) len.set(s[7], (len.get(s[7]) || 0) + Math.hypot(s[2] - s[0], s[3] - s[1]));
    const neutralDark = c => { const v = c.split(',').map(Number); return v.length === 3 && Math.max(...v) <= 90 && Math.max(...v) - Math.min(...v) <= 20; };
    const colours = [...len.keys()];
    if (colours.length >= 2 && colours.some(c => !neutralDark(c))) {
      for (const s of dark) if (s[7] && neutralDark(s[7]) && !s[6] && !touches(s)) walls.push([r1(s[0]), r1(s[1]), r1(s[2]), r1(s[3])]);
    }
  }
  return { walls, doors };
}
const r1 = v => Math.round(v * 10) / 10;

function rasterize(lines, W, H) {
  const m = new Uint8Array(W * H);
  const dot = (x, y) => { for (let dy = -1; dy <= 0; dy++) for (let dx = -1; dx <= 0; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < W && Y < H) m[Y * W + X] = 1; } };
  for (const [x1, y1, x2, y2] of lines) {
    const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) * 2));
    for (let i = 0; i <= n; i++) dot(Math.round(x1 + (x2 - x1) * i / n), Math.round(y1 + (y2 - y1) * i / n));
  }
  return m;
}

// Chessboard distance from each free pixel to the nearest wall pixel.
function distance(m, W, H) {
  const BIG = 1e6, d = new Float32Array(W * H);
  for (let i = 0; i < d.length; i++) d[i] = m[i] ? 0 : BIG;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (!d[i]) continue; let v = d[i];
    if (x > 0) v = Math.min(v, d[i - 1] + 1);
    if (y > 0) { v = Math.min(v, d[i - W] + 1); if (x > 0) v = Math.min(v, d[i - W - 1] + 1); if (x < W - 1) v = Math.min(v, d[i - W + 1] + 1); }
    d[i] = v;
  }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
    const i = y * W + x; if (!d[i]) continue; let v = d[i];
    if (x < W - 1) v = Math.min(v, d[i + 1] + 1);
    if (y < H - 1) { v = Math.min(v, d[i + W] + 1); if (x < W - 1) v = Math.min(v, d[i + W + 1] + 1); if (x > 0) v = Math.min(v, d[i + W - 1] + 1); }
    d[i] = v;
  }
  return d;
}

const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

// Rooms as labels. Every open area at least R from any wall is a room "core"; all free
// pixels are then shared out to the nearest core (growing in square steps through free
// space, where door swings also block). So shallow spots (beside cabinets, closets) stay
// with their room and doorways split down the middle.
function labelRooms(m, d, W, H, R) {
  const lab = new Int32Array(W * H), q = []; let next = 1;
  for (let i = 0; i < lab.length; i++) {
    if (lab[i] || m[i] || d[i] < R || d[i] > 1e5) continue;
    const id = next++, st = [i]; lab[i] = id;
    while (st.length) { const j = st.pop(); q.push(j); const x = j % W, y = (j - x) / W;
      for (const [dx, dy] of N8) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const k = Y * W + X; if (!lab[k] && !m[k] && d[k] >= R && d[k] < 1e5) { lab[k] = id; st.push(k); } } }
  }
  for (let k = 0; k < q.length; k++) { const i = q[k], x = i % W, y = (i - x) / W, id = lab[i];
    for (const [dx, dy] of N8) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const j = Y * W + X; if (!lab[j] && !m[j]) { lab[j] = id; q.push(j); } } }
  return lab;
}

// Area and box of every label in one pass.
function labelStats(lab, W) {
  const st = new Map();
  for (let i = 0; i < lab.length; i++) {
    const id = lab[i]; if (!id) continue;
    const x = i % W, y = (i - x) / W; let s = st.get(id);
    if (!s) st.set(id, s = { area: 0, box: [x, y, x, y] });
    s.area++; if (x < s.box[0]) s.box[0] = x; if (x > s.box[2]) s.box[2] = x; if (y < s.box[1]) s.box[1] = y; if (y > s.box[3]) s.box[3] = y;
  }
  return st;
}

// A space that reaches the sheet edge, or is most of the sheet, is outside, not a room.
const leaks = (s, W, H) => s.box[0] <= 0 || s.box[1] <= 0 || s.box[2] >= W - 1 || s.box[3] >= H - 1 || s.area > W * H * 0.4;

// One room cut out of the sheet: a small mask around it (with a margin), with its offset.
function crop(lab, id, box, W) {
  const ox = box[0] - 2, oy = box[1] - 2, cw = box[2] - box[0] + 5, ch = box[3] - box[1] + 5, reg = new Uint8Array(cw * ch);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const X = x + ox, Y = y + oy; if (X >= 0 && Y >= 0 && X < W && lab[Y * W + X] === id) reg[y * cw + x] = 1; }
  return { reg, ox, oy, cw, ch };
}

// Remove parts of the room narrower than about 2r (the hollow inside a double-line wall
// whose end is not capped, gaps behind fixtures): shrink by r, keep the piece connected to
// the room's biggest part, then grow back by r inside the room.
function trimSlivers(c, r) {
  const { reg, cw, ch } = c, inv = new Uint8Array(cw * ch);
  for (let i = 0; i < inv.length; i++) inv[i] = reg[i] ? 0 : 1;
  const d = distance(inv, cw, ch);
  let seed = -1, best = 0;
  for (let i = 0; i < d.length; i++) if (reg[i] && d[i] > best && d[i] < 1e5) { best = d[i]; seed = i; }
  if (seed < 0 || best <= r) return;
  const out = new Uint8Array(cw * ch), q = [seed]; out[seed] = 1;
  for (let k = 0; k < q.length; k++) { const i = q[k], x = i % cw, y = (i - x) / cw;
    for (const [dx, dy] of N8) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= cw || Y >= ch) continue; const j = Y * cw + X; if (!out[j] && d[j] > r) { out[j] = 1; q.push(j); } } }
  let front = q;
  for (let step = 0; step < r && front.length; step++) { const next = [];
    for (const i of front) { const x = i % cw, y = (i - x) / cw;
      for (const [dx, dy] of N8) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= cw || Y >= ch) continue; const j = Y * cw + X; if (!out[j] && reg[j]) { out[j] = 1; next.push(j); } } }
    front = next; }
  c.reg = out;
}

// Outer boundary of the room as a closed polygon in sheet pixels (Moore tracing + simplify).
function outline(c) {
  const { reg, cw, ch, ox, oy } = c;
  let start = -1;
  for (let i = 0; i < reg.length && start < 0; i++) if (reg[i]) start = i;
  if (start < 0) return [];
  const dirs = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const inside = (x, y) => x >= 0 && y >= 0 && x < cw && y < ch && reg[y * cw + x];
  let x = start % cw, y = (start - x) / cw, dir = 6; const pts = [[x, y]];
  for (let guard = 0; guard < 4e6; guard++) {
    let found = false;
    for (let k = 0; k < 8; k++) { const nd = (dir + 6 + k) % 8, X = x + dirs[nd][0], Y = y + dirs[nd][1]; if (inside(X, Y)) { x = X; y = Y; dir = nd; found = true; break; } }
    if (!found || (x === pts[0][0] && y === pts[0][1])) break;
    pts.push([x, y]);
  }
  return simplify(pts, 1.5).map(p => [p[0] + ox, p[1] + oy]);
}

function simplify(pts, tol) {
  if (pts.length < 4) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(); let best = -1, bi = -1;
    const [ax, ay] = pts[a], [bx, by] = pts[b], L = Math.hypot(bx - ax, by - ay) || 1;
    for (let i = a + 1; i < b; i++) { const dd = Math.abs((bx - ax) * (ay - pts[i][1]) - (ax - pts[i][0]) * (by - ay)) / L; if (dd > best) { best = dd; bi = i; } }
    if (best > tol) { keep[bi] = 1; stack.push([a, bi], [bi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

// Walk outward from a boundary point and read what is behind it:
//   'opening' - no line right behind it (doorway, cased opening)
//   'wall'    - a line, then the hollow of a wall (up to 10") or open space beyond
//   'cabinet' - a front (lines less than 1" apart count as one front: counter edges,
//               reveals), then 14" to 34" of counter or vanity before the next line
function probe(m, W, H, x, y, nx, ny, pxPerIn) {
  const at = t => { const X = Math.round(x + nx * t), Y = Math.round(y + ny * t); return X >= 0 && Y >= 0 && X < W && Y < H ? m[Y * W + X] : 0; };
  const near = Math.max(4, pxPerIn * 3), max = near + pxPerIn * 40;
  let t = 0;
  while (t <= near && !at(t)) t++;
  if (t > near) return 'opening';
  // the front: lines with gaps under 1" between them
  const join = pxPerIn * 1;
  for (;;) {
    while (t < max && at(t)) t++;
    let g = 0; while (t + g < max && !at(t + g)) g++;
    if (t + g >= max) return 'wall';
    if (g < join) { t += g; continue; }
    const gapIn = g / pxPerIn;
    if (gapIn <= 10) return 'wall';
    return gapIn >= 14 && gapIn <= 34 ? 'cabinet' : 'wall';
  }
}

// Room-name tags: capitalised labels clearly larger than the sheet's usual text.
function roomTags(texts) {
  const hs = texts.map(t => t[4]).sort((p, q) => p - q), med = hs[Math.floor(hs.length / 2)] || 0;
  return texts.filter(t => /[A-Z]/.test(t[0]) && t[0] === t[0].toUpperCase() && t[4] >= med * 1.4 && t[0].length <= 30 && !/[:=]/.test(t[0]) && !/^[A-Z]{0,3}\d+(\.\d+)*$/.test(t[0])); // not sheet numbers (A1, R3.01)
}
const tcx = t => t[1] + t[3] / 2, tcy = t => t[2] - t[4] / 2;

function prepare({ walls, doors = [], width, height, scale }) {
  const W = Math.round(width), H = Math.round(height), pxPerIn = 1 / (scale * 12);
  const wm = rasterize(walls, W, H), m = rasterize(doors, W, H);
  for (let i = 0; i < m.length; i++) m[i] |= wm[i];
  // Room cores are measured from walls only, so a door drawn swung into a room does not
  // split it; door swings still block the fill, which is what closes each doorway.
  return { W, H, pxPerIn, scale, wm, m, d: distance(wm, W, H) };
}

// Measure one labelled room: trim, outline, read each edge, name it.
function measure(ctx, lab, id, st, tags, R) {
  const { W, H, wm, pxPerIn, scale } = ctx;
  const c = crop(lab, id, st.box, W);
  trimSlivers(c, Math.max(2, Math.round(3 * pxPerIn)));
  let area = 0; for (const v of c.reg) area += v;
  const poly = outline(c);
  let sa = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; sa += a[0] * b[1] - b[0] * a[1]; }
  const outSign = sa > 0 ? -1 : 1; // image y points down
  const len = { wall: 0, opening: 0, cabinet: 0 }, runs = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (!L) continue;
    const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, nx = -uy * outSign, ny = ux * outSign;
    const steps = Math.max(1, Math.round(L / 2)), samples = [];
    for (let k = 0; k < steps; k++) {
      const t = (k + 0.5) / steps, px = a[0] + (b[0] - a[0]) * t, py = a[1] + (b[1] - a[1]) * t;
      samples.push([px, py, probe(wm, W, H, px, py, nx, ny, pxPerIn)]);
    }
    // One straight edge is one thing: a counter or vanity front, or a wall. Sinks, cooktops
    // and drawer lines inside a counter make single readings flip, so take the edge as a
    // whole: if at least 25% of its solid part reads as cabinet, all of it is cabinet.
    const solid = samples.filter(q => q[2] !== 'opening').length, cab = samples.filter(q => q[2] === 'cabinet').length;
    const edgeKind = solid && cab >= solid * 0.25 ? 'cabinet' : 'wall';
    for (const [px, py, raw] of samples) {
      const kind = raw === 'opening' ? 'opening' : edgeKind;
      len[kind] += L / steps;
      const last = runs.at(-1);
      if (last && last.kind === kind && last.edge === i) last.to = [px, py]; else runs.push({ kind, edge: i, from: [px, py], to: [px, py] });
    }
  }
  const ft = px => Math.round(px * scale * 100) / 100;
  const inRoom = (x, y) => { const X = Math.round(x) - c.ox, Y = Math.round(y) - c.oy; return X >= 0 && Y >= 0 && X < c.cw && Y < c.ch && c.reg[Y * c.cw + X]; };
  let inTags = tags.filter(t => inRoom(tcx(t), tcy(t)));
  if (!inTags.length) {
    const [x0, y0, x1, y1] = st.box, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    inTags = tags.filter(t => tcx(t) >= x0 && tcx(t) <= x1 && tcy(t) >= y0 && tcy(t) <= y1).sort((p, q) => Math.hypot(tcx(p) - mx, tcy(p) - my) - Math.hypot(tcx(q) - mx, tcy(q) - my)).slice(0, 1);
  }
  const maxH = Math.max(0, ...inTags.map(t => t[4]));
  const named = inTags.filter(t => t[4] >= maxH * 0.95).sort((p, q) => p[2] - q[2] || p[1] - q[1]);
  const names = named.map(t => t[0]);
  const straight = straightRoom(poly, runs, pxPerIn);
  if (straight && straight.wallPx > 0) len.rawWall = len.wall, len.wall = straight.wallPx;
  return {
    name: names.join(', '), names, tagPoint: named[0] ? [r1(tcx(named[0])), r1(tcy(named[0]))] : null, outline: poly,
    baseboardFeet: ft(len.wall), openingFeet: ft(len.opening), cabinetFeet: ft(len.cabinet), perimeterFeet: ft(len.wall + len.opening + len.cabinet),
    areaSf: Math.round(area * scale * scale * 10) / 10, closedGapsUnder: Math.round(R / pxPerIn) * 2,
    runs: runs.map(r => ({ kind: r.kind, from: r.from.map(r1), to: r.to.map(r1) })), line: straight, tracedWallFeet: ft(len.rawWall ?? len.wall),
  };
}

// Click one room. scale = feet per pixel of the sheet.
export function roomBaseboard({ walls, doors = [], width, height, seed, scale, texts = [] }) {
  if (!(scale > 0)) return { error: 'scale' };
  const ctx = prepare({ walls, doors, width, height, scale }), { W, H, m, d, pxPerIn } = ctx;
  // Start from the most open spot near the click (only places reachable from the click
  // without crossing a line), so a click next to a fixture still works.
  const sx = Math.round(seed[0]), sy = Math.round(seed[1]), look = Math.round(36 * pxPerIn);
  let best = -1, bi = -1;
  if (sx >= 0 && sy >= 0 && sx < W && sy < H && !m[sy * W + sx]) {
    const seen = new Set([sy * W + sx]), q = [sy * W + sx];
    for (let k = 0; k < q.length; k++) {
      const i = q[k], x = i % W, y = (i - x) / W, v = d[i];
      if (v > best && v < 1e5) { best = v; bi = i; }
      for (const [dx, dy] of N8) { const X = x + dx, Y = y + dy; if (Math.abs(X - sx) > look || Math.abs(Y - sy) > look || X < 0 || Y < 0 || X >= W || Y >= H) continue; const j = Y * W + X; if (!m[j] && !seen.has(j)) { seen.add(j); q.push(j); } }
    }
  }
  if (best < 1) return { error: 'nowall' };
  const R = Math.max(2, Math.min(Math.round(20 * pxPerIn), Math.floor(best)));
  const lab = labelRooms(m, d, W, H, R), id = lab[bi];
  if (!id) return { error: 'nowall' };
  const st = labelStats(lab, W).get(id);
  if (leaks(st, W, H)) return { error: 'leak' };
  return measure(ctx, lab, id, st, roomTags(texts), R);
}

// Every tagged room on the sheet in one pass. Rooms open to each other come back as one
// area with all their names. Spaces with no room tag (outside, legends) are skipped.
// building: optional [x0, y0, x1, y1] box around the building (e.g. around its doors), used
// when the sheet has no room names; doorSpan: [top, bottom] of the door centres, to flag
// spaces beyond them (porches) as maybe outside.
export function floorBaseboard({ walls, doors = [], width, height, scale, texts = [], building = null, doorSpan = null, minSf = 12 }) {
  if (!(scale > 0)) return { error: 'scale' };
  const ctx = prepare({ walls, doors, width, height, scale }), { W, H, m, d, pxPerIn } = ctx;
  const R = Math.max(2, Math.round(20 * pxPerIn)), lab = labelRooms(m, d, W, H, R), stats = labelStats(lab, W), tags = roomTags(texts);
  const byId = new Map(), unplaced = [];
  for (const t of tags) {
    const X = Math.round(tcx(t)), Y = Math.round(tcy(t));
    if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
    const id = lab[Y * W + X];
    if (!id) { unplaced.push(t[0]); continue; }
    if (!byId.has(id)) byId.set(id, []);
    byId.get(id).push(t);
  }
  const rooms = [], outside = [];
  for (const [id, ts] of byId) {
    const st = stats.get(id);
    if (leaks(st, W, H)) { outside.push(...ts.map(t => t[0])); continue; }
    rooms.push(measure(ctx, lab, id, st, tags, R));
  }
  rooms.sort((a, b) => (a.tagPoint?.[1] ?? 0) - (b.tagPoint?.[1] ?? 0) || (a.tagPoint?.[0] ?? 0) - (b.tagPoint?.[0] ?? 0));
  if (rooms.length >= 2 || !building) return { rooms, outside, unplaced };
  // No room names to go by (e.g. the words are drawn as lines): take every enclosed space
  // inside the building (the box around its doors) that is at least the size of a closet.
  const [bx0, by0, bx1, by1] = building, minPx = minSf / (scale * scale), untagged = [];
  for (const [id, st] of stats) {
    if (st.area < minPx || leaks(st, W, H)) continue;
    const cx = (st.box[0] + st.box[2]) / 2, cy = (st.box[1] + st.box[3]) / 2;
    if (cx < bx0 || cx > bx1 || cy < by0 || cy > by1) continue;
    const r = measure(ctx, lab, id, st, [], R);
    if (!(r.baseboardFeet > 0)) continue;
    r.tagPoint = [r1(cx), r1(cy)];
    // beyond the outermost doors (above the top one or below the bottom one): probably a porch
    if (doorSpan && (cy < doorSpan[0] - 2 / scale || cy > doorSpan[1] + 2 / scale)) r.maybeOutside = true;
    untagged.push(r);
  }
  untagged.sort((a, b) => a.tagPoint[1] - b.tagPoint[1] || a.tagPoint[0] - b.tagPoint[0]);
  // Name each by where it sits in the building, so the list can be matched to the plan.
  const where = p => { const fx = (p[0] - bx0) / (bx1 - bx0 || 1), fy = (p[1] - by0) / (by1 - by0 || 1); return `${fy < 0.34 ? 'upper' : fy > 0.66 ? 'lower' : 'middle'} ${fx < 0.34 ? 'left' : fx > 0.66 ? 'right' : 'centre'}`.replace('middle centre', 'centre'); };
  const seen = {};
  untagged.forEach(r => { const w = where(r.tagPoint); seen[w] = (seen[w] || 0) + 1; r.name = `Room · ${w}`; r.names = []; r.untagged = true; r.whereN = seen[w]; });
  for (const r of untagged) if (seen[r.name.slice(7)] > 1) r.name += ` ${r.whereN}`;
  return { rooms: untagged, outside, unplaced, untagged: true };
}

// Wall-to-wall line for a room, the way baseboard is installed: doorways (and the door swings the
// tracing went around) become one straight gap from jamb to jamb along the wall, cabinet fronts
// are gaps, and jogs shorter than 11" (jamb returns, window recesses, wall-thickness steps) are flattened.
// runs: [{kind, edge, from, to}] in order around poly. Returns { points (closed), gaps, wallPx }.
export function straightRoom(poly, runs, pxPerIn, { jog = 11 } = {}) {
  const n = poly.length; if (n < 3) return null;
  // 1. split each edge at the run boundaries
  let S = [];
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n], rs = runs.filter(r => r.edge === i);
    if (!rs.length) { S.push({ a, b, k: 'wall' }); continue; }
    let p = a;
    rs.forEach((r, j) => { const q = j < rs.length - 1 ? [(r.to[0] + rs[j + 1].from[0]) / 2, (r.to[1] + rs[j + 1].from[1]) / 2] : b; S.push({ a: p, b: q, k: r.kind }); p = q; });
  }
  const len = q => Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]);
  const tidy = () => { S = S.filter(q => len(q) > 0.5); for (let i = 0; i < S.length; i++) S[(i + 1) % S.length].a = S[i].b; };
  // 2. every chain of doorway pieces becomes one straight piece, jamb to jamb
  const merged = [];
  for (const q of S) { const last = merged.at(-1); if (last && last.k === 'opening' && q.k === 'opening') last.b = q.b; else merged.push({ ...q }); }
  if (merged.length > 1 && merged[0].k === 'opening' && merged.at(-1).k === 'opening') { merged[0].a = merged.at(-1).a; merged.pop(); }
  S = merged; tidy();
  const T = Math.max(3, jog * pxPerIn), unit = q => { const L = len(q) || 1; return [(q.b[0] - q.a[0]) / L, (q.b[1] - q.a[1]) / L]; };
  const dot = (u, v) => u[0] * v[0] + u[1] * v[1];
  // the doorway gap follows the wall: along the wall line (or round the corner when the door sits in one)
  for (let i = 0; i < S.length; i++) {
    const O = S[i]; if (O.k !== 'opening' || S.length < 3) continue;
    const P = S[(i - 1 + S.length) % S.length], N = S[(i + 1) % S.length]; if (P.k === 'opening' || N.k === 'opening') continue;
    const up = unit(P), un = unit(N), d = dot(up, un);
    if (d > 0.9) { const t = (N.a[0] - P.b[0]) * up[0] + (N.a[1] - P.b[1]) * up[1], X = [P.b[0] + up[0] * t, P.b[1] + up[1] * t];
      if (t > 0 && Math.hypot(X[0] - N.a[0], X[1] - N.a[1]) < 14 * pxPerIn) { S.splice(i, 1, { a: P.b, b: X, k: 'opening' }, { a: X, b: N.a, k: 'opening' }); i++; } }
    else if (Math.abs(d) < 0.35) { const [x1, y1] = P.a, [x2, y2] = P.b, [x3, y3] = N.a, [x4, y4] = N.b, den = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4); if (Math.abs(den) < 1e-9) continue;
      const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / den, C = [x1 + t * (x2 - x1), y1 + t * (y2 - y1)];
      if (Math.hypot(C[0] - P.b[0], C[1] - P.b[1]) + Math.hypot(C[0] - N.a[0], C[1] - N.a[1]) < len(O) * 1.6 + 6 * pxPerIn) { S.splice(i, 1, { a: P.b, b: C, k: 'opening' }, { a: C, b: N.a, k: 'opening' }); i++; } }
  }
  // 3. flatten short jogs
  for (let pass = 0, changed = true; changed && pass < 400 && S.length > 4; pass++) {
    changed = false; tidy();
    for (let i = 0; i < S.length && S.length > 4; i++) {
      const q = S[i], L = len(q);
      // a notch (window or door recess in the wall, up to 15" deep and 10' wide): run straight across it
      if (L < 15 * pxPerIn && S.length > 6) { const P = S[(i - 1 + S.length) % S.length], M = S[(i + 1) % S.length], q2 = S[(i + 2) % S.length], W = S[(i + 3) % S.length];
        if (len(q2) < 15 * pxPerIn && Math.abs(len(q2) - L) < 4 * pxPerIn && len(M) < 120 * pxPerIn && dot(unit(q), unit(q2)) < -0.9 && dot(unit(P), unit(M)) > 0.9 && dot(unit(M), unit(W)) > 0.9) {
          const u = unit(P), t = (W.a[0] - P.b[0]) * u[0] + (W.a[1] - P.b[1]) * u[1], X = [P.b[0] + u[0] * t, P.b[1] + u[1] * t];
          W.a = X; S = [...S.slice(i), ...S.slice(0, i)]; S.splice(0, 3, { a: P.b, b: X, k: M.k }); changed = true; break; } }
      if (L >= T) continue;
      const P = S[(i - 1 + S.length) % S.length], N = S[(i + 1) % S.length], up = unit(P), un = unit(N), d = dot(up, un);
      if (d > 0.9) { // a step: slide the shorter neighbour onto the longer one's line
        const v = [q.b[0] - q.a[0], q.b[1] - q.a[1]];
        if (len(P) >= len(N)) { N.a = q.a; N.b = [N.b[0] - v[0], N.b[1] - v[1]]; const NN = S[(i + 2) % S.length]; NN.a = N.b; }
        else { P.b = q.b; P.a = [P.a[0] + v[0], P.a[1] + v[1]]; const PP = S[(i - 2 + S.length) % S.length]; PP.b = P.a; }
        S.splice(i, 1); changed = true; break;
      }
      if (Math.abs(d) < 0.35) { // a clipped corner: meet the two neighbours at their crossing
        const [x1, y1] = P.a, [x2, y2] = P.b, [x3, y3] = N.a, [x4, y4] = N.b, den = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
        if (Math.abs(den) < 1e-9) continue;
        const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / den, X = [x1 + t * (x2 - x1), y1 + t * (y2 - y1)];
        if (Math.hypot(X[0] - q.a[0], X[1] - q.a[1]) > T * 1.5) continue;
        P.b = X; N.a = X; S.splice(i, 1); changed = true; break;
      }
    }
  }
  tidy();
  // 4. join straight pieces of the same kind
  const out = [];
  for (const q of S) { const last = out.at(-1); if (last && last.k === q.k && Math.abs(dot(unit(last), unit(q))) > 0.995) last.b = q.b; else out.push({ ...q }); }
  if (out.length > 2 && out[0].k === out.at(-1).k && Math.abs(dot(unit(out[0]), unit(out.at(-1)))) > 0.995) { out[0].a = out.at(-1).a; out.pop(); }
  const r1 = v => Math.round(v * 10) / 10;
  return { points: [...out.map(q => q.a.map(r1)), out[0].a.map(r1)], gaps: out.map((q, i) => q.k === 'wall' ? -1 : i).filter(i => i >= 0), wallPx: out.reduce((v, q) => v + (q.k === 'wall' ? len(q) : 0), 0) };
}
