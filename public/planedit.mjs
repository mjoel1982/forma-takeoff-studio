import { doorHand } from './doorswings.mjs';

// Changes made to one takeoff item from the plan (the item card), and the clickable area for a door.
// Pure functions, no DOM, so they can be tested.

export const ITEM_FIELDS = ['name', 'category', 'qty', 'rate', 'deduction'];

// Changes one field of an item in place. Returns { ok, message }; when ok is false the item is not changed.
export function editItemField(item, field, raw, categories = []) {
  if (!item || !ITEM_FIELDS.includes(field)) return { ok: false, message: 'That cannot be changed here.' };
  if (field === 'name') {
    const v = String(raw ?? '').trim();
    if (!v) return { ok: false, message: 'Enter a name for this item.' };
    item.name = v.slice(0, 120);
    delete item.planLabel; // the plan shows the new name, not an older short label
    return { ok: true };
  }
  if (field === 'category') {
    if (!categories.includes(raw)) return { ok: false, message: 'Choose a category from the list.' };
    item.category = raw;
    return { ok: true };
  }
  const blank = String(raw ?? '').trim() === '';
  const v = Number(raw);
  if (field === 'qty') {
    if (item.type !== 'count') return { ok: false, message: 'Measured quantities come from the drawing. Change the line on the plan instead.' };
    if (blank || !Number.isFinite(v) || v <= 0) return { ok: false, message: 'Enter a quantity greater than zero.' };
    item.qty = v;
    return { ok: true };
  }
  if (blank || !Number.isFinite(v) || v < 0) return { ok: false, message: 'Enter zero or a positive number.' };
  item[field] = v;
  return { ok: true };
}

// Transparent clickable area for a door. The drawn door (leaf, swing arc, sliding line) does not take
// clicks by itself, so this shape covers it. Returns '' for anything that is not a door.
export function doorHitSvg(item, type, sw, zoom = 1) {
  if (!item || type !== 'count') return '';
  if (item.swing?.length) {
    return item.swing.map(({ hinge: H, strike: S, tip: T }) => {
      const r = Math.hypot(T[0] - H[0], T[1] - H[1]);
      const cross = (T[0] - H[0]) * (S[1] - H[1]) - (T[1] - H[1]) * (S[0] - H[0]);
      return `<path d="M ${H[0]} ${H[1]} L ${T[0]} ${T[1]} A ${r} ${r} 0 0 ${cross > 0 ? 1 : 0} ${S[0]} ${S[1]} Z" fill="transparent" stroke="none" pointer-events="all"/>`;
    }).join('');
  }
  if (item.slide?.from && item.slide?.to) {
    const [a, b] = [item.slide.from, item.slide.to];
    return `<polyline points="${a[0]},${a[1]} ${b[0]},${b[1]}" fill="none" stroke="transparent" stroke-width="${Math.max(sw * 6, 14 / zoom)}" pointer-events="stroke"/>`;
  }
  return '';
}

// The opening of a door on the plan: from the hinge end to the strike end (the door's width).
// Null when the door has no drawing on the plan.
export function doorOpening(item) {
  const leaf = item?.swing?.[0];
  if (leaf?.hinge && leaf?.strike) return { from: [...leaf.hinge], to: [...leaf.strike] };
  if (item?.slide?.from && item?.slide?.to) return { from: [...item.slide.from], to: [...item.slide.to] };
  return null;
}

// One swing leaf for an opening: hinged at opening.from, closed along the opening, open to a tip on the
// side that gives the requested hand (rule is the app's hand rule, 'push' or 'pull'). With no hand, the
// leaf keeps the old tip's direction and length. The hinge and strike never move.
export function swingLeaf(opening, hand, rule = 'push', oldTip = null) {
  const H = opening.from, S = opening.to, L = Math.hypot(S[0] - H[0], S[1] - H[1]) || 1;
  const ux = (S[0] - H[0]) / L, uy = (S[1] - H[1]) / L;
  let w = oldTip ? [oldTip[0] - H[0], oldTip[1] - H[1]] : [-uy * L, ux * L]; // a quarter open, length L
  const leaf = v => ({ hinge: [...H], strike: [...S], tip: [H[0] + v[0], H[1] + v[1]] });
  if (hand && doorHand(leaf(w), rule) !== hand) {
    const p = w[0] * ux + w[1] * uy;   // flip the leaf to the other side of the opening
    w = [2 * p * ux - w[0], 2 * p * uy - w[1]];
  }
  return leaf(w);
}

// What the plan should show for a door of this type on this opening. Swing doors get a leaf, and the hand
// sets which side it opens to. Double doors keep their drawn leaves. Other types get their sliding or
// folding symbol. Returns null when there is no opening to draw on.
export function doorDrawing(opening, kind, hand, current = {}, rule = 'push') {
  if (!opening) return null;
  if (kind === 'swing' || kind === 'pair') {
    if (kind === 'pair' && current.swing?.length) return { swing: current.swing };
    return { swing: [swingLeaf(opening, hand, rule, current.swing?.[0]?.tip || null)] };
  }
  const from = [...opening.from], to = [...opening.to];
  return { slide: { kind, from, to, center: [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2] } };
}

// Distance from a point to a straight wall segment [x1, y1, x2, y2].
function distPointSeg(p, s) {
  const [x1, y1, x2, y2] = s, dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy;
  const t = L2 ? Math.max(0, Math.min(1, ((p[0] - x1) * dx + (p[1] - y1) * dy) / L2)) : 0;
  return Math.hypot(p[0] - (x1 + t * dx), p[1] - (y1 + t * dy));
}

// A door arc the finder did not mark (a miss from swingCandidates), turned into a swing. The hinge is the
// arc's centre. The closed leaf runs to the end of the arc that sits on a wall (the strike), and the open
// leaf goes to the other end. The hand sets which side it opens to. Returns { swing, point, widthIn }.
export function swingFromMiss(miss, hand, scale, walls = [], rule = 'push') {
  if (!miss?.center || !miss.a || !miss.b || !(miss.r > 0)) return null;
  const onWall = p => walls.some(s => distPointSeg(p, s) <= 4);
  let tip = miss.a, strike = miss.b;
  if (!onWall(strike) && onWall(tip)) [tip, strike] = [strike, tip];
  const hinge = miss.center;
  const leaf = swingLeaf({ from: hinge, to: strike }, hand || undefined, rule, tip);
  return { swing: [leaf], point: [(hinge[0] + strike[0]) / 2, (hinge[1] + strike[1]) / 2], widthIn: Math.round(miss.r * scale * 12) };
}
