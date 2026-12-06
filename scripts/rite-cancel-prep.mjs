// Cuts Jay's Rite Cancel sheets (data/UniversalEffects/Game_RiteCancel_*.png, RGB on black) to half size into
// data/effects/ for the RITECANCEL block of the renderer (data/system/effects.json "riteCancel" colours), and prints
// the art's own colour (the average of its bright pixels) for the screen tint.
//   node scripts/rite-cancel-prep.mjs [purple|green]      (default: both)
// Resizing is plain Node (area average), no ffmpeg. The purple set was first cut with ffmpeg's lanczos (Dec 4);
// re-running purple gives very slightly softer pictures.
import { readFileSync, writeFileSync } from 'node:fs';
import { decodePng, encodePng } from './png.mjs';

const SRC = 'data/UniversalEffects/';
const OUT = 'data/effects/';
// colour: [source, output, width, height]: threads 4 x 2 cells of 512 x 1024; ring 3 x 2 cells of 683 (stored as 342,
// so the cells stay whole numbers); the word 2048 x 800.
const SETS = {
  purple: [
    ['Game_RiteCancel_Effect1.png', 'rite-threads.png', 1024, 1024],
    ['Game_RiteCancel_Effect2.png', 'rite-ring.png', 1026, 684],
    ['Game_RiteCancel_Wordpop.png', 'rite-word.png', 1024, 400],
  ],
  // Whiff Rite Cancel (Jay, Dec 5). Game_RiteCancel_Green_Effect2.png came empty (0 bytes); the (1) copy is the ring.
  green: [
    ['Game_RiteCancel_Green_Effect1.png', 'rite-threads-green.png', 1024, 1024],
    ['Game_RiteCancel_Green_Effect2(1).png', 'rite-ring-green.png', 1026, 684],
    ['Game_RiteCancel_Green_WordPop.png', 'rite-word-green.png', 1024, 400],
  ],
};

/** Area-average resize of an RGB(A) picture to w x h; the result is RGBA (alpha as in the source, else opaque). */
function resize(img, w, h) {
  const ch = img.data.length / (img.width * img.height);
  const out = new Uint8Array(w * h * 4);
  const sx = img.width / w, sy = img.height / h;
  for (let y = 0; y < h; y++) {
    const y0 = y * sy, y1 = y0 + sy;
    for (let x = 0; x < w; x++) {
      const x0 = x * sx, x1 = x0 + sx;
      const acc = [0, 0, 0, 0];
      let area = 0;
      for (let yy = Math.floor(y0); yy < Math.min(img.height, Math.ceil(y1)); yy++) {
        const wy = Math.min(y1, yy + 1) - Math.max(y0, yy);
        for (let xx = Math.floor(x0); xx < Math.min(img.width, Math.ceil(x1)); xx++) {
          const wgt = wy * (Math.min(x1, xx + 1) - Math.max(x0, xx));
          const i = (yy * img.width + xx) * ch;
          for (let c = 0; c < 3; c++) acc[c] += img.data[i + c] * wgt;
          acc[3] += (ch > 3 ? img.data[i + 3] : 255) * wgt;
          area += wgt;
        }
      }
      const o = (y * w + x) * 4;
      for (let c = 0; c < 4; c++) out[o + c] = Math.round(acc[c] / area);
    }
  }
  return { width: w, height: h, data: out };
}

const pick = process.argv[2];
for (const [colour, jobs] of Object.entries(SETS)) {
  if (pick && pick !== colour) continue;
  for (const [src, out, w, h] of jobs) {
    writeFileSync(OUT + out, encodePng(resize(decodePng(readFileSync(SRC + src)), w, h)));
    console.log(OUT + out, `${w} x ${h}`);
  }
  const img = decodePng(readFileSync(OUT + jobs[1][1]));
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < img.data.length; i += 4) {
    const R = img.data[i], G = img.data[i + 1], B = img.data[i + 2];
    if (Math.max(R, G, B) < 90 || Math.min(R, G, B) > 200) continue; // dark or nearly white
    r += R; g += G; b += B; n++;
  }
  const hex = (v) => Math.round(v / n).toString(16).padStart(2, '0');
  console.log(colour, 'tint colour', `#${hex(r)}${hex(g)}${hex(b)}`, `(${n} pixels)`);
}
