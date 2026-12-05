// The Rite Cancel effect (Jay's brief, Dec 4; drawing only). Pure: for frame f of the effect (1 = the cancel) it says
// what shows: the ring behind the fighter, the threads in front, the RITE word, the white flash, the end dot and the
// screen tint, with their cells, sizes and fan-out. Every number comes from data/system/effects.json "riteCancel";
// fight-renderer.js (block RITECANCEL) draws what this returns. Sizes here are in the brief's preview pixels (a
// 434 px fighter); the renderer multiplies them by the fighter's own height / 434. The word is the exception: a
// banner pinned to the screen (wordPlace), sized as a share of the screen width.

/** Which cell a 1-based frame shows, given the cells' holds and the first frame; -1 outside. */
export function cellAt(holds, first, f) {
  let t = f - first;
  if (t < 0) return -1;
  for (let i = 0; i < holds.length; i++) { if (t < holds[i]) return i; t -= holds[i]; }
  return -1;
}

/** The fan-out copies: `copies` scales from 1 to 1 + fan, weights normalised so the total brightness stays the same. */
export function fanCopies(fan, weights) {
  const sum = weights.reduce((a, b) => a + b, 0);
  const n = weights.length;
  return weights.map((w, i) => ({ k: 1 + (n > 1 ? (fan * i) / (n - 1) : 0), w: w / sum }));
}

const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));

/** Where the word is on a W x H screen when it is `at` of the way along its slide (1 = landed), for player `p`
 *  (0 slides in from the left edge, 1 from the right), and its slant in radians. Pinned to the screen, not the fighter. */
export function wordPlace(Wd, at, p, W, H) {
  const lerpX = (a, b) => a + (b - a) * at; // not clamped: above 1 overshoots
  const fx = lerpX(Wd.start[0], Wd.land[0]), fy = lerpX(Wd.start[1], Wd.land[1]);
  const side = p === 1 ? -1 : 1;
  return { x: p === 1 ? W - fx * W : fx * W, y: fy * H, angle: (side * Wd.tilt * Math.PI) / 180 };
}

/** Everything the effect shows on frame f (1..length), or null once it is over. */
export function riteFrame(R, f) {
  if (f < 1 || f > R.length) return null;
  const out = { ring: null, threads: null, word: null, flash: null, dot: null, tint: 0 };
  const G = R.ring, T = R.threads, Wd = R.word;
  const last = G.from + G.holds.reduce((a, b) => a + b, 0) - 1; // 27
  const rc = cellAt(G.holds, G.from, f);
  if (rc >= 0) {
    const u = (f - G.from) / (last - G.from);
    out.ring = { cell: rc, scale: G.scale * lerp(1, G.grow, u), fan: fanCopies(lerp(G.fan[0], G.fan[1], u), R.fanWeights) };
  }
  const tLast = T.holds.reduce((a, b) => a + b, 0); // 21 (threads start on frame 1)
  const tc = cellAt(T.holds, 1, f);
  if (tc >= 0) {
    const q = Math.max(0, Math.min(1, (f - T.growFrom) / (tLast - T.growFrom)));
    out.threads = { cell: tc, scale: T.scale * lerp(1, T.grow, q), fan: fanCopies(T.fan * q, R.fanWeights) };
  }
  // The word: slides in along its diagonal, holds, then the TV-off (squash to a line, then to a dot).
  if (f >= Wd.from && f <= Wd.offEnd) {
    let sx = 1, sy = 1, bright = 1;
    const at = Wd.slide[f - Wd.from] ?? 1;
    if (f >= Wd.offFrom) {
      const t1 = (f - Wd.offFrom + 1) / (Wd.offMid - Wd.offFrom); // part 1: frames offFrom .. offMid-1
      if (f < Wd.offMid) { sy = lerp(1, Wd.line, t1); sx = lerp(1, Wd.lineWidth, t1); bright = lerp(1, Wd.bright, t1); }
      else { const t2 = (f - Wd.offMid + 1) / (Wd.offEnd - Wd.offMid + 1); sy = Wd.line; sx = lerp(Wd.lineWidth, Wd.dotWidth, t2); bright = Wd.bright; }
    }
    out.word = { at, sx, sy, bright };
  }
  const di = f - R.dot.from;
  if (di >= 0 && di < R.dot.core.length) out.dot = { core: R.dot.core[di], glow: R.dot.glow[di] };
  const fi = f - 1;
  if (fi < R.flash.radius.length) out.flash = { radius: R.flash.radius[fi], bright: R.flash.bright[fi] };
  if (f <= R.tint.frames) out.tint = R.tint.alpha * (1 - f / R.tint.frames);
  return out;
}
