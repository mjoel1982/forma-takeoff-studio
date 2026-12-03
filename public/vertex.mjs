// Corner editing for traced lines and areas. Pure geometry: no DOM, no project state.
// Points are sheet-space [x, y] pairs. Side k joins points[k] and points[k + 1];
// for a closed area the last side (index n - 1) joins points[n - 1] and points[0].

export const MIN_POINTS = { length: 2, area: 3 };

// Room outlines are closed loops: the last point repeats the first.
export function isClosedLoop(points, eps = 0.5) {
  if (points.length < 4) return false;
  const a = points[0];
  const b = points[points.length - 1];
  return Math.hypot(a[0] - b[0], a[1] - b[1]) <= eps;
}

// Moves one corner. On a closed loop the repeated first/last corner moves with it.
export function moveVertex(points, index, pt) {
  const out = points.map(p => [p[0], p[1]]);
  out[index] = [pt[0], pt[1]];
  if (isClosedLoop(points)) {
    const last = out.length - 1;
    if (index === 0) out[last] = [pt[0], pt[1]];
    else if (index === last) out[0] = [pt[0], pt[1]];
  }
  return out;
}

// Adds pt on side segIndex, so it becomes points[segIndex + 1].
export function insertVertex(points, segIndex, pt) {
  const out = points.map(p => [p[0], p[1]]);
  out.splice(segIndex + 1, 0, [pt[0], pt[1]]);
  return out;
}

export function removeVertex(points, index) {
  return points.filter((_, k) => k !== index).map(p => [p[0], p[1]]);
}

// The side nearest to pt. Returns { index, dist, at } where at is the closest point on that side.
export function nearestSide(points, pt, closed = false) {
  const n = points.length;
  const count = closed ? n : n - 1;
  let best = null;
  for (let k = 0; k < count; k++) {
    const a = points[k];
    const b = points[(k + 1) % n];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len2 = dx * dx + dy * dy;
    let t = len2 ? ((pt[0] - a[0]) * dx + (pt[1] - a[1]) * dy) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    const at = [a[0] + dx * t, a[1] + dy * t];
    const dist = Math.hypot(pt[0] - at[0], pt[1] - at[1]);
    if (!best || dist < best.dist) best = { index: k, dist, at };
  }
  return best;
}

// Quantity of a traced line or area, in feet (length) or square feet (area).
// Matches the app's measure(): length skips sides listed in gaps (cut-out parts).
export function tracedQty(item, scale) {
  const P = item.points || [];
  if (item.type === 'length') {
    const gaps = new Set(item.gaps || []);
    let total = 0;
    for (let k = 0; k + 1 < P.length; k++) {
      if (!gaps.has(k)) total += Math.hypot(P[k + 1][0] - P[k][0], P[k + 1][1] - P[k][1]);
    }
    return total * scale;
  }
  if (item.type === 'area') {
    let twiceArea = 0;
    for (let k = 0; k < P.length; k++) {
      const a = P[k];
      const b = P[(k + 1) % P.length];
      twiceArea += a[0] * b[1] - b[0] * a[1];
    }
    return (Math.abs(twiceArea) / 2) * scale * scale;
  }
  return 0;
}

// New quantity after the corners change. Measured items recalculate from their geometry.
// Items whose quantity came from printed dimensions (fixedQty) move by the change in length,
// so their read footage is kept and only the edit is added or subtracted.
export function editedQty(item, beforeQty, beforePoints, afterPoints, scale) {
  const after = tracedQty({ type: item.type, points: afterPoints, gaps: item.gaps }, scale);
  if (!item.fixedQty) return after;
  const before = tracedQty({ type: item.type, points: beforePoints, gaps: item.gaps }, scale);
  return Math.max(0, beforeQty + after - before);
}
