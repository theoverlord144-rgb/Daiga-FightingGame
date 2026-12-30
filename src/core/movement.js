// The movement and camera baseline (data/system/movement.json): the brief's named settings turned into what the engine
// runs on. Pure. Distances in the file are in the brief's px (a character 700 tall); the game's character is 190.
//   compileMovement(file, over, camera) -> { values, stage, view, k }
//   movementStats(values, k)            -> the stats a character gets from them (px, frames), before its own stats
import { px } from './fixed.js';

/** Gravity is kept in 1/256 of a unit, so a jump's height and air time both come out as asked. */
export const ARC_ONE = 256;

/** Every setting's value: the file's, with `over` ({ key: value }) on top, kept inside its limits. */
export function movementValues(file, over = null) {
  const out = {};
  for (const g of file.groups) {
    for (const s of g.settings) {
      const v = over?.[s.key];
      out[s.key] = typeof v === 'number' && Number.isFinite(v) ? Math.max(s.min, Math.min(s.max, v)) : s.value;
    }
  }
  return out;
}

/** The frame a jump lands on (the engine's own sums: move, then gravity), and the highest it gets. Units. */
export function flight(up, g256, from = 0) {
  let y = from, vy = up, rem = 0, top = from;
  for (let t = 1; t < 1000; t++) {
    y += vy;
    if (y > top) top = y;
    if (y <= 0 && vy < 0) return { ticks: t, top };
    rem += g256;
    vy -= rem >> 8;
    rem &= ARC_ONE - 1;
  }
  return { ticks: 1000, top };
}

/** The slowest launch that stays up until frame `ticks` at this gravity (so it lands exactly then). */
function launchFor(g256, ticks, from) {
  let lo = 0, hi = 100 * 1000;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (flight(mid, g256, from).ticks >= ticks) hi = mid; else lo = mid + 1;
  }
  return lo;
}

/**
 * The launch speed (units/frame) and gravity (1/256 units/frame per frame) that rise `height` units from `from` and
 * land `ticks` frames after leaving. Found by halving: the harder it falls, the higher a jump of that length must go.
 */
export function solveJump(height, ticks, from = 0) {
  let lo = 1, hi = 100 * 100 * ARC_ONE;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (flight(launchFor(mid, ticks, from), mid, from).top - from >= height) hi = mid; else lo = mid + 1;
  }
  return { up: launchFor(lo, ticks, from), g256: lo };
}

/** The stats a character gets from the settings (px, px per frame, frames). */
export function movementStats(v, k) {
  const h = v.jump_height * k;
  const jump = solveJump(px(h), v.jump_air_ticks);
  const sup = solveJump(px(v.super_jump_height * k), v.super_jump_air_ticks);
  const air = solveJump(px(v.double_jump_height * k), v.double_jump_air_ticks, px(h));
  const across = (v.jump_forward_distance * k) / v.jump_air_ticks;
  return {
    prejump: v.prejump_ticks,
    jumpUp: jump.up / 100, jumpForward: across, jumpBack: across,
    superJumpUp: sup.up / 100,
    airJumpUp: air.up / 100,
    arcs: { jump: jump.g256, superJump: sup.g256, airJump: air.g256 },
    airdashSpeed: (v.airdash_forward_distance * k) / v.airdash_forward_ticks, airdashFrames: v.airdash_forward_ticks,
    airdashBackSpeed: (v.airdash_back_distance * k) / v.airdash_back_ticks, airdashBackFrames: v.airdash_back_ticks,
    airdashMinHeight: v.airdash_min_height * k, airdashMinTicks: v.airdash_min_ticks_after_jump,
  };
}

/** over: tuned values ({ key: value } or null). camera: data/system/camera.json (where the floor sits, the margins). */
export function compileMovement(file, over, camera) {
  const v = movementValues(file, over);
  const k = file.scale.game / file.scale.brief;
  const W = 960, H = 540;
  const one = W / (file.scale.screen * k); // how much the fight is enlarged at the brief's zoom 1
  const min = Math.min(v.camera_zoom_min, v.camera_zoom_rest);
  return {
    values: v,
    k,
    stage: { halfWidth: (v.stage_width * k) / 2, startX: (v.round_start_distance * k) / 2, maxGap: v.max_separation * k },
    view: {
      w: W, h: H, ground: Math.round(H * camera.groundLine),
      rest: one * v.camera_zoom_rest, min: one * min,
      nearGap: v.camera_zoom_out_start * k, farGap: v.max_separation * k,
      panFrom: v.camera_pan_up_start * k, body: camera.jump.body, floor: camera.jump.floor, wallMargin: camera.wallMargin,
    },
  };
}

const ease = (t) => { const u = t < 0 ? 0 : t > 1 ? 1 : t; return u * u * (3 - 2 * u); };

/**
 * Where the fight camera wants to be for fighters at a and b ({ x, y }, px): { x, y, z } (y = how far it has risen).
 * Shared by the renderer (which eases toward it) and the puppet rules (which keep the imp in the picture).
 *   z: the rest zoom until they are nearGap apart, then smoothly to the widest at farGap. It also widens, never past
 *      the widest, by just as much as a jumping fighter's head (body px above the feet) needs to stay in the picture.
 */
export function cameraTarget(V, a, b, halfWidth) {
  const gap = Math.abs(a.x - b.x), hi = Math.max(a.y, b.y), lo = Math.max(0, Math.min(a.y, b.y));
  const byGap = V.rest + (V.min - V.rest) * ease((gap - V.nearGap) / Math.max(1, V.farGap - V.nearGap));
  const z = hi > 0 ? Math.max(V.min, Math.min(byGap, V.ground / (hi + V.body))) : byGap;
  return { x: cameraX(V, z, (a.x + b.x) / 2, halfWidth), y: cameraY(V, z, hi, lo), z };
}

/**
 * The camera's height at zoom z: 0 until a fighter's feet pass panFrom, then up until the floor is only just in the
 * picture (floor screen px). Higher than that only when both are in the air, by as much as the lower one allows.
 */
export function cameraY(V, z, hi, lo) {
  if (hi <= V.panFrom) return 0;
  const just = (V.h - V.ground - V.floor) / z;
  return Math.min(just + lo, Math.max(just, hi + V.body - V.ground / z)) * ease((hi - V.panFrom) / 40);
}

/** Held inside the stage (wallMargin px past the walls). */
export function cameraX(V, z, mid, halfWidth) {
  const lim = Math.max(0, halfWidth - V.w / z / 2 + V.wallMargin);
  return Math.max(-lim, Math.min(lim, mid));
}
