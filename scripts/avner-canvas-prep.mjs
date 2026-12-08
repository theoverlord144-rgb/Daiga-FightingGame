// Avner's moves drawn on whole frame canvases (Jay's zips, Dec 3 on): each zip is unpacked beside his sheets into
// data/characters/avner/<zip name>/ with frames/ (RGBA canvases at the idle's scale: standing Avner 700 px = 190 game
// px, all lined up on one point) and vfx/ (cells on black, additive, placed by the brief's pivot, scale and angle).
// The frames are cut whole (no re-centring, one scale), the effect cells too, and the sprite blocks and the effect's
// `at` / `angle` are printed for the character file.
//   node scripts/avner-canvas-prep.mjs [5S|j236|jS|advent]
//
// 5S (Avner_5S/Avner_5S_Brief.md): lined up on the back heel (420, 960). The brief puts the heel on his position, but
// his game idle (idle-test) stands 61 game px further back than the brief's 00_idle on that canvas (-77..53 vs
// -16..113 from his position), so the move would jump forward on its first frame: the heel goes 61 px behind it, and
// the brief's idle then sits exactly on the game's. Crescent pivot (364, 700) at (+536, -370) from the heel, scale
// 0.66, -42 degrees.
// j236 (Avner_j236/Avner_j236_Brief.md, placement.json): lined up on the chest clasp (700, 400), which goes where his
// other air attacks (j.L, j.M, j.H, cut by avner-prep's clasp anchor) have it in their first drawing, the air idle:
// 20 game px forward, 99 up from his position. Slash flash pivot (364, 700) at canvas (450.9, 744), scale 1.121,
// +26.3 degrees.
import fs from 'node:fs';
import { decodePng, encodePng } from './png.mjs';

const DIR = 'data/characters/avner/';
const K = 190 / 700; // game px per canvas px
const STORE = 2 * K; // sheets are stored at twice game size, drawn at scale 0.5

// A move: body sheets (each its own anchor: the canvas point, and the game point it goes to, px from his position)
// and effects (cells on black: the cell pivot, one for all or one per cell, goes on the canvas point `canvas`, read on
// the first body sheet's anchor).
const MOVES = {
  '5S': {
    src: 'Avner_5S/',
    bodies: [{ out: '5S-new.png', anchor: [420, 960], at: [-61, 0], frames: ['01_keyA_coil', '02_pushup', '03_keyB_hit', '04_keyC_top', '05_recovery'] }],
    fx: [{ name: 'crescent5S', out: 'crescent-5S.png', cells: [1, 2, 3, 4, 5, 6].map((i) => `5S_rising_crescent_${i}`), pivot: [364, 700], canvas: [420 + 536, 960 - 370], scale: 0.66, angle: -42 }],
  },
  j236: {
    src: 'Avner_j236/',
    bodies: [{ out: 'j236-slash-new.png', anchor: [700, 400], at: [20, 99], frames: ['01_windup', '02_slash', '03_follow_through', '04_recovery'] }],
    fx: [{ name: 'flashJ236', out: 'flash-j236.png', cells: [1, 2, 3, 4, 5, 6].map((i) => `j236_flash_${i}`), pivot: [364, 700], canvas: [450.9, 744], scale: 1.121, angle: 26.3 }],
  },
  // jS (Avner_jS/Avner_jS_Brief.md, Dec 4): air drawings on the clasp as j236; the landing on the back heel, placed so
  // the heel is 369 canvas px (100 game px) behind where the air clasp was (the brief's hand-off): 20 - 100 = -80.
  // Both pierce sheets sit on the dive drawing's blade tip (961, 677), each cell by its own spear-tip pivot.
  jS: {
    src: 'Avner_jS/',
    bodies: [
      { out: 'jS-dive-new.png', anchor: [700, 400], at: [20, 99], frames: ['01_windup', '02_thrust_start', '03_dive_stab', '04_dive_loop_b'] },
      { out: 'jS-land-new.png', anchor: [420, 960], at: [-80, 0], frames: ['05_landing', '06_rising'] },
    ],
    fx: [
      { name: 'pierceJS', out: 'pierce-js.png', cells: [1, 2, 3, 4, 5, 6].map((i) => `jS_pierce_burst_${i}`), pivots: [[814, 388], [817, 387], [821, 389], [818, 362], [807, 363], [805, 363]], canvas: [961, 677], scale: 1.105, angle: 40 },
      { name: 'pierceTrailJS', out: 'pierce-trail-js.png', cells: [1, 2, 3, 4].map((i) => `jS_pierce_loop_${i}`), pivots: [[1193, 396], [1190, 396], [1196, 397], [1197, 396]], canvas: [961, 677], scale: 0.78, angle: 40 },
    ],
  },
  // advent (Avner_LunarsAdvent/Avner_LunarsAdvent_Brief.md, Dec 7): Lunar's Advent, the super. His root stays on the
  // canvas point (700, 960) in the brief while the art crosses the canvas; in the game he warps 1160 canvas px (315 game
  // px) forward on drawing 04 and turns round, so drawings 04-10 are lined up on (1860, 960), the root after the dash,
  // and stored mirrored (he faces the other way then; the game mirrors them back). One sheet, every cell on one root.
  // The crescents and the explosion are drawn from the opponent's feet (effect field onOpponent) while he faces back at
  // them, so their cells are stored mirrored too; `at` and angles are in the character file (see the brief, section 4).
  advent: {
    src: 'Avner_LunarsAdvent/',
    bodies: [{ out: 'lunar-advent-new.png', anchor: [700, 960], at: [0, 0], frames: ['01_into_freeze', '02_keyA_freeze', '03_dash'],
      more: { anchor: [1860, 960], mirror: true, frames: ['04_keyB_slice1', '05_spin', '06_keyC_slice2', '07_raise', '08_keyD_judgment', '09_lower', '10_recovery'] } }],
    fx: [
      { name: 'adventCrescent', out: 'advent-crescent.png', cells: [1, 2, 3, 4, 5, 6, 7, 8].map((i) => `crescent/cres_${i}`), pivot: [338, 625], canvas: [1250, 958], scale: 1.3, angle: 0, mirror: true },
      { name: 'adventBoom', out: 'advent-boom.png', cells: [1, 2, 3, 4, 5, 6, 7, 8].map((i) => `explosion/boom_${i}`), pivot: [338, 615], canvas: [1250, 958], scale: 1.5, angle: 0, mirror: true },
    ],
  },
};

const read = (f) => { const im = decodePng(fs.readFileSync(f)); const ch = im.data.length / (im.width * im.height); return { ...im, ch }; };

/** Box of everything visible over a list of images (alpha, or brightness for black-ground art). */
function bounds(ims, lit) {
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (const { width: W, height: H, data, ch } of ims) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * ch;
    const on = lit ? data[i] + data[i + 1] + data[i + 2] > 12 : data[i + 3] > 0;
    if (on) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  return [x0, y0, x1 + 1, y1 + 1];
}

/** Downscale a crop by s with 4 x 4 supersampling, premultiplied alpha. Returns RGBA. */
function shrink(im, box, s, lit) {
  const [x0, y0, x1, y1] = box ?? [0, 0, im.width, im.height];
  const w = Math.ceil((x1 - x0) * s), h = Math.ceil((y1 - y0) * s), out = new Uint8Array(w * h * 4), N = 4;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const sx = Math.min(x1 - 1, Math.floor(x0 + (x + (i + 0.5) / N) / s)), sy = Math.min(y1 - 1, Math.floor(y0 + (y + (j + 0.5) / N) / s));
      const k = (sy * im.width + sx) * im.ch, al = lit ? 255 : im.data[k + 3];
      r += im.data[k] * al; g += im.data[k + 1] * al; b += im.data[k + 2] * al; a += al;
    }
    const o = (y * w + x) * 4;
    // Light on black, drawn additively: plain colour, fully opaque (black adds nothing). Using the brightness as the
    // alpha too would count it twice when the game adds it (a pixel 40% bright would add 16%), so the glow went dark.
    if (lit) { out[o] = r / a; out[o + 1] = g / a; out[o + 2] = b / a; out[o + 3] = 255; continue; }
    if (a) { out[o] = r / a; out[o + 1] = g / a; out[o + 2] = b / a; out[o + 3] = a / (N * N); }
  }
  return { w, h, data: out };
}

function sheet(cells, name) {
  const w = Math.max(...cells.map((c) => c.w)), h = Math.max(...cells.map((c) => c.h)), W = w * cells.length;
  const data = new Uint8Array(W * h * 4);
  cells.forEach((c, n) => { for (let y = 0; y < c.h; y++) data.set(c.data.subarray(y * c.w * 4, (y + 1) * c.w * 4), (y * W + n * w) * 4); });
  fs.writeFileSync(DIR + 'sheets/' + name, encodePng({ width: W, height: h, data }));
  return { w, h };
}

for (const id of process.argv[2] ? [process.argv[2]] : Object.keys(MOVES)) {
  const M = MOVES[id], SRC = DIR + M.src;
  // canvas point -> game px from his position (x forward, y up), on an anchor
  const gameOf = (anchor, at) => ([x, y]) => [at[0] + (x - anchor[0]) * K, at[1] + (anchor[1] - y) * K];
  for (const B of M.bodies) {
    // One crop for every drawing of a sheet, so each keeps its place on the canvas.
    let body = B.frames.map((f) => read(SRC + 'frames/' + f + '.png'));
    if (B.more) body = body.concat(B.more.frames.map((f) => moveTo(read(SRC + 'frames/' + f + '.png'), B.more.anchor, B.anchor, B.more.mirror)));
    const bb = bounds(body, false);
    const pad = [bb[0] - 4, bb[1] - 4, bb[2] + 4, bb[3] + 4];
    const bs = sheet(body.map((im) => shrink(im, pad, STORE, false)), B.out);
    const [ox, oy] = gameOf(B.anchor, B.at)([pad[0], pad[1]]); // the crop's top-left corner, game px from his position
    const n = body.length;
    console.log(B.out, JSON.stringify({ image: 'sheets/' + B.out, columns: n, rows: 1, count: n, frameW: bs.w, frameH: bs.h,
      originX: Math.round(-ox * 2), originY: Math.round(oy * 2), scale: 0.5 }));
  }
  // Effects: stored at their drawn size, origin at the pivot; each cell is cropped about its own pivot.
  const B0 = M.bodies[0], game = gameOf(B0.anchor, B0.at);
  for (const F of M.fx) {
    let fx = F.cells.map((f) => read(SRC + 'vfx/' + f + '.png'));
    let pv = F.pivots ?? fx.map(() => F.pivot);
    if (F.mirror) { fx = fx.map((im) => moveTo(im, [0, 0], [0, 0], true, im.width)); pv = pv.map(([x, y], n) => [fx[n].width - 1 - x, y]); }
    const rel = fx.map((im, n) => { const b = bounds([im], true); return [b[0] - pv[n][0], b[1] - pv[n][1], b[2] - pv[n][0], b[3] - pv[n][1]]; });
    const u = [Math.min(...rel.map((r) => r[0])), Math.min(...rel.map((r) => r[1])), Math.max(...rel.map((r) => r[2])), Math.max(...rel.map((r) => r[3]))];
    const s = STORE * F.scale;
    const fz = sheet(fx.map((im, n) => shrink(crop(im, [pv[n][0] + u[0], pv[n][1] + u[1], pv[n][0] + u[2], pv[n][1] + u[3]]), null, s, true)), F.out);
    console.log(F.name, JSON.stringify({ at: game(F.canvas).map(Math.round), sprite: { image: 'sheets/' + F.out, columns: F.cells.length, rows: 1, count: F.cells.length,
      frameW: fz.w, frameH: fz.h, originX: Math.round(-u[0] * s), originY: Math.round(-u[1] * s), scale: 0.5, angle: F.angle, additive: true } }));
  }
}

/** A crop of an image as its own image (outside the image = black). */
function crop(im, [x0, y0, x1, y1]) {
  const w = x1 - x0, h = y1 - y0, data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const sx = x0 + x, sy = y0 + y; if (sx < 0 || sy < 0 || sx >= im.width || sy >= im.height) continue;
    const k = (sy * im.width + sx) * im.ch, o = (y * w + x) * 4;
    data[o] = im.data[k]; data[o + 1] = im.data[k + 1]; data[o + 2] = im.data[k + 2]; data[o + 3] = 255;
  }
  return { width: w, height: h, data, ch: 4 };
}

/**
 * An image moved so its point `from` lands on `to` (same size, outside = see-through), mirrored about that point when
 * asked. With `w` given, a plain left-right mirror of the whole image.
 */
function moveTo(im, from, to, mirror, w) {
  const W = im.width, H = im.height, data = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const sx = w ? w - 1 - x : mirror ? from[0] - (x - to[0]) : from[0] + (x - to[0]), sy = y + from[1] - to[1];
    if (sx < 0 || sy < 0 || sx >= W || sy >= H) continue;
    const k = (sy * W + sx) * im.ch, o = (y * W + x) * 4;
    data[o] = im.data[k]; data[o + 1] = im.data[k + 1]; data[o + 2] = im.data[k + 2]; data[o + 3] = im.ch === 4 ? im.data[k + 3] : 255;
  }
  return { width: W, height: H, data, ch: 4 };
}
