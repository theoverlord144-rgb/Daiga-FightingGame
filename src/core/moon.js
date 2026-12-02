// The Moon: an object a character draws in the air with the Rite (Avner's Moon kit, owner's brief
// docs/specs/avner-moon-kit.md section 2, changed by Jay's Moon Trace + Waxing brief, Nov 29). All of its rules live
// here and every number comes from the character's `moon` data (compiled in character.js). Its state is plain data on
// the owner (`p.moon`), so rollback copies it like everything else.
//
//   p.moon = {
//     on:     1 while a Moon is out,
//     x, y:   its centre, game units (y up from the floor),
//     facing: the way its owner faced when it was drawn (drawing only),
//     age:    frames since it appeared,
//     wax:    hits it has gained (his hits on an opponent near it),
//     ph:     its phase: 1 Crescent, 2 Half, 3 Full (Half at halfAt frames or wax.half wax, Full at fullAt or wax.full),
//     dmg:    opponent hits and projectiles it has taken (it breaks at breaks.crescent / breaks.half; Full never),
//     struck: the opponent hit already counted on it ('' when none is on it), so one hit counts once,
//     left:   frames of life left, counting this one (a Full Moon absorbing a projectile loses absorbCost of them),
//     cool:   frames before a new one can be drawn (after it was broken or used up; not after it fades),
//     tr:     Moon Trace: 0 none, 1 waiting for the move's smear to end, 2 playing (trT frames in; at traceFrames the
//             Moon appears at trX, trY). trState / trAfter: the move and the frame it waits for.
//   }
// It has no body (Jay, Nov 29): bodies pass through it and its touch hits no one. Only the opponent's attacks and
// projectiles can damage it; his own never do.
// The rest of the character reads it through two mechanic vars (names in moon.vars): its phase for moves (0 none,
// 1 Crescent or Half, 2 Full: moves pick their version by it) and the cooldown (the Rite moves require it to be 0).
//
// Cues (for drawing and sound): moonSpawn { key: '5R' | ... | 'trace' }, moonTrace (the trace starts playing),
// moonWax { wax, phase, changed }, moonHalf / moonFull { by: 'time' | 'wax' }, moonStruck { dmg } (hit, not broken),
// moonShatter { why: 'broken' | 'used' | 'projectile' | 'step', full, quiet (its own effect replaces the shatter
// drawing) }, moonFade { why: 'expired' | 'replaced' }, moonAbsorb (a Full Moon took a projectile), moonUse { name } (a
// special made something of it).
//
// Specials through the Moon (Phase 2, brief section 4): a move's `moonUse: { crescent, full, body, from, to, quiet }`
// = while its hitbox (or, with body, his hurtbox) touches the Moon in frames from..to, the Moon is used up and the
// projectile `crescent` or `full` (by its phase: a Half Moon counts as a Crescent) is made at the Moon's centre. A
// projectile's `throughMoon: name` = passing through its owner's Moon, it becomes that projectile and the Moon is used
// up. A warp `toMoon` (Moonstep) puts him under the Moon and uses it up. All of these: once per combo (moonUsable).
//
// Moon Trace (Jay, Nov 29): a move with `moonTrace: { after, at }` (5H, j.H, 4H) that hits, once per combo, with no
// Moon out, no cooldown and no trace already playing, starts a trace. It begins once the move is past frame `after`
// (its smear drawing), centred `at` from where he stands then, and after traceFrames the Moon appears there, a normal
// Crescent. Waxing: each of his hits that connects while an opponent's hurtbox centre is within wax.range of the
// Moon's centre adds 1 wax.

import { worldBox, overlaps } from './combat.js';
import { frameOf } from './character.js';

/** A fighter's Moon record, with no Moon out. */
export function createMoon() {
  return { on: 0, x: 0, y: 0, facing: 1, age: 0, wax: 0, ph: 0, dmg: 0, struck: '', left: 0, cool: 0, tr: 0, trT: 0, trX: 0, trY: 0, trFacing: 1, trState: '', trAfter: 0 };
}

/** Its phase now: 0 none, 1 Crescent, 2 Half, 3 Full (by the timer or by wax, whichever is further). */
export function moonPhaseOf(m, M) {
  if (!m.on) return 0;
  if (m.age >= M.fullAt || m.wax >= M.wax.full) return 3;
  if (m.age >= M.halfAt || m.wax >= M.wax.half) return 2;
  return 1;
}
const isFull = (m) => m.ph === 3;

/** The phase var for moves: 0 none, 1 Crescent or Half, 2 Full. */
export const moonPhase = (m) => (!m.on ? 0 : isFull(m) ? 2 : 1);

function sync(p, M) {
  p.vars[M.vars.state] = moonPhase(p.moon);
  p.vars[M.vars.cool] = p.moon.cool;
}

/** Its phase caught up with its age and wax; a change raises moonHalf / moonFull. */
function rephase(game, p, M, by) {
  const m = p.moon, ph = moonPhaseOf(m, M);
  if (ph <= m.ph) return 0;
  m.ph = ph;
  game.cues.push({ type: ph === 3 ? 'moonFull' : 'moonHalf', p: p.id, x: m.x, y: m.y, by });
  return 1;
}

/** Its box in the world: a square of `box` units around its centre. */
export const moonBox = (m, M) => [m.x - (M.box >> 1), m.y - (M.box >> 1), m.x + (M.box >> 1), m.y + (M.box >> 1)];

/** A Moon centre kept inside the stage and never below the floor (it rests on it at the lowest). */
function clampSpot(M, world, x, y) {
  const r = M.size >> 1;
  const edge = world.battle.halfWidthUnits - r;
  return [x < -edge ? -edge : x > edge ? edge : x, Math.max(r, y)];
}

/**
 * Where a Rite of `key` ("5R", "2R", "6R", "JR", or "On" = on the opponent, `o`) puts the Moon's centre: its offset
 * ([forward, up]) from the owner, or from the opponent for "On". Used by the game and, before the Moon is out, by the
 * drawing of the Rite's circle.
 */
export function moonSpot(p, M, world, key, o) {
  const off = M.offsets[key];
  const at = key === 'On' && o ? o : p;
  return clampSpot(M, world, at.x + p.facing * off[0], at.y + off[1]);
}

/** A Moon goes away. Broken or used up starts the cooldown; fading or being replaced does not. */
function end(game, p, M, type, why, quiet = 0) {
  const m = p.moon;
  if (!m.on) return;
  game.cues.push({ type, p: p.id, x: m.x, y: m.y, why, full: isFull(m) ? 1 : 0, quiet: quiet ? 1 : 0 });
  m.on = 0;
  m.ph = 0;
  if (type === 'moonShatter') m.cool = M.cooldown;
  sync(p, M);
}

/** It takes one opponent hit or projectile: a Crescent or Half Moon breaks once it has taken its share. */
function damage(game, p, M, why) {
  const m = p.moon;
  m.dmg++;
  if (m.dmg >= (m.ph === 2 ? M.breaks.half : M.breaks.crescent)) end(game, p, M, 'moonShatter', why);
  else game.cues.push({ type: 'moonStruck', p: p.id, x: m.x, y: m.y, dmg: m.dmg, why });
}

/**
 * Use the Moon up (a special through it, owner's brief section 4): it shatters, the cooldown starts, and the
 * opponent's combo remembers it was used (one use per combo).
 */
export function useMoon(game, world, p, why = 'used', quiet = 0) {
  const M = world.chars[p.id].moon;
  if (!M || !p.moon?.on) return;
  const o = game.players[1 - p.id];
  if (o.combo) o.combo.used.moon = 1;
  end(game, p, M, 'moonShatter', why, quiet);
}

/** A projectile of the owner's made at the Moon's centre, facing his way (a special through the Moon). */
function moonProjectile(game, world, p, name) {
  const d = world.chars[p.id].projectiles[name];
  if (!d) return;
  const pr = { owner: p.id, kind: name, x: p.moon.x, y: p.moon.y, facing: p.facing, age: 0 };
  if (d.persist) pr.hit = 0;
  game.projectiles.push(pr);
  game.cues.push({ p: p.id, type: 'spawn', name, x: pr.x, y: pr.y, facing: pr.facing });
}

/**
 * Specials through the Moon (run after the fighters move, before the hits): a move with `moonUse` whose hitbox (or
 * body) touches the owner's Moon in its window uses it up and makes the Moon's version of its effect there.
 */
export function moonMoves(game, world) {
  for (const p of game.players) {
    const def = world.chars[p.id], M = def.moon;
    if (!M || !p.moon?.on || !moonUsable(game, p)) continue;
    const st = def.states[p.state], U = st?.move?.moonUse;
    if (!U) continue;
    const last = st.move.startup - 1 + Math.max(1, st.move.active) - 1; // the last active frame
    const from = U.from ?? Math.max(0, st.move.startup - 1), to = U.to ?? last;
    if (p.frame < from || p.frame > to) continue;
    const fr = frameOf(def, p.state, p.frame), box = moonBox(p.moon, M);
    const touch = (list) => list.some((b) => overlaps(worldBox(p, b), box));
    if (!touch(fr.hit) && !(U.body && touch(fr.hurt))) continue;
    const full = isFull(p.moon);
    const name = full ? U.full : U.crescent;
    moonProjectile(game, world, p, name);
    game.cues.push({ type: 'moonUse', p: p.id, x: p.moon.x, y: p.moon.y, name, full: full ? 1 : 0 });
    useMoon(game, world, p, 'used', U.quiet);
  }
}

/** Whether the Moon can be used on this opponent now: it is out, and their current combo has not used one yet. */
export function moonUsable(game, p) {
  const o = game.players[1 - p.id];
  return !!p.moon?.on && !(o.combo && o.combo.used.moon);
}

/** A new Moon at x, y (a Crescent). One at a time: an old one fades. */
function appear(game, p, M, x, y, facing, key) {
  const m = p.moon;
  if (m.on) end(game, p, M, 'moonFade', 'replaced');
  m.x = x; m.y = y;
  m.on = 1;
  m.facing = facing;
  m.age = -1; // moveMoons runs later this same frame: the frame it appears is its age 0
  m.wax = 0; m.ph = 1; m.dmg = 0; m.struck = '';
  m.left = M.life;
  sync(p, M);
  game.cues.push({ type: 'moonSpawn', p: p.id, x: m.x, y: m.y, key });
}

/** A timeline event `moon: "<key>"`: the Rite draws a Moon there (a trace still playing is dropped). */
export function moonSpawn(game, p, def, world, key) {
  const M = def.moon;
  const m = p.moon;
  if (!M || !m || m.cool > 0 || !M.offsets[key]) return;
  m.tr = 0;
  appear(game, p, M, ...moonSpot(p, M, world, key, game.players[1 - p.id]), p.facing, key);
}

/** The Moon Trace's frame: waiting for the smear to end, then playing, then the Moon. */
function moveTrace(game, world, p, M) {
  const m = p.moon;
  if (m.tr === 1) {
    if (p.state === m.trState && p.frame <= m.trAfter) return; // still in the smear (or before it)
    const t = world.chars[p.id].states[m.trState]?.move?.moonTrace;
    [m.trX, m.trY] = clampSpot(M, world, p.x + p.facing * (t?.at[0] ?? 0), p.y + (t?.at[1] ?? 0));
    m.trFacing = p.facing;
    m.tr = 2;
    m.trT = 0;
    game.cues.push({ type: 'moonTrace', p: p.id, x: m.trX, y: m.trY, facing: m.trFacing });
    return;
  }
  if (m.tr === 2 && ++m.trT >= M.traceFrames) {
    m.tr = 0;
    if (!m.on && m.cool === 0) appear(game, p, M, m.trX, m.trY, m.trFacing, 'trace');
  }
}

/** Every Moon's frame: the trace, its age and phase on the timer, its life running out, the cooldown. After the fighters move. */
export function moveMoons(game, world) {
  for (const p of game.players) {
    const M = world.chars[p.id].moon;
    const m = p.moon;
    if (!M || !m) continue;
    if (m.cool > 0) m.cool--;
    if (m.tr) moveTrace(game, world, p, M);
    if (m.on) {
      m.age++;
      if (m.age > 0) m.left--; // left counts the frame it is on: the frame it appears is one of its `life` frames
      rephase(game, p, M, 'time');
      if (m.left <= 0) end(game, p, M, 'moonFade', 'expired');
    }
    sync(p, M);
  }
}

/**
 * The opponent's projectiles that reach the Moon, before they can hit anyone (run just before resolveProjectiles).
 * A Crescent stops one, then shatters; a Half Moon stops two; a Full Moon absorbs every one and loses absorbCost
 * frames of life for each.
 */
export function moonProjectiles(game, world) {
  for (const p of game.players) {
    const M = world.chars[p.id].moon;
    const m = p.moon;
    if (!M || !m?.on) continue;
    const box = moonBox(m, M);
    for (const pr of game.projectiles) {
      if (pr.end || !m.on) continue;
      const pd = world.chars[pr.owner].projectiles[pr.kind];
      // His own projectile with throughMoon passing through it becomes the stronger one (the Full Crescent); his own
      // projectiles never damage it.
      if (pr.owner === p.id) {
        if (!pd.throughMoon || pr.hit || !moonUsable(game, p) || !pd.hitbox.some((h) => overlaps(worldBox(pr, h), box))) continue;
        pr.kind = pd.throughMoon;
        game.cues.push({ type: 'moonUse', p: p.id, x: m.x, y: m.y, name: pr.kind, full: isFull(m) ? 1 : 0 });
        useMoon(game, world, p, 'used');
        continue;
      }
      if (pr.hit) continue;
      if (!pd.hitbox?.length || pd.noHit) continue;
      if (!pd.hitbox.some((h) => overlaps(worldBox(pr, h), box))) continue;
      pr.end = 1; // resolveProjectiles removes it this frame
      if (isFull(m)) {
        m.left = Math.max(1, m.left - M.absorbCost); // at least this frame: it fades on its own next frame if nothing is left
        game.cues.push({ type: 'moonAbsorb', p: p.id, x: m.x, y: m.y, left: m.left, kind: pr.kind });
      } else damage(game, p, M, 'projectile');
    }
  }
}

/** Whether an opponent's hurtbox centre is within the Moon's waxing range. */
function nearMoon(o, fo, m, M) {
  const r2 = M.wax.range * M.wax.range;
  return fo.hurt.some((h) => {
    const w = worldBox(o, h);
    const dx = ((w[0] + w[2]) >> 1) - m.x, dy = ((w[1] + w[3]) >> 1) - m.y;
    return dx * dx + dy * dy <= r2;
  });
}

/**
 * The Moon in the hit stage (after the fighters' and the projectiles' hits): the opponent's attack on it damages it
 * (each hit once); his hits this frame start a Moon Trace (a move with moonTrace, with no Moon out) or wax the Moon
 * (an opponent near it).
 */
export function resolveMoons(game, world) {
  for (const p of game.players) {
    const M = world.chars[p.id].moon;
    const m = p.moon;
    if (!M || !m) continue;
    const o = game.players[1 - p.id];
    const fo = frameOf(world.chars[o.id], o.state, o.frame);
    // Struck: the opponent's active hitbox on it. Each of their hits counts once; a Full Moon cannot be damaged.
    if (m.on) {
      const box = moonBox(m, M);
      const on = fo.hit.length && fo.hitId && o.hitsDone !== -1 && fo.hit.some((b) => overlaps(worldBox(o, b), box));
      const key = on ? `${o.state}:${fo.hitId}` : '';
      if (on && key !== m.struck && !isFull(m)) damage(game, p, M, 'broken');
      m.struck = key;
    }
    // His hits this frame (cues name the attacker).
    for (const c of game.cues) {
      if (c.p !== p.id || (c.type !== 'hit' && c.type !== 'counter' && c.type !== 'witness')) continue;
      const t = world.chars[p.id].states[c.move]?.move?.moonTrace;
      if (t && !m.on && !m.cool && !m.tr && o.combo && !o.combo.used.moonTrace && p.state === c.move) {
        o.combo.used.moonTrace = 1;
        m.tr = 1;
        m.trState = c.move;
        m.trAfter = t.after;
        continue;
      }
      if (!m.on || isFull(m) || !nearMoon(o, fo, m, M)) continue;
      m.wax++;
      const changed = rephase(game, p, M, 'wax');
      game.cues.push({ type: 'moonWax', p: p.id, x: m.x, y: m.y, wax: m.wax, phase: m.ph, changed });
    }
    sync(p, M);
  }
}
