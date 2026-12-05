// Cuts Jay's Rite Cancel sheets (data/UniversalEffects/Game_RiteCancel_*.png, RGB on black) to half size into
// data/effects/ for the RITECANCEL block of the renderer (data/system/effects.json "riteCancel"), and prints the
// art's own colour (the average of its bright pixels) for the screen tint. Needs ffmpeg.
//   node scripts/rite-cancel-prep.mjs
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { decodePng } from './png.mjs';

const SRC = 'data/UniversalEffects/';
const OUT = 'data/effects/';
// [source, output, width, height]: threads 4 x 2 cells of 512 x 1024; ring 3 x 2 cells of 683 (stored as 342, so the
// cells stay whole numbers); the word 2048 x 800.
const JOBS = [
  ['Game_RiteCancel_Effect1.png', 'rite-threads.png', 1024, 1024],
  ['Game_RiteCancel_Effect2.png', 'rite-ring.png', 1026, 684],
  ['Game_RiteCancel_Wordpop.png', 'rite-word.png', 1024, 400],
];
for (const [src, out, w, h] of JOBS) {
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', SRC + src, '-vf', `scale=${w}:${h}:flags=lanczos`, '-pix_fmt', 'rgb24', OUT + out]);
  console.log(OUT + out, `${w} x ${h}`);
}
const img = decodePng(readFileSync(OUT + 'rite-ring.png'));
const ch = img.data.length / (img.width * img.height);
let r = 0, g = 0, b = 0, n = 0;
for (let i = 0; i < img.data.length; i += ch) {
  const R = img.data[i], G = img.data[i + 1], B = img.data[i + 2];
  if (Math.max(R, G, B) < 90 || Math.min(R, G, B) > 200) continue; // dark or nearly white
  r += R; g += G; b += B; n++;
}
const hex = (v) => Math.round(v / n).toString(16).padStart(2, '0');
console.log('tint colour', `#${hex(r)}${hex(g)}${hex(b)}`, `(${n} pixels)`);
