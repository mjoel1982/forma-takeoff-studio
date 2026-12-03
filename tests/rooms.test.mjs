import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wallLines, roomBaseboard, floorBaseboard } from '../public/rooms.mjs';

// Synthetic plan at 2 px per inch (scale = 1/24 ft per px). Two rooms side by side:
// room A 10' x 12' (240 x 288 px), room B 8' x 12', sharing a wall with a 3' door.
// Walls are drawn as heavy double lines (4.5" thick), notes/dims as thin lines.
const S = 1 / 24, heavy = (x1, y1, x2, y2) => [x1, y1, x2, y2, 1.5, 0, 0], thin = (x1, y1, x2, y2) => [x1, y1, x2, y2, 0.25, 0, 0];
const box = (x0, y0, x1, y1, f) => [f(x0, y0, x1, y0), f(x1, y0, x1, y1), f(x1, y1, x0, y1), f(x0, y1, x0, y0)];
const segs = [
  // outside faces and inside faces of the exterior walls
  ...box(91, 91, 549, 389, heavy), ...box(100, 100, 540, 380, heavy),
  // shared wall at x 340..349 with a door opening from y 200 to y 272 (3')
  heavy(340, 100, 340, 200), heavy(349, 100, 349, 200), heavy(340, 200, 349, 200),
  heavy(340, 272, 340, 380), heavy(349, 272, 349, 380), heavy(340, 272, 349, 272),
  // door: leaf from the hinge into room B and its swing (a curve, kept as its chord)
  [349, 272, 421, 272, 0.75, 0, 0], [421, 272, 349, 200, 0.25, 0, 1],
  // 24" deep base cabinets along room A's top wall, 6' long (counter front line)
  heavy(120, 148, 264, 148), heavy(120, 100, 120, 148), heavy(264, 100, 264, 148),
  // lots of thin lines (dimensions, hatching) set the "thin" weight; one crosses room A
  ...Array.from({ length: 60 }, (_, i) => thin(600 + i, 0, 600 + i, 50)), thin(150, 300, 300, 300),
  // a light grey line is ignored
  [100, 240, 340, 240, 1.5, 1, 0],
];

test('splits wall lines from door swings', () => {
  const { walls, doors } = wallLines(segs);
  assert.equal(doors.length, 3); // swing chord, leaf, and the short wall end at the hinge
  assert.ok(walls.length >= 14);
  assert.ok(!walls.some(w => w[1] === 240 && w[3] === 240)); // light line dropped
});

test('measures room baseboard, leaving out the doorway and the cabinet front', () => {
  const { walls, doors } = wallLines(segs);
  const texts = [['BDRM. 2', 200, 330, 50, 18.8], ['Carpet/', 205, 345, 30, 11], ['Dresser', 160, 250, 30, 11], ["9'-0\" Clg.", 205, 357, 30, 11]];
  const a = roomBaseboard({ walls, doors, width: 650, height: 450, seed: [220, 250], scale: S, texts });
  assert.equal(a.name, 'BDRM. 2');
  // Room A walls: 240 + 288 + 240 + 288 px = 1056 px = 44 ft perimeter.
  // Left out: the 3' doorway (72 px) and the 6' cabinet front (144 px).
  // Baseboard: 44 - 3 (door) - 6 (cabinet front) = 35 ft, plus the two 2' cabinet ends,
  // which read as wall: about 39 ft, less the wall line thickness.
  assert.ok(Math.abs(a.baseboardFeet - 38.5) <= 1.5, 'baseboard ' + a.baseboardFeet);
  assert.ok(a.openingFeet >= 3 && a.openingFeet <= 7.5, 'opening ' + a.openingFeet); // doorway, plus the door swing's edge
  assert.ok(a.cabinetFeet >= 5 && a.cabinetFeet <= 11, 'cabinet ' + a.cabinetFeet);
  assert.ok(Math.abs(a.areaSf - (120 - 12)) <= 6, 'area ' + a.areaSf);
  // Room B is found on its own: the door swing closes the doorway.
  const b = roomBaseboard({ walls, doors, width: 650, height: 450, seed: [470, 320], scale: S });
  assert.ok(Math.abs(b.areaSf - 7.6 * 11.67) <= 12, 'room B area ' + b.areaSf);
});

test('reports a missing scale and a space that runs off the sheet', () => {
  const { walls, doors } = wallLines(segs);
  assert.equal(roomBaseboard({ walls, doors, width: 650, height: 450, seed: [220, 250], scale: 0 }).error, 'scale');
  assert.equal(roomBaseboard({ walls, doors, width: 650, height: 450, seed: [20, 420], scale: S }).error, 'leak');
});

test('a vanity with sinks inside reads as cabinet, and an open-ended wall is not counted twice', () => {
  // Room B (x 349..540, y 100..380) gets a 20" deep vanity on its right wall with two
  // sink outlines inside it, and a short double-line wall stub with no end cap.
  const extra = [
    ...box(500, 150, 540, 300, heavy),
    ...box(510, 170, 525, 200, heavy), ...box(510, 250, 525, 280, heavy),
    heavy(440, 100, 440, 160), heavy(449, 100, 449, 160),
  ];
  const { walls, doors } = wallLines([...segs, ...extra]);
  const b = roomBaseboard({ walls, doors, width: 650, height: 450, seed: [430, 330], scale: S });
  // vanity front: 150 px = 6.25 ft, read as cabinet even with the sinks behind it
  assert.ok(b.cabinetFeet >= 5.5 && b.cabinetFeet <= 7.5, 'cabinet ' + b.cabinetFeet);
  // walls (about 39 ft around) less the doorway and vanity front, plus the vanity ends and
  // both faces of the stub: about 38 ft. Tracing into the stub's hollow would add ~5 ft more.
  assert.ok(b.baseboardFeet >= 31 && b.baseboardFeet <= 41, 'baseboard ' + b.baseboardFeet);
});

test('whole floor: every tagged room in one pass, outside and sheet refs skipped', () => {
  const { walls, doors } = wallLines(segs);
  const texts = [['BDRM. 2', 200, 330, 50, 18.8], ['BATH', 440, 330, 30, 18.8], ['FRONT PORCH', 20, 430, 60, 18.8], ['R3.01', 300, 420, 25, 18.8],
    ...Array.from({ length: 20 }, (_, i) => ['note', 600, 100 + i * 10, 20, 9.5])];
  const res = floorBaseboard({ walls, doors, width: 650, height: 450, scale: S, texts });
  assert.deepEqual(res.rooms.map(r => r.name).sort(), ['BATH', 'BDRM. 2']);
  assert.deepEqual(res.outside, ['FRONT PORCH']);
  const a = res.rooms.find(r => r.name === 'BDRM. 2');
  const one = roomBaseboard({ walls, doors, width: 650, height: 450, seed: [220, 250], scale: S, texts });
  assert.equal(a.baseboardFeet, one.baseboardFeet); // same answer as clicking the room
  assert.equal(floorBaseboard({ walls, doors, width: 650, height: 450, scale: 0, texts }).error, 'scale');
});

test('whole floor without room names: every enclosed space inside the building', () => {
  const { walls, doors } = wallLines(segs);
  const res = floorBaseboard({ walls, doors, width: 650, height: 450, scale: S, texts: [], building: [80, 80, 560, 400], doorSpan: [200, 272] });
  assert.equal(res.untagged, true);
  assert.equal(res.rooms.length, 2);
  assert.ok(res.rooms.every(r => /^Room · /.test(r.name)), res.rooms.map(r => r.name).join(', '));
  const a = res.rooms.find(r => r.tagPoint[0] < 340);
  const one = roomBaseboard({ walls, doors, width: 650, height: 450, seed: [220, 250], scale: S });
  assert.equal(a.baseboardFeet, one.baseboardFeet);
  // with room names on the sheet, the named rooms are used instead
  assert.equal(floorBaseboard({ walls, doors, width: 650, height: 450, scale: S, texts: [['BDRM. 2', 200, 330, 50, 18.8], ['BATH', 440, 330, 30, 18.8], ...Array.from({ length: 20 }, (_, i) => ['note', 600, 100 + i * 10, 20, 9.5])], building: [80, 80, 560, 400] }).untagged, undefined);
});
