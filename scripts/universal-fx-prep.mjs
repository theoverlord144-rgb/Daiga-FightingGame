// Joins Jay's universal effects (Dec 27: data/UniversalEffects/Parry_Tech_FX/ and Dash_FX/ <name>/01..NN.png + <name>.json, brief
// beside them) into one strip each at half size in data/effects/, and prints each one's sheet block for
// data/system/effects.json (holds from the JSON; scale = 190 / 700 game px per source px, doubled for the half size).
//   node scripts/universal-fx-prep.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { decodePng, encodePng } from './png.mjs';

const PT = 'data/UniversalEffects/Parry_Tech_FX/', DASH = 'data/UniversalEffects/Dash_FX/';
// fixed = never mirrored; the dash effects are drawn for a dash to the right and turn with the dash, behind the fighter.
const JOBS = [['parry', 'parry-burst.png', PT, { fixed: true }], ['throw_tech', 'throw-tech.png', PT, { fixed: true }], ['recovery_tech', 'tech-ring.png', PT, { fixed: true }],
  ['ground_dash', 'dash-lines.png', DASH, { behind: true }], ['air_dash', 'airdash-ring.png', DASH, { behind: true }]];
for (const [name, out, SRC, extra] of JOBS) {
  const J = JSON.parse(readFileSync(SRC + name + '/' + name + '.json', 'utf8'));
  const [CW, CH] = J.cell_size, w = Math.ceil(CW / 2), h = Math.ceil(CH / 2), n = J.cells.length;
  const data = new Uint8Array(w * n * h * 4);
  J.cells.forEach((c, i) => {
    const im = decodePng(readFileSync(SRC + name + '/' + c.file)), ch = im.data.length / (im.width * im.height);
    if (im.width !== CW || im.height !== CH) throw new Error(c.file + ': not ' + CW + ' x ' + CH);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const sx = x * 2 + dx, sy = y * 2 + dy;
        if (sx >= CW || sy >= CH) continue;
        const k = (sy * CW + sx) * ch, al = ch > 3 ? im.data[k + 3] : 255;
        r += im.data[k] * al; g += im.data[k + 1] * al; b += im.data[k + 2] * al; a += al;
      }
      const o = (y * w * n + i * w + x) * 4;
      if (a) { data[o] = Math.round(r / a); data[o + 1] = Math.round(g / a); data[o + 2] = Math.round(b / a); data[o + 3] = Math.round(a / 4); }
    }
  });
  writeFileSync('data/effects/' + out, encodePng({ width: w * n, height: h, data }));
  console.log(JSON.stringify({ name, opacity: 1, sprite: { image: out, columns: n, rows: 1, count: n, frameW: w, frameH: h, originX: J.anchor_in_cell[0] / 2, originY: J.anchor_in_cell[1] / 2, scale: 0.5429 },
    holds: J.cells.map((c) => c.hold_ticks), additive: true, ...extra }));
}
