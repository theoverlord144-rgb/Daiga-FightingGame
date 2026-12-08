// Crops the owner's timer frame art (data/ui-source/timer-frame.png, 2000 x 858, see-through background) to its
// glow and saves it as data/effects/timer-frame.png. The numbers it prints go in the `timer` block of
// data/system/effects.json. Run from the repo: node tools/ui/make-timer-frame.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { decodePng, encodePng } from '../../scripts/png.mjs';

const src = decodePng(readFileSync('data/ui-source/timer-frame.png'));
const W = src.width, H = src.height;
let x0 = W, x1 = 0, y0 = H, y1 = 0;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (src.data[(y * W + x) * 4 + 3] > 8) {
  x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
}
x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(W, x1 + 3); y1 = Math.min(H, y1 + 3);
const w = x1 - x0, h = y1 - y0, data = new Uint8Array(w * h * 4);
for (let y = 0; y < h; y++) data.set(src.data.subarray(((y + y0) * W + x0) * 4, ((y + y0) * W + x1) * 4), y * w * 4);
writeFileSync('data/effects/timer-frame.png', encodePng({ width: w, height: h, data }));
const CENTER = [950, 370]; // the middle of the wide upper part of the dark inside, in the art's pixels
console.log(`timer-frame.png ${w} x ${h}; center ${JSON.stringify([CENTER[0] - x0, CENTER[1] - y0])}`);
