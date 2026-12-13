// Riteful Waning (Jay's brief, Dec 12: data/characters/avner/Avner_RitefulWaning/Riteful_Waning_Brief.md and its
// riteful_waning.json, the placement data). Every body frame and effect cell is placed tick by tick from the move's
// origin (the ground under his idle hip at the start = his position in the game: the brief's idle_reference spans
// -289..191 canvas px about it, the game idle -77..53 game px). 700 canvas px = 190 game px; stored at twice that.
//
// Out (data/characters/avner/sheets/):
//   rw-body.png       his drawings, one cell per distinct (drawing, place), all on the origin; the last cell is the
//                     return drawing moved back 109 px, because the move steps him 109 px forward on its last frame
//   rw-<layer>.png    one sheet per effect layer, one cell per distinct (cell, place, scale), on the origin; the
//                     brightness is baked into the colour. Smoke is light on black too, drawn with blend 'screen'.
// It prints the sprite blocks and holds for the character file.
//   node scripts/riteful-waning-prep.mjs
import fs from 'node:fs';
import { decodePng, encodePng } from './png.mjs';

const DIR = 'data/characters/avner/';
const SRC = DIR + 'Avner_RitefulWaning/';
const K = 190 / 700, STORE = 2 * K;
const J = JSON.parse(fs.readFileSync(SRC + 'riteful_waning.json', 'utf8'));
const END = J.end_offset_x; // 109 canvas px

const cache = new Map();
const load = (f) => {
  if (!cache.has(f)) { const im = decodePng(fs.readFileSync(SRC + f)); cache.set(f, { ...im, ch: im.data.length / (im.width * im.height) }); }
  return cache.get(f);
};
// The visible box of an image (alpha for the body, brightness for light on black), in its own px.
function litBox(im, lit) {
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) {
    const i = (y * im.width + x) * im.ch;
    const on = lit ? im.data[i] + im.data[i + 1] + im.data[i + 2] > 12 : im.data[i + 3] > 0;
    if (on) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  return x1 < 0 ? null : [x0, y0, x1 + 1, y1 + 1];
}

// Layers by the brief's table; the front-foot smoke is two effects, in front of him to tick 28 and behind from 29.
const LAYERS = [
  { name: 'rwCone', out: 'rw-cone.png', dir: 'cone/', behind: true },
  { name: 'rwLance', out: 'rw-lance.png', dir: 'lance/', behind: true },
  { name: 'rwSmokeBack', out: 'rw-smoke-back.png', dir: 'smoke/', behind: true, smoke: 'back' },
  { name: 'rwSpiral', out: 'rw-spiral.png', dir: 'spiral/' },
  { name: 'rwLanceFront', out: 'rw-lance-front.png', dir: 'lance_front/' },
  { name: 'rwConeFront', out: 'rw-cone-front.png', dir: 'cone_front/' },
  { name: 'rwSmokeFront', out: 'rw-smoke-front.png', dir: 'smoke/', smoke: 'front', until: 28 },
  { name: 'rwSmokeFrontBack', out: 'rw-smoke-front-back.png', dir: 'smoke/', behind: true, smoke: 'front', from: 29 },
];

// Each tick's entries, sorted into body / layers. The two smoke clouds are told apart by scale (0.875 back foot,
// 0.6125 front foot).
const body = [], perLayer = new Map(LAYERS.map((L) => [L.name, []]));
for (const t of J.ticks) {
  for (const d of t.draw) {
    if (d.type === 'body') { if (d.file !== 'ENGINE_IDLE') body.push({ tick: t.tick, file: d.file, at: d.topleft_from_origin }); continue; }
    const dir = d.file.split('/')[1] + '/';
    const L = LAYERS.find((L) => L.dir === dir && (!L.smoke || (L.smoke === 'back') === (d.scale > 0.7)) && (L.from ?? 0) <= t.tick && t.tick <= (L.until ?? 99));
    if (!L) throw new Error(`tick ${t.tick}: no layer for ${d.file}`);
    perLayer.get(L.name).push({ tick: t.tick, file: d.file, at: d.topleft_from_origin, scale: d.scale, bright: d.brightness ?? 1 });
  }
}
// The last tick of the move: the move steps him END px forward there, so that drawing is moved back by as much.
const lastTick = J.total_move_ticks;
for (const b of body) if (b.tick === lastTick) b.at = [b.at[0] - END, b.at[1]];

/** Runs of ticks drawing the same thing: [{ key, entry, ticks }]. */
function runs(list) {
  const out = [];
  for (const e of list) {
    const key = JSON.stringify([e.file, e.at, e.scale, e.bright]);
    const last = out[out.length - 1];
    if (last && last.key === key && last.end === e.tick - 1) { last.end = e.tick; last.n++; } else out.push({ key, e, start: e.tick, end: e.tick, n: 1 });
  }
  return out;
}

/**
 * Cells for a list of runs, each image placed at its offset (canvas px from the origin) and scale, on one shared
 * crop, stored at STORE game-twice px. Lit: light on black (plain colour, opaque, times its brightness).
 */
function cut(rs, lit) {
  const cells = [...new Map(rs.map((r) => [r.key, r.e])).entries()];
  // the shared crop in canvas px from the origin
  let X0 = 1e9, Y0 = 1e9, X1 = -1e9, Y1 = -1e9;
  for (const [, e] of cells) {
    const im = load(e.file), b = litBox(im, lit), s = e.scale ?? 1;
    if (!b) continue;
    X0 = Math.min(X0, e.at[0] + b[0] * s); Y0 = Math.min(Y0, e.at[1] + b[1] * s);
    X1 = Math.max(X1, e.at[0] + b[2] * s); Y1 = Math.max(Y1, e.at[1] + b[3] * s);
  }
  X0 = Math.floor(X0) - 2; Y0 = Math.floor(Y0) - 2; X1 = Math.ceil(X1) + 2; Y1 = Math.ceil(Y1) + 2;
  const w = Math.ceil((X1 - X0) * STORE), h = Math.ceil((Y1 - Y0) * STORE), N = 3;
  const imgs = cells.map(([, e]) => {
    const im = load(e.file), s = e.scale ?? 1, br = e.bright ?? 1, data = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let r = 0, g = 0, bl = 0, a = 0;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const cx = X0 + (x + (i + 0.5) / N) / STORE, cy = Y0 + (y + (j + 0.5) / N) / STORE;
        const sx = Math.floor((cx - e.at[0]) / s), sy = Math.floor((cy - e.at[1]) / s);
        if (sx < 0 || sy < 0 || sx >= im.width || sy >= im.height) continue;
        const k = (sy * im.width + sx) * im.ch, al = lit ? 255 : im.ch === 4 ? im.data[k + 3] : 255;
        r += im.data[k] * al; g += im.data[k + 1] * al; bl += im.data[k + 2] * al; a += al;
      }
      const o = (y * w + x) * 4;
      if (lit) { const n = N * N * 255; data[o] = Math.min(255, (r / n) * br); data[o + 1] = Math.min(255, (g / n) * br); data[o + 2] = Math.min(255, (bl / n) * br); data[o + 3] = 255; }
      else if (a) { data[o] = r / a; data[o + 1] = g / a; data[o + 2] = bl / a; data[o + 3] = a / (N * N); }
    }
    return data;
  });
  return { keys: cells.map(([k]) => k), w, h, imgs, origin: [Math.round(-X0 * STORE), Math.round(-Y0 * STORE)] };
}

function save(c, out) {
  const W = c.w * c.imgs.length, data = new Uint8Array(W * c.h * 4);
  c.imgs.forEach((img, n) => { for (let y = 0; y < c.h; y++) data.set(img.subarray(y * c.w * 4, (y + 1) * c.w * 4), (y * W + n * c.w) * 4); });
  fs.writeFileSync(DIR + 'sheets/' + out, encodePng({ width: W, height: c.h, data }));
}
const sprite = (c, out, extra = {}) => ({ image: 'sheets/' + out, columns: c.imgs.length, rows: 1, count: c.imgs.length, frameW: c.w, frameH: c.h,
  originX: c.origin[0], originY: c.origin[1], scale: 0.5, ...extra });

// Body: holds per run, cells in order of first use (a run may come back to a cell).
{
  const rs = runs(body.map((b) => ({ ...b, scale: 1, bright: 1 })));
  const c = cut(rs, false);
  save(c, 'rw-body.png');
  console.log('body', JSON.stringify({ sprite: sprite(c, 'rw-body.png'), cells: rs.map((r) => c.keys.indexOf(r.key)), holds: rs.map((r) => r.n), first: rs.map((r) => r.start) }));
}
for (const L of LAYERS) {
  const rs = runs(perLayer.get(L.name));
  const c = cut(rs, true);
  save(c, L.out);
  const extra = L.dir === 'smoke/' ? { blend: 'screen' } : { additive: true };
  console.log(L.name, JSON.stringify({ firstTick: rs[0].start, cells: rs.map((r) => c.keys.indexOf(r.key)), holds: rs.map((r) => r.n), sprite: sprite(c, L.out, extra), behind: !!L.behind }));
}
