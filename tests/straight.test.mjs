import { test } from 'node:test';
import assert from 'node:assert/strict';
import { straightRoom } from '../public/rooms.mjs';

// 1 px = 1 inch. A 120" x 100" room traced the way the fill sees it: a door in the bottom wall whose
// swing bulges into the room, 4" jamb returns either side of it, and a 12" deep window recess on top.
const poly = [[0, 0], [30, 0], [30, -12], [80, -12], [80, 0], [120, 0], [120, 100], [76, 100], [76, 96], [74, 96], [74, 64], [44, 64], [44, 96], [40, 96], [40, 100], [0, 100]];
const runs = [];
poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length]; const opening = (i >= 7 && i <= 13); runs.push({ kind: opening ? 'opening' : 'wall', edge: i, from: a, to: b }); });

test('a traced room comes out wall to wall: door bulge is one straight gap, recess and jogs are flattened', () => {
  const r = straightRoom(poly, runs, 1);
  const P = r.points;
  assert.ok(P.every(p => [0, 120].includes(Math.round(p[0])) || [0, 100].includes(Math.round(p[1]))), 'every corner sits on the room walls: ' + JSON.stringify(P));
  assert.ok(!P.some(p => p[1] < -1 || (p[1] > 1 && p[1] < 99 && p[0] > 1 && p[0] < 119)), 'nothing inside the room or in the recess');
  assert.equal(r.gaps.length, 1);
  const g = r.gaps[0], a = P[g], b = P[g + 1];
  assert.ok(Math.abs(a[1] - 100) < 1 && Math.abs(b[1] - 100) < 1, 'the doorway gap runs along the bottom wall');
  assert.ok(Math.abs(Math.abs(a[0] - b[0]) - 36) < 1, 'the gap is the 36" opening');
  assert.ok(Math.abs(r.wallPx - (120 + 100 + 120 + 100 - 36)) < 2, 'baseboard is the wall length less the doorway: ' + r.wallPx);
});
