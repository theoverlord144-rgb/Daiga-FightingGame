// The light and medium hit sparks and the block disc (Jay, Dec 24: data/UniversalEffects/Daiga_HitFX/Hit_FX_Brief.md,
// Daiga_BlockFX/Block_FX_Brief.md). The cells are finished
// light on black, centred on the contact point: this joins them into strips in data/effects/, whole cells, sized by the
// brief's scale (a 700 px character = 190 game px) and stored at twice game size.
//   node scripts/hit-spark-prep.mjs      (prints the effects.json entries)
import { readFileSync, writeFileSync } from 'node:fs';
import { decodePng, encodePng } from './png.mjs';

const DIR = 'data/UniversalEffects/', S = (2 * 190) / 700, N = 4;
for (const [name, key, folder, json, image] of [
  ['lightTest', 'hit_light', 'Daiga_HitFX/', 'hit_fx.json', 'hit-light-burst.png'],
  ['mediumTest', 'hit_medium', 'Daiga_HitFX/', 'hit_fx.json', 'hit-medium-burst.png'],
  // The Dec 24 block disc is no longer shown (Jay's Dec 31 block effects, scripts/block-fx-prep.mjs, replaced it). To cut it again:
  // ['block', 'block', 'Daiga_BlockFX/', 'block_fx.json', 'block-disc.png'],
]) {
  const SRC = DIR + folder, { effects } = JSON.parse(readFileSync(SRC + json, 'utf8'));
  const { cells, cell_size: [size] } = effects[key], w = Math.round(size * S), W = w * cells.length;
  const data = new Uint8Array(W * w * 4);
  cells.forEach(({ file }, k) => {
    const im = decodePng(readFileSync(SRC + file)), ch = im.data.length / (im.width * im.height);
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
      const o = (y * W + k * w + x) * 4, sum = [0, 0, 0];
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const sx = Math.floor(((x + (i + 0.5) / N) * im.width) / w), sy = Math.floor(((y + (j + 0.5) / N) * im.height) / w);
        const p = (sy * im.width + sx) * ch;
        for (let c = 0; c < 3; c++) sum[c] += im.data[p + c];
      }
      for (let c = 0; c < 3; c++) data[o + c] = Math.round(sum[c] / (N * N));
      data[o + 3] = 255; // light on black, drawn added: black adds nothing
    }
  });
  writeFileSync('data/effects/' + image, encodePng({ width: W, height: w, data }));
  console.log(`"${name}": ` + JSON.stringify({ opacity: 1, spin: true, holds: cells.map((c) => c.hold_ticks),
    sprite: { image, columns: cells.length, rows: 1, count: cells.length, frameW: w, frameH: w, originX: w / 2, originY: w / 2, scale: 0.5 } }));
}
