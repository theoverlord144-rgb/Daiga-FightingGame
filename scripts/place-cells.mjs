// Cutting Jay's tick-by-tick placed art (Riteful Waning, Riteful Air Crescents): every image is put where its brief's
// JSON says, in canvas px from one origin (y down), on one shared crop per sheet, stored at twice game size (drawn at
// scale 0.5). Used by riteful-waning-prep.mjs and riteful-air-crescents-prep.mjs.
import fs from 'node:fs';
import { decodePng, encodePng } from './png.mjs';

export const K = 190 / 700; // game px per canvas px (standing Avner 700 canvas px = 190 game px)
export const STORE = 2 * K;

const cache = new Map();
export function load(file) {
  if (!cache.has(file)) { const im = decodePng(fs.readFileSync(file)); cache.set(file, { ...im, ch: im.data.length / (im.width * im.height) }); }
  return cache.get(file);
}

/** The visible box of an image (alpha for the body, brightness for light on black), in its own px. */
export function litBox(im, lit) {
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) {
    const i = (y * im.width + x) * im.ch;
    const on = lit ? im.data[i] + im.data[i + 1] + im.data[i + 2] > 12 : im.data[i + 3] > 0;
    if (on) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  return x1 < 0 ? null : [x0, y0, x1 + 1, y1 + 1];
}

/**
 * Runs of ticks drawing the same thing: [{ key, e, start, end, n }]. Entries: { tick, file, at, scale, bright };
 * file null = an empty cell (nothing drawn that tick).
 */
export function runs(list) {
  const out = [];
  for (const e of list) {
    const key = JSON.stringify([e.file, e.at, e.scale, e.bright]);
    const last = out[out.length - 1];
    if (last && last.key === key && last.end === e.tick - 1) { last.end = e.tick; last.n++; } else out.push({ key, e, start: e.tick, end: e.tick, n: 1 });
  }
  return out;
}

/**
 * The cells for a list of runs (one per distinct entry, in order of first use), each image placed at `at` (canvas px
 * from the origin, its top-left corner) and `scale`, on one shared crop. `dir`: where the files are. Lit: light on
 * black (plain colour, opaque, times its brightness); else RGBA.
 */
export function cut(dir, rs, lit) {
  const cells = [...new Map(rs.map((r) => [r.key, r.e])).entries()];
  let X0 = 1e9, Y0 = 1e9, X1 = -1e9, Y1 = -1e9;
  for (const [, e] of cells) {
    if (!e.file) continue;
    const im = load(dir + e.file), b = litBox(im, lit), s = e.scale ?? 1;
    if (!b) continue;
    X0 = Math.min(X0, e.at[0] + b[0] * s); Y0 = Math.min(Y0, e.at[1] + b[1] * s);
    X1 = Math.max(X1, e.at[0] + b[2] * s); Y1 = Math.max(Y1, e.at[1] + b[3] * s);
  }
  X0 = Math.floor(X0) - 2; Y0 = Math.floor(Y0) - 2; X1 = Math.ceil(X1) + 2; Y1 = Math.ceil(Y1) + 2;
  const w = Math.ceil((X1 - X0) * STORE), h = Math.ceil((Y1 - Y0) * STORE), N = 3;
  const imgs = cells.map(([, e]) => {
    const data = new Uint8Array(w * h * 4);
    if (!e.file) { if (lit) for (let i = 3; i < data.length; i += 4) data[i] = 255; return data; }
    const im = load(dir + e.file), s = e.scale ?? 1, br = e.bright ?? 1;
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

/** Writes the cells side by side as one sheet. */
export function save(c, file) {
  const W = c.w * c.imgs.length, data = new Uint8Array(W * c.h * 4);
  c.imgs.forEach((img, n) => { for (let y = 0; y < c.h; y++) data.set(img.subarray(y * c.w * 4, (y + 1) * c.w * 4), (y * W + n * c.w) * 4); });
  fs.writeFileSync(file, encodePng({ width: W, height: c.h, data }));
}

/** The sprite block for a cut sheet (origin = the placement origin). */
export const sprite = (c, image, extra = {}) => ({ image, columns: c.imgs.length, rows: 1, count: c.imgs.length, frameW: c.w, frameH: c.h,
  originX: c.origin[0], originY: c.origin[1], scale: 0.5, ...extra });
