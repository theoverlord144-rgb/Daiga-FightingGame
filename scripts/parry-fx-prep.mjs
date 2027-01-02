// Joins Jay's parry effects (Jan 1: data/UniversalEffects/Parry_FX/parry_fx/, listed in parry_fx.json, brief beside
// them) into one sheet each at half size: data/effects/parry-shield.png (start, loop and end drawings in one sheet, in
// that order) and parry-success.png, four drawings across, and prints each block for data/system/effects.json "parryFx".
// Light on black, so they are drawn added as light: colour kept, alpha as it came.
//   node scripts/parry-fx-prep.mjs
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { decodePng, encodePng } from './png.mjs';

const SRC = 'data/UniversalEffects/Parry_FX/parry_fx/';
const J = JSON.parse(readFileSync(SRC + 'parry_fx.json', 'utf8'));
const COLS = 4, K = 190 / 700; // the brief's px (a fighter is 700) to game px
for (const [name, out] of [['parry_shield', 'parry-shield.png'], ['parry_success', 'parry-success.png']]) {
  const E = J.effects[name], [CW, CH] = E.cell, w = Math.ceil(CW / 2), h = Math.ceil(CH / 2);
  const files = [], parts = {};
  for (const [seg, S] of Object.entries(E.segments)) {
    const list = readdirSync(SRC + S.path).filter((f) => f.endsWith('.png')).sort();
    if (list.length !== S.frames) throw new Error(`${name}/${seg}: ${list.length} drawings, the file says ${S.frames}`);
    parts[seg] = [files.length, S.frames];
    for (const f of list) files.push(SRC + S.path + '/' + f);
  }
  const n = files.length, rows = Math.ceil(n / COLS), data = new Uint8Array(w * COLS * h * rows * 4);
  files.forEach((file, i) => {
    const im = decodePng(readFileSync(file)), ch = im.data.length / (im.width * im.height);
    if (im.width !== CW || im.height !== CH) throw new Error(file + ': not ' + CW + ' x ' + CH);
    const ox = (i % COLS) * w, oy = Math.floor(i / COLS) * h;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const sx = x * 2 + dx, sy = y * 2 + dy;
        if (sx >= CW || sy >= CH) continue;
        const k = (sy * CW + sx) * ch, al = ch > 3 ? im.data[k + 3] : 255;
        r += im.data[k] * al; g += im.data[k + 1] * al; b += im.data[k + 2] * al; a += al;
      }
      const o = ((oy + y) * w * COLS + ox + x) * 4;
      if (a) { data[o] = Math.round(r / a); data[o + 1] = Math.round(g / a); data[o + 2] = Math.round(b / a); data[o + 3] = Math.round(a / 4); }
    }
  });
  writeFileSync('data/effects/' + out, encodePng({ width: w * COLS, height: h * rows, data }));
  console.log(JSON.stringify({ name, hold: J.ticks_per_frame, parts,
    sprite: { image: out, columns: COLS, rows, count: n, frameW: w, frameH: h, originX: Math.round(E.anchor_in_cell[0] / 2), originY: Math.round(E.anchor_in_cell[1] / 2), scale: +(2 * K).toFixed(4), additive: true } }));
}
