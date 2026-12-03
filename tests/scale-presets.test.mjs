import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCALE_PRESETS, presetScale, presetSource, presetName } from '../public/scale-presets.mjs';
import { tracedQty } from '../public/vertex.mjs';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test('the quarter-inch preset keeps the original formula: 4 feet per paper inch', () => {
  close(presetScale('1/4', 72), 4 / 72);
});

test('every preset divides one paper inch into the right number of feet', () => {
  const feetPerInch = { '1/4': 4, '1/8': 8, '3/16': 16 / 3, '3/8': 8 / 3, '1/2': 2, '3/4': 4 / 3, '1': 1 };
  for (const [key, feet] of Object.entries(feetPerInch)) {
    close(presetScale(key, 72) * 72, feet, 1e-9);
  }
});

test('a 10 ft wall drawn at 1/8" = 1\' reads 10 LF', () => {
  // 10 ft at 1/8 in per ft is 1.25 paper inches, which is 90 px at 72 px per inch.
  const item = { type: 'length', points: [[0, 0], [90, 0]] };
  close(tracedQty(item, presetScale('1/8', 72)), 10);
});

test('an unknown preset or a sheet without page size is refused', () => {
  assert.throws(() => presetScale('1/16', 72), /Unknown scale preset/);
  assert.throws(() => presetScale('1/4', 0), /page-size/);
  assert.throws(() => presetScale('1/4', NaN), /page-size/);
});

test('saved scale sources map back to their preset names', () => {
  assert.equal(presetSource('1/4'), 'quarter-preset', 'older projects keep their saved name');
  assert.equal(presetName('quarter-preset'), '¼″ = 1′');
  for (const key of Object.keys(SCALE_PRESETS)) {
    assert.equal(presetName(presetSource(key)), SCALE_PRESETS[key].label, key);
  }
  assert.equal(presetName('calibrated'), null);
  assert.equal(presetName(undefined), null);
});
