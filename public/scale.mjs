// Forma scale check: reads the scale printed on a sheet (1/4" = 1'-0") and checks it
// against the sheet's own dimension strings. Neighbouring dimensions on one dimension
// line sit apart by half of each value, so their spacing on the sheet tells the real
// drawing scale. Pure functions, no DOM.
//
// Text items are [s, x, y, w, h] in sheet pixels (see schedule.mjs). pxPerPaperInch is the
// sheet's pixels per paper inch. A scale is paper inches per real foot (1/4" = 0.25).

import { parseDim, parseScale } from './cabinets.mjs';

const S = 0, X = 1, Y = 2, W = 3, H = 4;

// Every printed scale label on the sheet, most frequent first.
export function printedScales(items) {
  const n = new Map();
  for (const t of items) { const v = parseScale(t[S]); if (v) n.set(v, (n.get(v) || 0) + 1); }
  return [...n].sort((a, b) => b[1] - a[1]).map(([scale, labels]) => ({ scale, labels }));
}

// Scale implied by each pair of neighbouring dimensions on a shared dimension line.
// Horizontal strings share a baseline; vertical (rotated) strings share an x.
export function dimensionPairs(items, pxPerPaperInch) {
  const dims = items.map(t => ({ t, v: parseDim(t[S]) })).filter(d => d.v > 0);
  const out = [];
  const scan = (key, along, center) => {
    const groups = new Map();
    for (const d of dims) {
      const k = Math.round(key(d.t) / 1.5) + ':' + Math.round(d.t[H] * 2);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(d);
    }
    for (const g of groups.values()) {
      if (g.length < 2) continue;
      g.sort((a, b) => along(a.t) - along(b.t));
      for (let i = 1; i < g.length; i++) {
        const a = g[i - 1], b = g[i], px = Math.abs(center(b.t) - center(a.t)), inches = (a.v + b.v) / 2;
        if (px < 4) continue;
        out.push({ scale: px / inches * 12 / pxPerPaperInch, a: a.t[S], b: b.t[S] });
      }
    }
  };
  scan(t => t[Y], t => t[X], t => t[X] + t[W] / 2);  // horizontal
  scan(t => t[X], t => -t[Y], t => t[Y] - t[W] / 2); // vertical, text running up the page
  return out;
}

// Check the printed scale(s) against the dimension strings.
//   confirmed: the scale most dimension pairs agree with (within 3%), and how many agree
//   error:     median difference of those pairs, in percent
export function checkScale(items, pxPerPaperInch) {
  if (!items?.length || !(pxPerPaperInch > 0)) return { printed: [], pairs: 0, confirmed: null };
  const printed = printedScales(items), pairs = dimensionPairs(items, pxPerPaperInch);
  const cands = printed.length ? printed.map(p => p.scale) : [];
  const support = cands.map(sc => {
    const near = pairs.filter(p => Math.abs(p.scale / sc - 1) <= 0.03);
    const errs = near.map(p => Math.abs(p.scale / sc - 1) * 100).sort((a, b) => a - b);
    return { scale: sc, agree: near.length, error: errs.length ? Math.round(errs[Math.floor(errs.length / 2)] * 100) / 100 : null };
  }).sort((a, b) => b.agree - a.agree);
  // The scale the dimensions point to, printed or not (to catch a PDF printed at another size).
  const sorted = pairs.map(p => p.scale).sort((a, b) => a - b);
  let modeScale = null, modeCount = 0;
  for (let i = 0, j = 0; i < sorted.length; i++) { while (sorted[j] < sorted[i] * 0.97) j++; let k = i; while (k + 1 < sorted.length && sorted[k + 1] <= sorted[i] * 1.03) k++; if (k - i + 1 > modeCount) { modeCount = k - i + 1; modeScale = sorted[Math.floor((i + k) / 2)]; } }
  const best = support[0];
  const confirmed = best && best.agree >= 3 && best.agree >= modeCount * 0.6 ? best : null;
  return { printed, pairs: pairs.length, support, confirmed, dimensions: { scale: modeScale && Math.round(modeScale * 10000) / 10000, agree: modeCount } };
}

// Feet per sheet pixel for a scale (paper inches per foot).
export const feetPerPixel = (scale, pxPerPaperInch) => 1 / (pxPerPaperInch * scale);

export function scaleLabel(sc) {
  const fr = { 0.0625: '1/16"', 0.09375: '3/32"', 0.125: '1/8"', 0.1875: '3/16"', 0.25: '1/4"', 0.375: '3/8"', 0.5: '1/2"', 0.75: '3/4"', 1: '1"', 1.5: '1 1/2"', 3: '3"' }[sc];
  return (fr || `${Math.round(sc * 1000) / 1000}"`) + " = 1'-0\"";
}
