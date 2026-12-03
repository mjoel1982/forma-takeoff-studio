import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildBid, bidChecks, bidHtml } from '../public/bid.mjs';

const project = {
  name: 'Smith <Kitchen>',
  sheets: [{ id: 's11', name: 'plan.pdf · 11', scaleSource: 'quarter-preset' }, { id: 's17', name: 'plan.pdf · 17', scaleSource: 'printed 1/2" = 1\'-0", checked against 50 dimensions' }],
  items: [
    { id: 'd1', name: 'E · 2/8 8/0 R', category: 'Interior doors', qty: 1, unit: 'EA', deduction: 0, rate: 250, type: 'count', sheetId: 's11' },
    { id: 'd2', name: 'E · 2/8 8/0 R', category: 'Interior doors', qty: 1, unit: 'EA', deduction: 0, rate: 250, type: 'count', sheetId: 's11' },
    { id: 'd3', name: 'T · 8/0 7/0 O.H. DR.', category: 'Exterior doors', qty: 1, unit: 'EA', deduction: 0, rate: 0, type: 'count', sheetId: 's11' },
    { id: 'c1', name: 'Kitchen - Elevation 1 · base run', category: 'Base cabinets', qty: 9, unit: 'LF', deduction: 0, rate: 400, type: 'length', fixedQty: true, sheetId: 's17' },
    { id: 'molding-cabinet-crown', name: 'Cabinet crown', category: 'Crown molding', qty: 20, unit: 'LF', deduction: 0, rate: 12, type: 'manual', molding: 'cabinet-crown' },
    { id: 'b1', name: 'Baseboard · BDRM. 2', category: 'Baseboard', qty: 52.26, unit: 'LF', deduction: 2.26, rate: 3, type: 'length', fixedQty: true, sheetId: 's11' },
    { id: 't1', name: 'Hall trace', category: 'Baseboard', qty: 10, unit: 'LF', deduction: 0, rate: 3, type: 'length', sheetId: 's11' },
    { id: 'x1', name: 'Haul-off', qty: 1, unit: 'EA', deduction: 0, rate: 150, type: 'manual' },
  ],
  learningExamples: [
    { source: 'schedule', reader: 'rooms', status: 'draft', sourceItemId: 'zz1', sheetId: 's11', corrected: { category: 'Baseboard', unit: 'LF', quantity: 52.26 } },
    { source: 'schedule', reader: 'cabinets', status: 'draft', sourceItemId: 'zz2', sheetId: 's17', corrected: { category: 'Upper cabinets', unit: 'LF', quantity: 9 } },
    { source: 'schedule', reader: 'cabinets', status: 'superseded', sourceItemId: 'zz3' },
    { source: 'ai', status: 'approved', sourceItemId: 'd1' },
  ],
  scheduleReads: [{ mismatches: [{ mark: 'K', schedule: 3, found: 2 }] }],
  moldingSettings: { waste: 10, casingWidth: 3.5, windowStyle: 'stool' },
};

test('groups the estimate by trade, combining identical lines', () => {
  const bid = buildBid(project);
  assert.deepEqual(bid.trades.map(t => t.trade), ['Door store', 'Cabinet shop', 'Trim & molding', 'Other']);
  const doors = bid.trades[0];
  assert.equal(doors.total, 500);
  assert.deepEqual(doors.categories[0].lines.map(l => [l.name, l.qty, l.pieces, l.total, l.sheets]), [['E · 2/8 8/0 R', 2, 2, 500, ['p. 11']]]);
  assert.equal(doors.unpriced, 1);
  const cab = bid.trades[1];
  assert.deepEqual(cab.categories.map(c => c.category), ['Base cabinets', 'Crown molding']); // cabinet crown goes to the cabinet shop
  assert.equal(cab.total, 9 * 400 + 20 * 12);
  const trim = bid.trades[2].categories[0];
  assert.equal(trim.qty.LF, 60); // 52.26 - 2.26 deduction + 10
  assert.equal(bid.grand, 500 + 3840 + 180 + 150);
});

test('lists what to clear before sending', () => {
  const texts = bidChecks(project).map(c => c.text).join('\n');
  assert.match(texts, /1 line has no rate/);
  assert.match(texts, /2 suggestions are on the plans but not in the bid: 1 room baseboard, 1 cabinet runs/);
  assert.match(texts, /p\. 11\)\. Run Check scale/); // the hand trace on an unchecked sheet
  assert.match(texts, /K \(schedule 3, plans 2\)/);
  assert.match(texts, /10% waste/);
  assert.deepEqual(bidChecks({ items: [] }).map(c => c.level), ['good']);
});

test('printable page escapes names and shows totals', () => {
  const html = bidHtml(buildBid(project), { date: new Date(2026, 10, 7), company: 'Forma Cabinetry' });
  assert.match(html, /Smith &lt;Kitchen&gt;/);
  assert.doesNotMatch(html, /Smith <Kitchen>/);
  assert.match(html, /November 7, 2026/);
  assert.match(html, /\$4,670\.00/);
  assert.match(html, /× 2/);
});

test('shows suggestions still waiting on the plans, outside the totals', () => {
  const bid = buildBid(project);
  assert.deepEqual(bid.waiting.map(w => [w.category, w.count, w.qty, w.sheets]), [['Baseboard', 1, { LF: 52.26 }, ['p. 11']], ['Upper cabinets', 1, { LF: 9 }, ['p. 17']]]);
  assert.equal(bid.grand, 500 + 3840 + 180 + 150); // not added to the total
  const html = bidHtml(bid);
  assert.match(html, /Waiting on the plans/);
  assert.match(html, /52\.26 LF/);
});
