// Joins Jay's Rite Cancel burst (Dec 26: data/UniversalEffects/Rite_Cancel_FX/rite_cancel/01..20.png, 640 x 640 cells,
// see-through, with rite_cancel.json and the brief beside them) into one strip at half size, data/effects/rite-burst.png,
// and prints the "burst" block for data/system/effects.json "riteCancel" (holds from the JSON).
//   node scripts/rite-burst-prep.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { decodePng, encodePng } from './png.mjs';

const SRC = 'data/UniversalEffects/Rite_Cancel_FX/rite_cancel/';
const J = JSON.parse(readFileSync(SRC + 'rite_cancel.json', 'utf8'));
const [CW, CH] = J.cell_size, w = CW / 2, h = CH / 2, n = J.cells.length;
const data = new Uint8Array(w * n * h * 4);
J.cells.forEach((c, i) => {
  const im = decodePng(readFileSync(SRC + c.file)), ch = im.data.length / (im.width * im.height);
  if (im.width !== CW || im.height !== CH) throw new Error(c.file + ': not ' + CW + ' x ' + CH);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    // 2 x 2 average, colour weighted by alpha so see-through pixels do not darken the edge
    let r = 0, g = 0, b = 0, a = 0;
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const k = ((y * 2 + dy) * CW + x * 2 + dx) * ch, al = ch > 3 ? im.data[k + 3] : 255;
      r += im.data[k] * al; g += im.data[k + 1] * al; b += im.data[k + 2] * al; a += al;
    }
    const o = (y * w * n + i * w + x) * 4;
    if (a) { data[o] = Math.round(r / a); data[o + 1] = Math.round(g / a); data[o + 2] = Math.round(b / a); data[o + 3] = Math.round(a / 4); }
  }
});
writeFileSync('data/effects/rite-burst.png', encodePng({ width: w * n, height: h, data }));
console.log(JSON.stringify({ sheet: 'rite-burst.png', holds: J.cells.map((c) => c.hold_ticks), burstTick: J.burst_tick,
  sprite: { columns: n, rows: 1, count: n, frameW: w, frameH: h, originX: J.anchor_in_cell[0] / 2, originY: J.anchor_in_cell[1] / 2, scale: 2, additive: true } }));
