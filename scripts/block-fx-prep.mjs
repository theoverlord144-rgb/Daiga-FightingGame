// The block effects (Jay, Dec 31: data/UniversalEffects/Block_FX/Block_FX_Brief.md): shield flash, ripple, shards, one
// set each for light, medium and heavy blocks. The cells are finished (white to blue, see-through): this joins each
// set into a sheet in data/effects/ (4 across), whole cells, at the brief's size (a 700 px character = 190 game px)
// stored at twice game size, each new pixel the average of the ones it covers with see-through pixels weighing nothing.
//   node scripts/block-fx-prep.mjs      (prints the effects.json blockFx.sets entries)
import { readFileSync, writeFileSync } from 'node:fs';
import { decodePng, encodePng } from './png.mjs';

const DIR = 'data/UniversalEffects/Block_FX/', S = (2 * 190) / 700, N = 3, COLS = 4;
const sets = {};
for (const name of ['light', 'medium', 'heavy']) {
  const src = `${DIR}block_${name}/`, J = JSON.parse(readFileSync(`${src}block_${name}.json`, 'utf8'));
  const [cw, ch] = J.cell_size, w = Math.round(cw * S), h = Math.round(ch * S), rows = Math.ceil(J.cells.length / COLS);
  const W = w * COLS, data = new Uint8Array(W * h * rows * 4);
  J.cells.forEach(({ file }, k) => {
    const im = decodePng(readFileSync(src + file));
    const ox = (k % COLS) * w, oy = Math.floor(k / COLS) * h;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const sx = Math.min(im.width - 1, Math.floor(((x + (i + 0.5) / N) * im.width) / w)), sy = Math.min(im.height - 1, Math.floor(((y + (j + 0.5) / N) * im.height) / h));
        const p = (sy * im.width + sx) * 4, al = im.data[p + 3];
        r += im.data[p] * al; g += im.data[p + 1] * al; b += im.data[p + 2] * al; a += al;
      }
      const o = ((oy + y) * W + ox + x) * 4;
      if (a) { data[o] = Math.round(r / a); data[o + 1] = Math.round(g / a); data[o + 2] = Math.round(b / a); }
      data[o + 3] = Math.round(a / (N * N));
    }
  });
  const image = `block-${name}.png`, holds = J.cells.map((c) => c.hold_ticks);
  writeFileSync('data/effects/' + image, encodePng({ width: W, height: h * rows, data }));
  sets[name] = { in: holds.slice(0, -1), loop: [], out: holds.slice(-1),
    sprite: { image, columns: COLS, rows, count: J.cells.length, frameW: w, frameH: h, originX: Math.round(J.anchor_in_cell[0] * S), originY: Math.round(J.anchor_in_cell[1] * S), scale: 0.5, additive: true, bodyH: 190 } };
  console.error(`${image}: ${J.cells.length} cells of ${w} x ${h}, ${holds.reduce((p, q) => p + q, 0)} frames`);
}
console.log(JSON.stringify(sets));
