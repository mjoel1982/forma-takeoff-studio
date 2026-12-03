import { test } from 'node:test';
import assert from 'node:assert/strict';
import { printedScales, dimensionPairs, checkScale, feetPerPixel, scaleLabel } from '../public/scale.mjs';
import { fmtIn } from '../public/cabinets.mjs';

const PPI = 72; // sheet pixels per paper inch
// A horizontal dimension string drawn at a given scale (paper inches per foot): each value
// is centred over its own segment.
function chain(x0, y, inches, scale, ppi = PPI) {
  const k = ppi * scale / 12, out = []; let x = x0;
  for (const v of inches) { const s = fmtIn(v), w = s.length * 4; out.push([s, x + v * k / 2 - w / 2, y, w, 9.4]); x += v * k; }
  return out;
}
// The same along a vertical dimension line (text rotated to run up the page).
function vchain(x, y0, inches, scale, ppi = PPI) {
  const k = ppi * scale / 12, out = []; let y = y0;
  for (const v of inches) { const s = fmtIn(v), w = s.length * 4; out.push([s, x, y - v * k / 2 + w / 2, w, 9.4]); y -= v * k; }
  return out;
}

test('reads printed scale labels', () => {
  const items = [['1/4" = 1\'-0"', 10, 10, 60, 12], ['1/4" = 1\'-0"', 10, 300, 60, 12], ['1/2" = 1\'-0"', 400, 10, 60, 12], ['Level 1', 0, 0, 30, 12]];
  assert.deepEqual(printedScales(items), [{ scale: 0.25, labels: 2 }, { scale: 0.5, labels: 1 }]);
  assert.equal(scaleLabel(0.25), '1/4" = 1\'-0"');
  assert.equal(feetPerPixel(0.25, 72), 1 / 18);
});

test('confirms the printed scale from horizontal and vertical dimension strings', () => {
  const items = [['1/4" = 1\'-0"', 900, 900, 60, 12],
    ...chain(100, 200, [144, 36, 120, 30, 96], 0.25), ...vchain(80, 800, [132, 48, 150], 0.25),
    // an unrelated table of sizes (like a schedule) must not count
    ['3\' - 0"', 1500, 100, 24, 9.4], ['8\' - 0"', 1560, 100, 24, 9.4]];
  const pairs = dimensionPairs(items, PPI);
  assert.ok(pairs.filter(p => Math.abs(p.scale - 0.25) < 0.005).length >= 6);
  const r = checkScale(items, PPI);
  assert.equal(r.confirmed.scale, 0.25);
  assert.ok(r.confirmed.agree >= 6);
  assert.ok(r.confirmed.error < 1);
});

test('catches a PDF printed at half size', () => {
  // Labels say 1/4", but the sheet was saved at half size, so the drawing measures 1/8".
  const items = [['1/4" = 1\'-0"', 900, 900, 60, 12], ...chain(100, 200, [144, 36, 120, 30, 96, 60], 0.125)];
  const r = checkScale(items, PPI);
  assert.equal(r.confirmed, null);
  assert.ok(Math.abs(r.dimensions.scale - 0.125) < 0.002);
  assert.deepEqual(checkScale([], PPI).confirmed, null);
});
