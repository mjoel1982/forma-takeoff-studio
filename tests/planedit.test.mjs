import { test } from 'node:test';
import assert from 'node:assert/strict';
import { editItemField, doorHitSvg, doorOpening, swingLeaf, doorDrawing, swingFromMiss } from '../public/planedit.mjs';
import { doorHand } from '../public/doorswings.mjs';

// Synthetic items only: no real plan is used here.
const cats = ['Base cabinets', 'Interior doors', 'Other'];
const count = () => ({ id: 'c1', name: 'Door 2/8 RH', category: 'Interior doors', type: 'count', unit: 'EA', qty: 1, rate: 50, deduction: 0, planLabel: 'Door 2/8 RH' });
const line = () => ({ id: 'l1', name: 'Base run', category: 'Base cabinets', type: 'length', unit: 'LF', qty: 12.5, rate: 80, deduction: 0 });

test('a name is trimmed, must not be empty, and drops the old short plan label', () => {
  const i = count();
  assert.deepEqual(editItemField(i, 'name', '  Pocket 2/8  ', cats), { ok: true });
  assert.equal(i.name, 'Pocket 2/8');
  assert.equal(i.planLabel, undefined);
  const before = i.name;
  assert.equal(editItemField(i, 'name', '   ', cats).ok, false);
  assert.equal(i.name, before, 'a rejected name leaves the item as it was');
});

test('a category must come from the list', () => {
  const i = line();
  assert.deepEqual(editItemField(i, 'category', 'Other', cats), { ok: true });
  assert.equal(i.category, 'Other');
  assert.equal(editItemField(i, 'category', 'Made up', cats).ok, false);
  assert.equal(i.category, 'Other');
});

test('a counted quantity must be above zero; a measured one cannot be typed over', () => {
  const c = count();
  assert.equal(editItemField(c, 'qty', '2', cats).ok, true);
  assert.equal(c.qty, 2);
  assert.equal(editItemField(c, 'qty', '0', cats).ok, false);
  assert.equal(editItemField(c, 'qty', '', cats).ok, false);
  assert.equal(c.qty, 2);
  const l = line();
  const r = editItemField(l, 'qty', '40', cats);
  assert.equal(r.ok, false);
  assert.match(r.message, /drawing/);
  assert.equal(l.qty, 12.5);
});

test('rate and deduction take zero or a positive number, not blank or negative', () => {
  const i = line();
  assert.equal(editItemField(i, 'rate', '95.5', cats).ok, true);
  assert.equal(i.rate, 95.5);
  assert.equal(editItemField(i, 'deduction', '0', cats).ok, true);
  assert.equal(i.deduction, 0);
  assert.equal(editItemField(i, 'rate', '', cats).ok, false);
  assert.equal(editItemField(i, 'deduction', '-3', cats).ok, false);
  assert.equal(i.rate, 95.5);
  assert.equal(i.deduction, 0);
});

test('an unknown field or a missing item is refused', () => {
  assert.equal(editItemField(line(), 'points', [], cats).ok, false);
  assert.equal(editItemField(null, 'name', 'x', cats).ok, false);
});

test('a swing door gets a clickable area covering its leaf and swing arc', () => {
  const door = { swing: [{ hinge: [0, 0], strike: [0, 36], tip: [36, 0] }] };
  const svg = doorHitSvg(door, 'count', 4, 1);
  assert.match(svg, /<path d="M 0 0 L 36 0 A 36 36 0 0 [01] 0 36 Z"/);
  assert.match(svg, /pointer-events="all"/);
});

test('a sliding door gets a thick clickable line along its track', () => {
  const svg = doorHitSvg({ slide: { from: [10, 10], to: [50, 10] } }, 'count', 4, 1);
  assert.match(svg, /points="10,10 50,10"/);
  assert.match(svg, /pointer-events="stroke"/);
  assert.match(svg, /stroke-width="24"/);
});

test('only counted items get a door area; lines and empty items get none', () => {
  assert.equal(doorHitSvg({ swing: [{ hinge: [0, 0], strike: [0, 1], tip: [1, 0] }] }, 'length', 4, 1), '');
  assert.equal(doorHitSvg(line(), 'length', 4, 1), '');
  assert.equal(doorHitSvg(null, 'count', 4, 1), '');
});

// Door drawings: the hand moves the swing to the other side; a type change changes the symbol.
const OPEN = { from: [0, 0], to: [36, 0] };
const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

test('the opening of a door is read from its swing leaf or its sliding track', () => {
  assert.deepEqual(doorOpening({ swing: [{ hinge: [0, 0], strike: [36, 0], tip: [0, 36] }] }), { from: [0, 0], to: [36, 0] });
  assert.deepEqual(doorOpening({ slide: { from: [5, 5], to: [41, 5] } }), { from: [5, 5], to: [41, 5] });
  assert.equal(doorOpening({ points: [[1, 1]] }), null);
});

test('RH and LH put the leaf on opposite sides, with the same hinge, strike and length', () => {
  const rh = swingLeaf(OPEN, 'RH', 'push');
  const lh = swingLeaf(OPEN, 'LH', 'push');
  assert.equal(doorHand(rh, 'push'), 'RH');
  assert.equal(doorHand(lh, 'push'), 'LH');
  assert.deepEqual(rh.hinge, lh.hinge);
  assert.deepEqual(rh.strike, lh.strike);
  assert.ok(Math.abs(len(rh.hinge, rh.tip) - 36) < 1e-9);
  assert.ok(Math.abs(len(lh.hinge, lh.tip) - 36) < 1e-9);
  assert.ok(rh.tip[1] * lh.tip[1] < 0, 'the two leaves are on opposite sides of the opening');
});

test('changing hand flips an existing leaf and keeps its length', () => {
  const old = { hinge: [0, 0], strike: [36, 0], tip: [0, -36] }; // drawn on the other side
  const flipped = swingLeaf(OPEN, 'LH', 'push', old.tip);
  assert.equal(doorHand(flipped, 'push'), 'LH');
  assert.ok(Math.abs(len([0, 0], flipped.tip) - 36) < 1e-9);
  const same = swingLeaf(OPEN, 'RH', 'push', [0, 36]);
  assert.deepEqual(same.tip, [0, 36], 'a leaf already on the right side is not moved');
});

test('no hand keeps the drawn leaf as it is', () => {
  const kept = swingLeaf(OPEN, undefined, 'push', [12, -30]);
  assert.deepEqual(kept.tip, [12, -30]);
});

test('the hand rule decides which side is RH', () => {
  const push = swingLeaf(OPEN, 'RH', 'push');
  const pull = swingLeaf(OPEN, 'RH', 'pull');
  assert.equal(doorHand(pull, 'pull'), 'RH');
  assert.notDeepEqual(push.tip, pull.tip, 'the same hand is drawn on the other side under the other rule');
});

test('a swing door changed to pocket is drawn as a pocket, with no swing arc left', () => {
  const dr = doorDrawing(OPEN, 'pocket', null, { swing: [{ hinge: [0, 0], strike: [36, 0], tip: [0, 36] }] });
  assert.equal(dr.swing, undefined);
  assert.equal(dr.slide.kind, 'pocket');
  assert.deepEqual(dr.slide.from, [0, 0]);
  assert.deepEqual(dr.slide.to, [36, 0]);
});

test('a bypass door changed to swing gets a leaf on the side the hand asks for', () => {
  const dr = doorDrawing(OPEN, 'swing', 'LH', { slide: { kind: 'bypass', from: [0, 0], to: [36, 0] } });
  assert.equal(dr.slide, undefined);
  assert.equal(dr.swing.length, 1);
  assert.equal(doorHand(dr.swing[0], 'push'), 'LH');
  assert.ok(Math.abs(len(dr.swing[0].hinge, dr.swing[0].tip) - 36) < 1e-9);
});

test('a double door keeps its drawn leaves, and a door with no opening draws nothing', () => {
  const leaves = [{ hinge: [0, 0], strike: [36, 0], tip: [0, 36] }, { hinge: [72, 0], strike: [36, 0], tip: [72, 36] }];
  assert.deepEqual(doorDrawing(OPEN, 'pair', null, { swing: leaves }).swing, leaves);
  assert.equal(doorDrawing(null, 'pocket', null, {}), null);
});

test('a checked arc becomes a swing: hinge at the centre, strike on the wall, the hand sets the side', () => {
  // Arc around (100,200) from a point in the room (69.8, 237.3) to a point on the top wall (52, 200).
  const miss = { center: [100, 200], r: 48, a: [69.8, 237.3], b: [52, 200] };
  const walls = [[40, 200, 110, 200]];
  const scale = 3 / 48; // 48 px is 3 feet, so the door is 36 inches
  for (const hand of ['RH', 'LH']) {
    const d = swingFromMiss(miss, hand, scale, walls, 'push');
    assert.equal(d.swing.length, 1);
    assert.deepEqual(d.swing[0].hinge, [100, 200]);
    assert.deepEqual(d.swing[0].strike, [52, 200]);
    assert.equal(doorHand(d.swing[0], 'push'), hand);
    assert.ok(Math.abs(Math.hypot(d.swing[0].tip[0] - 100, d.swing[0].tip[1] - 200) - 48) < 0.1);
    assert.equal(d.widthIn, 36);
    assert.deepEqual(d.point, [76, 200], 'the mark goes in the middle of the opening');
  }
});

test('the wall end is found whichever order the arc ends were read in', () => {
  const walls = [[40, 200, 110, 200]];
  const one = swingFromMiss({ center: [100, 200], r: 48, a: [69.8, 237.3], b: [52, 200] }, null, 3 / 48, walls);
  const two = swingFromMiss({ center: [100, 200], r: 48, a: [52, 200], b: [69.8, 237.3] }, null, 3 / 48, walls);
  assert.deepEqual(one.swing[0].strike, two.swing[0].strike);
  assert.deepEqual(one.swing[0].tip, two.swing[0].tip);
  assert.equal(swingFromMiss({ center: [1, 1] }, 'RH', 1, []), null);
});
