// Cuts Jay's Rite bar (data/UniversalEffects/Game_RiteBar.png, on magenta) into the pieces the HUD draws
// (data/system/effects.json "riteBar", hud.js riteGauge): the empty frame, a full slot and an empty slot, stored at
// half size with the magenta keyed out. The two finished 4-bar pictures on the sheet are only the guide for where
// slots sit in the frame (measured once, numbers in effects.json).
//   node scripts/rite-bar-prep.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { decodePng, encodePng } from './png.mjs';

const SRC = 'data/UniversalEffects/Game_RiteBar.png';
const OUT = 'data/effects/';
// [x, y, w, h] on the sheet: the frame (bottom drawing), the full slot, the empty slot.
const JOBS = [
  ['rite-bar-frame.png', [76, 1831, 1604, 292]],
  ['rite-bar-full.png', [672, 1213, 406, 125]],
  ['rite-bar-empty.png', [672, 1506, 406, 125]],
];

const img = decodePng(readFileSync(SRC));
const ch = img.data.length / (img.width * img.height);

function cut([X, Y, w, h]) {
  const rgba = new Float32Array(w * h * 4);
  const magenta = (r, g, b) => Math.abs(r - 255) + g + Math.abs(b - 255) < 90;
  const bg = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = ((Y + y) * img.width + X + x) * ch, o = (y * w + x) * 4;
    const r = img.data[i], g = img.data[i + 1], b = img.data[i + 2];
    rgba.set([r, g, b, 255], o);
    if (magenta(r, g, b)) bg[y * w + x] = 1;
  }
  // The edge: pixels within 3 of the background that are a blend of magenta and the dark outline lose the magenta.
  const near = (x, y) => {
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < w && ny < h && bg[ny * w + nx]) return true;
    }
    return false;
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 4;
    if (bg[y * w + x]) { rgba[o + 3] = 0; continue; }
    const r = rgba[o], g = rgba[o + 1], b = rgba[o + 2];
    if (!near(x, y) || Math.abs(r - b) > 50 || g > 60) continue;
    const a = Math.max(0, Math.min(1, 1 - Math.min(r, b) / 255));
    if (a <= 0.02) { rgba[o + 3] = 0; continue; }
    const m = 1 - a; // magenta's share
    rgba[o] = Math.max(0, (r - m * 255) / a); rgba[o + 1] = g; rgba[o + 2] = Math.max(0, (b - m * 255) / a);
    rgba[o + 3] = a * 255;
  }
  // Half size, averaged with the colour weighted by coverage.
  const W2 = Math.ceil(w / 2), H2 = Math.ceil(h / 2), data = new Uint8Array(W2 * H2 * 4);
  for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
    let r = 0, g = 0, b = 0, a = 0, n = 0;
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
      const sx = x * 2 + dx, sy = y * 2 + dy;
      if (sx >= w || sy >= h) continue;
      const o = (sy * w + sx) * 4, al = rgba[o + 3] / 255;
      r += rgba[o] * al; g += rgba[o + 1] * al; b += rgba[o + 2] * al; a += al; n++;
    }
    const o = (y * W2 + x) * 4;
    if (a > 0) data.set([r / a, g / a, b / a].map(Math.round), o);
    data[o + 3] = Math.round((a / n) * 255);
  }
  return { width: W2, height: H2, data };
}

for (const [out, box] of JOBS) {
  const piece = cut(box);
  writeFileSync(OUT + out, encodePng(piece));
  console.log(OUT + out, `${piece.width} x ${piece.height}`);
}
