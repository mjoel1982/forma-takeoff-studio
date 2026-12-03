import { test } from 'node:test';
import assert from 'node:assert/strict';
import { swingCandidates, doorsFromSwings, nearestDoor, doorSizeLabel, doorHand } from '../public/doorswings.mjs';

// Sheet at 1.5 px per inch (1/4" = 1'-0" at 72 px per paper inch): scale = 1/18 ft per px.
const S = 1 / 18, line = (x1, y1, x2, y2) => [x1, y1, x2, y2, 1.25, 0, 0];
// A quarter arc around (hx, hy) from angle a0 to a1 (degrees), split into pieces like CAD does.
const arc = (hx, hy, r, a0, a1, pieces = 3) => Array.from({ length: pieces }, (_, i) => {
  const t0 = (a0 + (a1 - a0) * i / pieces) * Math.PI / 180, t1 = (a0 + (a1 - a0) * (i + 1) / pieces) * Math.PI / 180;
  return [hx + r * Math.cos(t0), hy + r * Math.sin(t0), hx + r * Math.cos(t1), hy + r * Math.sin(t1), 1.25, 0, 1];
});
// 2'-8" door (r = 48 px) in a horizontal wall: hinge at (100,200), opening to (148,200), leaf up.
const door1 = [line(100, 200, 100, 152), ...arc(100, 200, 48, -90, 0)];
// 3'-0" pair (two 18" leaves = 27 px each) meeting at (354,200).
const pair = [line(300, 200, 300, 173), ...arc(300, 200, 27, -90, 0), line(354, 200, 354, 173), ...arc(354, 200, 27, -90, -180)];
// Letters and small curves (text drawn as lines) must not count.
const noise = [...arc(500, 500, 3, 0, 90), line(500, 500, 503, 500), line(600, 100, 700, 100)];

test('finds a swing door and marks the middle of its opening', () => {
  const cands = swingCandidates([...door1, ...noise]);
  assert.equal(cands.length, 1);
  const [d] = doorsFromSwings(cands, S);
  assert.equal(d.kind, 'single');
  assert.equal(d.widthIn, 32);
  assert.deepEqual(d.center, [124, 200]);
  assert.equal(doorSizeLabel(d.widthIn), '2/8');
});

test('joins double doors and snaps a nearby point onto the door', () => {
  const doors = doorsFromSwings(swingCandidates([...door1, ...pair]), S);
  const dbl = doors.find(d => d.kind === 'double');
  assert.ok(dbl, 'double door found');
  assert.equal(dbl.widthIn, 36);
  assert.deepEqual(dbl.leaves, [18, 18]);
  assert.deepEqual(nearestDoor(doors, [130, 240], S).center, [124, 200]); // a tag 40 px below the door
  assert.equal(nearestDoor(doors, [900, 900], S), null);
});

test('door sizes depend on the sheet scale', () => {
  const cands = swingCandidates(door1);
  assert.equal(doorsFromSwings(cands, S / 4).length, 0);   // at 4x the detail it would be an 8" "door": dropped
  assert.equal(doorsFromSwings(cands, 0).length, 0);
});

test('door hand from the swing, both rules', () => {
  // door1: hinge at the left end (100,200) of a horizontal opening, opening up (toward y 152).
  // Pull side (above, the side it opens toward), looking down at it: your right is west, where
  // the hinge is → RH by the pull rule. From the push side (below) the hinge is on your left → LH.
  const [d] = doorsFromSwings(swingCandidates(door1), S);
  assert.equal(doorHand(d, 'pull'), 'RH');
  assert.equal(doorHand(d), 'LH'); // default rule: push side
  const mirror = [line(148, 200, 148, 152), ...arc(148, 200, 48, -90, -180)];
  assert.equal(doorHand(doorsFromSwings(swingCandidates(mirror), S)[0], 'pull'), 'LH');
  assert.equal(doorHand(doorsFromSwings(swingCandidates(mirror), S)[0]), 'RH');
  const down = [line(100, 200, 100, 248), ...arc(100, 200, 48, 90, 0)];
  assert.equal(doorHand(doorsFromSwings(swingCandidates(down), S)[0], 'pull'), 'LH');
  assert.equal(doorHand(doorsFromSwings(swingCandidates(down), S)[0]), 'RH');
});

// A door open about 50 degrees (v76): the leaf is not square to the opening, as on a plan crop.
const open50 = (() => {
  const r = 48, deg = 180 - 51, tip = [100 + r * Math.cos(deg * Math.PI / 180), 200 + r * Math.sin(deg * Math.PI / 180)];
  return { tip, leaf: line(100, 200, tip[0], tip[1]), arc: arc(100, 200, r, deg, 180) };
})();

test('a door open about 50 degrees is found, with its hinge, leaf and wall end', () => {
  const cands = swingCandidates([open50.leaf, ...open50.arc]);
  assert.equal(cands.length, 1);
  assert.deepEqual(cands[0].hinge, [100, 200]);
  assert.ok(Math.abs(cands[0].tip[0] - open50.tip[0]) < 0.2 && Math.abs(cands[0].tip[1] - open50.tip[1]) < 0.2);
  assert.ok(Math.abs(cands[0].strike[0] - 52) < 0.2 && Math.abs(cands[0].strike[1] - 200) < 0.2);
  assert.equal(doorsFromSwings(cands, S)[0].widthIn, 32);
});

test('a door-shaped arc with no leaf is recorded as a miss, not dropped', () => {
  const misses = [];
  assert.equal(swingCandidates([...open50.arc, ...noise], 8, 400, misses).length, 0);
  assert.equal(misses.length, 1);
  assert.ok(Math.hypot(misses[0].center[0] - 100, misses[0].center[1] - 200) < 0.5);
  assert.ok(Math.abs(misses[0].r - 48) < 0.5);
  assert.ok(misses[0].span >= 45 && misses[0].span <= 55, 'about 51 degrees');
});

test('finished doors and noise are not recorded as misses', () => {
  const misses = [];
  swingCandidates([...door1, ...noise], 8, 400, misses);
  assert.deepEqual(misses, []);
});

// The leaf can stop a few pixels short of the arc's end, as a CAD drawing often does (v77).
test('a leaf that stops a few pixels short of its arc is still joined to it', () => {
  const r = 48, leafDeg = 135, arcFrom = 129;   // the arc ends 6 degrees (about 5 px) before the leaf
  const tip = [100 + r * Math.cos(leafDeg * Math.PI / 180), 200 + r * Math.sin(leafDeg * Math.PI / 180)];
  const segs = [line(100, 200, tip[0], tip[1]), ...arc(100, 200, r, arcFrom, 180)];
  assert.equal(swingCandidates(segs).length, 1);
});

// A 45-degree door drawn the way the Starin plan is drawn: the closed leaf lies along the opening, and the
// open leaf and arc run to the other side. The end that sits on a wall is the strike, whichever leaf comes first (v77).
test('the wall end of the opening is the strike, the free end is the tip', () => {
  const r = 48, tipDeg = 135, tip = [100 + r * Math.cos(tipDeg * Math.PI / 180), 200 + r * Math.sin(tipDeg * Math.PI / 180)];
  const segs = [line(100, 200, 52, 200), line(100, 200, tip[0], tip[1]), ...arc(100, 200, r, tipDeg, 180)];
  const walls = [[20, 200, 52, 200], [100, 200, 140, 200]];   // wall ends at (52,200); the opening is the gap
  const [d] = swingCandidates(segs, 8, 400, null, walls);
  assert.deepEqual(d.hinge, [100, 200]);
  assert.deepEqual(d.strike, [52, 200]);
  assert.ok(Math.hypot(d.tip[0] - tip[0], d.tip[1] - tip[1]) < 0.2, 'the open leaf end is the tip');
});
