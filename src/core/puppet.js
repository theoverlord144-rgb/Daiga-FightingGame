// The puppet: a helper a character owns that floats beside them and acts on their orders (Largos's imp corner man).
// All of its rules live here and every number comes from the character's `puppet` data (compiled in character.js).
// Its state is plain data on the owner (`p.puppet`), so rollback copies it like everything else.
//
//   p.puppet = {
//     x, y:    its body centre, game units, y up from the floor,
//     facing:  the way it looks (toward the opponent),
//     act:     the order it is carrying out ('' = none), t: frames into it,
//     posted:  1 = told to hold a spot (it floats there, not beside its owner), px / py: that spot,
//     travel:  frames left of a dash to or from its post (drawn with the post drawings),
//     hp:      hits it can still take, down: frames left back in the belt (0 = out), lock: frames it can't be hit again,
//     struck:  frames its hit flash shows,
//     front:   1 = there is no room behind its owner on screen, so it floats in front of him instead,
//   }
//
// Orders come from the owner's moves (timeline `puppet: "<action>"`). An action with `spawn` throws one of the
// owner's projectiles from the puppet on its frame `at` (`spawns`: several, each on its own frame, aimed at the
// opponent or sent a set way); `lunge` sends the puppet itself forward (its bite is a
// projectile that travels with it). `post` sends it to hold a spot ahead, or calls it back when it holds one.
// An action with `goto` first flies to a spot by its owner (a pour lands right under it, a drop leaves from his hand);
// `hideFrom` stops drawing it once it has become what it threw (the hex spiral). With `view` data the puppet is kept
// inside what the fight camera aims to show (worked out here from the same numbers, so it is part of the rules and
// rolls back), eased back in rather than snapped. The owner being hit cancels the order in hand. The opponent's attacks hit it: `hp` hits and it is out for
// `downFrames`. The var named in `vars.out` is 1 while it is out and free (moves require it), 0 while down.

import { worldBox, overlaps } from './combat.js';
import { frameOf } from './character.js';
import { spawnProjectile } from './fighter.js';
import { UNIT } from './fixed.js';


/** A fresh puppet, beside its owner. */
export function createPuppet(def, p) {
  const P = def.puppet;
  return { x: p.x - p.facing * P.follow[0], y: p.y + P.follow[1], facing: p.facing, act: '', t: 0, posted: 0, px: 0, py: 0,
    travel: 0, hp: P.hp, down: 0, lock: 0, struck: 0, front: 0 };
}

function syncVars(p, P) {
  const q = p.puppet;
  if (P.vars.out) p.vars[P.vars.out] = q.down > 0 ? 0 : 1;
  if (P.vars.posted) p.vars[P.vars.posted] = q.posted;
  if (P.vars.down) p.vars[P.vars.down] = q.down;
}

/** A named effect of the owner's at the puppet (P.fx: { down, back, struck }). */
function fxAt(game, p, P, which) {
  const name = P.fx[which], q = p.puppet;
  if (name) game.cues.push({ type: 'fx', p: p.id, name, x: q.x, y: q.y, facing: q.facing });
}

/** Where it floats when nothing else is going on: its post, or beside (behind and above) its owner. */
function home(p, P) {
  const q = p.puppet;
  if (q.posted) return [q.px, q.py];
  return [p.x - p.facing * P.follow[0], p.y + P.follow[1]];
}

/** A timeline event `puppet: "<action>"` on the owner's current frame. */
export function puppetAction(game, p, def, world, name) {
  const P = def.puppet, q = p.puppet;
  const A = P?.actions[name];
  if (!A || !q || q.down > 0) return;
  if (A.type === 'post') {
    const edge = world.battle.halfWidthUnits - P.margin;
    if (q.posted) { q.posted = 0; game.cues.push({ type: 'puppetRecall', p: p.id, x: q.x, y: q.y }); }
    else {
      q.posted = 1;
      q.px = Math.max(-edge, Math.min(edge, p.x + p.facing * A.dist));
      q.py = A.height;
      game.cues.push({ type: 'puppetPost', p: p.id, x: q.px, y: q.py });
    }
    q.act = ''; q.t = 0;
    q.travel = A.frames;
    syncVars(p, P);
    return;
  }
  q.act = name;
  q.t = 0;
  q.travel = 0;
  q.facing = facingOf(game, p, q);
  game.cues.push({ type: 'puppetAct', p: p.id, act: name, x: q.x, y: q.y });
}

/**
 * The part of the stage the fight camera aims to show, in units: [left, right, top] (top = height above the floor).
 * The same sums as the renderer's camera target (data/system/camera.json, copied into the puppet's `view`), without
 * its easing, so the bounds are steady and deterministic.
 */
export function viewBounds(game, world, V) {
  const [a, b] = game.players;
  const gap = Math.abs(a.x - b.x) / UNIT;
  const t = Math.max(0, Math.min(1, (gap - V.nearGap) / Math.max(1, V.farGap - V.nearGap)));
  const wide = V.w / V.near + (V.w / V.far - V.w / V.near) * t;
  const ground = Math.round(V.h * V.groundLine);
  const top = Math.max(a.y, b.y) / UNIT + V.headroom;
  const tall = (ground - V.topMargin) / top;
  const z = Math.max(Math.min(V.far, V.near), Math.min(V.near, V.w / wide, V.w / (gap + 2 * V.sideMargin), tall));
  const half = world.battle.halfWidthUnits / UNIT;
  const lim = Math.max(0, half - V.w / z / 2 + V.wallMargin);
  const cx = Math.max(-lim, Math.min(lim, (a.x + b.x) / 2 / UNIT));
  const camY = Math.max(0, top - (ground - V.topMargin) / z);
  return [Math.trunc((cx - V.w / z / 2) * UNIT), Math.trunc((cx + V.w / z / 2) * UNIT), Math.trunc((camY + ground / z) * UNIT)];
}

/** The nearest spot to (x, y) inside the camera's view, its `edge` px in from the sides, top and floor. */
function inView(game, world, P, x, y) {
  if (!P.view) return [x, y];
  const [l, r, t] = viewBounds(game, world, P.view);
  const [ex, et, eb] = P.view.edge.map((v) => v * UNIT);
  const lo = l + ex, hi = r - ex, top = Math.max(eb, t - et);
  return [lo <= hi ? Math.max(lo, Math.min(hi, x)) : x, Math.max(eb, Math.min(top, y))];
}

/** Ease the puppet back inside the camera's view (a share of the way each frame, so it never jumps). */
function keepInView(game, world, P, q) {
  const [x, y] = inView(game, world, P, q.x, q.y);
  const pull = (d) => (Math.abs(d) <= UNIT ? d : Math.trunc(d * 0.35));
  q.x += pull(x - q.x);
  q.y += pull(y - q.y);
}

/** Not there (not drawn, not hittable) from hideFrom until hideTo, if given. */
const hidden = (A, t) => A.hideFrom !== null && t >= A.hideFrom && (A.hideTo === null || t < A.hideTo);

const facingOf = (game, p, q) => { const o = game.players[1 - p.id]; return o.x > q.x ? 1 : o.x < q.x ? -1 : q.facing; };

/** Every puppet's frame: back from the belt, its order's frame (a throw, a lunge), and its drift toward home. */
export function movePuppets(game, world) {
  for (const p of game.players) {
    const def = world.chars[p.id], P = def.puppet, q = p.puppet;
    if (!P || !q) continue;
    if (q.lock > 0) q.lock--;
    if (q.struck > 0) q.struck--;
    if (q.down > 0) {
      if (--q.down === 0) {
        q.hp = P.hp;
        q.posted = 0;
        [q.x, q.y] = home(p, P);
        q.facing = p.facing;
        game.cues.push({ type: 'puppetBack', p: p.id, x: q.x, y: q.y });
        fxAt(game, p, P, 'back');
      }
      syncVars(p, P);
      continue;
    }
    const A = q.act ? P.actions[q.act] : null;
    if (A) {
      // goto: fly to its spot by the owner over the first frames (it arrives exactly on the last one).
      if (A.goto && !q.posted && q.t >= A.goto.from && q.t < A.goto.from + A.goto.frames) {
        const gx = p.x + p.facing * A.goto.x, gy = p.y + A.goto.y, left = A.goto.from + A.goto.frames - q.t;
        q.x += Math.trunc((gx - q.x) / left);
        q.y += Math.trunc((gy - q.y) / left);
        if (left === 1) { q.x = gx; q.y = gy; }
      }
      if (A.lunge && q.t >= A.lunge.from && q.t < A.lunge.from + A.lunge.frames) q.x += q.facing * A.lunge.step;
      for (const S of A.spawns) {
        if (q.t !== S.at) continue;
        const at = { x: q.x, y: q.y, facing: q.facing };
        const v = { name: S.name, x: q.posted && S.postX !== null ? S.postX : S.x, y: S.y, aim: S.aim, dir: S.dir };
        spawnProjectile(game, world, p, def, v, at);
      }
      if (++q.t >= A.frames) { q.act = ''; q.t = 0; }
    } else {
      // Drift home: a dash while travelling to or from its post, an easy follow otherwise (a quarter of the gap a
      // frame, at most `speed`).
      // Home, but never off screen: with no room behind him it crosses to his front (and back again once there is
      // room, with some slack so it doesn't flicker between the two).
      let [hx, hy] = home(p, P);
      if (P.view && !q.posted) {
        const [cx] = inView(game, world, P, hx, hy), out = Math.abs(cx - hx);
        if (!q.front && out > 30 * UNIT) q.front = 1;
        else if (q.front && out === 0 && Math.abs(inView(game, world, P, hx - p.facing * 40 * UNIT, hy)[0] - (hx - p.facing * 40 * UNIT)) === 0) q.front = 0;
        if (q.front) hx = p.x + p.facing * P.follow[0];
      }
      [hx, hy] = inView(game, world, P, hx, hy);
      const k = q.travel > 0 ? q.travel : 4;
      const step = (d, max) => { const s = Math.trunc(d / k); return s > max ? max : s < -max ? -max : s === 0 ? d : s; };
      const max = q.travel > 0 ? P.dashSpeed : P.speed;
      q.x += step(hx - q.x, max);
      q.y += step(hy - q.y, max);
      if (q.travel > 0) q.travel--;
      q.facing = q.travel > 0 ? (hx > q.x ? 1 : hx < q.x ? -1 : q.facing) : facingOf(game, p, q);
    }
    // An order with goto acts exactly where it went; otherwise it is kept on screen.
    if (!(A && A.goto && !q.posted)) keepInView(game, world, P, q);
    const edge = world.battle.halfWidthUnits - P.margin;
    q.x = Math.max(-edge, Math.min(edge, q.x));
    syncVars(p, P);
  }
}

/**
 * After the hits: its owner hit this frame cancels its order (a lunge stops where it is); the opponent's active
 * hitbox on its body takes one of its hits; out of hits, it goes back in the belt.
 */
export function resolvePuppets(game, world) {
  for (const p of game.players) {
    const P = world.chars[p.id].puppet, q = p.puppet;
    if (!P || !q || q.down > 0) continue;
    const o = game.players[1 - p.id];
    const hurt = game.cues.some((c) => c.p === o.id && (c.type === 'hit' || c.type === 'counter' || c.type === 'throw'));
    if (hurt && q.act) {
      const A = P.actions[q.act];
      // An order is cancelled until it has let go of the last thing it throws (what already left flies on).
      if (!A.spawns.length || q.t <= A.lastAt || A.lunge) { game.cues.push({ type: 'puppetCancel', p: p.id, act: q.act, x: q.x, y: q.y }); q.act = ''; q.t = 0; }
      if (A.lunge) for (const pr of game.projectiles) if (pr.owner === p.id && pr.kind === A.spawn) pr.end = 1;
    }
    if (q.lock > 0) continue;
    const cur = q.act ? P.actions[q.act] : null;
    if (cur && hidden(cur, q.t)) continue; // not there to be hit while it is the spiral
    const odef = world.chars[o.id];
    const fo = frameOf(odef, o.state, o.frame);
    let touched = false;
    if (fo.hit.length && fo.hitId && o.hitsDone !== -1) {
      const body = P.hurt.map((b) => worldBox(q, b));
      touched = fo.hit.some((b) => { const w = worldBox(o, b); return body.some((h) => overlaps(w, h)); });
    }
    // The opponent's projectiles hit it too, and are used up on it.
    if (!touched) {
      for (const pr of game.projectiles) {
        if (pr.owner !== o.id || pr.end) continue;
        const pd = odef.projectiles[pr.kind];
        if (pd.noHit) continue;
        const body = P.hurt.map((b) => worldBox(q, b));
        if (pd.hitbox.some((b) => { const w = worldBox(pr, b); return body.some((h) => overlaps(w, h)); })) { pr.end = 1; touched = true; break; }
      }
    }
    if (!touched) continue;
    q.hp--;
    q.lock = P.strikeLock;
    q.struck = P.struckShow;
    game.cues.push({ type: 'puppetStruck', p: p.id, by: o.id, x: q.x, y: q.y, hp: q.hp });
    if (q.hp > 0) fxAt(game, p, P, 'struck');
    if (q.act) { q.act = ''; q.t = 0; }
    if (q.hp <= 0) {
      q.down = P.downFrames;
      q.posted = 0;
      q.travel = 0;
      for (const pr of game.projectiles) if (pr.owner === p.id && P.lungeKinds.includes(pr.kind)) pr.end = 1;
      game.cues.push({ type: 'puppetDown', p: p.id, x: q.x, y: q.y });
      fxAt(game, p, P, 'down');
    }
    syncVars(p, P);
  }
}

/** For the renderer: which of its sheets to draw and which drawing, by its state. */
export function puppetPose(p, def) {
  const P = def.puppet, q = p.puppet, A = def.art?.puppet;
  if (!P || !q || !A || q.down > 0) return null;
  const act = q.act ? P.actions[q.act] : null;
  if (act && hidden(act, q.t)) return null; // it has become what it threw
  const pick = (sheet, t, loop) => {
    const holds = sheet.holds ?? [6];
    const total = holds.reduce((a, b) => a + b, 0);
    let f = loop ? t % total : Math.min(t, total - 1);
    for (let i = 0; i < holds.length; i++) { if (f < holds[i]) return i; f -= holds[i]; }
    return holds.length - 1;
  };
  if (q.act && A[q.act]) return { sheet: A[q.act], index: pick(A[q.act], q.t, false) };
  if (q.travel > 0 && A.post) {
    const total = P.actions.post?.frames ?? q.travel;
    return { sheet: A.post, index: pick(A.post, total - q.travel, false) };
  }
  return { sheet: A.idle, index: null }; // the idle loops on the game clock (renderer)
}

