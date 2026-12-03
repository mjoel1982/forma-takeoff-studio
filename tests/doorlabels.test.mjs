import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDoorLabel, applyDoorLabels, labelRadiusPx } from '../public/doorlabels.mjs';

// Synthetic labels only: no real plan is used here.
test('reads the door type and width from label text', () => {
  assert.deepEqual(parseDoorLabel('2-8 POCKET'), { kind: 'pocket', widthIn: 32 });
  assert.deepEqual(parseDoorLabel("Pocket 2'-8\""), { kind: 'pocket', widthIn: 32 });
  assert.deepEqual(parseDoorLabel('2868 bypass'), { kind: 'bypass', widthIn: 32 });
  assert.deepEqual(parseDoorLabel('3-0 BIFOLD'), { kind: 'bifold', widthIn: 36 });
  assert.deepEqual(parseDoorLabel('Bifold 3/0'), { kind: 'bifold', widthIn: 36 });
  assert.deepEqual(parseDoorLabel('Barn door 30"'), { kind: 'barn', widthIn: 30 });
  assert.deepEqual(parseDoorLabel('Single swing 3068'), { kind: 'swing', widthIn: 36 });
  assert.deepEqual(parseDoorLabel('(2) 2/6 pair'), { kind: 'pair', widthIn: 30 });
  assert.deepEqual(parseDoorLabel('door'), { kind: null, widthIn: null });
  assert.deepEqual(parseDoorLabel(''), { kind: null, widthIn: null });
});

test('a pocket label turns a swing door into a pocket door and keeps its width from the label', () => {
  const swings = [{ kind: 'single', center: [100, 100], widthIn: 36 }];
  const r = applyDoorLabels([{ center: [104, 102], kind: 'pocket', widthIn: 32, text: '2-8 POCKET' }], swings, [], 50);
  assert.equal(r.swings.length, 0, 'the swing arc is dropped');
  assert.equal(r.others.length, 1);
  assert.equal(r.others[0].kind, 'pocket');
  assert.equal(r.others[0].widthIn, 32);
  assert.equal(r.others[0].label, '2-8 POCKET');
});

test('a label on a bifold-shaped find changes it to the labeled type', () => {
  const others = [{ kind: 'bifold', center: [500, 500], widthIn: 36, from: [480, 500], to: [520, 500] }];
  const r = applyDoorLabels([{ center: [498, 503], kind: 'pocket', widthIn: 32, text: '2-8 POCKET' }], [], others, 50);
  assert.equal(r.others.length, 1);
  assert.equal(r.others[0].kind, 'pocket');
  assert.equal(r.others[0].widthIn, 32);
  assert.deepEqual(r.others[0].from, [480, 500], 'the drawn geometry is kept');
});

test('a label far from every door is ignored, and the inputs are not changed', () => {
  const swings = [{ kind: 'single', center: [100, 100], widthIn: 36 }];
  const r = applyDoorLabels([{ center: [900, 900], kind: 'pocket', widthIn: 32, text: 'POCKET' }], swings, [], 50);
  assert.equal(r.swings.length, 1);
  assert.equal(r.others.length, 0);
  assert.equal(swings[0].kind, 'single');
});

test('a swing label keeps the swing door and takes the labeled width', () => {
  const swings = [{ kind: 'single', center: [100, 100], widthIn: 36 }];
  const r = applyDoorLabels([{ center: [100, 100], kind: 'swing', widthIn: 30, text: 'Single swing 3068' }], swings, [], 50);
  assert.equal(r.swings.length, 1);
  assert.equal(r.swings[0].widthIn, 30);
  assert.equal(r.others.length, 0);
});

test('the matching radius is three feet at this scale', () => {
  assert.ok(Math.abs(labelRadiusPx(0.25) - 12) < 1e-9);
  assert.equal(labelRadiusPx(0), 0);
});

// Re-running Find doors on a door that is already marked.
import { relabelWanted } from '../public/doorlabels.mjs';
import { otherDoorLabel } from '../public/otherdoors.mjs';

test('a POCKET label names the door Pocket, not Bypass', () => {
  assert.deepEqual(parseDoorLabel('POCKET'), { kind: 'pocket', widthIn: null });
  assert.deepEqual(parseDoorLabel('PKT 2-8'), { kind: 'pocket', widthIn: 32 });
  const drawn = { kind: 'bypass', widthIn: 55, from: [0, 0], to: [1, 0] };
  const label = { kind: 'pocket', widthIn: null, fromLabel: true, label: 'Pocket (label: POCKET)' };
  assert.equal(otherDoorLabel({ ...drawn, ...label }), 'Pocket (label: POCKET)');
  assert.equal(otherDoorLabel(drawn), 'Bypass door 4/7 · (2) 2/4 panels');
});

test('a label updates a drawn bypass that is already in the estimate', () => {
  const existing = { name: 'Bypass door 4/7 · (2) 2/4 panels', slide: { kind: 'bypass', widthIn: 55 } };
  const found = { kind: 'pocket', fromLabel: true, label: 'Pocket (label: POCKET)' };
  assert.equal(relabelWanted(existing, found), true);
});

test('a label does not change a door the owner set by hand, or one that already has this label', () => {
  const found = { kind: 'pocket', fromLabel: true, label: 'Pocket (label: POCKET)' };
  assert.equal(relabelWanted({ doorKind: 'bypass', slide: { kind: 'bypass' } }, found), false, 'hand-set type is kept');
  assert.equal(relabelWanted({ slide: { kind: 'pocket', label: 'Pocket (label: POCKET)' } }, found), false, 'same label is not redone');
  assert.equal(relabelWanted({ slide: { kind: 'bypass' } }, { kind: 'bypass', fromLabel: false }), false, 'drawn shape alone never relabels');
});
