import { test } from 'node:test';
import assert from 'node:assert/strict';
import { colorLines, runsOf, cabinetStyle, findCabinets } from '../public/cabfind.mjs';

// Synthetic kitchen at 1 px per inch (scale 1/12 ft per px). Walls are black; cabinets are drawn
// in green: a base run along the north wall (wall face y = 0, counter edge y = 24) that turns the
// corner down the west wall (face x = 0, edge x = 24), and a 96" x 42" island. Uppers are dashed.
const S = 1 / 12, G = '0,255,0', K = '0,0,0', M = '255,0,255';
const seg = (x1, y1, x2, y2, c) => [x1, y1, x2, y2, 1, 0, 0, c];
const dashed = (x1, y, x2, c) => { const out = []; for (let x = x1; x < x2; x += 8) out.push(seg(x, y, Math.min(x + 5, x2), y, c)); return out; };
const walls = [[0, 0, 300, 0], [0, 0, 0, 200], [0, -6, 300, -6], [-6, 0, -6, 200]];
const segs = [
  ...walls.map(w => seg(...w, K)),
  seg(24, 24, 144, 24, G), seg(24, 24, 24, 120, G),                 // L-shaped base run
  seg(144, 0, 144, 24, G), seg(0, 120, 24, 120, G),                  // its ends
  seg(60, 4, 84, 4, M), seg(60, 20, 84, 20, M),                      // a sink drawn inside it
  seg(100, 100, 196, 100, G), seg(100, 142, 196, 142, G), seg(100, 100, 100, 142, G), seg(196, 100, 196, 142, G), // island
  ...dashed(160, 13, 280, G),                                        // uppers
  seg(200, 60, 280, 60, G),                                          // a lone green line (not a cabinet)
];
const sheet = { lines: colorLines(segs), walls, scale: S };
const near = (v, want, tol = 2) => Math.abs(v - want) <= tol;

test('dashed lines join into one dashed run, solid lines stay solid', () => {
  const runs = runsOf(sheet.lines);
  const up = runs.find(r => r.h && near(r.c, 13, 0.5));
  assert.ok(up && up.solid < 0.8 && near(up.b - up.a, 115, 6));
  assert.equal(runs.find(r => r.h && near(r.c, 24, 0.5) && r.color === G).solid, 1);
});

test('an outline teaches the pen, the depth and wall or island', () => {
  const base = cabinetStyle([2, 1, 146, 25], sheet);
  assert.equal(base.color, G);                 // the counter edge, not the magenta sink inside
  assert.equal(base.dashed, false);
  assert.equal(base.island, false);
  assert.ok(near(base.depthIn, 24));
  const isl = cabinetStyle([98, 98, 198, 144], sheet);
  assert.equal(isl.island, true);
  assert.ok(near(isl.depthIn, 46, 3));
});

test('finds the L-shaped run (to the corner on both walls) and the island from two outlines', () => {
  const styles = [{ ...cabinetStyle([2, 1, 146, 25], sheet), label: 'Base run' }, { ...cabinetStyle([98, 98, 198, 144], sheet), island: true, label: 'Island base' }];
  const found = findCabinets(sheet, styles);
  const isl = found.filter(f => f.style.island), runs = found.filter(f => !f.style.island);
  assert.equal(isl.length, 1);
  assert.ok(near(isl[0].lengthIn, 96));
  assert.equal(runs.length, 2);
  assert.ok(runs.some(r => near(r.lengthIn, 144)), 'north run measured from the west wall');
  assert.ok(runs.some(r => near(r.lengthIn, 120)), 'west run measured from the north wall');
  assert.ok(!found.some(f => near(f.from[1], 60, 3) || near(f.to[1], 60, 3)), 'the lone line is not a cabinet');
});

test('uppers are found only when an upper (dashed) run was outlined', () => {
  const base = { ...cabinetStyle([2, 1, 146, 25], sheet), label: 'Base run' };
  assert.ok(!findCabinets(sheet, [base]).some(f => f.from[0] >= 159));
  const up = cabinetStyle([158, 0, 282, 14], sheet);
  assert.equal(up.dashed, true);
  const found = findCabinets(sheet, [{ ...up, label: 'Upper run' }]);
  assert.equal(found.length, 1);
  assert.ok(near(found[0].lengthIn, 115, 6));
});

test('a run already outlined or rejected is skipped', () => {
  const st = { ...cabinetStyle([98, 98, 198, 144], sheet), island: true, label: 'Island base' };
  assert.equal(findCabinets(sheet, [st], { skip: [[[95, 95], [200, 95], [200, 146], [95, 146]]] }).length, 0);
});
