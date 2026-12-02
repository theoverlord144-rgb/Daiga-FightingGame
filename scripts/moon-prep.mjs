// Avner's Moon effects: cuts the layered Moon sheets (data/characters/avner/Avner_Rite_Neutral_*.png) into game sheets.
//
//   node scripts/moon-prep.mjs            every effect below
//   node scripts/moon-prep.mjs --analyze  print where each sheet's drawings sit, write nothing
//   node scripts/moon-prep.mjs --only=beam,burst   just those effects
//
// Each effect is 2 or 3 layered sheets (owner's brief, docs/specs/avner-moon-kit.md section 7): A = body (normal
// blend; magenta keyed out), B = light (additive), C = glints (additive). Every sheet holds 8 drawings in 2 rows of 4.
// All Moon sheets share one anchor, the centre of the drawing's cell, so the effects swap in place. Where a sheet's
// drawings are laid on a grid that is not the sheet's exact quarters (some are spaced a little tighter), `fit` reads
// the real grid from the drawings themselves (a straight line through each row's centres), so the loop holds still.
//
// Writes data/characters/avner/sheets/moon-<effect>-<layer>.png (cells shrunk by SHRINK, the anchor at each cell's
// centre) and prints the sprite blocks for the character file's `art.moon`.
import { readFileSync, writeFileSync } from 'node:fs';
import { decodePng, encodePng } from './png.mjs';

const DIR = 'data/characters/avner/';
const SHRINK = 2; // sheet px per drawn px: the drawn cells are 672 x 760, the game's are 336 x 380
let COLS = 4, ROWS = 2; // the Moon's layout; the specials' effects set their own (SPECIAL_FX)
const ANALYZE = process.argv.includes('--analyze');

// anchor: 'cell' = the sheet's own quarter cells; 'fit' = the grid read from the drawings.
export const MOON_SHEETS = {
  form: { A: 'Avner_Rite_Neutral_Effect1.png', B: 'Avner_Rite_Neutral_Effect2.png', C: 'Avner_Rite_Neutral_Effect3.png' },
  crescent: { A: 'Avner_Rite_Neutral_CrescentEffect1.png', B: 'Avner_Rite_Neutral_CrescentEffect2.png' },
  fill: { A: 'Avner_Rite_Neutral_Moonfill1.png', B: 'Avner_Rite_Neutral_Moonfill2.png' },
  full: { A: 'Avner_Rite_Neutral_FullMoon1.png', B: 'Avner_Rite_Neutral_FullMoon2.png', C: 'Avner_Rite_Neutral_FullMoon3.png' },
  shatter: { A: 'Avner_Rite_Neutral_Break1.png', B: 'Avner_Rite_Neutral_Break2.png', C: 'Avner_Rite_Neutral_Break3.png' },
};
// Per sheet file: 'cell' | 'fit' | 'circle' (default 'cell'). The loops and the fill hold one moon still, so their
// real grid is read from them (the Full Moon body is spaced 652 px apart, its light 670: cell centres would split them
// by up to 36 px). Form traces the Moon's circle, so each of its drawings is anchored on the centre of the circle its
// arc lies on, read as a grid through drawings 3-8 (cell centres put its last drawing ~30 px off the Crescent loop's
// first). Shatter: the grid fitted to its drawings.
const ANCHOR = Object.fromEntries([
  ...['crescent', 'fill', 'full', 'shatter'].flatMap((e) => Object.values(MOON_SHEETS[e]).map((f) => [f, 'fit'])),
  ...Object.values(MOON_SHEETS.form).map((f) => [f, 'circle']),
]);
// The specials' effects (Phase 2): each sets its own layout and one anchor per drawing, read from its body layer (A)
// and used for every layer (the layers are painted on one canvas). Anchors in drawn px inside each cell:
//   beam:   the beam's left end (8 drawings in one column of wide cells), placed on the Moon's centre;
//   trail:  the round head of the Moon's trail (right end of its box, a radius in), on the Moon's centre;
//   burst:  the lower middle, where the squashed Moon of drawing 1 sits, on the Moon's centre;
//   step:   the bottom centre (his feet);
//   circle: each crescent's own circle (they spin), on the projectile's point.
export const SPECIAL_FX = {
  beam: { cols: 1, rows: 8, anchor: 'beam', A: 'Avner_SpecialMove_Wanning_FullMoonEffect1.png', B: 'Avner_SpecialMove_Wanning_FullMoonEffect2.png' },
  trail: { cols: 4, rows: 2, anchor: 'trail', A: 'Avner_Moon_Projectile_Effect1.png', B: 'Avner_Moon_Projectile_Effect2.png' },
  burst: { cols: 4, rows: 2, anchor: 'burst', A: 'Avner_SpecialMove_Wanning_Moonburst1.png', B: 'Avner_SpecialMove_Wanning_Moonburst2.png', C: 'Avner_SpecialMove_Wanning_Moonburst3.png' },
  step: { cols: 4, rows: 2, anchor: 'step', A: 'Avner_SpecialMove_Moonstep.png', B: 'Avner_SpecialMove_Moonstep2.png' },
  crescent2: { cols: 4, rows: 2, anchor: 'circle1', A: 'Avner_SpecialMove_Aircrescent_Effect1.png', B: 'Avner_SpecialMove_Aircrescent_Effect2.png' },
};
// Moon Trace + Waxing (Jay, Nov 29): one light layer each (B, additive), drawn at the Moon's scale.
//   trace: the trace from a heavy's smear to a formed Crescent, 10 drawings on a 4 x 3 grid (the last row has two, in
//          its middle cells: `cells` picks them in order); anchored on each cell's centre, where it forms the Moon.
//   half:  the Half Moon loop, 8 drawings 4 x 2, painted on solid black: `lum` turns brightness into opacity; the
//          grid is fitted to the drawings like the other loops.
//   pulse: the Wax Pulse over the Moon, 6 drawings in one row, the flash on drawing 4; cell centres.
export const WAX_FX = {
  trace: { cols: 4, rows: 3, B: 'Avner_Rite_MoonTrace.png', cells: [0, 1, 2, 3, 4, 5, 6, 7, 9, 10], anchor: 'cell' },
  // (its box is pulled off-centre by the glow and glints of the lit side, so each drawing is anchored on its straight
  // edge between dark and lit, the Moon's own centre line: x where it is, y midway along it)
  half: { cols: 4, rows: 2, B: 'Avner_Rite_HalfMoon.png', lum: true, anchor: 'terminator' },
  pulse: { cols: 6, rows: 1, B: 'Avner_Rite_WaxPulse.png', anchor: 'cell' },
};
/** A sheet painted on solid black: its brightness becomes opacity (the light keeps its soft edge when added). */
function lumToAlpha(im) {
  const d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    const m = Math.max(d[i], d[i + 1], d[i + 2]);
    if (m < 6) { d[i + 3] = 0; continue; }
    d[i] = Math.min(255, Math.round((d[i] * 255) / m)); d[i + 1] = Math.min(255, Math.round((d[i + 1] * 255) / m)); d[i + 2] = Math.min(255, Math.round((d[i + 2] * 255) / m));
    d[i + 3] = Math.round((m * d[i + 3]) / 255);
  }
}
/** The chosen cells of a cols x rows sheet laid side by side in one row (their own cell size kept). */
function pickCells(im, cols, rows, cells) {
  const cw = Math.round(im.width / cols), ch = Math.round(im.height / rows), W = cw * cells.length;
  const data = Buffer.alloc(W * ch * 4);
  cells.forEach((c, k) => {
    const x0 = (c % cols) * cw, y0 = Math.floor(c / cols) * ch;
    for (let y = 0; y < ch && y0 + y < im.height; y++) {
      const from = ((y0 + y) * im.width + x0) * 4;
      data.set(im.data.subarray(from, from + Math.min(cw, im.width - x0) * 4), (y * W + k * cw) * 4);
    }
  });
  return { width: W, height: ch, data };
}

/** Each cell's box (alpha > 90), in sheet px: [x0, y0, x1, y1] or null. */
function boxes(im) {
  const { width: W, height: H, data } = im;
  const cw = W / COLS, ch = H / ROWS, out = [];
  for (let c = 0; c < COLS * ROWS; c++) {
    const x0 = (c % COLS) * cw, y0 = Math.floor(c / COLS) * ch;
    let a = 1e9, b = 1e9, e = -1, f = -1;
    for (let y = y0; y < y0 + ch; y++) for (let x = x0; x < x0 + cw; x++) if (data[(y * W + x) * 4 + 3] > 90) { if (x < a) a = x; if (x > e) e = x; if (y < b) b = y; if (y > f) f = y; }
    out.push(e < 0 ? null : [a, b, e, f]);
  }
  return out;
}
/** Where each special effect's anchor sits in its game cell (drawn px): room for the drawing around it. */
const ORIGIN = { beam: [8, 95], trail: [416, 380], burst: [336, 647], step: [336, 740] };
/** A special effect's anchor per cell (sheet px), from its body layer. */
function specialAnchors(im, mode) {
  const cw = im.width / COLS, ch = im.height / ROWS;
  const base = (c) => [(c % COLS) * cw, Math.floor(c / COLS) * ch];
  const n = COLS * ROWS, bx = boxes(im);
  if (mode === 'beam') return Array.from({ length: n }, (_, c) => [base(c)[0] + 8, base(c)[1] + 95]);
  if (mode === 'burst') return Array.from({ length: n }, (_, c) => [base(c)[0] + cw / 2, base(c)[1] + 647]);
  if (mode === 'step') return Array.from({ length: n }, (_, c) => [base(c)[0] + cw / 2, base(c)[1] + 740]);
  if (mode === 'trail') return bx.map((b, c) => (b ? [b[2] - (b[3] - b[1]) / 2, (b[1] + b[3]) / 2] : [base(c)[0] + cw / 2, base(c)[1] + ch / 2]));
  if (mode === 'circle1') return circles(im);
  throw new Error(mode);
}
const MAGENTA_TOL = 110; // how far from #FF00FF (summed channel distance) a pixel may be and still be keyed out

/** Key magenta out of a body layer: near #FF00FF becomes see-through; a partly magenta edge fades in proportion. */
function keyMagenta(im) {
  const d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    const dist = (255 - d[i]) + d[i + 1] + (255 - d[i + 2]);
    if (dist < MAGENTA_TOL) d[i + 3] = 0;
    else if (dist < MAGENTA_TOL * 2 && d[i + 1] < Math.min(d[i], d[i + 2]) - 60) d[i + 3] = Math.round((d[i + 3] * (dist - MAGENTA_TOL)) / MAGENTA_TOL);
  }
}

/** Each cell's drawing centre (the middle of its bounding box, alpha > 40), in sheet px. */
function centres(im) {
  const { width: W, height: H, data } = im;
  const cw = W / COLS, ch = H / ROWS, out = [];
  for (let c = 0; c < COLS * ROWS; c++) {
    const x0 = (c % COLS) * cw, y0 = Math.floor(c / COLS) * ch;
    let a = 1e9, b = 1e9, e = -1, f = -1;
    for (let y = y0; y < y0 + ch; y++) for (let x = x0; x < x0 + cw; x++) if (data[(y * W + x) * 4 + 3] > 40) { if (x < a) a = x; if (x > e) e = x; if (y < b) b = y; if (y > f) f = y; }
    out.push(e < 0 ? [x0 + cw / 2, y0 + ch / 2] : [(a + e) / 2, (b + f) / 2]);
  }
  return out;
}

/**
 * Each cell's circle centre: a least-squares circle (Kasa) through its solid pixels (alpha > 128), weighted by
 * alpha. For drawings that are arcs of one circle (the Form tracing the Moon), this is the Moon's centre.
 */
function circles(im) {
  const { width: W, height: H, data } = im;
  const cw = W / COLS, ch = H / ROWS, out = [];
  for (let c = 0; c < COLS * ROWS; c++) {
    const x0 = (c % COLS) * cw, y0 = Math.floor(c / COLS) * ch;
    // Normal equations for x² + y² + Dx + Ey + F = 0 (coordinates from the cell's centre, for precision).
    const M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], v = [0, 0, 0];
    const mx = x0 + cw / 2, my = y0 + ch / 2;
    for (let y = y0; y < y0 + ch; y += 2) for (let x = x0; x < x0 + cw; x += 2) {
      const w = data[(y * W + x) * 4 + 3];
      if (w <= 128) continue;
      const X = x - mx, Y = y - my, r = [X, Y, 1], z = -(X * X + Y * Y);
      for (let i = 0; i < 3; i++) { v[i] += w * r[i] * z; for (let j = 0; j < 3; j++) M[i][j] += w * r[i] * r[j]; }
    }
    // Solve M [D E F] = v (Cramer's rule); the circle's centre is (-D/2, -E/2).
    const det = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
    const d = det(M);
    if (!d) { out.push([mx, my]); continue; }
    const col = (k) => M.map((row, i) => row.map((e, j) => (j === k ? v[i] : e)));
    out.push([mx - det(col(0)) / d / 2, my - det(col(1)) / d / 2]);
  }
  return out;
}

/**
 * A half moon's centre per cell: its terminator (the straight edge where dark meets lit). In each row, the column with
 * the steepest rise in brightness (from below 90 to above 200, 4 px apart); rows where that rise is strong give the
 * line: its x is their median, its y the middle of their span.
 */
function terminators(im) {
  const { width: W, height: H, data } = im;
  const cw = W / COLS, ch = H / ROWS, out = [];
  const L = (x, y) => { const i = (y * W + x) * 4; return Math.max(data[i], data[i + 1], data[i + 2]) * (data[i + 3] / 255); };
  for (let c = 0; c < COLS * ROWS; c++) {
    const x0 = Math.round((c % COLS) * cw), y0 = Math.round(Math.floor(c / COLS) * ch);
    const xs = [], ys = [];
    for (let y = y0; y < y0 + ch && y < H; y++) {
      let best = 0, bx = -1;
      for (let x = x0 + 4; x < x0 + cw - 4; x++) { const a = L(x - 4, y), b = L(x + 4, y); if (a < 90 && b > 200 && b - a > best) { best = b - a; bx = x; } }
      if (bx >= 0) { xs.push(bx); ys.push(y); }
    }
    if (xs.length < 20) throw new Error(`cell ${c}: no terminator found`);
    xs.sort((a, b) => a - b);
    out.push([xs[xs.length >> 1], (Math.min(...ys) + Math.max(...ys)) / 2]);
  }
  return out;
}

/** The anchor of every cell: the cell's centre, or a regular grid fitted to the drawings (one pitch, one origin per axis). */
function anchors(im, mode) {
  const cw = im.width / COLS, ch = im.height / ROWS;
  if (mode === 'terminator') {
    // The drawings sit on a grid a little tighter than the sheet's quarters (like the other loops): one grid through
    // the terminators, by medians, so a glint mistaken for the edge in one drawing cannot pull it.
    const t = terminators(im), med = (a) => { const s = [...a].sort((p, q) => p - q); return s[s.length >> 1]; };
    const steps = [];
    for (let c = 0; c < t.length; c++) if (c % COLS) steps.push(t[c][0] - t[c - 1][0]);
    const pitch = med(steps);
    const ox = med(t.map(([x], c) => x - (c % COLS) * pitch));
    const rowY = Array.from({ length: ROWS }, (_, r) => med(t.filter((_, c) => Math.floor(c / COLS) === r).map(([, y]) => y)));
    t.forEach(([x, y], c) => { const ex = ox + (c % COLS) * pitch; if (Math.abs(x - ex) > 15) console.log(`  half: drawing ${c + 1}'s edge read ${Math.round(x - ex)} px off the grid; the grid is used`); });
    return Array.from({ length: COLS * ROWS }, (_, c) => [ox + (c % COLS) * pitch, rowY[Math.floor(c / COLS)]]);
  }
  const cell = Array.from({ length: COLS * ROWS }, (_, c) => [(c % COLS) * cw + cw / 2, Math.floor(c / COLS) * ch + ch / 2]);
  if (mode !== 'fit' && mode !== 'circle') return cell;
  // circle: the grid through the circle centres of drawings 3-8 (1 and 2 are arcs too short to place a circle well).
  const use = mode === 'circle' ? [2, 3, 4, 5, 6, 7] : [0, 1, 2, 3, 4, 5, 6, 7];
  const all = mode === 'circle' ? circles(im) : centres(im);
  const m = all.map((p, c) => [p, c]).filter(([, c]) => use.includes(c));
  const fit = (pts) => { // least squares x = o + i * pitch
    const n = pts.length, sx = pts.reduce((s, [i]) => s + i, 0), sy = pts.reduce((s, [, v]) => s + v, 0);
    const sxx = pts.reduce((s, [i]) => s + i * i, 0), sxy = pts.reduce((s, [i, v]) => s + i * v, 0);
    const pitch = (n * sxy - sx * sy) / (n * sxx - sx * sx);
    return [(sy - pitch * sx) / n, pitch];
  };
  const [ox, px] = fit(m.map(([[x], c]) => [c % COLS, x]));
  const [oy, py] = fit(m.map(([[, y], c]) => [Math.floor(c / COLS), y]));
  return cell.map((_, c) => [ox + (c % COLS) * px, oy + Math.floor(c / COLS) * py]);
}

/**
 * One game sheet: every drawing moved so its anchor lands on `org` in its cell (drawn px; default the cell's centre),
 * shrunk by SHRINK (alpha-weighted box filter).
 */
function cut(im, at, org) {
  const cw = im.width / COLS, ch = im.height / ROWS;
  const ow = Math.floor(cw / SHRINK), oh = Math.floor(ch / SHRINK);
  const out = Buffer.alloc(ow * COLS * oh * ROWS * 4);
  const W = ow * COLS;
  for (let c = 0; c < COLS * ROWS; c++) {
    const sx0 = at[c][0] - (org ? org[0] : cw / 2), sy0 = at[c][1] - (org ? org[1] : ch / 2); // the drawn cell around the anchor
    const dx0 = (c % COLS) * ow, dy0 = Math.floor(c / COLS) * oh;
    const ix0 = (c % COLS) * cw, iy0 = Math.floor(c / COLS) * ch; // its own quarter: nothing is read from a neighbour's
    for (let y = 0; y < oh; y++) for (let x = 0; x < ow; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let v = 0; v < SHRINK; v++) for (let u = 0; u < SHRINK; u++) {
        const X = Math.round(sx0 + x * SHRINK + u), Y = Math.round(sy0 + y * SHRINK + v);
        if (X < ix0 || Y < iy0 || X >= ix0 + cw || Y >= iy0 + ch) continue;
        const i = (Y * im.width + X) * 4, w = im.data[i + 3];
        r += im.data[i] * w; g += im.data[i + 1] * w; b += im.data[i + 2] * w; a += w;
      }
      const o = ((dy0 + y) * W + dx0 + x) * 4, n = SHRINK * SHRINK;
      if (a) { out[o] = Math.round(r / a); out[o + 1] = Math.round(g / a); out[o + 2] = Math.round(b / a); }
      out[o + 3] = Math.round(a / n);
    }
  }
  return { width: W, height: oh * ROWS, data: out, cw: ow, ch: oh, ox: (org ? org[0] : cw / 2) / SHRINK, oy: (org ? org[1] : ch / 2) / SHRINK };
}

const blocks = {};
const ONLY = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',');
for (const [effect, spec] of Object.entries(SPECIAL_FX)) {
  if (ONLY && !ONLY.includes(effect)) continue;
  COLS = spec.cols; ROWS = spec.rows;
  const body = decodePng(readFileSync(DIR + spec.A));
  const at = specialAnchors(body, spec.anchor);
  blocks[effect] = {};
  for (const layer of ['A', 'B', 'C']) {
    if (!spec[layer]) continue;
    const im = layer === 'A' ? body : decodePng(readFileSync(DIR + spec[layer]));
    if (ANALYZE) { console.log(effect, layer, at.map(([x, y]) => `${Math.round(x)},${Math.round(y)}`).join(' ')); continue; }
    const s = cut(im, at, ORIGIN[spec.anchor]);
    const name = `moon-${effect}-${layer}`;
    writeFileSync(`${DIR}sheets/${name}.png`, encodePng(s));
    blocks[effect][layer] = { image: `sheets/${name}.png`, columns: COLS, rows: ROWS, count: COLS * ROWS, frameW: s.cw, frameH: s.ch, originX: s.ox, originY: s.oy };
    console.log(`${name}.png  ${s.width}x${s.height}  anchor ${spec.anchor}`);
  }
}
for (const [effect, spec] of Object.entries(WAX_FX)) {
  if (ONLY && !ONLY.includes(effect)) continue;
  let im = decodePng(readFileSync(DIR + spec.B));
  if (spec.lum) lumToAlpha(im);
  COLS = spec.cols; ROWS = spec.rows;
  if (spec.cells) { im = pickCells(im, spec.cols, spec.rows, spec.cells); COLS = spec.cells.length; ROWS = 1; }
  const at = anchors(im, spec.anchor);
  if (ANALYZE) { console.log(effect, 'B', centres(im).map(([x, y]) => `${Math.round(x)},${Math.round(y)}`).join(' '), '| fitted', at.map(([x, y]) => `${Math.round(x)},${Math.round(y)}`).join(' ')); continue; }
  const s = cut(im, at);
  const name = `moon-${effect}-B`;
  writeFileSync(`${DIR}sheets/${name}.png`, encodePng(s));
  blocks[effect] = { B: { image: `sheets/${name}.png`, columns: COLS, rows: ROWS, count: COLS * ROWS, frameW: s.cw, frameH: s.ch, originX: s.cw / 2, originY: s.ch / 2 } };
  console.log(`${name}.png  ${s.width}x${s.height}  anchor ${spec.anchor}`);
}
COLS = 4; ROWS = 2;
for (const [effect, layers] of Object.entries(MOON_SHEETS)) {
  if (ONLY && !ONLY.includes(effect)) continue;
  blocks[effect] = {};
  for (const [layer, file] of Object.entries(layers)) {
    const im = decodePng(readFileSync(DIR + file));
    if (layer === 'A') keyMagenta(im);
    const mode = ANCHOR[file] ?? 'cell';
    const at = anchors(im, mode);
    if (ANALYZE) {
      const m = centres(im), f = anchors(im, 'fit');
      console.log(`${effect} ${layer} ${file}\n  drawing centres ${m.map(([x, y]) => `${Math.round(x)},${Math.round(y)}`).join(' ')}\n  fitted grid     ${f.map(([x, y]) => `${Math.round(x)},${Math.round(y)}`).join(' ')}`);
      continue;
    }
    const s = cut(im, at);
    const name = `moon-${effect}-${layer}`;
    writeFileSync(`${DIR}sheets/${name}.png`, encodePng(s));
    blocks[effect][layer] = { image: `sheets/${name}.png`, columns: COLS, rows: ROWS, count: COLS * ROWS, frameW: s.cw, frameH: s.ch, originX: s.cw / 2, originY: s.ch / 2 };
    console.log(`${name}.png  ${s.width}x${s.height}  anchor ${mode}`);
  }
}
if (!ANALYZE) console.log(JSON.stringify(blocks));
