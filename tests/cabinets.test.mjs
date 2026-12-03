import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDim, fmtIn, parseScale, findViews, readCabinetSheet, cabinetTotals, cabinetListCsv, segmentsFromOps, shapeFeatures, countFronts, frontTotals } from '../public/cabinets.mjs';

// Synthetic sheet: 72 px per paper inch, views at 1/2" = 1'-0" -> 3 px per real inch.
const PPI = 72, K = 3, H = 9.4;
// Place a chain of box widths (inches) starting at x0 on baseline y, like CAD does:
// each dimension text is centered over its segment.
function chain(x0, y, widths) {
  const out = []; let x = x0;
  for (const w of widths) { const txt = fmtIn(w), tw = txt.length * 4; out.push([txt, x + (w * K) / 2 - tw / 2, y, tw, H]); x += w * K; }
  return out;
}
const title = (s, x, y) => [[s, x, y, s.length * 7, 12.5], ['1/2" = 1\'-0"', x + 3, y + 14, 61, 12.5]];

const sheet = [
  // Kitchen elevation: uppers 3 x 36, bases 30 + DW 24 + 36 + filler 1 1/2", overall dims under each row.
  ...chain(1000, 300, [36, 36, 36]), ['9\' - 0"', 1150, 320, 24, H],
  ...chain(1000, 660, [30, 24, 36]), ['7\' - 7 1/2"', 1120, 682, 30, H], ['1 1/2" Filler', 1240, 676, 47, H],
  ['DW', 1100, 560, 16, 11],
  ...title('Kitchen - Elevation 1', 990, 725),
  // Two unrelated ceiling heights on one baseline must not become a run.
  ['9\' - 0"', 1004, 499, 24, H], ['9\' - 0"', 1416, 499, 24, H],
  // A run whose boxes do not add up to its printed overall.
  ...chain(400, 1300, [24, 24, 18]), ['6\' - 0"', 480, 1322, 24, H],
  ...title('Bath 2 - Elevation', 390, 1380),
  // Floor plan dimensions are not cabinet runs.
  ...chain(2000, 300, [48, 49, 60]),
  ...title('Kitchen - Enlarged Plan', 1990, 725),
  // Building elevations at 1/4" are skipped.
  ['Front Elevation', 2000, 1600, 90, 12.5], ['1/4" = 1\'-0"', 2003, 1614, 61, 12.5],
];

test('parses feet-inch dimensions and scales', () => {
  assert.equal(parseDim('33\' - 7 3/4"'), 403.75);
  assert.equal(parseDim('10 1/4"'), 10.25);
  assert.equal(parseDim('0"'), 0);
  assert.equal(parseDim('Level 1 - Plan'), null);
  assert.equal(fmtIn(403.75), '33\' - 7 3/4"');
  assert.equal(parseScale('1/2" = 1\'-0"'), 0.5);
  assert.equal(parseScale('3/4" = 1\'-0"'), 0.75);
  assert.deepEqual(findViews(sheet).map(v => v.name), ['Kitchen - Elevation 1', 'Bath 2 - Elevation', 'Kitchen - Enlarged Plan', 'Front Elevation']);
});

test('reads base and upper runs, leaves out appliances, checks the overall', () => {
  const els = readCabinetSheet(sheet, PPI);
  assert.deepEqual(els.map(e => e.view), ['Kitchen - Elevation 1', 'Bath 2 - Elevation']);
  const [k, b] = els;
  assert.deepEqual(k.rows.map(r => r.row), ['upper', 'base']);
  assert.deepEqual(k.rows[0].boxes.map(x => x.inches), [36, 36, 36]);
  assert.equal(k.rows[0].ok, true);
  const base = k.rows[1];
  assert.deepEqual(base.boxes.map(x => x.appliance), [null, 'DW', null]);
  assert.deepEqual(base.fillers, [1.5]);
  assert.equal(base.runInches, 91.5);
  assert.equal(base.cabinetInches, 67.5);
  assert.equal(base.ok, true);
  assert.equal(b.rows[0].ok, false);
  const t = cabinetTotals(els);
  assert.equal(t.base, 67.5 + 66);
  assert.equal(t.upper, 108);
  assert.equal(t.appliances, 1);
  assert.equal(t.checks, 1);
});

test('cabinet CSV lists every box and is formula-safe', () => {
  const els = readCabinetSheet(sheet, PPI).map(e => ({ ...e, sheetName: '=bad' }));
  const csv = cabinetListCsv('Job', els);
  assert.match(csv, /"'=bad","Kitchen - Elevation 1","Base","2","24","2' - 0""","DW"/);
  assert.match(csv, /"filler","1.5"/);
  assert.equal(csv.split('\r\n').length, 2 + 3 + 3 + 1 + 3);
});

test('no pixel density or no views means nothing is read', () => {
  assert.deepEqual(readCabinetSheet(sheet, 0), []);
  assert.deepEqual(readCabinetSheet(chain(0, 100, [36, 36, 36]), PPI), []);
});

// Line work for the base row of the synthetic kitchen (3 px per inch, floor near y = 650).
const dashed = (x1, y1, x2, y2, dash = 4, gap = 3) => {
  const len = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / len, uy = (y2 - y1) / len, out = [];
  for (let t = 0; t < len; t += dash + gap) { const e = Math.min(len, t + dash); out.push([x1 + ux * t, y1 + uy * t, x1 + ux * e, y1 + uy * e]); }
  return out;
};
const rect = (x, y, w, h) => [[x, y, x + w, y], [x + w, y, x + w, y + h], [x + w, y + h, x, y + h], [x, y + h, x, y]];
// Door swing mark: lines from the hinge-side corners to the middle of the latch side.
const door = (hingeX, latchX, top, bottom) => [...dashed(hingeX, top, latchX, (top + bottom) / 2), ...dashed(latchX, (top + bottom) / 2, hingeX, bottom)];
const lines = [
  // 30" box (x 1000-1090): one drawer (wide pull) over two doors with tall pulls.
  ...rect(1040, 556, 12, 1.5),
  ...door(1000, 1044, 570, 640), ...door(1090, 1046, 570, 640),
  ...rect(1040, 575, 1.5, 12), ...rect(1049, 575, 1.5, 12),
  // 36" box (x 1162-1270): a stack of three drawers, no doors.
  ...rect(1210, 560, 12, 1.5), ...rect(1210, 590, 12, 1.5), ...rect(1210, 620, 12, 1.5),
  // Solid diagonal hatching is not a door.
  [1100, 600, 1150, 560], [1100, 560, 1150, 600],
];

test('reads door swing marks and pulls from line work', () => {
  const shapes = shapeFeatures(lines);
  assert.equal(shapes.chevrons.length, 2);
  assert.equal(shapes.pulls.length, 6);
  const els = countFronts(readCabinetSheet(sheet, PPI), shapes);
  const base = els[0].rows[1].boxes;
  assert.deepEqual(base.map(b => [b.doors, b.drawers]), [[2, 1], [0, 0], [0, 3]]);
  const t = frontTotals([els[0]]);
  assert.equal(t.baseDoors, 2);
  assert.equal(t.baseDrawers, 4);
});

test('turns a pdf.js operator list into stroked segments', () => {
  const OPS = { save: 1, restore: 2, transform: 3, constructPath: 4, stroke: 5, endPath: 6, moveTo: 10, lineTo: 11, rectangle: 12, curveTo: 13, closePath: 14, fill: 7 };
  const vp = { convertToViewportPoint: (x, y) => [x * 2, 100 - y * 2] };
  const segs = segmentsFromOps(
    [OPS.save, OPS.transform, OPS.constructPath, OPS.stroke, OPS.restore, OPS.constructPath, OPS.fill],
    [null, [1, 0, 0, 1, 10, 0], [[OPS.moveTo, OPS.lineTo], [0, 0, 5, 0]], null, null, [[OPS.rectangle], [0, 0, 1, 1]], null],
    OPS, vp);
  assert.deepEqual(segs, [[20, 100, 30, 100, 1, 0, 0, '']]); // translated line kept (width, not light, not a curve, no colour set); filled rectangle ignored
});
