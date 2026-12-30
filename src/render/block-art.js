// Block drawings (Jay, Dec 26; drawing only). Pure helpers for a character's art.block: fitting the "hit on the
// guard" clip to a blockstun of any length, and picking the drawing of the guard (going in, held, coming out).

/**
 * The clip's holds fitted to `total` frames. Longer than the clip: the extra frames go to the brace drawing.
 * Shorter: frames come off the held drawings nearest the brace first (the brace, then its neighbours, outward) down
 * to one frame each; if it is still too long, whole drawings are dropped, nearest the brace first, never the brace.
 */
export function braceHolds(holds, brace, total) {
  const out = holds.slice();
  let sum = out.reduce((a, b) => a + b, 0);
  if (total >= sum) { out[brace] += total - sum; return out; }
  const order = out.map((_, i) => i).sort((a, b) => Math.abs(a - brace) - Math.abs(b - brace) || a - b);
  while (sum > total) {
    const i = order.find((k) => out[k] > 1);
    if (i === undefined) break;
    out[i]--; sum--;
  }
  for (const i of order) { if (sum <= total) break; if (i !== brace && out[i] > 0) { out[i] = 0; sum--; } }
  return out;
}

/**
 * A hit reaction (art.hit): the clip plays from its start and holds on drawing `hold` while the stun lasts.
 * `t` = frames since the hit (not counting the hit pause). Returns the drawing.
 */
export function stunDrawing(clip, t) {
  let i = 0;
  while (i < clip.hold && t >= clip.holds[i]) t -= clip.holds[i++];
  return i;
}

/** A clip that plays once and then cycles from drawing `loopFrom` (launched and rising, falling, a spin's turn). */
export function cycleDrawing(holds, loopFrom, t) {
  const total = holds.reduce((a, b) => a + b, 0);
  if (t >= total) { const head = holds.slice(0, loopFrom).reduce((a, b) => a + b, 0); t = head + ((t - total) % (total - head)); }
  let i = 0;
  while (t >= holds[i]) t -= holds[i++];
  return i;
}

/** After the stun: the clip from drawing `recover` to its end; null when it is over. */
export function recoverDrawing(clip, t) {
  for (let i = clip.recover; i < clip.holds.length; i++) { if (t < clip.holds[i]) return i; t -= clip.holds[i]; }
  return null;
}

/** Which drawing shows on frame t of holds (the last one after the end, or wrapped when it loops). */
export function drawingAt(holds, t, loop) {
  const total = holds.reduce((a, b) => a + b, 0);
  if (t >= total) { if (!loop) { let i = holds.length - 1; while (i > 0 && !holds[i]) i--; return i; } t %= total; }
  let i = 0;
  while (t >= holds[i]) t -= holds[i++];
  return i;
}

/**
 * The guard outside a blocked hit: `t` frames into guarding plays the enter clip once, then the loop.
 * Returns { part: 'enter' | 'loop', index }.
 */
export function guardDrawing(set, t) {
  const n = set.enter.holds.reduce((a, b) => a + b, 0);
  return t < n ? { part: 'enter', index: drawingAt(set.enter.holds, t, false) } : { part: 'loop', index: drawingAt(set.loop.holds, t - n, true) };
}

/** Leaving the guard: the enter clip backwards from where it had got to. `back` = frames since letting go; null when over. */
export function leaveDrawing(set, reached, back) {
  const n = set.enter.holds.reduce((a, b) => a + b, 0), t = Math.min(reached, n) - 1 - back;
  return t < 0 ? null : { part: 'enter', index: drawingAt(set.enter.holds, t, false) };
}
