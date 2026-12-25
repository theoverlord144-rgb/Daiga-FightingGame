// Neta's Daiga (owner, Dec 24, second set; data/characters/neta/raw/hit-effects/BRIEF.md): four painted sheets, black
// with a dark purple hue on white, 3 x 2 cells, cut into one-row see-through strips in data/characters/neta/sheets/
// fx-*.png. Drawn normally, never as light. Prints the `sprite` blocks for the character file.
//   node scripts/neta-fx-prep.mjs [5L|5M|5H|4H]
//
// White becomes see-through (colour to alpha), so the fanned streaks and wisps stay partly clear. Plain colour to alpha
// would leave the purple-black body itself a quarter see-through, so ink that is already mostly dark is made solid.
//
// Each sheet has a second one, `_accent` (lightning threads and glints on black), cut with the same cells, pivots and size
// into fx-*-accent.png: light, added on top (an effect's `over` in the character file, so both share one timing).
import fs from 'node:fs';
import { decodePng, encodePng } from './png.mjs';

const DIR = 'data/characters/neta/', SRC = DIR + 'raw/hit-effects/';
const CELLS = JSON.parse(fs.readFileSync(SRC + 'frames.json', 'utf8'));
// size: game px per painted px. pivot: the cell point that goes on the place the effect is played: one for the whole
// sheet (5M: the brief says to keep its cell positions), else each drawing's own anchor from frames.json (5L the ball's
// centre, 5H the top tip, 4H the bottom of the ground patch); a drawing without one takes the anchor before it.
const SHEETS = {
  '5L': { file: 'neta_5L_light.png', size: 0.22 },
  '5M': { file: 'neta_5M_medium_upward_swipe.png', size: 0.27, pivot: [270, 490] },
  '5H': { file: 'neta_5H_heavy_downward_swipe.png', size: 0.38 },
  '4H': { file: 'neta_4H_back_heavy_ground_spike.png', size: 0.32 },
};
const step = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** A cell with its white taken out: premultiplied RGBA, 0 to 1. */
function key(im, [x0, y0, w, h]) {
  const ch = im.data.length / (im.width * im.height), px = new Float32Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = ((y0 + y) * im.width + x0 + x) * ch, rgb = [0, 1, 2].map((c) => im.data[i + c] / 255);
    const ink = 1 - Math.min(...rgb);
    if (ink < 0.03) continue; // the faint halo round the paint
    const alpha = ink + (1 - ink) * step(0.45, 0.72, ink), o = (y * w + x) * 4;
    for (let c = 0; c < 3; c++) px[o + c] = Math.max(0, rgb[c] - (1 - alpha));
    px[o + 3] = alpha;
  }
  return { w, h, px };
}

/** A cell of light on black, as it is (opaque; the black adds nothing). Its fourth number is only its brightness, for the crop. */
function light(im, [x0, y0, w, h]) {
  const ch = im.data.length / (im.width * im.height), px = new Float32Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = ((y0 + y) * im.width + x0 + x) * ch, o = (y * w + x) * 4;
    for (let c = 0; c < 3; c++) px[o + c] = im.data[i + c] / 255;
    px[o + 3] = Math.max(px[o], px[o + 1], px[o + 2]);
  }
  return { w, h, px };
}

for (const [id, S] of Object.entries(SHEETS)) for (const accent of [false, true]) {
  if (process.argv[2] && process.argv[2] !== id) continue;
  const im = decodePng(fs.readFileSync(SRC + (accent ? S.file.replace('.png', '_accent.png') : S.file))), s = S.size * 2; // stored at twice game size, drawn at 0.5
  const frames = CELLS[S.file].frames, cells = frames.map((f) => (accent ? light : key)(im, f.cell)), pv = [], out = 'fx-' + id + (accent ? '-accent' : '') + '.png';
  frames.forEach((f, n) => pv.push(S.pivot ?? f.anchor_in_cell_estimate ?? pv[n - 1]));
  const u = [1e9, 1e9, -1e9, -1e9];
  cells.forEach(({ w, h, px }, n) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 0.05) {
    u[0] = Math.min(u[0], x - pv[n][0]); u[1] = Math.min(u[1], y - pv[n][1]); u[2] = Math.max(u[2], x - pv[n][0]); u[3] = Math.max(u[3], y - pv[n][1]); } });
  const x0 = u[0] - 4, y0 = u[1] - 4, W = Math.ceil((u[2] + 4 - x0) * s), H = Math.ceil((u[3] + 4 - y0) * s), N = cells.length, data = new Uint8Array(W * N * H * 4), Q = 6;
  cells.forEach(({ w, h, px }, n) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = [0, 0, 0, 0];
    for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) {
      const sx = Math.floor(pv[n][0] + x0 + (x + (i + 0.5) / Q) / s), sy = Math.floor(pv[n][1] + y0 + (y + (j + 0.5) / Q) / s);
      if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue;
      for (let c = 0; c < 4; c++) t[c] += px[(sy * w + sx) * 4 + c];
    }
    const o = (y * W * N + n * W + x) * 4;
    if (accent) { for (let c = 0; c < 3; c++) data[o + c] = Math.round(255 * t[c] / (Q * Q)); data[o + 3] = 255; continue; }
    if (!t[3]) continue;
    for (let c = 0; c < 3; c++) data[o + c] = Math.min(255, Math.round(255 * t[c] / t[3]));
    data[o + 3] = Math.round(255 * t[3] / (Q * Q));
  } });
  fs.writeFileSync(DIR + 'sheets/' + out, encodePng({ width: W * N, height: H, data }));
  console.log(id + (accent ? ' accent' : ''), JSON.stringify({ image: 'sheets/' + out, columns: N, rows: 1, count: N, frameW: W, frameH: H, originX: Math.round(-x0 * s), originY: Math.round(-y0 * s), scale: 0.5, ...(accent ? { additive: true } : {}) }));
}
