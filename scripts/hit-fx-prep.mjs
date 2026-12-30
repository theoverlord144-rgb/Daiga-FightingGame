// Cuts the universal hit-effect sheets (data/UniversalEffects/Game_HitEffect_*.png: light on black, one row of
// drawings that are not on an even grid) into game-ready strips in data/effects/hit-<name>.png.
//
//   node scripts/hit-fx-prep.mjs [preview-folder] [--only light,medium]
//
// For each sheet: brightness becomes opacity (so the glow keeps its soft edge over any stage); the row is split into
// its drawings at the darkest columns between them; every drawing is centred on the same point, the middle of its
// bright core, so the effect does not wander as it plays; each strip is sized by the table below (game px across its
// largest drawing), because the sheets were not drawn to one scale (the heavy burst is drawn smaller than the light
// one). Prints the "sprite" block of each strip for effects.json.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { decodePng, encodePng } from './png.mjs';

const SRC = 'data/UniversalEffects/', OUT = 'data/effects/';
const ONLY = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null; // --only light,medium
const PREVIEW = process.argv.slice(2).find((a, i, all) => !a.startsWith('--') && all[i - 1] !== '--only') || null;
const RES = 2; // sheet px per game px
// name, file, how many drawings, size (game px across the largest drawing), and the cuts by hand where the emptiest
// columns are not between drawings (the projectile burst: its first two glows touch, its last ones scatter; the heavy).
// An optional sixth entry is { grid: [columns, rows], layer }: `grid` reads a sheet drawn on an even grid (its rows
// are laid side by side into one row and cut on the grid lines); `layer` names a second sheet on the same grid whose
// drawings are added on top, drawing for drawing, each with its own bright core on the same point as the first
// sheet's (the slash: the star flash plus the spray that bursts forward from it; the game flips a spark to face the
// way the attacker faces, so a layer drawn pointing right always points forward). `size` then covers both.
// `black: 0-255` clears a sheet's not-quite-black ground. `edgeFade: px` fades light out toward each grid cell's edges (streaks drawn off the cell). `tight: true` centres every drawing on its brightest knot (the point of impact a spray bursts from) instead of the
// middle of all its light, so a burst that grows forward does not slide back as it plays. `out` names the strip file
// (default hit-<name>.png).
const SHEETS = [
  // Redrawn Dec 4 (Jay): light and medium share one sheet (6 drawings, 3 x 2, a spray bursting forward), medium cut
  // bigger; heavy is 8 drawings, 4 x 2, kept at its old size so the counter spark stays the biggest. Sizes are mine.
  ['light', 'Game_HitEffect_Light&Medium.png', 6, 150, null, { grid: [3, 2], tight: true }],
  ['medium', 'Game_HitEffect_Light&Medium.png', 6, 190, null, { grid: [3, 2], tight: true }],
  ['heavy', 'Game_HitEffect_Heavy.png', 8, 210, null, { grid: [4, 2], tight: true }],
  // Test sparks (Jay, Dec 7, to compare): 6 drawings each, 2 across x 3 down, same sizes as the sparks above. Shown in
  // place of light / medium / heavy while the polish switch testSparks is on (training mode, P).
  // Jay, Dec 9: the new light spark (Game_HitEffect_Light.png, 6 drawings 3 x 2: white pop, cream star, orange star,
  // then red shards scattering and fading) is the light test now; the Dec 7 light test sheet is no longer cut for light.
  ['lightTest', 'Game_HitEffect_Light.png', 6, 150, null, { grid: [3, 2], tight: true, out: 'hit-light-test.png' }],
  // Jay, Dec 9: new medium (Game_HitEffect_Medium.png, 8 drawings 4 x 2) and heavy (Game_HitEffect_Heavy.png, 8 drawings
  // 2 across x 4 down; it replaced the Dec 4 heavy sheet, whose cut hit-heavy.png is kept) are the medium / heavy tests.
  ['mediumTest', 'Game_HitEffect_Medium.png', 8, 190, null, { grid: [4, 2], tight: true, black: 20, out: 'hit-medium-test.png' }],
  ['heavyTest', 'Game_HitEffect_Heavy.png', 8, 380, null, { grid: [2, 4], tight: true, black: 20, out: 'hit-heavy-test.png' }],
  // The block effect (Jay, Dec 4: one layer, this sheet alone): 6 drawings, 3 x 2, the shield's curve drawn on the
  // right (drawn facing the defender, so it faces the attacker). Played by effects.json blockFx, not as a spark.
  ['block', 'Game_Block_Effect.png', 6, 170, null, { grid: [3, 2], tight: true, out: 'block-glow.png' }],
  // Jay, Dec 7: the ground bounce (6 drawings, 3 x 2: a flash, then a ring with rocks on the floor), played on the
  // groundbounce cue with its centre on the floor; and the Riteful glints (8 drawings, 4 x 2: a column of purple
  // sparkles), looped on a fighter while Riteful lasts. Sizes are mine.
  ['groundbounce', 'Game_Groundbounce_Effect.png', 6, 280, null, { grid: [3, 2], out: 'ground-bounce.png' }],
  // Parry (Jay, Dec 7): a spark spray off the blade (each drawing centred on its bright knot, the spray flying up and
  // forward) and a ring burst.
  ['parrySparks', 'Game_Parry_Effect1.png', 6, 300, null, { grid: [3, 2], tight: true, out: 'parry-sparks.png' }],
  ['parryRing', 'Game_Parry_Effect2.png', 6, 220, null, { grid: [3, 2], out: 'parry-ring.png' }],
  ['ritefulGlints', 'Game_Riteful_Effects.png', 8, 340, null, { grid: [4, 2], out: 'riteful-glints.png' }],
  // Redrawn Nov 29 (Jay): the star flash, 8 drawings 4 x 2, plus its spray (Game_HitEffect_Slash_Effect1.png, same
  // grid). Size 380 keeps the star as large as the earlier slash (190 across); the spray reaches about 190 forward.
  // (The Nov 29 star flash, renamed _Old on Dec 7 when Jay's new slash took its file name.)
  ['slash', 'Game_HitEffect_Slash_Old.png', 8, 380, null, { grid: [4, 2], layer: 'Game_HitEffect_Slash_Effect1.png' }],
  // Test slash (Jay, Dec 7, second try 15:15): a purple star with a diagonal streak, 6 drawings 2 across x 3 down; shown for slash hits while the
  // polish switch testSparks is on.
  ['slashTest', 'Game_HitEffect_Slash.png', 6, 300, null, { grid: [2, 3], tight: true, edgeFade: 100, black: 20, out: 'hit-slash-test.png' }],
  // The dash streak (Jay, Dec 10): 6 drawings, 2 across x 3 down, light streaks pointing forward. `tip: true` keeps
  // every drawing where it sits in its grid cell, all centred on one point: the streaks' front tip (the rightmost
  // light of any drawing, at the drawings' average height), so the streak grows and fades behind a fixed tip.
  ['dash', 'Game_DashEffect.png', 6, 260, null, { grid: [2, 3], tip: true, black: 12, out: 'dash-streak.png' }],
  ['counter', 'Game_HitEffect_Counter.png', 6, 220],
  ['witness', 'Game_HitEffect_WitnessCounter.png', 6, 230],
  ['projectile', 'Game_HitEffect_Projectile.png', 6, 150, [457, 902, 1397, 1836, 2281]],
];

/** A sheet on an even grid of `cols` x `rows`, its rows laid side by side into one row. */
function gridToRow(im, cols, rows) {
  const cw = Math.floor(im.width / cols), ch = Math.floor(im.height / rows), W = cw * cols * rows;
  const data = Buffer.alloc(W * ch * 4);
  for (let r = 0; r < rows; r++) for (let y = 0; y < ch; y++) {
    const from = ((r * ch + y) * im.width) * 4;
    data.set(im.data.subarray(from, from + cols * cw * 4), (y * W + r * cols * cw) * 4);
  }
  return { width: W, height: ch, data, cell: cw };
}

/** Reads a sheet: its brightness map, the band of rows the drawings live in, and its cuts into n drawings. */
function readSheet(file, n, handCuts, grid, freeCuts, edgeFade = 0, black = 0) {
  let im = decodePng(readFileSync(SRC + file));
  let byHand = handCuts;
  if (grid) {
    im = gridToRow(im, grid[0], grid[1]);
    // edgeFade (sheet px): light fades to nothing toward each cell's edges, for drawings whose streaks run off the cell
    // (cut flat by the cell otherwise).
    if (edgeFade > 0) for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) {
      const cx = x % im.cell, d = Math.min(cx, im.cell - 1 - cx, y, im.height - 1 - y);
      if (d >= edgeFade) continue;
      const f = (d / edgeFade) ** 1.5, o = (y * im.width + x) * 4;
      for (let c = 0; c < 3; c++) im.data[o + c] = Math.round(im.data[o + c] * f);
    }
    // On the grid lines, unless the drawings spill over them (`freeCuts`: cut at the darkest gaps instead).
    if (!freeCuts) byHand = Array.from({ length: n - 1 }, (_, i) => (i + 1) * im.cell);
  }
  // black (0-255): a sheet whose "black" is a faint dark grey; everything that dim or dimmer becomes nothing, the rest
  // is stretched back to full brightness.
  if (black > 0) for (let i = 0; i < im.data.length; i += 4) for (let c = 0; c < 3; c++) im.data[i + c] = Math.max(0, Math.round(((im.data[i + c] - black) * 255) / (255 - black)));
  const { width: W, height: H, data: D } = im;
  const lum = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) { const m = Math.max(D[i * 4], D[i * 4 + 1], D[i * 4 + 2]) * (D[i * 4 + 3] / 255); lum[i] = m < 6 ? 0 : m; }
  // The band of rows the drawings live in.
  let y0 = H, y1 = 0;
  for (let y = 0; y < H; y++) { let s = 0; for (let x = 0; x < W; x++) s += lum[y * W + x]; if (s > 0) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
  if (byHand) return { W, H, D, lum, y0, y1, cuts: [0, ...byHand, W], byHand: true };
  // How much of each column is lit (faint debris counts as much as a bright core), smoothed. The cuts are the n - 1
  // columns with the least in them, no two closer than a little over half an even share of the row.
  const col = new Float32Array(W);
  for (let x = 0; x < W; x++) { let s = 0; for (let y = y0; y <= y1; y++) if (lum[y * W + x] > 10) s++; col[x] = s; }
  const sm = new Float32Array(W);
  for (let x = 0; x < W; x++) { let s = 0, c = 0; for (let k = -10; k <= 10; k++) if (x + k >= 0 && x + k < W) { s += col[x + k]; c++; } sm[x] = s / c; }
  const minW = Math.floor((W / n) * 0.55);
  // best[j][x] = the least total with cut j at column x.
  let prev = new Float64Array(W).fill(Infinity);
  const from = [];
  for (let x = minW; x < W - minW; x++) prev[x] = sm[x];
  for (let j = 1; j < n - 1; j++) {
    const cur = new Float64Array(W).fill(Infinity), back = new Int32Array(W).fill(-1);
    let bestV = Infinity, bestX = -1;
    for (let x = minW; x < W - minW; x++) {
      const p = x - minW;
      if (p >= 0 && prev[p] < bestV) { bestV = prev[p]; bestX = p; }
      if (bestX >= 0) { cur[x] = bestV + sm[x]; back[x] = bestX; }
    }
    from.push(back);
    prev = cur;
  }
  let end = -1, endV = Infinity;
  for (let x = 0; x < W - minW; x++) if (prev[x] < endV) { endV = prev[x]; end = x; }
  if (end < 0) throw new Error(`${file}: could not place ${n - 1} cuts`);
  const mid = [end];
  for (let j = from.length - 1; j >= 0; j--) mid.unshift(from[j][mid[0]]);
  return { W, H, D, lum, y0, y1, cuts: [0, ...mid, W], byHand: false };
}

/** Each drawing: its lit box and the middle of its bright core (weighted by brightness squared). With `tight`, the
 *  middle is then pulled onto the densest bright spot (a spray's knot, not the middle of its streaks). */
function drawingsOf(s, n, tight) {
  const { W, lum, y0, y1, cuts } = s;
  const frames = [];
  for (let i = 0; i < n; i++) {
    let sx = 0, sy = 0, sw = 0, bx0 = W, bx1 = 0, by0 = s.H, by1 = 0;
    for (let y = y0; y <= y1; y++) for (let x = cuts[i]; x < cuts[i + 1]; x++) {
      const l = lum[y * W + x];
      if (!l) continue;
      const w = l * l; sx += x * w; sy += y * w; sw += w;
      bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); by0 = Math.min(by0, y); by1 = Math.max(by1, y);
    }
    let cx = sx / sw, cy = sy / sw;
    if (tight) for (let it = 0, R = 60; it < 20; it++) {
      let tx = 0, ty = 0, tw = 0;
      for (let y = Math.max(y0, Math.floor(cy - R)); y <= Math.min(y1, cy + R); y++) for (let x = Math.max(cuts[i], Math.floor(cx - R)); x < Math.min(cuts[i + 1], cx + R); x++) {
        const l = lum[y * W + x];
        if (!l || (x - cx) ** 2 + (y - cy) ** 2 > R * R) continue;
        const w = l ** 4; tx += x * w; ty += y * w; tw += w;
      }
      if (!tw) break;
      cx = tx / tw; cy = ty / tw;
    }
    frames.push({ cx, cy, bx0, bx1, by0, by1, x0: cuts[i], x1: cuts[i + 1] });
  }
  return frames;
}

/** Light at sheet pixel (ox, oy) of a cell of `cell` px for drawing f, centred on (cx, cy), at k sheet px per drawn
 *  px: premultiplied colour, averaged over the drawn area it covers. */
function sample(s, f, cx, cy, k, cell, ox, oy) {
  const { W, H, D, lum } = s;
  const ax = cx + (ox - cell / 2) / k, ay = cy + (oy - cell / 2) / k;
  let r = 0, g = 0, b = 0, a = 0, c = 0;
  for (let yy = Math.floor(ay); yy < ay + 1 / k; yy++) for (let xx = Math.floor(ax); xx < ax + 1 / k; xx++) {
    c++;
    if (xx < f.x0 || xx >= f.x1 || yy < 0 || yy >= H) continue;
    const l = lum[yy * W + xx];
    if (!l) continue;
    const j = (yy * W + xx) * 4;
    // Over black a colour c at opacity a looks like c * a: that is the light this pixel adds.
    r += D[j] * (D[j + 3] / 255); g += D[j + 1] * (D[j + 3] / 255); b += D[j + 2] * (D[j + 3] / 255); a += l / 255;
  }
  return c ? [r / c, g / c, b / c, a / c] : [0, 0, 0, 0];
}

const blocks = {};
for (const [name, file, n, size, handCuts, opt = {}] of SHEETS) {
  if (ONLY && !ONLY.includes(name)) continue;
  const s = readSheet(file, n, handCuts, opt.grid, false, opt.edgeFade, opt.black);
  const frames = drawingsOf(s, n, !!opt.tight);
  // tip: every drawing on the same point of its cell (see the dash streak above)
  if (opt.tip) {
    const tx = Math.max(...frames.map((f) => f.bx1 - f.x0)), ty = frames.reduce((a, f) => a + f.cy, 0) / n;
    for (const f of frames) { f.cx = f.x0 + tx; f.cy = ty; }
  }
  // The sparks fly from one point of impact: every drawing shares the height of the first (the flash).
  const cy = frames[0].cy;
  // (The spray's spikes cross the grid lines here and there, so the layer is cut at its darkest gaps.)
  const layer = opt.layer ? readSheet(opt.layer, n, null, opt.grid, true) : null;
  if (layer) console.log(`  layer cuts at ${layer.cuts.slice(1, -1).join(', ')}`);
  const lframes = layer ? drawingsOf(layer, n, true) : [];
  // One cell size for the strip: big enough for the widest reach from the centre (of either sheet).
  let half = 0;
  for (const f of frames) half = Math.max(half, f.cx - f.bx0, f.bx1 - f.cx, cy - f.by0, f.by1 - cy);
  for (const f of lframes) half = Math.max(half, f.cx - f.bx0, f.bx1 - f.cx, f.cy - f.by0, f.by1 - f.cy);
  const cell = size * RES + 4;
  const k = (size * RES) / (2 * half); // sheet px per drawn px
  const out = new Uint8Array(cell * n * cell * 4);
  frames.forEach((f, i) => {
    for (let oy = 0; oy < cell; oy++) for (let ox = 0; ox < cell; ox++) {
      let [r, g, b, al] = sample(s, f, f.cx, cy, k, cell, ox, oy);
      if (layer) {
        // Two layers add as light: opacity = the brightest channel of the sum, colour = the light taken back out of it.
        const [r2, g2, b2] = sample(layer, lframes[i], lframes[i].cx, lframes[i].cy, k, cell, ox, oy);
        r += r2; g += g2; b += b2;
        al = Math.min(1, Math.max(r, g, b) / 255);
        if (al * 255 < 1) continue;
      } else if (!al) continue;
      const o = (oy * cell * n + i * cell + ox) * 4;
      out[o] = Math.min(255, r / al); out[o + 1] = Math.min(255, g / al); out[o + 2] = Math.min(255, b / al); out[o + 3] = Math.round(al * 255);
    }
  });
  const strip = opt.out ?? `hit-${name}.png`;
  writeFileSync(`${OUT}${strip}`, encodePng({ width: cell * n, height: cell, data: Buffer.from(out) }));
  blocks[name] = { image: strip, columns: n, rows: 1, count: n, frameW: cell, frameH: cell, originX: cell / 2, originY: cell / 2, scale: 1 / RES };
  console.log(`${name}: ${n} drawings, ${size} game px, cuts at ${s.cuts.slice(1, -1).join(', ')}${s.byHand ? ' (by hand)' : ''}${layer ? ` + layer ${opt.layer}` : ''}`);
  if (PREVIEW) {
    // The strip over a dark stage colour, as the game shows it (light added on top).
    mkdirSync(PREVIEW, { recursive: true });
    const p = new Uint8Array(cell * n * cell * 4);
    for (let i = 0; i < cell * n * cell; i++) { const al = out[i * 4 + 3] / 255; p[i * 4] = Math.min(255, 34 + out[i * 4] * al); p[i * 4 + 1] = Math.min(255, 30 + out[i * 4 + 1] * al); p[i * 4 + 2] = Math.min(255, 44 + out[i * 4 + 2] * al); p[i * 4 + 3] = 255; }
    writeFileSync(`${PREVIEW}/${strip}`, encodePng({ width: cell * n, height: cell, data: Buffer.from(p) }));
  }
}
console.log(JSON.stringify(blocks));
