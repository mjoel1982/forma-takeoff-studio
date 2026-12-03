// Builds public/demo/forma-demo-plan.pdf: a small, made-up two-bedroom house drawn the
// way CAD software exports plans (real text, heavy wall lines, door swings, schedules,
// dimension strings), so every Forma reader has something to work with.
//   node scripts/make-demo-plan.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PW = 2592, PH = 1728; // 36" x 24" sheet, in points
const esc = s => String(s).replace(/[\\()]/g, m => '\\' + m);

function page() {
  const ops = [];
  const Y = y => PH - y; // draw with y going down
  const P = {
    w: v => ops.push(`${v} w`),
    dash: (on, off) => ops.push(on ? `[${on} ${off}] 0 d` : '[] 0 d'),
    line: (x1, y1, x2, y2) => ops.push(`${x1.toFixed(2)} ${Y(y1).toFixed(2)} m ${x2.toFixed(2)} ${Y(y2).toFixed(2)} l S`),
    rect: (x, y, w, h) => ops.push(`${x.toFixed(2)} ${Y(y + h).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`),
    curve: (x0, y0, x1, y1, x2, y2, x3, y3) => ops.push(`${x0.toFixed(2)} ${Y(y0).toFixed(2)} m ${x1.toFixed(2)} ${Y(y1).toFixed(2)} ${x2.toFixed(2)} ${Y(y2).toFixed(2)} ${x3.toFixed(2)} ${Y(y3).toFixed(2)} c S`),
    text: (s, x, y, size = 8) => ops.push(`BT /F1 ${size} Tf ${x.toFixed(2)} ${Y(y).toFixed(2)} Td (${esc(s)}) Tj ET`),
    textC: (s, x, y, size = 8) => P.text(s, x - s.length * size * 0.28, y, size),
    textUp: (s, x, y, size = 8) => ops.push(`BT /F1 ${size} Tf 0 1 -1 0 ${x.toFixed(2)} ${Y(y).toFixed(2)} Tm (${esc(s)}) Tj ET`),
  };
  return { P, ops };
}

const ftin = inches => { const f = Math.floor(inches / 12), i = Math.round(inches - f * 12); return `${f}' - ${i}"`; };

// Title block shared by both sheets.
function titleBlock(P, number, title) {
  P.w(0.25); P.rect(36, 36, PW - 72, PH - 72); P.rect(PW - 300, 36, 264, PH - 72);
  P.text('Forma Demo House', PW - 285, 90, 16); P.text('Sample plan for trying Forma Takeoff Studio', PW - 285, 112, 8);
  P.text('Not a real project. Made-up dimensions.', PW - 285, 126, 8);
  P.text(title, PW - 285, PH - 180, 12); P.text('SHEET NUMBER:', PW - 285, PH - 120, 6); P.text(number, PW - 285, PH - 80, 28);
  for (let i = 0; i < 12; i++) P.line(PW - 290, 160 + i * 14, PW - 50, 160 + i * 14); // note lines (thin)
}

// ---------- Sheet A1: floor plan, 1/4" = 1'-0" (18 pt per foot) ----------
function floorPlan() {
  const { P, ops } = page();
  const ox = 260, oy = 340, F = 18, I = F / 12; // origin, pt per foot, pt per inch
  const X = ft => ox + ft * F, Yp = ft => oy + ft * F;
  titleBlock(P, 'A1', 'Floor plan, schedules');
  // Exterior walls: 40' x 28', 6" thick (outer face to inner face)
  P.w(1.6);
  P.rect(X(0), Yp(0), 40 * F, 28 * F);
  // inner face of exterior walls, broken at the front door (x 6..9 on the bottom wall)
  const t = 6 * I;
  P.line(X(0) + t, Yp(0) + t, X(40) - t, Yp(0) + t);
  P.line(X(40) - t, Yp(0) + t, X(40) - t, Yp(28) - t);
  P.line(X(0) + t, Yp(0) + t, X(0) + t, Yp(28) - t);
  P.line(X(0) + t, Yp(28) - t, X(6), Yp(28) - t); P.line(X(9), Yp(28) - t, X(40) - t, Yp(28) - t);
  P.line(X(6), Yp(28) - t, X(6), Yp(28)); P.line(X(9), Yp(28) - t, X(9), Yp(28)); // jambs
  // outer face also opens at the door
  // Interior walls, 4 1/2" thick, as two faces with caps at openings.
  const wallH = (y, x1, x2) => { P.line(X(x1), Yp(y), X(x2), Yp(y)); P.line(X(x1), Yp(y) + 4.5 * I, X(x2), Yp(y) + 4.5 * I); };
  const wallV = (x, y1, y2) => { P.line(X(x), Yp(y1), X(x), Yp(y2)); P.line(X(x) + 4.5 * I, Yp(y1), X(x) + 4.5 * I, Yp(y2)); };
  const capH = (y, x) => P.line(X(x), Yp(y), X(x), Yp(y) + 4.5 * I);
  const capV = (x, y) => P.line(X(x), Yp(y), X(x) + 4.5 * I, Yp(y));
  // wall between bedrooms/bath (top row) and living/kitchen, at y = 13', with three doors
  const doorsAt = [[3, 5.67], [15, 17.5], [27, 29.67]]; // bedroom 1, bath, bedroom 2 openings (x from..to)
  let x = 0.5;
  for (const [a, b] of doorsAt) { wallH(13, x, a); capH(13, a); capH(13, b); x = b; }
  wallH(13, x, 39.5);
  // walls between bedroom 1 | bath | bedroom 2
  wallV(14, 0.5, 13); wallV(22, 0.5, 13);
  // wall between living and kitchen at x = 24', with a 3'-0" cased opening (y 19..22)
  wallV(24, 13.375, 19); capV(24, 19); capV(24, 22); wallV(24, 22, 27.5);
  // Door leaves and swings (curves), 1 1/2" leaves drawn as single lines.
  P.w(0.5);
  const swing = (hx, hy, r, ax, ay, bx, by) => { // quarter arc around the hinge from (ax,ay) to (bx,by)
    const k = 0.5523;
    P.line(hx, hy, ax, ay);
    P.curve(ax, ay, ax + (bx - hx) * k, ay + (by - hy) * k, bx + (ax - hx) * k, by + (ay - hy) * k, bx, by);
  };
  // bedroom doors swing up into the rooms, hinged on the left jamb
  for (const [a, b] of doorsAt) { const hx = X(a), hy = Yp(13), r = (b - a) * F; swing(hx, hy, r, hx, hy - r, hx + r, hy); }
  // front door, 3'-0", swings up into the living room
  swing(X(6), Yp(28) - t, 3 * F, X(6), Yp(28) - t - 3 * F, X(9), Yp(28) - t);
  // Kitchen base cabinets along the right wall: 24" deep, from y 15' to 26'
  P.w(0.9);
  P.line(X(40) - t - 24 * I, Yp(15), X(40) - t - 24 * I, Yp(26)); P.line(X(40) - t - 24 * I, Yp(15), X(40) - t, Yp(15)); P.line(X(40) - t - 24 * I, Yp(26), X(40) - t, Yp(26));
  P.w(0.25); P.rect(X(38.6), Yp(18), 14, 22); P.rect(X(38.6), Yp(18) + 24, 14, 22); // sink bowls (thin)
  // Bath: tub and vanity (thin fixtures)
  P.rect(X(14.5), Yp(0.5), 7.5 * F - 4.5 * I, 30 * I); P.rect(X(19.5), Yp(9), 2 * F, 21 * I);
  // Room tags (12 pt) and finishes (6 pt)
  const tag = (s, cx, cy) => { P.textC(s, X(cx), Yp(cy), 12); P.textC('Carpet/', X(cx), Yp(cy) + 12, 6); P.textC("9'-0\" Clg.", X(cx), Yp(cy) + 20, 6); };
  tag('BEDROOM 1', 7, 6); tag('BATH', 18, 6); tag('BEDROOM 2', 31, 6); tag('LIVING', 11, 20); tag('KITCHEN', 31, 20);
  // Door tags (8 pt letters in a circle)
  const dtag = (s, x, y) => { P.w(0.25); P.curve(x - 7, y, x - 7, y - 9, x + 7, y - 9, x + 7, y); P.curve(x + 7, y, x + 7, y + 9, x - 7, y + 9, x - 7, y); P.textC(s, x, y + 3, 8); };
  dtag('B', X(4.3), Yp(14.6)); dtag('C', X(16.2), Yp(14.6)); dtag('B', X(28.3), Yp(14.6)); dtag('A', X(7.5), Yp(26.6)); dtag('D', X(25.6), Yp(20.5));
  // Dimension string across the top: 14' + 8' + 18' = 40' (6 pt text centred on segments)
  P.w(0.25);
  const dimY = Yp(0) - 30, cuts = [0, 14, 22, 40];
  P.line(X(0), dimY, X(40), dimY);
  for (const c of cuts) { P.line(X(c), dimY - 5, X(c), dimY + 5); P.line(X(c) - 3, dimY + 3, X(c) + 3, dimY - 3); }
  for (let i = 1; i < cuts.length; i++) { const v = (cuts[i] - cuts[i - 1]) * 12; P.textC(ftin(v), (X(cuts[i]) + X(cuts[i - 1])) / 2, dimY - 3, 6); }
  P.line(X(0), dimY - 22, X(40), dimY - 22); P.textC(ftin(480), X(20), dimY - 25, 6);
  // Second string along the bottom: 24' + 16' = 40'
  const dimB = Yp(28) + 30;
  P.line(X(0), dimB, X(40), dimB);
  for (const c of [0, 24, 40]) { P.line(X(c), dimB - 5, X(c), dimB + 5); P.line(X(c) - 3, dimB + 3, X(c) + 3, dimB - 3); }
  P.textC(ftin(288), X(12), dimB - 3, 6); P.textC(ftin(192), X(32), dimB - 3, 6);
  // View title and scale
  P.text('Floor Plan', X(0), Yp(28) + 80, 12); P.text('1/4" = 1\'-0"', X(0) + 3, Yp(28) + 94, 9);
  // ---- Door schedule ----
  const sx = 1300, sy = 380, rowH = 16, cols = [['Mark', 0], ['Item Description', 45], ['Width', 150], ['Height', 205], ['Hand', 260], ['Count', 305], ['Comments', 360]];
  P.text('Door Schedule', sx + 150, sy - 20, 10);
  P.w(0.25); P.rect(sx - 6, sy - 12, 470, rowH * 7);
  for (const [h, dx] of cols) P.text(h, sx + dx, sy, 6.5);
  const doors = [['A', '3/0 6/8 L', 36, 80, 'L', 1, 'Exterior Door'], ['B', '2/8 6/8 L', 32, 80, 'L', 2, 'Interior Door'], ['C', '2/6 6/8 L', 30, 80, 'L', 1, 'Interior Door'], ['D', '3/0 6/8 C.O.', 36, 80, 'N', 1, 'Case Opening']];
  doors.forEach((d, i) => { const y = sy + rowH * (i + 1.5); P.line(sx - 6, y - 12, sx + 464, y - 12); [d[0], d[1], ftin(d[2]), ftin(d[3]), d[4], String(d[5]), d[6]].forEach((v, k) => P.text(v, sx + cols[k][1], y, 6.5)); });
  P.text('Grand total: 5', sx, sy + rowH * 6, 6.5);
  // ---- Window schedule (no window tags on this demo plan) ----
  const wx = 1300, wy = 620, wcols = [['Mark', 0], ['Width', 50], ['Height', 110], ['Count', 170], ['Type', 230]];
  P.text('Window Schedule', wx + 110, wy - 20, 10);
  P.rect(wx - 6, wy - 12, 330, rowH * 4.5);
  for (const [h, dx] of wcols) P.text(h, wx + dx, wy, 6.5);
  [['1', 36, 48, 4, 'Single Hung'], ['2', 24, 36, 1, 'Fixed Glass']].forEach((w, i) => { const y = wy + rowH * (i + 1.5); [w[0], ftin(w[1]), ftin(w[2]), String(w[3]), w[4]].forEach((v, k) => P.text(v, wx + wcols[k][1], y, 6.5)); });
  P.text('Grand total: 5', wx, wy + rowH * 4, 6.5);
  // thin hatch in the title area keeps "thin" the most common line weight
  P.w(0.25); for (let i = 0; i < 80; i++) P.line(1300 + i * 6, 1500, 1310 + i * 6, 1490);
  return ops.join('\n');
}

// ---------- Sheet A2: kitchen elevation, 1/2" = 1'-0" (3 pt per inch) ----------
function elevation() {
  const { P, ops } = page();
  const I = 3, ox = 400, floor = 1100, X = inch => ox + inch * I, Yh = inch => floor - inch * I;
  titleBlock(P, 'A2', 'Kitchen elevation');
  P.w(0.9); P.line(ox - 40, floor, X(132) + 40, floor); // floor line
  const base = [[18, 'stack'], [36, 'sink'], [24, 'DW'], [36, 'base'], [18, 'one']];
  const upper = [[18, 1], [36, 2], [24, 2], [36, 2], [18, 1]];
  const pull = (x, y, horiz) => { P.w(0.5); horiz ? P.rect(x - 6, y - 0.75, 12, 1.5) : P.rect(x - 0.75, y - 6, 1.5, 12); };
  const door = (x0, x1, top, bottom, hingeLeft) => { // dashed swing mark, apex on the latch side
    P.w(0.25); P.dash(3, 2);
    const hx = hingeLeft ? x0 : x1, lx = hingeLeft ? x1 : x0, my = (top + bottom) / 2;
    P.line(hx, top, lx, my); P.line(lx, my, hx, bottom); P.dash(0);
  };
  // Base run: 34 1/2" boxes on a 4" toe kick, counter at 36"
  let x = 0;
  P.w(0.9);
  for (const [w, kind] of base) {
    const x0 = X(x) + 1, x1 = X(x + w) - 1, top = Yh(34.5), kick = Yh(4);
    P.w(0.9); P.rect(x0, top, x1 - x0, kick - top);
    if (kind === 'DW') { P.w(0.5); P.rect(x0 + 4, top + 6, x1 - x0 - 8, kick - top - 12); P.textC('DW', (x0 + x1) / 2, Yh(40), 9); }
    else if (kind === 'stack') { for (let k = 0; k < 4; k++) { const t0 = top + k * (kick - top) / 4; P.w(0.5); P.rect(x0 + 2, t0 + 2, x1 - x0 - 4, (kick - top) / 4 - 4); pull((x0 + x1) / 2, t0 + 10, true); } }
    else {
      const dTop = top + 18, mid = (x0 + x1) / 2;
      P.w(0.5); P.rect(x0 + 2, top + 2, x1 - x0 - 4, 14); if (kind !== 'sink') pull(mid, top + 9, true);
      if (kind === 'one') { P.rect(x0 + 2, dTop, x1 - x0 - 4, kick - dTop - 2); door(x0 + 2, x1 - 2, dTop, kick - 2, true); pull(x1 - 8, dTop + 12, false); }
      else { P.rect(x0 + 2, dTop, mid - x0 - 3, kick - dTop - 2); P.rect(mid + 1, dTop, x1 - mid - 3, kick - dTop - 2); door(x0 + 2, mid - 1, dTop, kick - 2, true); door(mid + 1, x1 - 2, dTop, kick - 2, false); pull(mid - 6, dTop + 12, false); pull(mid + 6, dTop + 12, false); }
    }
    x += w;
  }
  P.w(0.9); P.line(X(0), Yh(36), X(132), Yh(36)); P.line(X(0), Yh(34.5), X(132), Yh(34.5)); // counter
  // Upper run: 30" tall, bottom at 54"
  x = 0;
  for (const [w, n] of upper) {
    const x0 = X(x) + 1, x1 = X(x + w) - 1, top = Yh(84), bot = Yh(54), mid = (x0 + x1) / 2;
    P.w(0.9); P.rect(x0, top, x1 - x0, bot - top);
    P.w(0.5);
    if (n === 1) { P.rect(x0 + 2, top + 2, x1 - x0 - 4, bot - top - 4); door(x0 + 2, x1 - 2, top + 2, bot - 2, x === 0 ? false : true); pull(x === 0 ? x1 - 8 : x0 + 8, bot - 14, false); }
    else { P.rect(x0 + 2, top + 2, mid - x0 - 3, bot - top - 4); P.rect(mid + 1, top + 2, x1 - mid - 3, bot - top - 4); door(x0 + 2, mid - 1, top + 2, bot - 2, true); door(mid + 1, x1 - 2, top + 2, bot - 2, false); pull(mid - 6, bot - 14, false); pull(mid + 6, bot - 14, false); }
    x += w;
  }
  // Dimension strings: uppers above, bases below, with overalls
  P.w(0.25);
  const chain = (y, parts, above) => {
    let at = 0; P.line(X(0), y, X(132), y);
    for (const w of [0, ...parts]) { at += w; P.line(X(at), y - 5, X(at), y + 5); P.line(X(at) - 3, y + 3, X(at) + 3, y - 3); }
    at = 0; for (const w of parts) { P.textC(ftin(w), X(at + w / 2), y - 3, 7); at += w; }
    const oy = above ? y - 20 : y + 20; P.line(X(0), oy, X(132), oy); P.textC(ftin(132), X(66), oy - 3, 7);
  };
  chain(Yh(84) - 30, upper.map(u => u[0]), true);
  chain(floor + 30, base.map(b => b[0]), false);
  P.text('Kitchen - Elevation 1', X(0), floor + 90, 12); P.text('1/2" = 1\'-0"', X(0) + 3, floor + 104, 9);
  P.w(0.25); for (let i = 0; i < 80; i++) P.line(1300 + i * 6, 1500, 1310 + i * 6, 1490);
  return ops.join('\n');
}

// ---------- tiny PDF writer ----------
function pdf(contents) {
  const objs = [];
  const add = s => { objs.push(s); return objs.length; };
  const font = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const pagesId = objs.length + 1 + contents.length * 2; // placeholder computed below
  const pageIds = [];
  for (const c of contents) {
    const stream = add(`<< /Length ${Buffer.byteLength(c, 'latin1')} >>\nstream\n${c}\nendstream`);
    pageIds.push(add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /Font << /F1 ${font} 0 R >> >> /Contents ${stream} 0 R >>`));
  }
  const pages = add(`<< /Type /Pages /Kids [${pageIds.map(i => i + ' 0 R').join(' ')}] /Count ${pageIds.length} >>`);
  if (pages !== pagesId) throw Error('pages id');
  const catalog = add(`<< /Type /Catalog /Pages ${pages} 0 R >>`);
  const info = add('<< /Title (Forma Demo House) /Producer (Forma Takeoff Studio demo) >>');
  let out = '%PDF-1.4\n', offs = [];
  objs.forEach((o, i) => { offs.push(Buffer.byteLength(out, 'latin1')); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = Buffer.byteLength(out, 'latin1');
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
  out += `trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}

const outDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'demo');
fs.mkdirSync(outDir, { recursive: true });
const file = path.join(outDir, 'forma-demo-plan.pdf');
fs.writeFileSync(file, pdf([floorPlan(), elevation()]));
console.log('wrote', file);
