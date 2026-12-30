// Lays Jay's Awakening aura cells (Dec 30: data/UniversalEffects/Awakening_FX/<name>/NN.png + <name>.json, brief beside
// them) out as a grid, six across, in data/effects/, and prints each sheet block for data/system/awakening.json.
// The cells are already half size (the brief's draw_scale 2).
//   node scripts/awakening-fx-prep.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { decodePng, encodePng } from './png.mjs';

const SRC = 'data/UniversalEffects/Awakening_FX/', COLS = 6;
for (const [name, out] of [['awakening_aura_ignite', 'awakening-ignite.png'], ['awakening_aura_loop', 'awakening-loop.png']]) {
  const J = JSON.parse(readFileSync(SRC + name + '/' + name + '.json', 'utf8'));
  const cells = J.frames.map((f) => decodePng(readFileSync(SRC + name + '/' + f.file)));
  const w = cells[0].width, h = cells[0].height, rows = Math.ceil(cells.length / COLS);
  const data = new Uint8Array(w * COLS * h * rows * 4);
  cells.forEach((im, i) => {
    if (im.width !== w || im.height !== h) throw new Error(name + ' cell ' + (i + 1) + ': not ' + w + ' x ' + h);
    const ch = im.data.length / (w * h), ox = (i % COLS) * w, oy = Math.floor(i / COLS) * h;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = (y * w + x) * ch, o = ((oy + y) * w * COLS + ox + x) * 4;
      data[o] = im.data[k]; data[o + 1] = im.data[ch > 2 ? k + 1 : k]; data[o + 2] = im.data[ch > 2 ? k + 2 : k]; data[o + 3] = ch === 4 ? im.data[k + 3] : ch === 2 ? im.data[k + 1] : 255;
    }
  });
  writeFileSync('data/effects/' + out, encodePng({ width: w * COLS, height: h * rows, data }));
  console.log(JSON.stringify({ name, sprite: { image: out, columns: COLS, rows, count: cells.length, frameW: w, frameH: h, originX: J.anchor_in_cell[0], originY: J.anchor_in_cell[1], scale: +(190 / 700 * J.draw_scale).toFixed(4) }, holds: J.frames.map((f) => f.hold_ticks) }));
}
