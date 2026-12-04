// 214 Waning's pierce effect (Jay's brief, Nov 29): five additive layers cut from his two sheets on black,
//   node scripts/waning-fx-prep.mjs
// Avner_SpecialMove_Wanning_Effect1.png rows = core (the thrust line), crescent, shards; _Effect2.png rows = swirl,
// lines. Each row is 4 drawings on a 672 px grid, laid out loosely. The brief's zip (its per-image offsets) never
// arrived; Jay then sent a mock (Nov 30) made from it: the stab drawing on its 899 x 710 canvas, blade tip at
// (801, 268), the effect's drawing 2 laid on. So each layer's size is fitted to that mock, by eye (SCALE: sheet px ->
// canvas px, [x, y]; the swirl in his sheet is a flatter helix than the mock's, so it is stretched taller), and each
// drawing is placed by the brief's own offsets: its bright part's top-left at OFF (from the tip, canvas px) + PAD
// (the zip images had some glow around the bright part). The glow is kept MARGIN sheet px around the bright part and
// fades to nothing at that edge (no visible box when drawn as light).
// Stored at 2 px per game px (like the body sheets); the origin of every drawing is the blade tip.
// Writes data/characters/avner/sheets/waning-<layer>.png and prints each layer's sprite entry.
import { readFileSync, writeFileSync } from 'node:fs';
import { decodePng, encodePng } from './png.mjs';

const DIR = 'data/characters/avner/';
const RES = 2 * 190 / 700; // stored px per canvas px (drawing 1 of the canvas is 700 px tall = 190 game px, 2 px each)
const PAD = [10, 10];
const MARGIN = 70, FADE = 30; // sheet px of glow kept around the bright part; the last FADE of it fades out
const LAYERS = [ // in draw order (bottom to top)
  { name: 'lines', file: 'Avner_SpecialMove_Wanning_Effect2.png', band: [600, 830], scale: [0.5, 0.5], off: [[-103, -26], [-290, -45], [-267, -31], [-155, -20]] },
  { name: 'swirl', file: 'Avner_SpecialMove_Wanning_Effect2.png', band: [150, 340], scale: [0.76, 2.6], off: [[-111, -61], [-439, -201], [-381, -131], [-239, -84]] },
  { name: 'core', file: 'Avner_SpecialMove_Wanning_Effect1.png', band: [150, 360], scale: [0.48, 0.48], off: [[-100, -12], [-279, -33], [-238, -14], [-144, -5]] },
  { name: 'crescent', file: 'Avner_SpecialMove_Wanning_Effect1.png', band: [500, 1000], scale: [0.46, 0.46], off: [[-4, -45], [-49, -97], [-58, -101], [-47, -96]] },
  { name: 'shards', file: 'Avner_SpecialMove_Wanning_Effect1.png', band: [1060, 1400], scale: [1.26, 1.26], off: [[-236, -76], [-548, -152], [-644, -162], [-430, -113]] },
];
const bright = (d, q) => d[q] + d[q + 1] + d[q + 2] > 120;

for (const L of LAYERS) {
  const img = decodePng(readFileSync(DIR + L.file));
  const { width: W, data } = img;
  const [sx, sy] = L.scale.map((s) => s * RES); // sheet px -> stored px
  const frames = L.off.map(([ox, oy], c) => {
    const x0c = c * 672, x1c = x0c + 671, [y0c, y1c] = L.band;
    let a = 1e9, b = 1e9, r = -1, d = -1;
    for (let y = y0c; y <= y1c; y++) for (let x = x0c; x <= x1c; x++) if (bright(data, (y * W + x) * 4)) { a = Math.min(a, x); b = Math.min(b, y); r = Math.max(r, x); d = Math.max(d, y); }
    const box = [Math.max(x0c, a - MARGIN), Math.max(y0c, b - MARGIN), Math.min(x1c, r + MARGIN), Math.min(y1c, d + MARGIN)];
    // The tip, in sheet px: the bright part's top-left is at (ox, oy) + PAD canvas px from it.
    return { box, tx: a - (ox + PAD[0]) / L.scale[0], ty: b - (oy + PAD[1]) / L.scale[1] };
  });
  // One cell holding every drawing with the tip at the same place (stored px).
  let left = 0, right = 0, up = 0, down = 0;
  for (const f of frames) { left = Math.max(left, (f.tx - f.box[0]) * sx); right = Math.max(right, (f.box[2] + 1 - f.tx) * sx); up = Math.max(up, (f.ty - f.box[1]) * sy); down = Math.max(down, (f.box[3] + 1 - f.ty) * sy); }
  const ox = Math.ceil(left) + 1, oy = Math.ceil(up) + 1, cw = ox + Math.ceil(right) + 1, ch = oy + Math.ceil(down) + 1;
  const OW = cw * 4, out = new Uint8Array(OW * ch * 4);
  frames.forEach((f, n) => {
    for (let Y = 0; Y < ch; Y++) for (let X = 0; X < cw; X++) {
      // The sheet rectangle this stored pixel covers, area-averaged; outside the drawing's box counts as black.
      const s0x = f.tx + (X - ox) / sx, s1x = f.tx + (X + 1 - ox) / sx, s0y = f.ty + (Y - oy) / sy, s1y = f.ty + (Y + 1 - oy) / sy;
      let rr = 0, gg = 0, bb = 0, wsum = 0;
      for (let y = Math.floor(s0y); y < Math.ceil(s1y); y++) for (let x = Math.floor(s0x); x < Math.ceil(s1x); x++) {
        const w = (Math.min(s1x, x + 1) - Math.max(s0x, x)) * (Math.min(s1y, y + 1) - Math.max(s0y, y));
        wsum += w;
        if (x < f.box[0] || x > f.box[2] || y < f.box[1] || y > f.box[3]) continue;
        const edge = Math.min(x - f.box[0], f.box[2] - x, y - f.box[1], f.box[3] - y); // fade the kept glow out at its edge
        const k = w * Math.min(1, edge / FADE), q = (y * W + x) * 4;
        rr += data[q] * k; gg += data[q + 1] * k; bb += data[q + 2] * k;
      }
      if (!wsum) continue;
      const q = (Y * OW + n * cw + X) * 4;
      out[q] = Math.round(rr / wsum); out[q + 1] = Math.round(gg / wsum); out[q + 2] = Math.round(bb / wsum); out[q + 3] = 255; // on black, drawn additive
    }
  });
  writeFileSync(`${DIR}sheets/waning-${L.name}.png`, encodePng({ width: OW, height: ch, data: out }));
  console.log(L.name, JSON.stringify({ frameW: cw, frameH: ch, originX: ox, originY: oy }));
}
