// Avner's Dec 1 effects (Jay's brief data/characters/avner/Avner_Brief_Dec1.md), cut from the labelled sheets in
// Avner_All_Effect_Sheets.zip (unzipped into data/characters/avner/fx-dec1/) and the Crescent Throw's own sheets:
//   node scripts/dec1-fx-prep.mjs
// Each sheet is a row (or rows) of panels: light on black, each cell framed by a thin grey line (about 60 56 80),
// with its number and hold above the frame. The brief's per-cell anchor files (centre, radius, ground point) never
// arrived, so every cell is kept whole and its origin is the panel's centre (or its bright part's, `centre: 'bright'`).
// Panels are stored at the sheet's own size; a move's effect entry sets the game size (`scale`) and place.
// cells: [n]: only those panels. split: the cells cut in two at their bright part's middle row (Rite 3's spin ring: the far half drawn behind him,
// the near half in front): writes <name>-back and <name>-front with the same origin.
// Writes data/characters/avner/sheets/<name>.png and prints each one's sprite entry.
import { readFileSync, writeFileSync } from 'node:fs';
import { decodePng, encodePng } from './png.mjs';

const DIR = 'data/characters/avner/';
const FX = DIR + 'fx-dec1/';
const OUT = [
  { name: 'charge-ring', file: FX + '01_Charge_Ring.png' },
  { name: 'charge-glint', file: FX + '02_Charge_Glint.png' },
  { name: 'rite1-swarm', file: FX + '03_Rite1_Swarm.png' },
  { name: 'rite1-smoke', file: FX + '04_Rite1_LaunchSmoke.png' },
  { name: 'rite2-moon', file: FX + '05_Rite2_HalfMoon.png' },
  { name: 'swirl-smoke', file: FX + '06_Swirl_Smoke.png' },
  { name: 'rite3-ring', file: FX + '07_Rite3_SpinRing.png', split: true },
  { name: 'rite3-moon', file: FX + '08_Rite3_FullMoon.png' },
  { name: 'rite3-moon-loop', file: FX + '08_Rite3_FullMoon.png', cells: [6, 7, 8] }, // looped while the summon is armed
  { name: 'rite3-stars', file: FX + '09_Rite3_StarGlints.png' },
  { name: 'stance-halo', file: FX + '20_Stance_halo.png' },
  { name: 'stance-motes', file: FX + '20_Stance_motes.png' },
  { name: 'stance-glint', file: FX + '20_Stance_glint.png' },
  { name: 'crescent-spin', file: DIR + 'Avner_SpecialMove_CrescentThrow_Projectile.png' },
  { name: 'crescent-release', file: DIR + 'Avner_SpecialMove_CrescentThrow_Effect1.png' },
  { name: 'crescent-impact', file: DIR + 'Avner_SpecialMove_CrescentThrow_Effect2.png' },
  { name: 'crescent-shatter', file: DIR + 'Avner_SpecialMove_CrescentThrow_Projectile_Hit.png' },
];
const frame = (d, q) => Math.abs(d[q] - 60) < 14 && Math.abs(d[q + 1] - 56) < 14 && Math.abs(d[q + 2] - 80) < 14;

/** The panels of a sheet: the frames' boxes (inside the line), in rows top to bottom, left to right. */
function panels(I) {
  const { width: W, height: H, data } = I;
  const seen = new Uint8Array(W * H), out = [];
  for (let s = 0; s < W * H; s++) {
    if (seen[s] || !frame(data, s * 4)) continue;
    let x0 = W, y0 = H, x1 = 0, y1 = 0, n = 0;
    const st = [s]; seen[s] = 1;
    while (st.length) {
      const i = st.pop(), x = i % W, y = (i / W) | 0;
      n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < W * H && !seen[j] && frame(data, j * 4)) { seen[j] = 1; st.push(j); }
    }
    // a frame: a rectangle whose top and bottom rows are almost all frame line (a ring's glow can be that grey too)
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    const edge = (y) => { let k = 0; for (let x = x0; x <= x1; x++) if (frame(data, (y * W + x) * 4)) k++; return k / w; };
    if (w > 80 && h > 80 && edge(y0) > 0.9 && edge(y1) > 0.9) out.push([x0 + 3, y0 + 3, x1 - 3, y1 - 3]);
  }
  out.sort((a, b) => (Math.abs(a[1] - b[1]) > 40 ? a[1] - b[1] : a[0] - b[0]));
  return out;
}

for (const E of OUT) {
  const I = decodePng(readFileSync(E.file));
  const P = E.cells ? E.cells.map((n) => panels(I)[n - 1]) : panels(I); // cells: [n]: only those panels (counted from 1)
  if (!P.length) throw new Error(`${E.name}: no panels found`);
  const cw = Math.max(...P.map((p) => p[2] - p[0] + 1)), ch = Math.max(...P.map((p) => p[3] - p[1] + 1));
  // the frame line's own colour also shows on bright pixels' edges; only the cell's inside is kept, black around it
  const cells = P.map((p) => {
    const c = new Uint8Array(cw * ch * 4);
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const sx = p[0] + x, sy = p[1] + y, o = (y * cw + x) * 4;
      c[o + 3] = 255;
      if (sx > p[2] || sy > p[3]) continue;
      const q = (sy * I.width + sx) * 4;
      c[o] = I.data[q]; c[o + 1] = I.data[q + 1]; c[o + 2] = I.data[q + 2];
    }
    return c;
  });
  const write = (name, keep) => {
    const out = new Uint8Array(cw * cells.length * ch * 4);
    cells.forEach((c, n) => { for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const o = (y * cw + x) * 4, q = (y * cw * cells.length + n * cw + x) * 4; out[q + 3] = 255; if (keep(n, y)) { out[q] = c[o]; out[q + 1] = c[o + 1]; out[q + 2] = c[o + 2]; } } });
    writeFileSync(`${DIR}sheets/${name}.png`, encodePng({ width: cw * cells.length, height: ch, data: out }));
    console.log(name, JSON.stringify({ image: `sheets/${name}.png`, columns: cells.length, rows: 1, count: cells.length, frameW: cw, frameH: ch, originX: cw >> 1, originY: ch >> 1, additive: true }));
  };
  if (!E.split) { write(E.name, () => true); continue; }
  // The ring's middle row per cell: the middle of its bright rows.
  const mid = cells.map((c) => { let a = ch, b = 0; for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const o = (y * cw + x) * 4; if (c[o] + c[o + 1] + c[o + 2] > 150) { a = Math.min(a, y); b = Math.max(b, y); } } return a <= b ? (a + b) >> 1 : ch >> 1; });
  write(`${E.name}-back`, (n, y) => y < mid[n]);
  write(`${E.name}-front`, (n, y) => y >= mid[n]);
}
