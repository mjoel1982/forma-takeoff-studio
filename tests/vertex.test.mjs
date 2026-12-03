import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MIN_POINTS, moveVertex, insertVertex, removeVertex, nearestSide, tracedQty, editedQty, isClosedLoop } from '../public/vertex.mjs';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test('moving a corner changes only that corner and copies the array', () => {
  const P = [[0, 0], [10, 0], [10, 10]];
  const Q = moveVertex(P, 1, [12, 1]);
  assert.deepEqual(Q, [[0, 0], [12, 1], [10, 10]]);
  assert.deepEqual(P, [[0, 0], [10, 0], [10, 10]], 'original is not modified');
  Q[0][0] = 99;
  assert.equal(P[0][0], 0, 'copies do not share point arrays');
});

test('inserting a corner on side k puts it between k and k + 1', () => {
  const P = [[0, 0], [10, 0], [10, 10]];
  assert.deepEqual(insertVertex(P, 0, [5, 0]), [[0, 0], [5, 0], [10, 0], [10, 10]]);
  assert.deepEqual(insertVertex(P, 1, [10, 5]), [[0, 0], [10, 0], [10, 5], [10, 10]]);
});

test('removing a corner drops only that corner', () => {
  const P = [[0, 0], [10, 0], [10, 10], [0, 10]];
  assert.deepEqual(removeVertex(P, 2), [[0, 0], [10, 0], [0, 10]]);
  assert.deepEqual(removeVertex(P, 0), [[10, 0], [10, 10], [0, 10]]);
});

test('minimum corners: two for a line, three for an area', () => {
  assert.equal(MIN_POINTS.length, 2);
  assert.equal(MIN_POINTS.area, 3);
});

test('nearest side picks the right side of an open line', () => {
  const P = [[0, 0], [10, 0], [10, 10]];
  const near = nearestSide(P, [4, 1]);
  assert.equal(near.index, 0);
  close(near.dist, 1);
  assert.deepEqual(near.at, [4, 0]);
  assert.equal(nearestSide(P, [11, 6]).index, 1);
});

test('the closest point on a side is clamped to its ends', () => {
  const P = [[0, 0], [10, 0]];
  const near = nearestSide(P, [-3, 4]);
  assert.deepEqual(near.at, [0, 0]);
  close(near.dist, 5);
});

test('a closed area includes the side back to its first corner', () => {
  const P = [[0, 0], [10, 0], [10, 10], [0, 10]];
  const open = nearestSide(P, [-1, 3]);
  const closed = nearestSide(P, [-1, 3], true);
  assert.equal(open.index, 0, 'open: the left side is not a side, so the bottom one is nearest');
  assert.equal(closed.index, 3, 'closed: the side from the last corner back to the first');
  assert.deepEqual(closed.at, [0, 3]);
});

test('traced length sums the sides and applies the scale', () => {
  const item = { type: 'length', points: [[0, 0], [30, 40], [30, 0]] };
  close(tracedQty(item, 0.5), (50 + 40) * 0.5);
});

test('gaps (cut-out parts) are left out of a traced length', () => {
  const item = { type: 'length', points: [[0, 0], [10, 0], [10, 10]], gaps: [0] };
  close(tracedQty(item, 1), 10);
});

test('traced area is the shoelace area times scale squared', () => {
  const item = { type: 'area', points: [[0, 0], [10, 0], [10, 5], [0, 5]] };
  close(tracedQty(item, 2), 50 * 4);
});

test('a measured item recalculates from its new geometry', () => {
  const item = { type: 'length', points: [[0, 0], [10, 0]] };
  const after = [[0, 0], [10, 0], [10, 10]];
  close(editedQty(item, 10, item.points, after, 1), 20);
});

test('a printed-dimension item moves by the change, keeping its read footage', () => {
  const item = { type: 'length', fixedQty: true, points: [[0, 0], [10, 0]] };
  const after = [[0, 0], [14, 0]];
  close(editedQty(item, 36, item.points, after, 1), 40);
  close(editedQty(item, 2, item.points, [[0, 0], [1, 0]], 1), 0, 1e-9 + 1e-12);
});

test('a room outline that repeats its first corner is a closed loop', () => {
  assert.equal(isClosedLoop([[0, 0], [10, 0], [10, 10], [0, 0]]), true);
  assert.equal(isClosedLoop([[0, 0], [10, 0], [10, 10]]), false);
  assert.equal(isClosedLoop([[0, 0], [10, 0]]), false);
});

test('moving the closing corner of a loop moves both copies, so the outline stays closed', () => {
  const P = [[0, 0], [10, 0], [10, 10], [0, 0]];
  assert.deepEqual(moveVertex(P, 0, [-2, -2]), [[-2, -2], [10, 0], [10, 10], [-2, -2]]);
  assert.deepEqual(moveVertex(P, 3, [-2, -2]), [[-2, -2], [10, 0], [10, 10], [-2, -2]]);
  assert.deepEqual(moveVertex(P, 1, [12, 0]), [[0, 0], [12, 0], [10, 10], [0, 0]]);
});
