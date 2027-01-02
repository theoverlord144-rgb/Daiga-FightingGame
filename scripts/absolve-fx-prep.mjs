// Joins Jay's Absolve effect (Jan 1: data/UniversalEffects/Absolve_FX/absolve_fx/<layer>/01..NN.png, listed in
// absolve_fx.json, brief beside them) into one sheet per layer at half size in data/effects/absolve-fx-<layer>.png,
// four drawings across, and prints each layer's block for data/system/effects.json "absolveFx".
// Light on black, so it is drawn added as light: colour kept, alpha as it came.
//   node scripts/absolve-fx-prep.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { decodePng, encodePng } from './png.mjs';

const SRC = 'data/UniversalEffects/Absolve_FX/absolve_fx/';
const J = JSON.parse(readFileSync(SRC + 'absolve_fx.json', 'utf8'));
const COLS = 4;
for (const name of ['bubble', 'pop', 'burst', 'rings']) {
  const E = J.effects[name], [CW, CH] = E.cell, w = Math.ceil(CW / 2), h = Math.ceil(CH / 2), n = E.frames, rows = Math.ceil(n / COLS);
  const data = new Uint8Array(w * COLS * h * rows * 4);
  for (let i = 0; i < n; i++) {
    const file = String(i + 1).padStart(2, '0') + '.png';
    const im = decodePng(readFileSync(SRC + E.path + '/' + file)), ch = im.data.length / (im.width * im.height);
    if (im.width !== CW || im.height !== CH) throw new Error(name + '/' + file + ': not ' + CW + ' x ' + CH);
    const ox = (i % COLS) * w, oy = Math.floor(i / COLS) * h;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const sx = x * 2 + dx, sy = y * 2 + dy;
        if (sx >= CW || sy >= CH) continue;
        const k = (sy * CW + sx) * ch, al = ch > 3 ? im.data[k + 3] : 255;
        r += im.data[k] * al; g += im.data[k + 1] * al; b += im.data[k + 2] * al; a += al;
      }
      const o = ((oy + y) * w * COLS + ox + x) * 4;
      if (a) { data[o] = Math.round(r / a); data[o + 1] = Math.round(g / a); data[o + 2] = Math.round(b / a); data[o + 3] = Math.round(a / 4); }
    }
  }
  writeFileSync('data/effects/absolve-fx-' + name + '.png', encodePng({ width: w * COLS, height: h * rows, data }));
  console.log(JSON.stringify({ name, at: E.start_tick, hold: J.ticks_per_frame, layer: E.layer,
    sprite: { image: 'absolve-fx-' + name + '.png', columns: COLS, rows, count: n, frameW: w, frameH: h, originX: Math.round(E.anchor_in_cell[0] / 2), originY: Math.round(E.anchor_in_cell[1] / 2), scale: 0.5429, additive: true } }));
}
