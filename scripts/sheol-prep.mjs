// Sheol Circuit's pictures, from Jay's unpacked Sheol_Circuit_Stage.zip into data/stages/sheol-circuit/:
//   node scripts/sheol-prep.mjs <folder holding 01_background.png, 02_live_background/ ...>
// The painting, the living background and the floor haze are copied as they are. The front-row crowd (three
// sections, a calm loop and a cheer each: 270 pictures, 200 MB) is stored at half size, each picture pixel the
// average of four with see-through pixels weighing nothing, so edges keep their colour. The stage file draws them
// at twice the painting's scale. A picture with an odd height gets one clear row added at the bottom first.
import fs from 'node:fs';
import path from 'node:path';
import { decodePng, encodePng } from './png.mjs';

const SRC = process.argv[2];
if (!SRC || !fs.existsSync(path.join(SRC, '01_background.png'))) { console.log('usage: node scripts/sheol-prep.mjs <unpacked Sheol_Circuit_Stage folder>'); process.exit(1); }
const OUT = new URL('../data/stages/sheol-circuit/', import.meta.url);
const out = (p) => { const f = new URL(p, OUT); fs.mkdirSync(new URL('.', f), { recursive: true }); return f; };

function half({ width, height, data }) {
  const w = Math.ceil(width / 2), h = Math.ceil(height / 2), o = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      const sx = x * 2 + i, sy = y * 2 + j;
      if (sx >= width || sy >= height) continue;
      const p = (sy * width + sx) * 4, al = data[p + 3];
      r += data[p] * al; g += data[p + 1] * al; b += data[p + 2] * al; a += al;
    }
    const q = (y * w + x) * 4;
    if (a) { o[q] = Math.round(r / a); o[q + 1] = Math.round(g / a); o[q + 2] = Math.round(b / a); }
    o[q + 3] = Math.round(a / 4);
  }
  return { width: w, height: h, data: o };
}

fs.copyFileSync(path.join(SRC, '01_background.png'), out('background.png'));
for (const [from, to] of [['02_live_background/frames', 'live'], ['06_floor_haze/frames', 'haze']]) {
  for (const f of fs.readdirSync(path.join(SRC, from))) fs.copyFileSync(path.join(SRC, from, f), out(`${to}/${f}`));
}
for (const [dir, name] of [['03_front_row_left', 'front-left'], ['04_front_row_centre', 'front-centre'], ['05_front_row_right', 'front-right']]) {
  for (const [set, to] of [['calm_frames', 'calm'], ['frames', 'cheer']]) {
    const files = fs.readdirSync(path.join(SRC, dir, set)).filter((f) => f.endsWith('.png')).sort();
    let size = '';
    for (const f of files) {
      const small = half(decodePng(fs.readFileSync(path.join(SRC, dir, set, f))));
      size = `${small.width} x ${small.height}`;
      fs.writeFileSync(out(`${name}/${to}/${f}`), encodePng(small));
    }
    console.log(`${name}/${to}: ${files.length} pictures, ${size}`);
  }
}
