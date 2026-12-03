// Door labels printed on the plan (for example "2-8 POCKET", "2868 BYPASS", "3-0 BIFOLD", "30 in").
// The printed label is what the door really is, so when one sits next to a door it decides the
// type and the width, even when the drawn shape suggests something else. Pure functions, no DOM.

const KINDS = [
  [/pocket|\bpkt\b/i, 'pocket'],
  [/bypass|sliding/i, 'bypass'],
  [/bi-?fold|bifold/i, 'bifold'],
  [/\bbarn\b/i, 'barn'],
  [/double|french|\bpair\b|\(2\)/i, 'pair'],
  [/swing|single|hinged|\bLH\b|\bRH\b/i, 'swing'],
];

// Reads a door type and width (inches) from the text of a label or a door name.
export function parseDoorLabel(text) {
  const t = String(text || '');
  const kind = (KINDS.find(([re]) => re.test(t)) || [])[1] || null;
  let widthIn = null, m;
  if ((m = /(\d)\s*(?:['’′]\s*-?|-)\s*(\d{1,2})\s*(?:["”″])?/.exec(t)) && Number(m[1]) >= 1 && Number(m[1]) <= 4 && Number(m[2]) < 12) widthIn = Number(m[1]) * 12 + Number(m[2]);
  else if ((m = /\b(\d)(\d)(\d)(\d)\b/.exec(t)) && Number(m[1]) >= 1 && Number(m[1]) <= 4 && Number(m[2]) < 12) widthIn = Number(m[1]) * 12 + Number(m[2]); // 2868 = 2'-8" x 6'-8"
  else if ((m = /\b(\d)\/(\d{1,2})\b/.exec(t)) && Number(m[1]) >= 1 && Number(m[1]) <= 4 && Number(m[2]) < 12) widthIn = Number(m[1]) * 12 + Number(m[2]);
  else if ((m = /\b(\d{2,3})\s*(?:["”″]|in\b)/i.exec(t)) && Number(m[1]) >= 12 && Number(m[1]) <= 120) widthIn = Number(m[1]);
  return { kind, widthIn };
}

const near = (list, c, radius) => {
  let best = -1, bd = Infinity;
  list.forEach((d, k) => { const dd = Math.hypot(d.center[0] - c[0], d.center[1] - c[1]); if (dd < bd) { bd = dd; best = k; } });
  return bd <= radius ? best : -1;
};

// labels: [{ center: [x, y] px, kind, widthIn, text }]; swings: door swings (kind, widthIn, center);
// others: bypass/pocket/barn/bifold finds (kind, widthIn, center, optional from/to).
// A label goes to the nearest door within radius (px). A swing door that the label says is a sliding
// or folding type becomes an 'other' door of that type. Returns new arrays; inputs are not changed.
export function applyDoorLabels(labels, swings, others, radius) {
  const sw = swings.map(d => ({ ...d })), ot = others.map(d => ({ ...d }));
  for (const L of labels || []) {
    if (!L || !L.center || (!L.kind && !L.widthIn)) continue;
    const si = near(sw, L.center, radius), oi = near(ot, L.center, radius);
    if (si < 0 && oi < 0) continue;
    const dS = si < 0 ? Infinity : Math.hypot(sw[si].center[0] - L.center[0], sw[si].center[1] - L.center[1]);
    const dO = oi < 0 ? Infinity : Math.hypot(ot[oi].center[0] - L.center[0], ot[oi].center[1] - L.center[1]);
    if (dS <= dO) {
      const d = sw[si];
      if (L.kind && L.kind !== 'swing' && L.kind !== 'pair') {
        sw.splice(si, 1);
        ot.push({ kind: L.kind, center: d.center, widthIn: L.widthIn || d.widthIn, label: L.text, fromLabel: true });
      } else if (L.widthIn) {
        d.widthIn = L.widthIn; d.label = L.text; d.fromLabel = true;
      }
    } else {
      const d = ot[oi];
      if (L.kind && L.kind !== 'swing' && L.kind !== 'pair') d.kind = L.kind;
      if (L.widthIn) d.widthIn = L.widthIn;
      d.label = L.text; d.fromLabel = true;
    }
  }
  return { swings: sw, others: ot };
}

// Radius for matching a label to a door: 3 feet, in plan pixels at this scale (feet per pixel).
export const labelRadiusPx = scale => (scale > 0 ? 3 / scale : 0);

// Find doors run again on a door that is already marked: a printed label takes over the type and the
// name it describes (for example a POCKET label on a door first found as a bypass). Not used when the
// owner set the door's type by hand (existing.doorKind), or when the door already has this label.
export function relabelWanted(existing, d) {
  if (!d || !d.fromLabel || !d.label || existing?.doorKind) return false;
  const s = existing?.slide || {};
  return s.label !== d.label || s.kind !== d.kind;
}
