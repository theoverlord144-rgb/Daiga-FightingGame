// Avner's 22R Moonrise (Jay's brief data/characters/avner/Avner_22R_Moonrise_Brief.md), cut from the zip unpacked into
// data/characters/avner/Avner_22R_Moonrise/:
//   node scripts/moonrise-prep.mjs
// Body: frames/01-07 (see-through, one scale: standing Avner is 700 drawn px = 190 game px), placed by placement.json
// (topleft_from_front_foot) so his front foot stays put, standing on each drawing's lowest opaque row, and lined up
// with his in-game idle (sheets/idle-test.png drawing 1: front foot FOOT game px ahead of his position).
// Effects: light on black, drawn additive. impact / warning / eruption: each cell shifted so vfx_meta.json's ground
// point lands on one spot (the sheet's origin); moon / break: kept whole, origin the brief's ground line (330, 600) /
// the break's bright centre. Stored at the zip's size (impact at half): the move's entries set the game size.
// Writes data/characters/avner/sheets/moonrise-*.png and prints each sprite entry.
import { readFileSync, writeFileSync } from 'node:fs';
import { decodePng, encodePng } from './png.mjs';

const DIR = 'data/characters/avner/';
const SRC = DIR + 'Avner_22R_Moonrise/';
const K = 190 / 700; // game px per drawn px
const STORE = 2 * K; // sheets are stored at twice the game size (sprite scale 0.5), like his other sheets
const FOOT = 42.5; // game px: the idle's front-foot anchor ahead of his position (toe at 52, the anchor 35 drawn px behind it)
const FRAMES = ['01_idle', '02_gather', '03_aim', '04_drop', '05_plant', '06_settle', '07_recover'];
const KEYS = ['idle', 'gather', 'aim', 'drop', 'plant', 'settle', 'recover'];

const load = (f) => decodePng(readFileSync(f));
const blank = (w, h, opaque) => { const d = new Uint8Array(w * h * 4); if (opaque) for (let i = 3; i < d.length; i += 4) d[i] = 255; return { width: w, height: h, data: d }; };

/** Draw I into out with its point (ax, ay) at (ox, oy), scaled by s (area average over a 3x3 supersample, premultiplied). */
function place(out, I, ax, ay, ox, oy, s) {
  const x0 = Math.floor(ox - ax * s), y0 = Math.floor(oy - ay * s), x1 = Math.ceil(ox + (I.width - ax) * s), y1 = Math.ceil(oy + (I.height - ay) * s);
  for (let y = Math.max(0, y0); y < Math.min(out.height, y1); y++) for (let x = Math.max(0, x0); x < Math.min(out.width, x1); x++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
      const sx = Math.floor(ax + (x + (i + 0.5) / 3 - ox) / s), sy = Math.floor(ay + (y + (j + 0.5) / 3 - oy) / s);
      if (sx < 0 || sy < 0 || sx >= I.width || sy >= I.height) continue;
      const q = (sy * I.width + sx) * 4, al = I.data[q + 3] / 255;
      r += I.data[q] * al; g += I.data[q + 1] * al; b += I.data[q + 2] * al; a += al;
    }
    if (a <= 0) continue;
    const o = (y * out.width + x) * 4;
    const A = a / 9;
    // over: what is there already stays under it
    const da = out.data[o + 3] / 255, na = A + da * (1 - A);
    for (const [k, v] of [[0, r], [1, g], [2, b]]) out.data[o + k] = Math.round((v / 9 + out.data[o + k] * da * (1 - A)) / Math.max(na, 1e-6));
    out.data[o + 3] = Math.round(na * 255);
  }
}

function lowest(I) { for (let y = I.height - 1; y >= 0; y--) for (let x = 0; x < I.width; x++) if (I.data[(y * I.width + x) * 4 + 3] > 128) return y; return I.height - 1; }

function strip(cells, w, h, opaque) {
  const out = blank(w * cells.length, h, opaque);
  return { out, at: (i) => i * w };
}

// ---- the body
const P = JSON.parse(readFileSync(SRC + 'frames/placement.json', 'utf8'));
const imgs = FRAMES.map((f) => load(SRC + 'frames/' + f + '.png'));
const anchors = imgs.map((I, i) => [-P.frames[KEYS[i]].topleft_from_front_foot[0], lowest(I) + 1]); // front foot x, the ground
let L = 0, R = 0, T = 0, B = 0;
imgs.forEach((I, i) => { const [ax, ay] = anchors[i]; L = Math.max(L, ax); R = Math.max(R, I.width - ax); T = Math.max(T, ay); B = Math.max(B, I.height - ay); });
const cw = Math.ceil((L + R) * STORE) + 4, ch = Math.ceil((T + B) * STORE) + 2;
const fx = Math.round(L * STORE) + 2, fy = Math.round(T * STORE);
const body = strip(imgs, cw, ch, false);
imgs.forEach((I, i) => place(body.out, I, anchors[i][0], anchors[i][1], body.at(i) + fx, fy, STORE));
writeFileSync(DIR + 'sheets/moonrise-new.png', encodePng(body.out));
const originX = Math.round(fx - FOOT * 2);
console.log('moonrise-new', JSON.stringify({ image: 'sheets/moonrise-new.png', columns: 7, rows: 1, count: 7, frameW: cw, frameH: ch, originX, originY: fy, scale: 0.5 }));
// the blade's impact point: from the front foot (placement.json), in game px ahead of his position
console.log('impact at', (FOOT + P.blade_impact.at_from_front_foot[0] * K).toFixed(1), 'game px');

// ---- the effects
const META = JSON.parse(readFileSync(SRC + 'vfx/vfx_meta.json', 'utf8'));
function bright(I) { // centre of the bright part (light on black)
  let sx = 0, sy = 0, n = 0;
  for (let y = 0; y < I.height; y++) for (let x = 0; x < I.width; x++) { const q = (y * I.width + x) * 4, v = Math.max(I.data[q], I.data[q + 1], I.data[q + 2]); if (v > 200) { sx += x; sy += y; n++; } }
  return [sx / n, sy / n];
}
function fxSheet(name, file, store, anchorOf) {
  const cells = Array.from({ length: 8 }, (_, i) => load(`${SRC}vfx/${file}_${i + 1}.png`));
  const w = Math.round(672 * store), h = Math.round(760 * store);
  const { out, at } = strip(cells, w, h, true);
  const [ox, oy] = anchorOf(-1);
  cells.forEach((I, i) => { for (let k = 3; k < I.data.length; k += 4) I.data[k] = 255; const [ax, ay] = anchorOf(i); place(out, I, ax, ay, at(i) + ox * store, oy * store, store); });
  writeFileSync(`${DIR}sheets/${name}.png`, encodePng(out));
  console.log(name, JSON.stringify({ image: `sheets/${name}.png`, columns: 8, rows: 1, count: 8, frameW: w, frameH: h, originX: Math.round(ox * store), originY: Math.round(oy * store), additive: true }));
}
// anchored sheets: every cell's ground point onto the cell's middle at the first cell's height
const anchored = (key) => (i) => (i < 0 ? [336, META[key].anchor_xy_per_cell[0][1]] : META[key].anchor_xy_per_cell[i]);
fxSheet('moonrise-impact', 'impact', 0.5, anchored('impact'));
fxSheet('moonrise-warning', 'warning', 1, anchored('warning'));
fxSheet('moonrise-eruption', 'eruption', 1, anchored('eruption'));
fxSheet('moonrise-moon', 'moon', 1, () => [330, 600]);
const moonC = bright(load(SRC + 'vfx/moon_6.png')), breakC = bright(load(SRC + 'vfx/break_1.png'));
console.log('moon centre (cells 6) above the ground line:', (600 - moonC[1]).toFixed(0), 'x', moonC[0].toFixed(0), '| break centre', breakC.map((v) => v.toFixed(0)).join(','));
fxSheet('moonrise-break', 'break', 1, () => [breakC[0], breakC[1]]);
