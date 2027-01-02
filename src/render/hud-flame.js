// The Absolve flame of the HUD (Jay, Dec 31; data/ui/hud/HUD_Brief.md): which of its drawings shows. Pure.

/** How much of the Absolve gauge gives which flame (the brief's table): 1 to 4 while it recharges, 5 = ready. */
export function flameLevel(share) { return share >= 1 ? 5 : share < 0.2 ? 1 : share < 0.4 ? 2 : share < 0.6 ? 3 : 4; }
const SURGE = { 2: 'surge_1_to_2', 3: 'surge_2_to_3', 4: 'surge_3_to_4', 5: 'surge_4_to_5_flare' };
const LOOP = { 1: 'level1_loop', 2: 'level2_loop', 3: 'level3_loop', 4: 'level4_loop', 5: 'full_loop' };
/**
 * Which flame drawing shows. SEG = the segments of data/ui/hud/absolve_flame/absolve_flame.json. st = { level, seg, start } from the last call (or null); returns the new st with
 * `cell` (the drawing, from 0). Used up = the burst once; a level gained = its surge once; then the level's loop.
 */
export function flameStep(SEG, st, level, frame) {
  if (!st || frame < st.start) st = { level, seg: LOOP[level], start: frame };
  else if (level !== st.level) st = { level, seg: level > st.level ? SURGE[level] : st.level === 5 ? 'burst' : LOOP[level], start: frame };
  let S = SEG[st.seg], i = Math.floor((frame - st.start) / S.ticks_per_frame);
  if (!S.loop && i >= S.frames) { st = { level, seg: LOOP[level], start: frame }; S = SEG[st.seg]; i = 0; }
  return { ...st, cell: i % S.frames };
}
