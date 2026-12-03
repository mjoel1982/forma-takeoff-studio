import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDoorSchedules, doorRows, findTags, suggestSheets, reconcile, doorCategory, doorListCsv, compactText } from '../public/schedule.mjs';

// Synthetic sheet text laid out like a Revit door schedule: [s, x, y, w, h].
const H = 12.6;
const row = (y, cells) => cells.map(([s, x]) => [s, x, y, s.length * 6, H]);
const schedule = [
  ['Door Schedule', 2445, 39, 90, H],
  ...row(62, [['Mark', 2183], ['Item Description', 2273], ['Width', 2431], ['Height', 2492], ['Hand', 2555], ['Count', 2611], ['Comments', 2698]]),
  ...row(97, [['A', 2193], ['2/4 8/0 PKT', 2285], ['2\' - 4"', 2431], ['8\' - 0"', 2494], ['N', 2566], ['2', 2624], ['Interior Door', 2693]]),
  ...row(114, [['B', 2193], ['2/4 Shwr Dr', 2285], ['2\' - 4"', 2431], ['8\' - 0"', 2494], ['N', 2566], ['1', 2624], ['Shower Door', 2692]]),
  ...row(131, [['E', 2193], ['2/8 8/0 R', 2293], ['2\' - 8"', 2431], ['8\' - 0"', 2494], ['R', 2566], ['3', 2624], ['Interior Door', 2693]]),
  ...row(149, [['T', 2193], ['8/0 7/0 O.H. DR.', 2280], ['8\' - 0"', 2431], ['7\' - 0"', 2494], ['N', 2566], ['1', 2624], ['Garage Door', 2693]]),
  ...row(166, [['Grand total: 7', 2183]]),
  // Unrelated text elsewhere on the sheet must not leak into the table.
  ['A', 300, 120, 7, 20], ['Window Schedule', 2445, 400, 90, H],
];

test('reads a door schedule table by column position', () => {
  const [t] = parseDoorSchedules(schedule);
  assert.equal(t.rows.length, 4);
  assert.equal(t.total, 7);
  const rows = doorRows(t);
  assert.deepEqual(rows.map(r => [r.mark, r.count, r.category]), [['A', 2, 'Interior doors'], ['B', 1, 'Other'], ['E', 3, 'Interior doors'], ['T', 1, 'Exterior doors']]);
  assert.equal(rows[2].desc, '2/8 8/0 R');
  assert.equal(rows[2].hand, 'R');
  assert.equal(rows[2].width, '2\' - 8"');
});

test('finds door tags by mark and shared text size, ignoring other letters', () => {
  const plan = [
    ['A', 100, 100, 7, 9.5], ['A', 400, 100, 7, 9.5], ['E', 600, 300, 7, 9.5], ['E', 800, 300, 7, 9.5], ['E', 900, 500, 7, 9.5],
    ['A', 50, 20, 14, 24],      // grid bubble "A": different size, ignored
    ['Bath', 300, 300, 20, 9.5], // not a mark
  ];
  const { tags, height } = findTags(plan, ['A', 'B', 'E', 'T']);
  assert.equal(height, 9.5);
  assert.equal(tags.length, 5);
  const rec = reconcile(doorRows(parseDoorSchedules(schedule)[0]), tags);
  assert.deepEqual(rec.map(r => [r.mark, r.count, r.found, r.ok]), [['A', 2, 2, true], ['B', 1, 0, false], ['E', 3, 3, true], ['T', 1, 0, false]]);
});

test('suggests plan sheets with enough tags and skips the schedule sheet', () => {
  const ids = suggestSheets([
    { sheetId: 'sched', hasSchedule: true, tags: new Array(40) },
    { sheetId: 'house', tags: new Array(31) },
    { sheetId: 'casita', tags: new Array(9) },
    { sheetId: 'elev', tags: new Array(3) },
  ], 41);
  assert.deepEqual(ids, ['house', 'casita']);
});

test('categories, CSV safety, and pdf.js conversion', () => {
  assert.equal(doorCategory('3/0 6/8 L', 'Exterior Door'), 'Exterior doors');
  assert.equal(doorCategory('5/0 8/6 C.O.', 'Case Opening'), 'Other');
  assert.equal(doorCategory('3/0 8/0 L', 'Mech. Closet'), 'Interior doors');
  const csv = doorListCsv('Job', [{ mark: '=A', desc: 'x', count: 1, found: 1, ok: true }]);
  assert.match(csv, /"'=A"/);
  const vp = { scale: 2, convertToViewportPoint: (x, y) => [x * 2, (100 - y) * 2] };
  assert.deepEqual(compactText([{ str: ' E ', transform: [9.5, 0, 0, 9.5, 10, 90], width: 5 }, { str: '  ', transform: [1, 0, 0, 1, 0, 0] }], vp), [['E', 20, 20, 10, 19]]);
});
