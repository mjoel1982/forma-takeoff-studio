import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findOtherDoors, otherDoorLabel } from '../public/otherdoors.mjs';

// Synthetic sheet at 1 px per inch: scale = 1/12 ft per px. An interior wall runs along x with
// faces at y = 0 and y = 4.5, and a 36" opening from x = 100 to x = 136 (jambs at both ends).
const S = 1 / 12;
const wallWithOpening = (a = 100, b = 136) => [[0, 0, a, 0], [0, 4.5, a, 4.5], [b, 0, 200, 0], [b, 4.5, 200, 4.5], [a, 0, a, 4.5], [b, 0, b, 4.5]];
const near = (v, want, tol = 3) => Math.abs(v - want) <= tol;

test('bypass doors: two sliding panels side by side in a closet opening', () => {
  const walls = wallWithOpening(30, 94);
  const doors = findOtherDoors(walls, [[30, 1.5, 63, 1.5], [61, 3, 94, 3]], S);
  assert.equal(doors.length, 1);
  assert.equal(doors[0].kind, 'bypass');
  assert.ok(near(doors[0].widthIn, 64));
  assert.equal(otherDoorLabel(doors[0]), 'Bypass door 5/4 · (2) 2/8 panels');
});

test('a sliding window is not a bypass door: the wall carries on across it', () => {
  const walls = [[0, 0, 200, 0], [0, 6, 30, 6], [94, 6, 200, 6], [30, 0, 30, 6], [94, 0, 94, 6]];
  assert.equal(findOtherDoors(walls, [[30, 2, 63, 2], [61, 3.5, 94, 3.5]], S).length, 0);
});

test('pocket door: panel in the wall cavity, opening runs from the pocket mouth', () => {
  const walls = wallWithOpening();
  const doors = findOtherDoors(walls, [[64, 2.25, 100, 2.25]], S);
  assert.equal(doors.length, 1);
  assert.equal(doors[0].kind, 'pocket');
  assert.ok(near(doors[0].widthIn, 36, 1));
  assert.ok(near(doors[0].from[0], 100, 1) && near(doors[0].to[0], 136, 1));
  assert.equal(otherDoorLabel(doors[0]), 'Pocket door 3/0');
});

test('pocket panel drawn with the wall pen still counts', () => {
  const walls = [...wallWithOpening(), [64, 2.25, 100, 2.25]];
  const doors = findOtherDoors(walls, [], S);
  assert.equal(doors.length, 1);
  assert.equal(doors[0].kind, 'pocket');
});

test('barn door: a panel on the face of the wall, wider than the opening behind it', () => {
  const walls = wallWithOpening();
  const doors = findOtherDoors(walls, [[94, 8, 142, 8], [94, 9.5, 142, 9.5]], S);
  assert.equal(doors.length, 1);
  assert.equal(doors[0].kind, 'barn');
  assert.ok(near(doors[0].widthIn, 36, 4));
  assert.match(otherDoorLabel(doors[0]), /^Barn door 3\/\d+$/);
});

test('a single line along a wall (a counter, a dimension) is not a barn door', () => {
  assert.equal(findOtherDoors(wallWithOpening(), [[94, 8, 142, 8]], S).length, 0);
});

test('bifold door: four panels folded in a zig-zag across the opening', () => {
  const h = 15.6; // 18" panels at 60 degrees
  const panels = [[100, 6, 109, 6 + h], [109, 6 + h, 118, 6], [118, 6, 127, 6 + h], [127, 6 + h, 136, 6]];
  const doors = findOtherDoors(wallWithOpening(), panels, S);
  assert.equal(doors.length, 1);
  assert.equal(doors[0].kind, 'bifold');
  assert.equal(doors[0].panels, 4);
  assert.equal(otherDoorLabel(doors[0]), 'Bifold door 3/0 (4 panels)');
});

test('an opening that already has a swing door is left alone', () => {
  const doors = findOtherDoors(wallWithOpening(), [[64, 2.25, 100, 2.25]], S, { swingCenters: [[118, 2]] });
  assert.equal(doors.length, 0);
});

test('an empty opening is not a door', () => {
  assert.equal(findOtherDoors(wallWithOpening(), [], S).length, 0);
});
