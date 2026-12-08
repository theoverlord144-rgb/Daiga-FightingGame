// Bakes a looping rising aura (light on black, drawn additive) into a game-ready strip, from noise: no source art.
// Made for the Riteful state (Jay, Dec 7: "a purple rising aura" in place of the glints sheet).
//
//   node scripts/aura-bake.mjs [preview.png]
//
// Writes data/effects/riteful-aura.png (FRAMES drawings in one row, 2 sheet px per game px, origin at the bottom
// centre = the fighter's feet) and prints its sprite block for effects.json. With a preview path it also writes the
// drawings over a dark stage colour, the way the game adds them, to look at.
//
// How it is painted: tongues of light rise up a body-shaped column (wide at the hips, narrowing toward the head),
// their edges torn by noise that scrolls upward; the noise repeats exactly once over the loop, so the last drawing
// runs into the first. A few motes drift up through it. Colours run deep violet -> lilac -> near white at the brightest.
import { writeFileSync } from 'node:fs';
import { encodePng } from './png.mjs';

// ---- the numbers (game px unless said) ----
const FRAMES = 16; // drawings in the loop (played at HOLD game frames each in effects.json)
const GW = 240, GH = 280; // the cell: wide enough for the hips' flare, tall enough to rise past the head
const RES = 2; // sheet px per game px
const HIP = 0.72; // half-width of the column at its widest, as a share of the cell's half-width
const TOP = 0.42; // half-width at the top
const PERIOD = 4; // noise cells the pattern repeats over, top to bottom (one full scroll per loop)
const MOTES = 8;
const RIM_MIN = 0.2; // the middle's share of the brightness at the outline (the body covers most of it anyway)
const STRENGTH = 0.95; // overall brightness
const TONGUES = 7; // how fine the tongues are across
const COLOURS = [ // [intensity, r, g, b]
  [0.0, 40, 10, 90],
  [0.35, 110, 50, 220],
  [0.7, 180, 120, 255],
  [1.0, 245, 225, 255],
];

// ---- noise that repeats vertically (so the scroll loops) ----
function hash(x, y, s) {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
const fade = (t) => t * t * (3 - 2 * t);
/** Value noise at (x, y), repeating every `py` cells in y. */
function vnoise(x, y, py, seed) {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = fade(x - x0), fy = fade(y - y0);
  const w = (yy) => ((yy % py) + py) % py;
  const a = hash(x0, w(y0), seed), b = hash(x0 + 1, w(y0), seed), c = hash(x0, w(y0 + 1), seed), d = hash(x0 + 1, w(y0 + 1), seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
/** Three octaves, each still repeating over the same height. */
function fbm(x, y, py, seed) {
  let s = 0, amp = 0.55, f = 1, tot = 0;
  for (let o = 0; o < 3; o++) { s += amp * vnoise(x * f, y * f, py * f, seed + o * 17); tot += amp; amp *= 0.5; f *= 2; }
  return s / tot;
}
const smooth = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
function ramp(i) {
  for (let k = 1; k < COLOURS.length; k++) {
    const [a, ...ca] = COLOURS[k - 1], [b, ...cb] = COLOURS[k];
    if (i <= b) { const t = (i - a) / (b - a); return ca.map((v, j) => v + (cb[j] - v) * t); }
  }
  return COLOURS[COLOURS.length - 1].slice(1);
}

// ---- paint ----
const CW = GW * RES, CH = GH * RES;
const out = new Uint8Array(CW * FRAMES * CH * 4);
const motes = Array.from({ length: MOTES }, (_, i) => ({ x: (hash(i * 31 + 5, 11, 7) - 0.5) * 2 * HIP * 0.9, phase: (i + hash(i * 17 + 3, 23, 9) * 0.8) / MOTES, size: 1.2 + hash(i * 13 + 1, 37, 7) * 1.6, sway: hash(i * 7 + 2, 41, 7) * 6.283 }));
for (let f = 0; f < FRAMES; f++) {
  const t = f / FRAMES; // 0..1 over the loop
  for (let py = 0; py < CH; py++) {
    const v = 1 - py / CH; // 0 at the feet, 1 at the top
    for (let px = 0; px < CW; px++) {
      const u = (px / CW) * 2 - 1; // -1..1 across
      // Noise scrolled up by exactly one period over the loop; tongues are stretched tall (y frequency lower).
      const ny = v * PERIOD - t * PERIOD;
      const edge = fbm(u * 2.2 + 10, -ny, PERIOD, 1); // sways the column's sides
      const half = (HIP + (TOP - HIP) * smooth(0.15, 1, v)) * (0.85 + 0.3 * edge);
      const d = Math.abs(u) / half; // 0 in the middle, 1 at the side
      // Flame: rising noise less the height, so tongues come to points and give out higher or lower by turns. Thin and
      // tall (fine across, coarse up), its columns pushed sideways a little by a slower noise (the sway).
      const warp = (fbm(u * 2.5 + 7, -ny * 0.5, Math.round(PERIOD * 0.5), 3) - 0.5) * 0.35;
      const n = fbm((u + warp) * TONGUES + 3, -ny, PERIOD, 2);
      const flame = n * 1.6 - v * 1.05 - Math.max(0, d - 0.55) * 2;
      let I = smooth(0.12, 0.62, flame);
      I *= RIM_MIN + (1 - RIM_MIN) * smooth(0.15, 0.85, d); // brightest round his outline, see-through in the middle
      I *= smooth(0, 0.1, v) * STRENGTH; // soft at the feet
      // Motes: small points drifting up, each looping once.
      for (const m of motes) {
        const my = (m.phase + t) % 1; // 0 bottom .. 1 top
        const mx = m.x + 0.05 * Math.sin(m.sway + my * 6.283);
        const dx = (u - mx) * CW / 2, dy = (v - (0.08 + my * 0.95)) * CH;
        const r2 = (dx * dx + dy * dy) / (m.size * m.size * RES * RES);
        if (r2 < 9) I += Math.exp(-r2) * 0.7 * Math.sin(Math.PI * my);
      }
      I = Math.min(1, I);
      if (I < 0.02) continue;
      const [r, g, b] = ramp(I);
      const o = (py * CW * FRAMES + f * CW + px) * 4;
      out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = Math.round(I * 255);
    }
  }
}
writeFileSync('data/effects/riteful-aura.png', encodePng({ width: CW * FRAMES, height: CH, data: Buffer.from(out) }));
console.log(JSON.stringify({ image: 'riteful-aura.png', columns: FRAMES, rows: 1, count: FRAMES, frameW: CW, frameH: CH, originX: CW / 2, originY: CH, scale: 1 / RES }));

// ---- preview: 8 of the drawings added over a dark stage colour ----
const prev = process.argv[2];
if (prev) {
  const n = 8, bg = [34, 30, 46];
  const P = new Uint8Array(CW * n * CH * 4);
  for (let k = 0; k < n; k++) {
    const f = k * (FRAMES / n);
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
      const s = (y * CW * FRAMES + f * CW + x) * 4, d = (y * CW * n + k * CW + x) * 4, a = out[s + 3] / 255;
      for (let c = 0; c < 3; c++) P[d + c] = Math.min(255, bg[c] + out[s + c] * a);
      P[d + 3] = 255;
    }
  }
  writeFileSync(prev, encodePng({ width: CW * n, height: CH, data: Buffer.from(P) }));
}
