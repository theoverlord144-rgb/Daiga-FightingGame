// Avner's Moon Cycle, the Rite Cashout (Jay's brief, Dec 11; zip unpacked into data/characters/avner/Avner_MoonCycle/,
// brief Moon_Cycle_Brief.md, placement moon_cycle.json = the source of truth). Cuts the body drawings and the six effect
// layers, works out the path his position takes, and writes into his file:
//   - art.scripted.moonCycle: per game frame, where each effect cell is drawn (from his position) and how far the body
//     drawing sits off his position (drawing only; renderer block SCRIPTED);
//   - the move's `sprite` and its per-frame `vel` steps (the core moves him along the same path).
//   node scripts/moon-cycle-prep.mjs
// The brief is at 700 px per standing Avner (190 game px): K = 190 / 700. Sheets are stored at twice game size.
//
// His position follows each body drawing's root: the idle's hip for the ready stance (canvas x 343 in 01_ready, where the
// brief's origin is), the skid's x 372 (so the last skid tick sits on the brief's end point, origin + 1019, where the
// idle takes over), and each air drawing's middle (its ink's centre). Made never to go backwards. The body is drawn
// exactly where the brief puts it; the gap between that and his position is the per-frame body offset.
import fs from 'node:fs';
import { decodePng, encodePng } from './png.mjs';

const DIR = 'data/characters/avner/';
const SRC = DIR + 'Avner_MoonCycle/';
const F = DIR + 'avner.toska.json';
const K = 190 / 700, STORE = 2 * K;
const J = JSON.parse(fs.readFileSync(SRC + 'moon_cycle.json', 'utf8'));
const LAYER = { dash_trail: 'dashTrail', dash_pierce: 'dashPierce', dash_dust: 'dashDust', blade_trail: 'bladeTrail', blade_dust: 'bladeDust', moon_burst: 'moonBurst' };

const read = (f) => { const im = decodePng(fs.readFileSync(SRC + f)); return { ...im, ch: im.data.length / (im.width * im.height) }; };
const r1 = (v) => Math.round(v * 10) / 10;

/** Resample an image by s (box filter when shrinking, bilinear-ish 4 x 4 samples), premultiplied. lit: light on black. */
function resize(im, s, lit, gain = 1) {
  const w = Math.ceil(im.width * s), h = Math.ceil(im.height * s), out = new Uint8Array(w * h * 4), N = 4;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const sx = Math.min(im.width - 1, Math.floor((x + (i + 0.5) / N) / s)), sy = Math.min(im.height - 1, Math.floor((y + (j + 0.5) / N) / s));
      const k = (sy * im.width + sx) * im.ch, al = lit ? 255 : im.ch === 4 ? im.data[k + 3] : 255;
      r += im.data[k] * al; g += im.data[k + 1] * al; b += im.data[k + 2] * al; a += al;
    }
    const o = (y * w + x) * 4;
    if (lit) { // plain colour, opaque: black adds nothing when added or screened; brightness baked in
      out[o] = Math.min(255, (r / a) * gain); out[o + 1] = Math.min(255, (g / a) * gain); out[o + 2] = Math.min(255, (b / a) * gain); out[o + 3] = 255; continue;
    }
    if (a) { out[o] = r / a; out[o + 1] = g / a; out[o + 2] = b / a; out[o + 3] = a / (N * N); }
  }
  return { w, h, data: out };
}

/** Cells laid in one row, each at its cell's top-left plus `at` (px). */
function sheet(cells, out, at = cells.map(() => [0, 0]), size) {
  const w = size?.[0] ?? Math.max(...cells.map((c) => c.w)), h = size?.[1] ?? Math.max(...cells.map((c) => c.h)), W = w * cells.length;
  const data = new Uint8Array(W * h * 4);
  cells.forEach((c, n) => {
    for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
      const tx = n * w + at[n][0] + x, ty = at[n][1] + y;
      if (tx < n * w || tx >= (n + 1) * w || ty < 0 || ty >= h) continue;
      const s = (y * c.w + x) * 4; data.set(c.data.subarray(s, s + 4), (ty * W + tx) * 4);
    }
  });
  fs.writeFileSync(DIR + 'sheets/' + out, encodePng({ width: W, height: h, data }));
  return { w, h };
}

// ---- Body ----
const BODY = J.holds.map(([n]) => n);
const bodies = BODY.map((n) => read(`frames/${n}.png`));
const centre = (im) => { let sx = 0, n = 0; for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (im.data[(y * im.width + x) * im.ch + 3] > 128) { sx += x; n++; } return sx / n; };
const root = bodies.map((im, d) => (d === 0 ? 343 : d === bodies.length - 1 ? J.end_offset_x - 647 : centre(im)));
const ticks = J.ticks.filter((t) => t.tick <= J.total_move_ticks);
const bodyOf = (t) => t.draw.find((e) => e.type === 'body');
const drawingOf = (t) => BODY.findIndex((n) => bodyOf(t).file === `frames/${n}.png`);
// Path (brief px, x from the origin) per tick, never going backwards.
const raw = ticks.map((t) => bodyOf(t).topleft_from_origin[0] + root[drawingOf(t)]);
const path = raw.slice();
for (let i = path.length - 2; i >= 0; i--) path[i] = Math.min(path[i], path[i + 1]);
if (path[path.length - 1] !== J.end_offset_x) throw new Error('the path must end on the brief\'s end point');

// Body sheet: every drawing on its root (x) and its bottom edge (y), stored at STORE.
const bcells = bodies.map((im) => resize(im, STORE, false));
const left = Math.max(...root.map((r) => Math.ceil(r * STORE))), right = Math.max(...bcells.map((c, d) => c.w - Math.floor(root[d] * STORE)));
const tall = Math.max(...bcells.map((c) => c.h));
const bs = sheet(bcells, 'moon-cycle-new.png', bcells.map((c, d) => [left - Math.round(root[d] * STORE), tall - c.h]), [left + right, tall]);
const sprite = { image: 'sheets/moon-cycle-new.png', columns: BODY.length, rows: 1, count: BODY.length, frameW: bs.w, frameH: bs.h, originX: left, originY: tall, scale: 0.5, holds: J.holds.map(([, h]) => h) };
// Body offset per frame (game px: forward, up) from his position to where the brief draws the drawing's root.
const body = ticks.map((t, i) => {
  const d = drawingOf(t), [x, y] = bodyOf(t).topleft_from_origin;
  return [r1((x + root[d] - path[i]) * K), r1(-(y + bodies[d].height) * K)];
});

// ---- Effects: one sheet per layer, each cell at its own scale and brightness, origin at the top-left ----
const cellUse = {}; // file -> { scale, brightness, blend }
for (const t of ticks) for (const e of t.draw) if (e.type === 'fx') {
  const u = cellUse[e.file];
  if (u && (u.scale !== e.scale || u.brightness !== e.brightness || u.blend !== e.blend)) throw new Error('one cell, two looks: ' + e.file);
  cellUse[e.file] = { scale: e.scale, brightness: e.brightness, blend: e.blend };
}
const layers = {};
for (const [dir, name] of Object.entries(LAYER)) {
  const files = [1, 2, 3, 4, 5, 6].map((i) => `fx/${dir}/${dir}_${i}.png`);
  const cells = files.map((f) => { const u = cellUse[f]; return u ? resize(read(f), STORE * u.scale, true, u.brightness) : { w: 1, h: 1, data: new Uint8Array(4) }; });
  const out = `moon-cycle-${dir.replace('_', '-')}.png`;
  const fz = sheet(cells, out);
  const blend = cellUse[files.find((f) => cellUse[f])].blend;
  layers[name] = { image: 'sheets/' + out, columns: 6, rows: 1, count: 6, frameW: fz.w, frameH: fz.h, originX: 0, originY: 0, scale: 0.5, blend: blend === 'add' ? 'lighter' : blend };
}
// Per frame: [layer, cell, forward, up, behind] — the cell's top-left from his position, in game px.
const frames = ticks.map((t, i) => {
  const b = t.draw.findIndex((e) => e.type === 'body');
  return t.draw.filter((e) => e.type === 'fx').map((e) => {
    const [, dir, file] = e.file.split('/');
    const [x, y] = e.topleft_from_origin;
    return [LAYER[dir], Number(file.match(/_(\d)\.png$/)[1]) - 1, r1((x - path[i]) * K), r1(-y * K), t.draw.indexOf(e) < b ? 1 : 0];
  });
});

// ---- Into his file (text edits: the rest keeps its layout) ----
let s = fs.readFileSync(F, 'utf8');
const scripted = JSON.stringify({ moonCycle: { body, layers, frames } });
const line = `    "scripted": ${scripted},\n`;
const at = s.indexOf('    "scripted": ');
if (at >= 0) s = s.slice(0, at) + line + s.slice(s.indexOf('\n', at) + 1);
else { const art = s.indexOf('  "art": {\n'); if (art < 0) throw new Error('no art block'); s = s.slice(0, art + 11) + line + s.slice(art + 11); }
// The move's sprite and vel steps, replaced in place on its line.
const ml = s.indexOf('{"id":"moonCycle"');
if (ml < 0) throw new Error('add the moonCycle move line first');
const end = s.indexOf('\n', ml);
const move = JSON.parse(s.slice(ml, end).replace(/,\s*$/, ''));
const comma = s.slice(ml, end).trimEnd().endsWith(',') ? ',' : '';
move.sprite = sprite;
move.timeline = (move.timeline || []).filter((e) => !('vel' in e));
const steps = path.map((v, i) => r1((v - (i ? path[i - 1] : 0)) * K));
steps.forEach((x, f) => { if (x || (f && steps[f - 1])) move.timeline.push({ at: f, vel: { x, y: 0 } }); });
s = s.slice(0, ml) + JSON.stringify(move) + comma + s.slice(end);
fs.writeFileSync(F, s);
console.log('path (game px):', path.map((v) => r1(v * K)).join(' '));
console.log('sprite', JSON.stringify(sprite));
