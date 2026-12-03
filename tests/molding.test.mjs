import { test } from 'node:test';
import assert from 'node:assert/strict';
import { doorSides, doorCasing, windowRows, windowTrim, cabinetCrown, moldingLines, moldingCsv, settingsOf } from '../public/molding.mjs';
import { parseSchedules } from '../public/schedule.mjs';

const door = (mark, desc, width, height, count, comments, category = 'Interior doors') => ({ mark, desc, width, height, count, comments, category });

test('casing faces follow the door type', () => {
  assert.equal(doorSides(door('A', '3/0 8/0 R', '', '', 1, 'Interior Door')).sides, 2);
  assert.equal(doorSides(door('B', '3/0 6/8 L', '', '', 1, 'Exterior Door', 'Exterior doors')).sides, 1);
  assert.equal(doorSides(door('C', '2/4 Shwr Dr', '', '', 1, 'Casita Water Closet', 'Other')).sides, 0);
  assert.equal(doorSides(door('D', '8/0 7/0 O.H. DR.', '', '', 1, 'Garage Door', 'Exterior doors')).sides, 0);
  assert.equal(doorSides(door('E', '5/0 8/6 C.O.', '', '', 1, 'Case Opening', 'Other')).sides, 2);
});

test('door casing: two legs and a head per face', () => {
  // 3'-0" x 8'-0", casing 3 1/2": legs 2 x 99.5, head 43 -> 242 in per face.
  const [d] = doorCasing([door('L', '3/0 8/0 R', '3\' - 0"', '8\' - 0"', 5, 'Interior Door')]);
  assert.equal(d.perSide, 242);
  assert.equal(d.inches, 242 * 2 * 5);
  const [x] = doorCasing([door('?', 'odd', 'n/a', '8\' - 0"', 1, '')]);
  assert.equal(x.ok, false);
  assert.equal(x.inches, 0);
});

test('window schedule rows and trim styles', () => {
  const H = 12.5, row = (y, cells) => cells.map(([s, x]) => [s, x, y, s.length * 6, H]);
  const items = [['Window Schedule', 2579, 672, 99, H], ['Window Schedules', 2827, 1842, 90, 9.5],
    ...row(695, [['Mark', 2489], ['Width', 2539], ['Height', 2591], ['Count', 2644], ['Type', 2718]]),
    ...row(729, [['1', 2500], ['2\' - 0"', 2539], ['5\' - 0"', 2593], ['3', 2657], ['Fixed Glass', 2699]]),
    ...row(747, [['2', 2500], ['2\' - 6"', 2539], ['5\' - 0"', 2593], ['4', 2657], ['Single Hung', 2698]]),
    ...row(764, [['Grand total: 7', 2489]])];
  const tables = parseSchedules(items, /window\s+schedule/i);
  assert.equal(tables.length, 1);
  const rows = windowRows(tables[0]);
  assert.deepEqual(rows.map(r => [r.mark, r.type, r.count]), [['1', 'Fixed Glass', 3], ['2', 'Single Hung', 4]]);
  const [w] = windowTrim([rows[0]]);
  // 24 x 60, casing 3.5: sides 2 x 63.5 + head 31 = 158; stool 24 + 7 + 3 = 34; apron 31.
  assert.deepEqual([w.casing, w.stool, w.apron], [158 * 3, 34 * 3, 31 * 3]);
  const [f] = windowTrim([rows[0]], { windowStyle: 'frame' });
  assert.deepEqual([f.casing, f.stool, f.apron], [(2 * 67 + 2 * 31) * 3, 0, 0]);
});

test('cabinet crown, estimate lines with waste, and CSV', () => {
  const els = [{ view: 'Kitchen - Elevation 1', rows: [{ row: 'upper', runInches: 108 }, { row: 'base', runInches: 108 }] }];
  const crown = cabinetCrown(els);
  assert.deepEqual(crown.map(c => [c.run, c.returns, c.inches]), [[108, 24, 132]]);
  assert.equal(cabinetCrown(els, { crownReturns: false })[0].inches, 108);
  const doors = doorCasing([door('L', '3/0 8/0 R', '3\' - 0"', '8\' - 0"', 1, 'Interior Door')]);
  const lines = moldingLines({ doors, windows: [], crown });
  assert.deepEqual(lines.map(l => [l.key, l.category, l.netFeet, l.feet]), [['door-casing', 'Casing', 40.33, 44.37], ['cabinet-crown', 'Crown molding', 11, 12.1]]);
  assert.equal(settingsOf({ waste: -5, casingWidth: 'x' }).waste, 10);
  const csv = moldingCsv('=Job', { doors, windows: [], crown });
  assert.match(csv, /^"'=Job"/);
  assert.match(csv, /"Door","L","3\/0 8\/0 R","3' - 0"" x 8' - 0""","1","2","40.33"/);
});

import { itemDoorCasing, doorItemWidth } from '../public/molding.mjs';
test('casing from door lines on the plan: swing, pair, bypass, pocket, exterior', () => {
  const items = [
    { name: 'Door 2/8 RH', category: 'Interior doors' }, { name: 'Door 2/8 LH', category: 'Interior doors' },
    { name: 'Door (2) 3/0 pair', category: 'Interior doors' },
    { name: 'Bypass door 5/4 · (2) 2/8 panels', category: 'Interior doors', slide: { kind: 'bypass', widthIn: 64 } },
    { name: 'Pocket door 3/0', category: 'Interior doors' },
    { name: 'Door 3/0 LH', category: 'Exterior doors' },
  ];
  assert.equal(doorItemWidth(items[2]), 72);
  const g = Object.fromEntries(itemDoorCasing(items, {}).map(x => [x.key, x]));
  assert.equal(g['2/8 door'].count, 2);
  assert.equal(g['2/8 door'].perSide, 2 * (80 + 3.5) + (32 + 7));     // 206"
  assert.equal(g['2/8 door'].inches, 206 * 2 * 2);
  assert.equal(g['6/0 pair'].widthIn, 72);
  assert.equal(g['5/4 bypass'].sides, 2);
  assert.equal(g['3/0 pocket'].kind, 'pocket');
  assert.equal(g['3/0 door ext'].sides, 1);
});
