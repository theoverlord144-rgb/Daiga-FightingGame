// Collision and hit resolution: pushboxes and walls, strikes, blocks, counter hits, clashes, trades, armor,
// throws and throw techs, hitstop, hitstun/blockstun, pushback (and corner pushback), damage with guts.

import { frameOf } from './character.js';
import { CONTACT, enterState, isAirborne, inZone, startSlide, applyResources, meets, gainDevotion, fallState, modeOf, refundRite, spawnProjectile, overclocked } from './fighter.js';
import { perPercent } from './devotion.js';
import { soften } from './systems.js';
import { BTN, dirOf, frameAt, pressedAt, mirrorDir } from './input.js';
import { pct, sign, px } from './fixed.js';
import { lobRise, lobDrop, lobAges } from './lob.js';
import { relicSide, relicToss } from './relic.js';

// ---------- Boxes ----------

/** A character-space box [x, y, w, h] in world space: [left, bottom, right, top]. Flipped by facing. */
export function worldBox(p, b) {
  const [x, y, w, h] = b;
  const left = p.facing > 0 ? p.x + x : p.x - x - w;
  return [left, p.y + y, left + w, p.y + y + h];
}

export const overlaps = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

/** First overlapping pair between two box lists, as the overlap rectangle, or null. */
function contact(p, listP, q, listQ) {
  for (const bp of listP) {
    const a = worldBox(p, bp);
    for (const bq of listQ) {
      const b = worldBox(q, bq);
      if (overlaps(a, b)) return [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];
    }
  }
  return null;
}

// ---------- Pushboxes, walls, corners ----------

/** Horizontal extent of a fighter's pushbox (or its centre if it has none). */
function pushExtent(p, def) {
  const fr = frameOf(def, p.state, p.frame);
  if (!fr.push.length) return [p.x, p.x, null];
  const b = worldBox(p, fr.push[0]);
  return [b[0], b[2], b];
}

/** Keep a fighter inside the stage. Returns how far it was moved back (signed). */
function clampToWalls(p, def, half) {
  const [l, r] = pushExtent(p, def);
  let d = 0;
  if (l < -half) d = -half - l;
  else if (r > half) d = half - r;
  p.x += d;
  return d;
}

/** Is the fighter at the wall on the side `dir` (-1 left, +1 right)? */
export function cornered(p, def, world, dir) {
  const half = world.battle.halfWidthUnits;
  const zone = world.battle.cornerZoneUnits;
  const [l, r] = pushExtent(p, def);
  return dir < 0 ? l <= -half + zone : r >= half - zone;
}

/**
 * Push fighters apart and keep them in the stage. If a pushback slide runs into the wall, what's left of it
 * moves the opponent instead (corner pushback).
 */
export function separate(game, world) {
  const [a, b] = game.players;
  const [da, db] = world.chars;
  const half = world.battle.halfWidthUnits;

  for (const [p, def, o, odef] of [[a, da, b, db], [b, db, a, da]]) {
    const d = clampToWalls(p, def, half);
    if (p.vault === 1 && ((p.x - o.x) * p.vaultDir > 0 || (d !== 0 && sign(d) === -p.vaultDir))) {
      // The Forward Rite Cancel's jump is past the opponent's centre (or has reached the wall behind them: the
      // corner steal, they are put just in front of him and the pushboxes push them out once he arrives): he turns
      // to face them and is free.
      if ((p.x - o.x) * p.vaultDir <= 0) o.x = p.x - p.vaultDir;
      p.vault = 2;
      p.facing = -p.vaultDir;
    }
    if (d !== 0 && p.wbY > 0 && p.combo && def.states[p.state].stance === 'air') {
      // Wall bounce: rebound off the wall and up, with fresh untechable time.
      p.vx = sign(d) * p.wbX;
      p.vy = p.wbY;
      p.wbX = p.wbY = 0;
      p.combo.wb++;
      enterState(p, def, 'hitAir');
      p.stun = world.combo.bounceUntech;
      game.cues.push({ type: 'wallbounce', p: p.id, x: p.x, y: p.y });
      continue;
    }
    if (d !== 0 && p.slid !== 0 && sign(p.slid) === -sign(d) && p.slideOwn) { p.slide = 0; p.slideLeft = 0; p.slid = 0; } // a skid that just stops at the wall
    else if (d !== 0 && p.slid !== 0 && sign(p.slid) === -sign(d) && !isAirborne(odef, o)) {
      // The wall stopped this fighter's slide: the opponent takes the refused part and the rest, the other way.
      const refused = Math.min(Math.abs(d), Math.abs(p.slid)) * sign(p.slid) + p.slide;
      o.slide -= refused;
      o.slideLeft = Math.max(o.slideLeft, p.slideLeft, 1);
      p.slide = 0;
      p.slideLeft = 0;
      p.slid = 0;
    }
  }

  // The Forward Rite Cancel: no body collision until he arrives behind them (turned back on as he passed, the
  // overlap would shove both apart in one frame), or until he does something else.
  if (a.vault || b.vault) return;
  // a `tug` with `through` is pulling one of them past the other
  if (a.noPush > 0 || b.noPush > 0) { if (a.noPush > 0) a.noPush--; if (b.noPush > 0) b.noPush--; return; }
  const [al, ar, ab] = pushExtent(a, da);
  const [bl, br, bb] = pushExtent(b, db);
  if (!ab || !bb) return;
  if (!(ab[1] < bb[3] && bb[1] < ab[3])) {
    // No vertical overlap: one is over the other, and may pass over, unless the one above can't cross over
    // anyone (stat noCrossOver: a heavy body that is pushed aside instead).
    const above = ab[1] >= bb[3] ? da : db;
    if (!above.stats?.noCrossOver) return;
  }
  const ov = Math.min(ar, br) - Math.max(al, bl);
  if (ov <= 0) return;
  // Who is on the left? By position; on a tie, by facing (the one facing right is on the left).
  const aLeft = a.x !== b.x ? a.x < b.x : a.facing > 0;
  const [left, ldef, right, rdef] = aLeft ? [a, da, b, db] : [b, db, a, da];
  const h = Math.trunc(ov / 2);
  left.x -= h;
  right.x += ov - h;
  // A fighter pinned to the wall can't give ground: the other takes it all.
  const dl = clampToWalls(left, ldef, half);
  if (dl) right.x += dl;
  const dr = clampToWalls(right, rdef, half);
  if (dr) left.x += dr;
}

/**
 * The fighters can't be farther apart than the stage's `maxGap` (so both always fit on the screen). Only movement
 * away from the opponent is refused: whoever moved away this frame is put back by the part that went too far (both,
 * in proportion, if both did). Nobody is ever pulled in. `before` = each fighter's x before this frame's movement.
 */
export function holdTogether(game, world, before) {
  const max = world.battle.maxGapUnits;
  if (!max) return;
  const [a, b] = game.players;
  const over = Math.abs(a.x - b.x) - max;
  if (over <= 0) return;
  const side = a.x < b.x ? -1 : 1; // a's outward direction (b's is the opposite)
  const outA = Math.max(0, (a.x - before[0]) * side);
  const outB = Math.max(0, (b.x - before[1]) * -side);
  const back = Math.min(over, outA + outB);
  if (back <= 0) return;
  const backA = Math.trunc((back * outA) / (outA + outB));
  a.x -= side * backA;
  b.x += side * (back - backA);
}

// ---------- Damage ----------

/** Damage after guts: the lower the defender's health, the less damage taken (table in battle.json). */
export function gutsDamage(base, health, maxHealth, battle) {
  if (base <= 0) return 0;
  const ratio = Math.trunc((health * 10000) / maxHealth);
  let p = 10000;
  for (const [atOrBelow, dmgPct] of battle.guts) if (ratio <= atOrBelow) p = dmgPct;
  return Math.max(battle.minDamage, pct(base, p));
}

function applyDamage(d, ddef, amount) {
  d.health = Math.max(0, d.health - amount);
}

// ---------- Blocking ----------

/** The defender's direction relative to the attacker: "back" means away from the attacker. */
function guardDir(d, a) {
  const away = a.x > d.x ? -1 : a.x < d.x ? 1 : -d.facing; // screen direction pointing away from the attacker
  const abs = dirOf(frameAt(d.input, 0));
  return away > 0 ? mirrorDir(abs) : abs; // now 4/1/7 mean "away from the attacker"
}

/** Can the defender block this hit, and how? Returns 'stand' | 'crouch' | 'air' | null. */
function blockKind(d, ddef, a, move, world) {
  const st = ddef.states[d.state];
  const blocking = st.free || st.name.startsWith('block') || st.blocking || (st.guardFrom !== null && st.guardFrom !== undefined && d.frame >= st.guardFrom);
  if (!blocking || move.guard === 'unblockable' || move.grab) return null;
  const g = guardDir(d, a);
  const back = g === 1 || g === 4 || g === 7;
  if (!back) return null;
  if (st.stance === 'air') return world.battle.airBlock && move.airBlockable ? 'air' : null;
  const crouching = g === 1;
  if (move.guard === 'high' && crouching) return null;
  if (move.guard === 'low' && !crouching) return null;
  return crouching ? 'crouch' : 'stand';
}

// ---------- Hits ----------

/**
 * What a clean hit on this defender is: 'counter' (they were in the startup of a move, or the active frames of a
 * normal), 'witness' (in recovery, or in the active frames of a special or super that has touched nothing), or
 * plain 'hit'. fd = the defender's frame at the start of this step.
 */
export function hitKind(world, d, fd) {
  if (d.forceCounter) return d.forceCounter === 2 ? 'witness' : 'counter'; // training mode's switch
  if (!fd.counter) return 'hit';
  if (fd.counter === 2) return 'witness';
  const mv = world.chars[d.id].states[d.state].move;
  if (mv && (mv.kind === 'special' || mv.kind === 'super') && d.frame >= mv.startup - 1 && d.contact === CONTACT.NONE && d.hitsDone === 0) return 'witness';
  return 'counter';
}

/** While held, a fighter's stun never runs out by itself: the grabber's frames end the hold. */
const HELD_STUN = 30;

/** Can a grab take this fighter? Anyone in the air who is not blocking: in hitstun too, which is what lets it end a combo. */
function grabbable(ddef, d) {
  const st = ddef.states[d.state];
  if (st.stance !== 'air' || st.throwVictim || d.state === 'grabbed') return false;
  return !(st.name.startsWith('block') || st.blocking);
}

/**
 * A grabbed fighter is kept where the grabber's current frame says (`hold`: x forward and y up from the grabber's
 * feet), never below the floor or outside the stage. A frame with no `hold` lets go: the fighter is left in the air
 * where they are, to be hit by that frame's own strike or to fall. Runs after movement and before the hits.
 */
export function holdVictims(game, world) {
  for (const d of game.players) {
    if (d.state !== 'grabbed') { if (d.heldBy !== -1) carryVictim(game, world, d); continue; }
    const a = game.players[d.heldBy];
    const hold = a ? frameOf(world.chars[a.id], a.state, a.frame).hold : null;
    if (!hold) { d.heldBy = -1; d.stun = Math.min(d.stun, 1); continue; }
    if (hold.still) { d.vx = d.vy = 0; d.stun = HELD_STUN; continue; } // kept where they are
    const half = world.battle.halfWidthUnits;
    d.x = Math.max(-half, Math.min(half, a.x + a.facing * hold.x));
    d.y = Math.max(0, a.y + hold.y);
    d.vx = d.vy = 0;
    d.stun = HELD_STUN;
  }
}

/** The air hit states a carried fighter is kept in (see `carry` in character.js). */
const CARRIED = new Set(['hitAir', 'hitLaunch', 'hitBounce', 'hitSpin', 'hitTumble', 'hitBackflip', 'hitAirSpin', 'tumble']);

/**
 * A fighter hit by a `carry` move rides along with the attacker: kept where the attacker's current frame says
 * (`hold`), moving at the attacker's speed, their stun never running out, until they reach the ground (their own
 * landing takes over: a slam's slide, a knockdown) or the attacker's frames stop holding. Let go, they keep that speed.
 */
function carryVictim(game, world, d) {
  const a = game.players[d.heldBy];
  const hold = a ? frameOf(world.chars[a.id], a.state, a.frame).hold : null;
  if (!hold || !CARRIED.has(d.state)) { d.heldBy = -1; return; }
  const half = world.battle.halfWidthUnits;
  d.x = Math.max(-half, Math.min(half, a.x + a.facing * hold.x));
  d.y = Math.max(0, a.y + hold.y);
  d.vx = a.vx;
  d.vy = Math.min(a.vy, -1); // falling, so reaching the floor counts as a landing
  if (d.stun < 2) d.stun = 2;
}

/**
 * A fighter lying in a hard knockdown can only be touched by an OTG move, and only while the combo they are in
 * still has an OTG left (after a throw there is no combo: combo.json says whether an OTG may start one).
 */
export function floorBlocks(world, move, d) {
  if (!world.chars[d.id].states[d.state].floor) return false;
  const O = world.combo.hit.otg;
  if (!move || !move.otg || O.perCombo <= 0) return true;
  return d.combo ? (d.combo.otg | 0) >= O.perCombo : !O.afterThrow;
}

function cue(game, type, p, rect, extra = {}) {
  const x = rect ? Math.trunc((rect[0] + rect[2]) / 2) : p.x;
  const y = rect ? Math.trunc((rect[1] + rect[3]) / 2) : p.y;
  game.cues.push({ type, p: p.id, x, y, ...extra });
}

/** Everything a strike does, decided from the frame-start snapshot, applied after both sides are known. */
function resolveStrike(game, world, a, d, rect, snap) {
  const adef = world.chars[a.id];
  const ddef = world.chars[d.id];
  const fa = snap[a.id].fr;
  const fd = snap[d.id].fr;
  const st = adef.states[snap[a.id].state];
  let move = { ...st.move, ...(fa.hitProps || {}) };
  const battle = world.battle;
  let block = blockKind(d, ddef, a, move, world);
  // Guard pierce (a frame's `tip` boxes, Riteful Waning): a block reached by the tip alone (the frame's other hit
  // boxes, the near part of the blade, touching nothing) is broken; the hit lands with the move's `tipBreak` fields on
  // top. A parry (a catch) still beats it, being checked first below.
  let guardBreak = false;
  if (block && fa.tip?.length && contact(a, fa.tip, d, fd.hurt)) {
    const tips = new Set(fa.tip.map((t) => t.join()));
    if (!contact(a, fa.hit.filter((h) => !tips.has(h.join())), d, fd.hurt)) { block = null; guardBreak = true; move = { ...move, ...(st.move?.tipBreak || {}) }; }
  }
  const away = d.x > a.x ? 1 : d.x < a.x ? -1 : a.facing;

  const firstOfUse = a.hitsDone === 0; // later hits of a multi-hit move are the same use of it
  a.hitsDone |= 1 << fa.hitId;
  const stagger = move.stagger && meets(a, move.stagger.when) ? move.stagger.hitstun : 0; // read before the hit's own gains
  const out = { a, d, move, block, away, rect, moveId: snap[a.id].state, firstOfUse, stagger, guardBreak };

  // Vow's strike is a Witness counter if the opponent was mid-string moments ago.
  if (move.vowStrike && game.frame - d.atkFrame <= world.sys.vow.witnessWindow) out.witness = true;
  if (absorbs(ddef, snap[d.id].state, move)) {
    out.kind = 'absorb';
    out.block = null;
  } else if (fd.catch && move.kind !== 'super' && !move.pierce) {
    out.kind = 'catch'; // a counter stance: the strike is caught
    out.block = null;
    out.to = fd.catch.to;
    out.freeze = fd.catch.hitstop;
    out.parry = fd.catch.parry;
  } else if (!block && fd.armor > d.armorUsed) {
    out.kind = 'armor';
  } else if (block) {
    out.kind = 'block';
  } else {
    out.kind = move.grab || guardBreak ? 'hit' : hitKind(world, d, fd);
  }
  // Held by the attacker (their frame has a `hold`): the hit hurts but does not knock the fighter out of the hold.
  out.held = !move.grab && !!fa.hold && d.state === 'grabbed' && d.heldBy === a.id;
  if (move.grab) { out.kind = 'hit'; out.block = null; }
  return out;
}

/** A parry landed (systems.json parry): the defender gains its Devotion and part of its Rite bar back, and the cue for the screen. */
function parried(game, world, d, ddef, rect, moveId) {
  const P = world.sys.parry;
  if (world.meter && P?.devotion) gainDevotion(game, d, ddef, P.devotion, 'parry');
  if (world.sys.rite) refundRite(d, ddef, world.sys.rite.parryRefundPct);
  cue(game, 'parry', d, rect, { move: moveId });
}

/** Is this hit absorbed by the defender's Vow guard? Supers and moves flagged `pierce` go through it. */
const absorbs = (ddef, stateName, move) => ddef.states[stateName].vow && move.kind !== 'super' && !move.pierce;

/**
 * A fighter with Debt is really hit: the Debt comes due at once, with a penalty on top. Returns the damage.
 */
function cashDebt(game, world, d) {
  if (d.debt <= 0) return 0;
  const extra = d.debt + pct(d.debt, world.sys.vow.penaltyPct);
  d.health = Math.max(0, d.health - extra);
  d.debt = 0;
  d.debtRate = 0;
  game.cues.push({ type: 'debt', p: d.id, damage: extra, x: d.x, y: d.y });
  return extra;
}

/**
 * Devotion and mechanic gains when a strike connects.
 * Devotion (rules in data/system/systems.json, the same for everyone): the attacker builds from the damage dealt,
 * or from what a blocked hit would have done; the defender builds from the health lost, capped per combo.
 */
function gains(game, world, a, d, move, kind, dmg) {
  const adef = world.chars[a.id];
  const ddef = world.chars[d.id];
  const g = adef.mechanic.gauge;
  const M = world.meter;
  const maxHp = ddef.stats.health;
  if (kind === 'block') {
    applyResources(a, adef, { gauge: g ? g.onBlock : 0 });
    applyResources(a, adef, move.onBlock);
    if (M) {
      gainDevotion(game, a, adef, move.devGain?.block ?? perPercent(move.damage, maxHp, M.gain.blockedPerPct), 'blocked', true);
    }
    return;
  }
  applyResources(a, adef, { gauge: g ? g.onHit : 0 });
  applyResources(a, adef, move.onHit);
  if (M) {
    gainDevotion(game, a, adef, move.devGain?.hit ?? perPercent(dmg, maxHp, M.gain.hitPerPct), 'hit', true);
    // The defender: from the health lost, with a cap on what one combo can hand them.
    let take = perPercent(dmg, maxHp, M.gain.hurtPerPct);
    if (d.combo) take = Math.min(take, Math.max(0, M.takeCap - d.combo.took));
    gainDevotion(game, d, ddef, take, 'hurt');
    if (d.combo) d.combo.took += take;
  }
  const dg = ddef.mechanic.gauge;
  if (dg && dg.onHurt) applyResources(d, ddef, { gauge: dg.onHurt });
  const B = world.burst;
  if (B && B.enabled && B.hurtPct && dmg > 0) d.burst = Math.min(B.gaugeMax, d.burst + pct(dmg, B.hurtPct));
}

/** The attacker's mechanic damage modifier (the product of every modifier whose condition holds). */
function damageMod(world, a) {
  let m = 10000;
  for (const x of world.chars[a.id].mechanic.modifiers) if (meets(a, x.when)) m = pct(m, x.damagePct);
  return m;
}

/**
 * What a combo keeps after its first hit: the move's own starter proration (or the system's), and where combo.json has
 * starterBy, no more than its share for an air normal, or for a low / overhead normal that is not a light.
 */
export function starterOf(move, C) {
  let sp = move.starterProration ?? C.starterProration;
  const by = C.starterBy;
  if (by && move.strength) {
    if (move.airNormal) sp = Math.min(sp, by.air ?? 10000);
    else if (move.strength !== 'L' && (move.guard === 'low' || move.guard === 'high')) sp = Math.min(sp, by.lowHigh ?? 10000);
  }
  return sp;
}

function applyStrike(game, world, r) {
  const { a, d, move, block, away, rect } = r;
  const ddef = world.chars[d.id];
  const battle = world.battle;
  const maxHp = ddef.stats.health;

  // A projectile's hit (r.proj) is its owner's hit for damage, meter and combos, but the owner's body isn't part
  // of it: no contact flag, no hitstop and no pushback on them.
  const body = !r.proj;

  if (r.kind === 'absorb') {
    // Vow: no hitstun, a short freeze, and the damage becomes Debt instead of being taken.
    const V = world.sys.vow;
    const M = world.meter;
    const adef = world.chars[a.id];
    const owed = gutsDamage(pct(move.damage, damageMod(world, a)), d.health, maxHp, battle);
    d.debt += owed;
    d.debtRate = Math.max(1, Math.ceil(d.debt / V.drainFrames));
    d.hitstop = V.absorbHitstop;
    if (body) { a.contact = CONTACT.BLOCK; a.hitstop = V.absorbHitstop; }
    if (M) {
      // The attacker builds as from a blocked hit; the guard builds a share of what taking the hit would give.
      gainDevotion(game, a, adef, perPercent(move.damage, maxHp, M.gain.blockedPerPct), 'blocked', true);
      gainDevotion(game, d, ddef, pct(perPercent(owed, maxHp, M.gain.hurtPerPct), M.gain.vowAbsorb), 'vow');
    }
    cue(game, 'absorb', a, rect, { move: r.moveId, damage: owed, debt: d.debt });
    return;
  }

  if (r.kind === 'catch') {
    // Caught by a counter stance: no damage, no stun. The attacker freezes; the defender goes to the stance's answer.
    a.contact = CONTACT.BLOCK;
    a.hitstop = r.freeze;
    d.hitstop = 0;
    enterState(d, ddef, r.to);
    cue(game, 'catch', a, rect, { move: r.moveId, by: d.id });
    if (r.parry) parried(game, world, d, ddef, rect, r.moveId);
    return;
  }

  if (r.kind === 'armor') {
    d.armorUsed++;
    if (body) a.contact = CONTACT.HIT;
    const armorDmg = gutsDamage(pct(move.damage, battle.armorDamagePct), d.health, maxHp, battle);
    gains(game, world, a, d, move, 'hit', armorDmg);
    applyDamage(d, ddef, armorDmg);
    cashDebt(game, world, d);
    d.hitstop = move.hitstop;
    if (body) a.hitstop = move.hitstop;
    cue(game, 'armor', a, rect, { move: r.moveId });
    return;
  }

  // Face the attacker (cross-ups turn the defender around).
  d.facing = -away;

  if (r.kind === 'block') {
    if (body) a.contact = CONTACT.BLOCK;
    gains(game, world, a, d, move, 'block', 0);
    // Chip: the move's own, or (battle.chipPct) a share of a blocked special's / super's damage, never the last point.
    let chip = move.chip;
    if (!chip && battle.chipPct) {
      const from = r.proj && typeof r.proj === 'object' && r.proj.from ? world.chars[a.id].states[r.proj.from]?.move?.kind : null;
      const share = battle.chipPct[r.proj ? from ?? 'special' : move.kind];
      if (share) chip = Math.max(0, Math.min(pct(move.damage, share), d.health - 1));
    }
    applyDamage(d, ddef, chip);
    d.hitstop = move.blockHitstop;
    if (body) a.hitstop = move.blockHitstop;
    enterState(d, ddef, r.block === 'air' ? 'blockAir' : r.block === 'crouch' ? 'blockCrouch' : 'blockStand');
    d.stun = move.blockstun;
    // battle.blockPushbackPct { ground, air }: every blocked attack's pushback times this share, by where the blocker is.
    const share = battle.blockPushbackPct?.[r.block === 'air' ? 'air' : 'ground'] ?? 10000;
    const bp = pct(pct(move.pushbackBlock, modeOf(d, ddef)?.pushbackPct ?? 10000), share); // a mode may make him harder to move
    if (body) pushback(world, a, d, away, bp, move.selfPushback);
    else if (!cornered(d, ddef, world, away)) startSlide(d, away * bp, battle.pushbackFrames);
    if (body) recoil(world, a, away, move, move.recoilBlock);
    if (body && move.onBlockState) {
      // A branch when blocked (a baited Absolve's long recovery): still the same use of the move.
      enterState(a, world.chars[a.id], move.onBlockState);
      a.contact = CONTACT.BLOCK;
    }
    cue(game, 'block', a, rect, { move: r.moveId, stun: move.blockstun, guard: move.guard, raw: move.damage }); // stun / guard / raw: training's attack data
    // AWAKENING guard (Live Guard): blocking charges the var; full, the next strike he blocks (never a projectile)
    // stuns the attacker, shoves them back and empties it.
    const LG = d.awake ? ddef.awakenings?.[d.awk]?.guard : null;
    if (LG) {
      const V = ddef.mechanic.vars[LG.var];
      if (body && d.vars[LG.var] >= V.max) {
        const adef = world.chars[a.id];
        d.vars[LG.var] = 0;
        enterState(a, adef, isAirborne(adef, a) ? 'hitAir' : 'hitStand');
        a.stun = LG.discharge.stun;
        a.contact = CONTACT.NONE;
        startSlide(a, -away * LG.discharge.push, battle.pushbackFrames);
        game.cues.push({ type: 'guardDischarge', p: d.id, x: d.x, y: d.y });
        if (LG.discharge.fx) game.cues.push({ p: d.id, type: 'fx', name: LG.discharge.fx, x: d.x, y: d.y, facing: d.facing });
      } else {
        const g = r.proj ? LG.gain.projectile : move.kind === 'special' || move.kind === 'super' ? LG.gain.special : LG.gain[move.strength] ?? LG.gain.special;
        d.vars[LG.var] = Math.min(V.max, d.vars[LG.var] + (g | 0));
      }
    }
    return;
  }
  // AWAKENING guard: a hit takes a share of the charge away.
  { const LG = d.awake ? ddef.awakenings?.[d.awk]?.guard : null; if (LG && r.kind !== 'armor' && r.kind !== 'absorb') d.vars[LG.var] = Math.trunc((d.vars[LG.var] * (100 - LG.lossPct)) / 100); }

  // Counter hit / Witness counter: only a hit that starts a combo can be one (r.witness: Vow's strike asks for it).
  const starts = !d.combo;
  // Absolve's own hit is never one: it only knocks the attacker away.
  const plain = move.kind === 'burst';
  // Hit while standing in the attacker's light (a projectile with a zone): the attacker's mark var goes up, and the
  // move's `inZone` settings (its reaction and juggle cost there) take over.
  let lit = false;
  for (const pr of game.projectiles) {
    const z = pr.owner === a.id ? world.chars[a.id].projectiles[pr.kind].zone : null;
    if (!z || !inZone(pr, z, d)) continue;
    lit = true;
    if (z.markVar && !move.noZoneMark) applyResources(a, world.chars[a.id], { vars: { [z.markVar]: 1 } });
  }
  // A reaction of the move's own for a special case: while a var of the attacker's runs (first), or in their zone.
  const zoneHit = (move.varHit && (a.vars[move.varHit.var] | 0) > 0 ? move.varHit : null) ?? (lit ? move.zoneHit : null);
  const witness = starts && !plain && (r.kind === 'witness' || !!r.witness);
  const counter = starts && !plain && r.kind === 'counter' && !witness;
  const ch = witness ? world.sys.witness : world.sys.counter; // read only when one of the two is true
  const special = counter || witness;
  const C = world.combo;
  if (body) { a.contact = CONTACT.HIT; a.hitFrame = a.frame; }

  // The combo this hit belongs to (a new one if the defender wasn't already being comboed).
  const starter = !d.combo;
  // witness: it began with a Witness counter; extend: frames its decay timer runs late.
  // hard: hard launches so far; juggle: the juggle total (see combo.json).
  // took / gave: Devotion this combo has given its victim (capped) and its attacker (Absolve wipes it); by: the
  // same per source, for the training readouts.
  // otg / crumple / slide: how many of each this combo has had (each is limited, see combo.json hitStates).
  if (starter) d.combo = { hits: 0, damage: 0, time: 0, scale: 10000, used: {}, wb: 0, gb: 0, took: 0, gave: 0, by: {}, hard: 0, juggle: 0, otg: 0, crumple: 0, slide: 0,
    witness: witness ? 1 : 0, extend: witness ? world.sys.witness.decayExtend : 0 };
  const combo = d.combo;
  const moveId = r.moveId;
  // Earlier uses of this move in the combo (a multi-hit move's own later hits don't count as a new use).
  const used = combo.used[moveId] || 0;
  const uses = r.firstOfUse ? used : Math.max(0, used - 1);

  // Damage: base (counter bonus) x combo scaling x same-move penalty, then guts.
  let base = special ? pct(move.damage, ch.damagePct) : move.damage;
  base = pct(base, damageMod(world, a));
  const hitScale = combo.scale; // the scaling this hit got (training's attack data)
  base = pct(base, combo.scale);
  if (uses > 0) base = pct(base, move.repeatDamage ?? C.repeatDamage); // a move used again in the same combo (a move may set its own share)
  // Lying in a hard knockdown: only an OTG move reaches here. It does a share of its damage and lifts the fighter.
  const H = C.hit;
  const floored = !!ddef.states[d.state].floor;
  if (floored) base = pct(base, H.otg.damagePct);
  const dmg = gutsDamage(base, d.health, maxHp, battle);
  applyDamage(d, ddef, dmg);
  combo.damage += cashDebt(game, world, d); // hit while Debt remains: it comes due, with the penalty
  if (move.vowStrike && body) { a.debt = 0; a.debtRate = 0; } // landing Vow's strike forgives the Debt

  // Proration for the hits that follow: the starter's own proration once, then every hit's combo proration.
  // A Witness combo's first hits scale it less.
  const easeBy = combo.witness && combo.hits < world.sys.witness.softHits ? world.sys.witness.softenPct : 0;
  const ease = (p) => (easeBy ? soften(p, easeBy) : p);
  let scale = combo.scale;
  if (starter) scale = pct(scale, ease(starterOf(move, C)));
  scale = pct(scale, ease(move.comboProration ?? C.prorationBy?.[move.strength] ?? C.comboProration)); // prorationBy: by the button of the normal that hit
  combo.scale = Math.max(C.minScale, scale);
  combo.hits++;
  combo.damage += dmg;
  if (r.firstOfUse) combo.used[moveId] = used + 1;
  gains(game, world, a, d, move, 'hit', dmg);

  const freezeAdd = !special ? 0 : ch.hitstopBy ? ch.hitstopBy[move.strength] ?? ch.hitstopBy.default ?? ch.hitstopAdd : ch.hitstopAdd;
  d.hitstop = move.hitstop + freezeAdd;
  if (body) a.hitstop = special && ch.victimOnly ? move.hitstop : d.hitstop;
  if (move.setsDown && !r.held) { d.y = 0; d.vx = d.vy = 0; } // setsDown: on their feet, whatever state they were in
  const airborne = isAirborne(ddef, d) && !(move.setsDown && !r.held);
  // Launches. One hard launch per combo: another one acts as a soft launch.
  // The reaction: the move's own, or its counter-hit one. Crumple and slide are limited per combo.
  // A mode that keeps its fighter's footing: a hit on the ground (not a super) never launches or knocks him down.
  const dmode = modeOf(d, ddef);
  const footed = !!dmode?.keepFooting && !isAirborne(ddef, d) && move.kind !== 'super';
  let react = footed ? 'normal' : floored ? 'normal' : (special && move.counterReaction) || (airborne && zoneHit?.airReaction) || zoneHit?.hitReaction || (airborne && move.airReaction) || move.hitReaction || 'normal';
  // slideLimit: a move's own slide, counted apart from the shared limit (the 6H spike after a Moonstruck slide); past
  // its own count it is `then` instead.
  if (react === 'slide' && move.slideLimit) {
    if (!combo.own) combo.own = {};
    const k = move.slideLimit.key, n = combo.own[k] | 0;
    if (n >= move.slideLimit.perCombo) react = move.slideLimit.then;
    else combo.own[k] = n + 1;
  } else if ((react === 'crumple' || react === 'slide') && combo[react] >= H[react].perCombo) react = 'normal';
  const whirlOf = (x) => x === 'spin' || x === 'tumble' || x === 'backflip' || x === 'airSpin'; // (backflip, airSpin: Jay, Jan 1)
  // spin and tumble are air states: on a grounded fighter they are a soft launch, even if the move names no launch.
  const launchType = footed || floored || zoneHit?.noLaunch ? null : move.launchType ?? (whirlOf(react) && !airborne ? 'soft' : null);
  const skid = react === 'slide' && !airborne; // a grounded fighter starts skidding at once
  const hard = launchType === 'hard' && combo.hard < C.hardLaunchLimit;
  const soft = !!launchType && !hard;
  if (hard) combo.hard++;
  // Juggle: every hit on an airborne fighter, and every soft launch, adds to the combo's total. Past the limit
  // the fighter falls out: the hit does its damage but gives no untechable time, no launch and no bounce.
  if (floored) { combo.otg++; combo.juggle += H.otg.juggleCost; }
  else if (airborne || soft || skid) combo.juggle += zoneHit?.juggleCost ?? move.juggleCost ?? (skid ? H.slide.juggleCost : soft && !airborne ? C.softLaunchCost : C.juggleCost);
  const out = !move.grab && !move.lock && !move.noFallOut && !r.held && (airborne || soft || skid || floored) && combo.juggle > C.juggleLimit;
  if (out) react = 'normal'; // past the juggle limit every special reaction is gone
  const whirl = whirlOf(react);
  const R = H[react];
  const launches = !!launchType && !out;
  const inAir = launches || airborne || floored;
  // Combo time: the longer the combo has run, the shorter the hitstun and untechable time.
  let rawStun = floored ? H.otg.untech : (inAir ? move.untech ?? R.untech ?? move.hitstun : move.hitstun) + (r.stagger | 0)
    + (!inAir && C.crouchHitstun && ddef.states[d.state].stance === 'crouch' ? C.crouchHitstun : 0); // crouchHitstun: longer on a crouching fighter
  if (special) rawStun = pct(rawStun, ch.hitstunPct);
  if (move.hitstunByUse && !inAir) rawStun = move.hitstunByUse[Math.min(uses, move.hitstunByUse.length - 1)]; // its own table by use (a rod shock)
  else if (uses > 0) rawStun = pct(rawStun, move.repeatHitstun ?? C.repeatHitstun);
  const clock = Math.max(0, combo.time - combo.extend); // a Witness combo's decay timer runs late
  const stun = out && (airborne || floored) ? 0 : Math.max(C.minHitstun, pct(rawStun, decayAt(inAir ? C.untechDecay : C.hitstunDecay, clock)));
  // A slide lasts its own time, shortened like untechable time (combo time, a repeated move).
  const skidFor = react === 'slide' ? Math.max(1, pct(uses > 0 ? pct(R.frames, C.repeatHitstun) : R.frames, decayAt(C.untechDecay, clock))) : 0;

  // Bounces: armed by the move, each kind limited per combo.
  const limit = move.bounceLimit ?? C.bounceLimit;
  if (!out && move.wallBounce && combo.wb < limit) { d.wbX = move.wallBounce.x; d.wbY = move.wallBounce.y; }
  if (!out && move.groundBounce && combo.gb < limit) d.gbY = move.groundBounce.y;

  // The knockdown this hit asks for when the fighter reaches the ground (0 = the system's rule).
  d.kd = react === 'hardKD' ? 1 : react === 'softKD' ? 2 : react === 'slide' ? ((zoneHit?.slideEnds ?? move.slideEnds ?? (R.endsHard ? 'hardKD' : 'softKD')) === 'hardKD' ? 1 : 2) : 0;
  d.slideV = d.slideT = 0;
  if (move.grab || move.lock) {
    // Taken hold of: kept in `grabbed` wherever the grabber's frames put them, until those frames let go.
    enterState(d, ddef, 'grabbed');
    d.heldBy = a.id;
    d.vx = d.vy = 0;
    d.kd = 0;
  } else if (r.held) {
    // Hit while held: the damage and the freeze only.
  } else if (inAir) {
    const v = (floored ? H.otg.lift : null)
      || (launches ? (hard || launchType === 'soft' ? move.launch : null) ?? (!hard && whirl ? R.launch : null) ?? (hard ? C.hardLaunchUnits : C.softLaunchUnits) : null)
      || (out ? null : zoneHit?.airHit ?? move.airHit ?? (whirl ? R.launch : react === 'slide' ? R.slam : null)) || { x: battle.airHitUnits.x, y: battle.airHitUnits.y };
    // repeatLaunch: each earlier use of the move in this combo sends them that share as high (the pulse).
    let vy = v.y;
    if (launches && move.repeatLaunch) for (let i = 0; i < uses; i++) vy = pct(vy, move.repeatLaunch);
    // An S normal's launch on a fighter on the ground plays their own launched drawings when their file has a
    // hitLaunch state (it acts as hitAir; move field launchPose).
    const launchPose = launches && !airborne && move.launchPose && ddef.states.hitLaunch;
    // (It takes over from a tumble reaction, whose rules still apply; a spin, backflip or air spin keeps its own drawings.)
    enterState(d, ddef, react === 'spin' ? 'hitSpin' : react === 'backflip' ? 'hitBackflip' : react === 'airSpin' ? 'hitAirSpin' : launchPose ? 'hitLaunch' : react === 'tumble' ? 'hitTumble' : 'hitAir');
    if (react === 'slide') { d.slideV = (move.slideTo === 'relic' ? relicSide(a, d) || away : away) * R.speed; d.slideT = skidFor; combo.slide++; } // slammed down: the skid starts on landing (slideTo: toward the attacker's set lantern)
    d.vx = v.x * away; // x is authored as "away from the attacker"
    d.vy = vy;
    // Air normal momentum, air-to-air hits only: he rises by the move's lift (x decay for each earlier air hit this
    // combo); the opponent takes his forward speed and rises a little faster, so they drift on together. Both are
    // frozen in the hitstop now, so these speeds start the frame play resumes.
    const AM = world.chars[a.id].airMomentum, am = move.airMomentum;
    if (AM && am && body && airborne && !out && !launches && a.y > 0) {
      let lift = am.lift;
      for (let i = 0; i < a.airHits; i++) lift = pct(lift, AM.decay);
      a.airHits++;
      a.vy = lift;
      a.arc = ''; // lifted by the hit: from here he falls at stats.gravity, like the combos were built on
      d.vx = a.vx;
      d.vy = lift + AM.extra;
    }
    if (d.y === 0 && d.vy > 0) d.y = 1; // leave the ground this frame
  } else if (skid) {
    enterState(d, ddef, 'slide');
    d.y = 0;
    d.vx = (move.slideTo === 'relic' ? relicSide(a, d) || away : away) * R.speed;
    d.vy = 0;
    combo.slide++;
  } else if (react === 'hardKD' || react === 'softKD') {
    enterState(d, ddef, fallState(d, world));
  } else if (react === 'crumple' && ddef.states.crumple) {
    enterState(d, ddef, 'crumple');
    combo.crumple++;
  } else {
    // A heavy hit on a standing fighter plays their heavy reaction, when their file has one.
    const stand = move.heavyHit && ddef.states.hitStandHeavy ? 'hitStandHeavy' : 'hitStand';
    enterState(d, ddef, ddef.states[d.state].stance === 'crouch' ? 'hitCrouch' : stand);
  }
  d.stun = move.grab || move.lock || r.held ? HELD_STUN : d.state === 'crumple' ? world.sys.vow.crumpleStun : d.state === 'slide' ? skidFor : stun;
  if (move.grab || move.lock || r.held) {
    // no pushback: the hold places them
  } else if (move.pull) {
    // Pull-in: the defender slides toward the attacker (instead of pushback), ending pull.to in front of them
    // (push: a nearer one is pushed out to that spot too).
    if (inAir) d.vx = 0;
    const gap = Math.abs(d.x - a.x) - move.pull.to;
    startSlide(d, gap > 0 || move.pull.push ? -away * gap : 0, move.pull.frames);
  } else if (!airborne && !launches && !skid && !floored) {
    // pushbackGrowth (combo.json, off unless `on`): ground hits push further the longer the combo has run.
    const G = C.pushbackGrowth?.on ? C.pushbackGrowth : null;
    const hp = pct(pct(move.pushbackHit, dmode?.pushbackPct ?? 10000), 10000 + (G ? Math.min(G.max, Math.floor((combo.time * G.per60) / 60)) : 0));
    if (body) pushback(world, a, d, away, hp, move.selfPushback, move.pushbackFrames, move.stayAtWall);
    else if (!cornered(d, ddef, world, away)) startSlide(d, away * hp, battle.pushbackFrames);
  }
  if (move.toRelic && !out && !r.held && inAir) relicToss(game, world, a, d, move.toRelic); // thrown at the attacker's set lantern
  if (body) recoil(world, a, away, move);
  const carried = body && move.carry && airborne && !out && !r.held && CARRIED.has(d.state);
  if (carried) {
    // Carried: the attacker goes on in the carry state, holding the fighter with it (carryVictim).
    enterState(a, world.chars[a.id], move.carry);
    a.contact = CONTACT.HIT;
    d.heldBy = a.id;
  } else if (body && move.onHitState) {
    // An animation branch on hit (a catch): still the same use of the move, so it keeps its contact.
    enterState(a, world.chars[a.id], move.onHitState);
    a.contact = CONTACT.HIT;
  }
  // raw / hitScale / stun / air / guard: read by training's attack data only.
  const extra = { move: moveId, damage: dmg, hits: combo.hits, scale: combo.scale, stagger: r.stagger | 0, fellOut: out, react, otg: floored,
    raw: move.damage, hitScale, stun: d.stun, air: inAir, guard: move.guard };
  if (witness) extra.slow = world.sys.witness.slowFrames;
  if (r.guardBreak) extra.guardBreak = 1; // the tip broke a block (drawing and training only)
  if (move.cutAngle != null) extra.cut = move.cutAngle; // drawing only (the slash hit's beam); hitProps can give each hit its own
  // Drawing only: a hit's own spark (hitProps can name one: "slash", "none") and slash size, and sparkAt (px above the
  // feet of the fighter hit, at their x) in place of the boxes' overlap.
  if (typeof move.hitFx === 'string') extra.fx = move.hitFx;
  if (move.slashSize != null) extra.slashSize = move.slashSize;
  const at = move.sparkAt != null ? [d.x, d.y + px(move.sparkAt), d.x, d.y + px(move.sparkAt)] : rect;
  cue(game, witness ? 'witness' : counter ? 'counter' : 'hit', a, at, extra);
}

// ---------- Projectiles ----------

/** Every projectile flies one frame forward (before this frame's spawns, so a new one starts where it was put). */
export function moveProjectiles(game, world) {
  for (const pr of game.projectiles) {
    if (pr.sleep > 0) { pr.sleep--; continue; } // a swatted blast's second burst, waiting its turn (frozen)
    const pd = world.chars[pr.owner].projectiles[pr.kind];
    if (pd.lob) { moveLob(game, world, pr, pd.lob); continue; }
    const wasX = pr.x;
    // vx / vy: a projectile given its own speeds (one turned by the lantern) flies by them instead of its kind's.
    if (pd.path) { // a curling one (arc): where its path puts it at its next age
      const q = pd.path[Math.min(pr.age + 1, pd.path.length - 1)];
      pr.x = pr.x0 + pr.facing * q[0];
      pr.y = pr.y0 + q[1];
    } else {
      pr.x += pr.wall ? 0 : pr.vx ?? pd.speed * pr.facing;
      pr.y += pr.vy ?? pd.speedY;
      if (pd.fall) pr.vy = (pr.vy ?? pd.speedY) - pd.fall;
      // An arcing or diving projectile (a lob, a flask) stops at the wall and drops there instead of flying off the stage
      // (owner, Nov 30: in the corner it lands in the corner).
      if (pd.fall || pd.endsOnGround || pd.pops) {
        const lim = world.battle.halfWidthUnits - px(30);
        if (pr.x > lim) { pr.x = lim; if (pr.vx) pr.vx = 0; pr.wall = 1; }
        else if (pr.x < -lim) { pr.x = -lim; if (pr.vx) pr.vx = 0; pr.wall = 1; }
      }
    }
    if (pd.minY !== null && pd.minY !== undefined && pr.y < pd.minY) pr.y = pd.minY;
    pr.age++;
    if (pr.cool > 0) pr.cool--;
    // charge: it charges, is then overclocked for a while, then starts the countdown below (Jay's Overclock gauge)
    if (pd.charge && !pr.end && !(pr.hot > 0) && pr.age > 0) {
      if ((pr.chg | 0) < pd.charge.full) pr.chg = (pr.chg | 0) + 1;
      else if ((pr.oc | 0) < pd.charge.hold) pr.oc = (pr.oc | 0) + 1;
      else pr.hot = pd.charge.hot;
    }
    if (pr.hot > 0 && --pr.hot === 0 && !pr.end) pr.end = 3; // overheated (a sling's `heat`): it becomes its kind's hotInto (resolveProjectiles)
    // A carrying projectile that has hit: the opponent moves with it while still in hitstun (kept inside the stage).
    if (pd.carry && pr.carrying) {
      const d = game.players[1 - pr.owner], dst = world.chars[d.id].states[d.state];
      if (d.stun > 0 && dst.stun && !dst.floor && !dst.throwVictim) {
        const half = world.battle.halfWidthUnits, step = px(6);
        const off = pr.x + pr.facing * pd.carry - (d.x + pr.x - wasX); // still to go to its carry spot
        d.x = Math.max(-half, Math.min(half, d.x + pr.x - wasX + (off > step ? step : off < -step ? -step : off)));
      } else pr.carrying = 0;
    }
    // A tracking projectile follows the opponent along x until it has touched something.
    if (pd.track > 0 && !pr.end && !pr.hit) {
      const dx = game.players[1 - pr.owner].x - pr.x;
      pr.x += dx > pd.track ? pd.track : dx < -pd.track ? -pd.track : dx;
    }
    // A trap: it wakes when the opponent comes near (or when the owner's var runs out), then pulls them in.
    const Wk = pd.wake;
    if (pd.endsWhenHit === 'always' || (pd.endsWhenHit === 'waiting' ? pr.age <= 0 : pd.endsWhenHit && !(Wk && pr.woke >= 0))) { // its owner was hit or thrown: it goes
      const o = game.players[pr.owner];
      const hurt = o.combo || world.chars[o.id].states[o.state].throwVictim;
      // AWAKENING lives: it outlives that many combos / throws on its owner (counted once each).
      if (hurt && pr.lives > 0) { if (!pr.saw) { pr.saw = 1; pr.lives--; } }
      else if (hurt && !pr.saw) pr.end = 1;
      else if (!hurt && pr.saw) pr.saw = 0;
    }
    // juggle: an opponent in the air in hitstun wakes it before it is armed (the combo goes on).
    const juggled = Wk && ((v) => v.combo && v.stun > 0 && isAirborne(world.chars[v.id], v))(game.players[1 - pr.owner]);
    if (Wk && !pr.end && (pr.age >= Wk.arm || (Wk.juggle && juggled))) {
      const d = game.players[1 - pr.owner];
      if (Wk.auto) { if (pr.woke < 0 && pr.age >= Wk.auto) pr.woke = pr.age; } // it goes off by itself
      else if (pr.woke < 0) {
        const dx = d.x - pr.x, dy = d.y + px(90) - pr.y;
        const ended = Wk.endVar && (game.players[pr.owner].vars[Wk.endVar] | 0) <= 0;
        // An opponent lying down or getting up (on the floor, or strike-invincible this frame) does not set it off: it
        // would go off on a body it cannot touch (owner, Nov 30).
        const dst = world.chars[d.id].states[d.state];
        const untouchable = dst.floor || d.state === 'wakeup' || d.state === 'knockdown' || frameOf(world.chars[d.id], d.state, d.frame).invStrike
          || (Wk.juggle && juggled && d.vy < 0 && d.hitstop === 0 && d.y + d.vy * (Wk.delay + 1) <= 0); // they land before it could hit
        if (ended || (!untouchable && !(Wk.grounded && isAirborne(world.chars[d.id], d)) && (dx < 0 ? -dx : dx) <= Wk.range && (dy < 0 ? -dy : dy) <= Wk.reachY)) pr.woke = pr.age;
      } else if (Wk.pull > 0 && pr.age < pr.woke + Wk.delay) {
        const dst = world.chars[d.id].states[d.state];
        if (!dst.throwVictim && d.state !== 'throwHold' && !dst.floor) { const dx = pr.x - d.x; d.x += dx > 0 ? Math.min(Wk.pull, dx) : Math.max(-Wk.pull, dx); }
      }
    }
    // A trap-waker (a ground wave): its owner's waiting traps it passes over wake.
    if (pd.wakesTraps && !pr.end) for (const q of game.projectiles) if (q.owner === pr.owner && q.woke < 0 && pd.wakesTraps.names.includes(q.kind) && Math.abs(q.x - pr.x) <= pd.wakesTraps.range) q.woke = q.age;
    // A burst projectile's collapse: an opponent close to it slides toward its centre (a pull, not a hit).
    const P = pd.burst?.pull;
    if (!P || pr.end || pr.hit || pr.age < pr.fuse || pr.age >= pr.boom) continue;
    const d = game.players[1 - pr.owner];
    const dst = world.chars[d.id].states[d.state];
    if (dst.throwVictim || d.state === 'throwHold' || dst.floor) continue;
    const marked = P.markVar && (game.players[pr.owner].vars[P.markVar] | 0) > 0;
    const range = marked ? pct(P.range, P.markRangePct) : P.range;
    const dx = pr.x - d.x, dy = pr.y - (d.y + P.bodyY);
    if ((dx < 0 ? -dx : dx) > range || (dy < 0 ? -dy : dy) > P.reachY) continue;
    d.x += dx > 0 ? Math.min(P.speed, dx) : Math.max(-P.speed, dx);
  }
}

/** A lobbed projectile's frame: up its arc, hanging (tracking the opponent if it can), down, then lying where it fell. */
function moveLob(game, world, pr, L) {
  pr.age++;
  const [rise, hang, landed] = lobAges(L);
  if (pr.age <= rise) [pr.x, pr.y] = lobRise(L, pr.x0, pr.y0, pr.tx, pr.age);
  else if (pr.age <= hang) {
    pr.y = L.apex;
    if (L.track > 0) {
      const edge = world.battle.halfWidthUnits - L.margin;
      const dx = Math.max(-edge, Math.min(edge, game.players[1 - pr.owner].x)) - pr.x;
      pr.x += dx > L.track ? L.track : dx < -L.track ? -L.track : dx;
    }
  } else if (pr.age <= landed) {
    pr.y = lobDrop(L, pr.age - hang);
    if (pr.age === landed) game.cues.push({ type: 'lobLand', p: pr.owner, name: pr.kind, x: pr.x, y: 0, facing: pr.facing });
  } else pr.y = 0;
}

/** A burst projectile's box, scaled about its own centre by the burst's size (percent out of 10000). */
function scaledBox(list, size) {
  if (size === 10000) return list;
  return list.map(([x, y, w, h]) => { const W = pct(w, size), H = pct(h, size); return [x - Math.trunc((W - w) / 2), y - Math.trunc((H - h) / 2), W, H]; });
}

/**
 * Projectiles against each other, then against the opponent, then the stage edge and their lifetime.
 * Two opposing projectiles that touch both vanish. A hit or a block uses the projectile up.
 */
/** Linked projectiles (projectile field `link`): two of one owner's standing ones fire a projectile across the gap
 *  between them, once as a pair, and once more when both are overclocked (Augustus's rods, Jay, Dec 28). */
export function linkProjectiles(game, world) {
  for (let o = 0; o < 2; o++) {
    const def = world.chars[o];
    const out = game.projectiles.filter((q) => q.owner === o && !q.end && q.y === 0 && def.projectiles[q.kind]?.link && q.age >= def.projectiles[q.kind].link.after);
    if (out.length < 2) continue;
    const [a, b] = out[0].x <= out[1].x ? [out[0], out[1]] : [out[1], out[0]], L = def.projectiles[a.kind].link, gap = b.x - a.x;
    const level = overclocked(def, a) && overclocked(def, b) && L.over ? 2 : 1;
    if (gap <= 0 || gap > L.max || level <= Math.min(a.lk | 0, b.lk | 0)) continue;
    a.lk = Math.max(a.lk | 0, level); b.lk = Math.max(b.lk | 0, level);
    // it faces away from its owner, so holding back from him guards it
    const p = game.players[o], d = game.players[1 - o], facing = d.x >= p.x ? 1 : -1, n = game.projectiles.length;
    spawnProjectile(game, world, p, def, { name: level === 2 ? L.over : L.into, x: 0, y: 0 }, { x: facing > 0 ? a.x : b.x, y: 0, facing });
    if (game.projectiles.length > n) game.projectiles[game.projectiles.length - 1].span = gap;
    game.cues.push({ type: 'link', p: o, x: a.x, y: 0, to: b.x, level });
  }
}

export function resolveProjectiles(game, world) {
  const list = game.projectiles;
  if (!list.length) return;
  const gone = new Array(list.length).fill('');
  const pdef = (pr) => world.chars[pr.owner].projectiles[pr.kind];
  // The box a projectile has out right now: none for a marker, or outside its phases, or once a staying one has hit.
  // Burst projectiles reaching their burst now: the owner's var sets the size and damage (unless a detonation did).
  for (const pr of list) {
    const B = pdef(pr).burst;
    if (!B || pr.end || pr.age < pr.boom || pr.age > pr.boom) continue;
    if (pr.lv < 0) {
      const lv = B.scale ? Math.trunc((game.players[pr.owner].vars[B.scale.var] | 0) / B.scale.per) : 0;
      pr.lv = lv;
      pr.size = 10000 + lv * (B.scale ? B.scale.sizePct : 0);
      pr.dmg = 10000 + lv * (B.scale ? B.scale.damagePct : 0);
    }
    game.cues.push({ type: 'projBurst', p: pr.owner, name: pr.kind, x: pr.x, y: pr.y, lv: pr.lv, size: pr.size, joined: pr.joined | 0 });
  }
  // A phase with its own hit (phase.move) is out until that phase has hit once (bit i of pr.done).
  const phaseOf = (pr, def) => { const i = def.phases.findIndex((ph) => pr.age >= ph.from && pr.age <= ph.to); return i < 0 || (def.phases[i].move && ((pr.done | 0) >> i) & 1) ? -1 : i; };
  const boxOf = (pr, def) => { const b = boxOf0(pr, def); return b && def.span && pr.span > 0 ? b.map(([x, y, , h]) => [x, y, pr.span, h]) : b; }; // span: as wide as the gap it was made across
  const boxOf0 = (pr, def) => pr.sleep > 0 ? null : (def.wake ? (pr.woke < 0 || pr.hit || pr.age < pr.woke + def.wake.delay || pr.age >= pr.woke + def.wake.delay + def.wake.active ? null : def.hitbox) : def.burst ? (pr.hit || pr.age < pr.boom + def.burst.delay || pr.age >= pr.boom + def.burst.delay + def.burst.active ? null : scaledBox(def.hitbox, pr.size)) : def.noHit || pr.hit || pr.cool > 0 ? null : def.phases ? def.phases[phaseOf(pr, def)]?.box ?? null : def.hitbox);
  list.forEach((pr, i) => { if (pr.end) gone[i] = pr.end === 2 ? 'taken' : pr.end === 3 ? 'hot' : 'recall'; }); // 2: taken by a timeline `recall` (it became another projectile)
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      if (gone[i] || gone[j] || list[i].owner === list[j].owner) continue;
      const solid = (q) => (pdef(q).persist || pdef(q).burst ? null : boxOf(q, pdef(q)));
      const bi = solid(list[i]), bj = solid(list[j]);
      if (bi && bj && contact(list[i], bi, list[j], bj)) gone[i] = gone[j] = 'clash';
    }
  }
  const half = world.battle.halfWidthUnits;
  list.forEach((pr, i) => {
    if (gone[i]) return;
    const def = pdef(pr);
    const a = game.players[pr.owner];
    const d = game.players[1 - pr.owner];
    const ddef = world.chars[d.id];
    const fd = frameOf(ddef, d.state, d.frame);
    const box = boxOf(pr, def);
    const rect = !box || fd.invStrike || floorBlocks(world, def.move, d) || (!def.move.hitsAirborne && isAirborne(ddef, d)) ? null : contact(pr, box, d, fd.hurt);
    if (def.pops) { if (rect || pr.wall || pr.y <= 0 || pr.age >= def.lifetime) { pr.y = Math.max(0, pr.y); gone[i] = 'pop'; } return; }
    if (def.turnsInto && pr.age >= def.turnsInto.at) { gone[i] = 'turn'; return; }
    if (rect) {
      const ph = def.phases ? phaseOf(pr, def) : -1, own = ph >= 0 ? def.phases[ph].move : null; // a phase with its own hit
      const move = own ?? (def.burst && pr.dmg !== 10000 ? { ...def.move, damage: pct(def.move.damage, pr.dmg) } : def.move);
      // It pushes the way it flies, and is blocked by holding away from where it came from. A burst knocks away
      // from its centre and is blocked holding either way.
      const away = def.burst ? (d.x > pr.x ? 1 : d.x < pr.x ? -1 : pr.facing) : pr.vx ? (pr.vx > 0 ? 1 : -1) : pr.facing;
      const block = blockKind(d, ddef, { x: d.x - away }, move, world) || (def.burst ? blockKind(d, ddef, { x: d.x + away }, move, world) : null);
      // Parried (a catch that takes projectiles, the universal parry): it is used up, nothing else happens to anyone.
      if (!block && fd.catch?.projectiles && move.kind !== 'super' && !move.pierce) {
        enterState(d, ddef, fd.catch.to);
        if (fd.catch.parry) parried(game, world, d, ddef, rect, pr.kind);
        gone[i] = 'block';
        return;
      }
      const kind = absorbs(ddef, d.state, move) ? 'absorb' : !block && fd.armor > d.armorUsed ? 'armor' : block ? 'block' : hitKind(world, d, fd);
      const stagger = move.stagger && meets(a, move.stagger.when) ? move.stagger.hitstun : 0;
      applyStrike(game, world, { a, d, move, block, away, rect, moveId: pr.kind, firstOfUse: !(pr.n > 0) && !pr.done, kind, stagger, proj: pr });
      // hits: a projectile that hits more than once waits `rehit` frames between its hits, then is used up.
      if (def.carry && kind !== 'block' && kind !== 'absorb' && kind !== 'armor') pr.carrying = 1;
      if (own) {
        // That phase has hit (or been blocked); the projectile stays for its other phases (and is gone at its lifetime).
        pr.done = (pr.done | 0) | (1 << ph);
        if (kind === 'absorb') gone[i] = 'block';
      } else if (def.hits > 1 && (pr.n | 0) + 1 < def.hits) { pr.n = (pr.n | 0) + 1; pr.cool = def.rehit; }
      else if (def.persist || def.burst) pr.hit = 1;
      else gone[i] = kind === 'block' || kind === 'absorb' ? 'block' : 'hit';
      // A catch: the owner, still in the move that made it, goes to a follow-up state.
      if (def.ownerOnHit && kind !== 'block' && kind !== 'absorb' && kind !== 'armor' && a.state === pr.from) {
        enterState(a, world.chars[a.id], def.ownerOnHit);
        a.contact = CONTACT.HIT;
      }
      if (def.ownerOnBlock && kind === 'block' && a.state === pr.from) {
        enterState(a, world.chars[a.id], def.ownerOnBlock);
        a.contact = CONTACT.BLOCK;
      }
      if (def.persist && pr.age >= def.lifetime) gone[i] = 'edge';
    } else if (def.endsOnGround && pr.y <= 0) { pr.y = 0; gone[i] = 'ground'; }
    else if (def.burst) { if (pr.age >= pr.boom + def.burst.delay + def.burst.active + def.burst.linger) gone[i] = 'edge'; }
    else if (def.wake && pr.woke >= 0) { if (pr.age >= pr.woke + def.wake.delay + def.wake.active + def.wake.linger) gone[i] = 'burst'; }
    else if (pr.x < -half || pr.x > half || pr.age >= def.lifetime) gone[i] = 'edge';
  });
  list.forEach((pr, i) => {
    const end = gone[i] ? pdef(pr).onEnd : null;
    if (end) { // what its owner's vars are set to when it ends
      const o = game.players[pr.owner], odef = world.chars[pr.owner];
      for (const [k, n] of Object.entries(end)) { const v = odef.mechanic.vars[k]; if (v) o.vars[k] = Math.max(v.min, Math.min(v.max, n)); }
    }
    if (gone[i]) game.cues.push({ type: 'projectileEnd', p: pr.owner, name: pr.kind, x: pr.x, y: pr.y, facing: pr.facing, why: gone[i], age: pr.age }); // age: drawing only (a spinning projectile's fade goes on turning)
  });
  // A flask that bursts where it ends, or sets off one of its owner's spills there (burstInto).
  const born = [];
  list.forEach((pr, i) => {
    const B = pdef(pr).burstInto;
    if (!B || !['ground', 'hit', 'block', 'pop'].includes(gone[i])) return;
    let spot = -1;
    if (B.react) spot = list.findIndex((q, j) => !gone[j] && q.owner === pr.owner && B.react.with[q.kind] && Math.abs(q.x - pr.x) <= B.react.range);
    const name = spot >= 0 ? B.react.with[list[spot].kind] : B.air && pr.y > px(40) ? B.air : B.name; // air: what it becomes when it ends up in the air (a hit or block)
    if (!name) return; // a flask with no burst of its own just shatters (nothing is left) unless it found a spill
    // ground: true puts the burst on the floor under where it ended (a flask that hit someone in the air still blows up on the floor)
    const x = spot >= 0 ? list[spot].x : pr.x, y = spot >= 0 || (B.ground && name !== B.air) ? 0 : Math.max(0, pr.y);
    if (spot >= 0) {
      gone[spot] = 'react';
      game.cues.push({ type: 'projectileEnd', p: pr.owner, name: list[spot].kind, x: list[spot].x, y: list[spot].y, facing: list[spot].facing, why: 'react' });
      game.cues.push({ type: 'react', p: pr.owner, name, x, y });
    }
    const d = world.chars[pr.owner].projectiles[name];
    const q = { owner: pr.owner, kind: name, x, y, facing: pr.facing, age: 0 };
    if (d.persist) q.hit = 0;
    if (d.limit > 0) { // one more than its limit: the oldest goes (as when a move makes it)
      const out = list.filter((o, j) => !gone[j] && o.owner === pr.owner && o.kind === name && !o.end).concat(born.filter((o) => o.owner === pr.owner && o.kind === name));
      if (out.length >= d.limit) out[0].end = 1;
    }
    born.push(q);
  });
  game.projectiles = list.filter((_, i) => !gone[i]).concat(born);
  list.forEach((pr, i) => { // a ball that fires itself at the opponent (turnsInto)
    const o = game.players[pr.owner], next = pdef(pr).wake?.then;
    if (gone[i] === 'burst' && next) spawnProjectile(game, world, o, world.chars[pr.owner], { name: next, x: 0, y: 0 }, pr); // a trap that comes up again (wake.then)
    if (gone[i] === 'hot' && pdef(pr).hotInto) spawnProjectile(game, world, o, world.chars[pr.owner], { name: pdef(pr).hotInto, x: 0, y: 0 }, pr); // an overheated one blows
    if (gone[i] !== 'turn') return;
    const T = pdef(pr).turnsInto;
    spawnProjectile(game, world, o, world.chars[pr.owner], { name: T.name, x: 0, y: 0, aim: T.aim }, pr);
  });
}

/**
 * A move that swats one of its owner's own projectiles out of the air (move field swat: { kinds, by, into, else }):
 * while the move's hitbox is out and touches a listed projectile of his, that one is used up and becomes what `into`
 * names for the current value of the owner's var `by` (else `else`): { spawn: [{ name, x, under, wait }], setVar, fx }.
 * spawn x is px ahead of where it was hit (under: 'opponent' puts it under them); wait = frames before it starts.
 */
export function swats(game, world) {
  for (const p of game.players) {
    if (p.hitstop > 0) continue;
    const def = world.chars[p.id];
    const S = def.states[p.state]?.move?.swat;
    if (!S) continue;
    const fd = frameOf(def, p.state, p.frame);
    if (!fd.hit || !fd.hit.length) continue;
    for (const q of game.projectiles) {
      if (q.owner !== p.id || q.end || !S.kinds.includes(q.kind)) continue;
      const pd = def.projectiles[q.kind];
      if (!pd.hitbox || !contact(p, fd.hit, q, pd.hitbox)) continue;
      q.end = 1;
      const to = S.into[String(p.vars[S.by] | 0)] ?? S.else ?? {};
      game.cues.push({ type: 'swat', p: p.id, name: q.kind, x: q.x, y: q.y });
      if (to.setVar) for (const [k, v] of Object.entries(to.setVar)) p.vars[k] = v;
      if (to.fx) game.cues.push({ p: p.id, type: 'fx', name: to.fx, x: p.x, y: p.y, facing: p.facing });
      for (const sp of to.spawn ?? []) {
        const d = def.projectiles[sp.name];
        const lim = world.battle.halfWidthUnits - px(30);
        const x = Math.max(-lim, Math.min(lim, sp.under === 'opponent' ? game.players[1 - p.id].x : q.x + p.facing * px(sp.x ?? 0)));
        const n = { owner: p.id, kind: sp.name, x, y: d.fromGround || sp.under || sp.ground ? 0 : q.y, facing: p.facing, age: 0 }; // ground: on the floor under it
        if (d.persist) n.hit = 0;
        if (sp.wait) n.sleep = sp.wait; // frozen until then (pr.wait is the Moonrise's drawing-only warning age)
        if (d.fall) n.vy = d.speedY;
        game.projectiles.push(n);
      }
    }
  }
}

/**
 * A move that takes up one of its owner's projectiles it runs over (move field pickUp: { range, into: { kind: { state,
 * fx } } }): before its hit (frames under startup), an owner projectile of a listed kind within range (px along x) is
 * used up and the fighter carries on, on the same frame, in that kind's version of the move (state); fx is a named
 * effect cue for the drawing. Runs after landing, before the hits, so the new version's hit is the one that lands.
 */
export function pickUps(game, world) {
  for (const p of game.players) {
    const def = world.chars[p.id];
    const mv = def.states[p.state]?.move, P = mv?.pickUp;
    if (!P || p.hitstop > 0 || p.frame >= mv.startup) continue;
    const q = game.projectiles.find((r) => r.owner === p.id && !r.end && P.into[r.kind] && Math.abs(r.x - p.x) <= P.range);
    if (!q) continue;
    const to = P.into[q.kind];
    q.end = 1;
    game.cues.push({ type: 'pickUp', p: p.id, name: q.kind, x: q.x, y: q.y });
    if (to.fx) game.cues.push({ p: p.id, type: 'fx', name: to.fx, x: p.x, y: p.y, facing: p.facing });
    p.state = to.state;
  }
}

/**
 * A hit from something of the attacker's that is not their body (the relic): blocked by holding away from `away`,
 * then applied like a projectile's (no hitstop, contact or pushback on the attacker). Returns what it was:
 * 'hit' | 'counter' | 'witness' | 'block' | 'armor' | 'absorb'.
 */
export function strikeRemote(game, world, { a, d, move, rect, away, moveId, firstOfUse = true }) {
  const ddef = world.chars[d.id];
  const fd = frameOf(ddef, d.state, d.frame);
  const block = blockKind(d, ddef, { x: d.x - away }, move, world);
  const kind = absorbs(ddef, d.state, move) ? 'absorb' : !block && fd.armor > d.armorUsed ? 'armor' : block ? 'block' : hitKind(world, d, fd);
  const stagger = move.stagger && meets(a, move.stagger.when) ? move.stagger.hitstun : 0;
  applyStrike(game, world, { a, d, move, block, away, rect, moveId, firstOfUse, kind, stagger, proj: true });
  return kind;
}

/** Percent from a decay table at combo time t: the last row whose time has been reached. */
export function decayAt(table, t) {
  let p = 10000;
  for (const [at, v] of table) if (t >= at) p = v;
  return p;
}

/**
 * Pushback: the defender slides away. If the defender is already in the corner, the attacker slides back instead
 * (by its self pushback, or the full pushback if the move has none). Airborne attackers aren't pushed.
 */
function pushback(world, a, d, away, amount, self, own = 0, stay = false) {
  const frames = own || world.battle.pushbackFrames; // own: a move's own pushbackFrames (a long skid)
  const adef = world.chars[a.id];
  const ddef = world.chars[d.id];
  if (stay) { if (!cornered(d, ddef, world, away)) startSlide(d, away * amount, frames, 1); return; } // stayAtWall: nobody is pushed off a cornered defender
  if (cornered(d, ddef, world, away)) {
    // cornerPushback 'full': the attacker slides the whole distance, so the gap ends up the same as mid-screen.
    if (!isAirborne(adef, a)) startSlide(a, -away * (world.battle.cornerPushback === 'full' ? amount : self || amount), frames);
  } else {
    startSlide(d, away * amount, frames);
  }
}

/**
 * Recoil: a move with `recoil` slides its user back whenever it touches (hit or block), wherever the defender is
 * and whatever happens to them (launched, cornered). It adds to a corner pushback that has just started.
 */
function recoil(world, a, away, move, more = 0) {
  if (!(move.recoil + more) || isAirborne(world.chars[a.id], a)) return;
  const already = a.slideLeft > 0 && sign(a.slide) === -away ? Math.abs(a.slide) : 0;
  startSlide(a, -away * (already + move.recoil + more), world.battle.pushbackFrames);
}

// ---------- Throws ----------

function canBeThrown(d, ddef) {
  const st = ddef.states[d.state];
  if (st.stance === 'air' || st.stun) return false; // no throwing out of hit or block stun, or in the air
  return d.y === 0;
}

function startThrow(game, world, a, d) {
  const adef = world.chars[a.id];
  const ddef = world.chars[d.id];
  const move = adef.states[a.state].move;
  a.contact = CONTACT.HIT;
  a.hitsDone = -1;
  d.throwBy = a.id;
  d.throwMove = a.state;
  d.kd = 1; // a throw ends in the hard knockdown
  // The hold lasts `throwHold` frames (the thrower's stat; without it, as long as the break window).
  const hold = Math.max(adef.stats.throwHold ?? 0, adef.stats.throwBreak);
  enterState(a, adef, 'throwHold');
  a.stun = hold;
  // The thrown fighter stays held `throwHit` frames longer: the throw hits on its hit drawing, not when the hold ends.
  enterState(d, ddef, 'thrown');
  d.stun = hold + move.throwHit;
  d.throwHeld = d.stun;
  d.throwWait = move.throwHit;
  d.facing = -a.facing;
  d.x = a.x + a.facing * move.throwDistance;
  d.slide = 0;
  d.slideLeft = 0;
  cue(game, 'throw', a, null, { move: d.throwMove });
}

function throwTech(game, world, a, b) {
  const t = world.battle.throwTech;
  for (const [p, o] of [[a, b], [b, a]]) {
    const def = world.chars[p.id];
    enterState(p, def, 'throwTech');
    p.stun = t.stun;
    p.throwBy = -1;
    const away = p.x < o.x ? -1 : p.x > o.x ? 1 : -p.facing;
    startSlide(p, away * world.battle.throwTechPushUnits, world.battle.pushbackFrames);
  }
  cue(game, 'tech', a, null);
}

/** A back throw puts the thrown fighter on the other side and turns the thrower round. */
function throwSwaps(a, d, move) {
  d.x = a.x - a.facing * move.throwDistance;
  a.facing = -a.facing;
}

/** Called when the hold ends and the throw's hit is still to come (throwHit > 0). */
export function throwTurns(game, world, d) {
  const a = game.players[d.throwBy];
  const move = a && world.chars[a.id].states[d.throwMove]?.move;
  if (move?.throwSwap) throwSwaps(a, d, move);
}

/** A throw's extra hits (move throwHits) while its victim is still held after the hold: damage only, no knockdown. */
export function throwStrikes(game, world, d) {
  const a = game.players[d.throwBy];
  if (!a) return;
  const adef = world.chars[a.id], ddef = world.chars[d.id];
  const move = adef.states[d.throwMove]?.move;
  if (!move?.throwHits?.length) return;
  const t = d.throwWait - d.stun; // frames since the hold ended
  for (const h of move.throwHits) {
    if (h.at !== t || !h.damage) continue;
    const dmg = gutsDamage(pct(h.damage, damageMod(world, a)), d.health, ddef.stats.health, world.battle);
    applyDamage(d, ddef, dmg);
    gains(game, world, a, d, move, 'hit', dmg, { fresh: false });
    const fx = h.fx && [a.x + a.facing * h.fx[0], a.y + h.fx[1]];
    cue(game, 'hit', a, fx ? [fx[0], fx[1], fx[0], fx[1]] : null, { move: d.throwMove, damage: dmg, throw: true });
  }
}

/** Called when a thrown fighter's hold (and the wait for the hit drawing) ends unbroken: the throw lands. */
export function throwLands(game, world, d) {
  const a = game.players[d.throwBy];
  if (!a) return;
  const adef = world.chars[a.id];
  const ddef = world.chars[d.id];
  const move = adef.states[d.throwMove]?.move;
  if (move) {
    const dmg = gutsDamage(pct(move.damage, damageMod(world, a)), d.health, ddef.stats.health, world.battle);
    applyDamage(d, ddef, dmg);
    cashDebt(game, world, d); // a throw goes through Vow and makes the Debt come due
    gains(game, world, a, d, move, 'hit', dmg, { fresh: true });
    if (move.throwSwap && !d.throwWait) throwSwaps(a, d, move);
    const away = d.x > a.x ? 1 : -1;
    d.facing = -away;
    startSlide(d, away * move.pushbackHit, world.battle.pushbackFrames);
    const fx = move.throwFx && [a.x + a.facing * move.throwFx[0], a.y + move.throwFx[1]];
    cue(game, 'hit', a, fx ? [fx[0], fx[1], fx[0], fx[1]] : null, { move: d.throwMove, damage: dmg, throw: true });
  }
  d.throwBy = -1;
}

/** A thrown fighter who presses H in the break window (the first `throwBreak` frames of the hold) breaks the throw. */
export function checkThrowBreaks(game, world, frozen) {
  for (const d of game.players) {
    if (frozen[d.id] || d.state !== 'thrown' || d.throwBy < 0) continue;
    const window = world.chars[d.throwBy].stats.throwBreak;
    if (d.throwHeld - d.stun < window && pressedAt(d.input, BTN.H, 0)) throwTech(game, world, game.players[d.throwBy], d);
  }
}

// ---------- The hit stage ----------

/** Resolve every contact this frame, both directions at once (so trades happen). */
export function resolveHits(game, world, frozen) {
  const [a, b] = game.players;
  const snap = {};
  for (const p of game.players) snap[p.id] = { state: p.state, fr: frameOf(world.chars[p.id], p.state, p.frame) };

  const live = (p) => !frozen[p.id];
  const strikeOf = (p, q) => {
    const fp = snap[p.id].fr;
    const fq = snap[q.id].fr;
    if (!live(p) || !fp.hit.length || !fp.hitId || (p.hitsDone & (1 << fp.hitId)) || p.hitsDone === -1) return null;
    if (fq.invStrike) return null;
    const mv = world.chars[p.id].states[snap[p.id].state].move;
    if (floorBlocks(world, mv, q)) return null; // lying in a hard knockdown: OTG moves only
    if (mv?.hitRequires && !meets(p, mv.hitRequires)) return null; // e.g. only a branded opponent can be hit
    if (mv && mv.hitsAirborne === false && isAirborne(world.chars[q.id], q)) return null; // a ground-only hit
    if (mv && mv.hitsGrounded === false && !isAirborne(world.chars[q.id], q)) return null; // an air-only hit
    if (mv?.grab && !grabbable(world.chars[q.id], q)) return null;
    // The hits of a grab only ever touch the fighter being held.
    if (fp.hold && !(q.state === 'grabbed' && q.heldBy === p.id)) return null;
    // A remote hit lands wherever the opponent is: the "contact" is their body (their position if they have no hurtbox).
    if (mv?.remote) return fq.hurt[0] ? worldBox(q, fq.hurt[0]) : [q.x, q.y, q.x, q.y];
    return contact(p, fp.hit, q, fq.hurt);
  };
  const throwOf = (p, q) => {
    const fp = snap[p.id].fr;
    const fq = snap[q.id].fr;
    if (!live(p) || !fp.throw.length || fq.invThrow || p.hitsDone === -1) return null;
    if (!canBeThrown(q, world.chars[q.id])) return null;
    return contact(p, fp.throw, q, fq.throwHurt);
  };

  // Throws first: they beat strikes on the same frame. Two throws at once = a tech.
  const tA = throwOf(a, b);
  const tB = throwOf(b, a);
  if (tA && tB) { throwTech(game, world, a, b); return; }
  if (tA) { startThrow(game, world, a, b); return; }
  if (tB) { startThrow(game, world, b, a); return; }

  const sA = strikeOf(a, b);
  const sB = strikeOf(b, a);
  if (!sA && !sB) {
    // Clash: both hitboxes meet but neither reaches a hurtbox.
    const fa = snap[a.id].fr;
    const fb = snap[b.id].fr;
    const boxed = (p) => { const mv = world.chars[p.id].states[snap[p.id].state].move; return !(mv?.remote || (mv?.hitRequires && !meets(p, mv.hitRequires))); };
    const fresh = (p, f) => live(p) && f.hit.length && f.hitId && !(p.hitsDone & (1 << f.hitId)) && p.hitsDone !== -1 && boxed(p);
    if (fresh(a, fa) && fresh(b, fb)) {
      const rect = contact(a, fa.hit, b, fb.hit);
      if (rect) {
        a.hitsDone |= 1 << fa.hitId;
        b.hitsDone |= 1 << fb.hitId;
        a.contact = b.contact = CONTACT.CLASH;
        a.hitstop = b.hitstop = world.battle.clash.hitstop;
        cue(game, 'clash', a, rect);
      }
    }
    return;
  }
  // Decide both outcomes from the same snapshot, then apply: a trade hits both.
  const results = [];
  if (sA) results.push(resolveStrike(game, world, a, b, sA, snap));
  if (sB) results.push(resolveStrike(game, world, b, a, sB, snap));
  for (const r of results) applyStrike(game, world, r);
  if (results.length === 2) {
    // In a trade each fighter gets the larger hitstop of the two, so both freeze together.
    const hs = Math.max(a.hitstop, b.hitstop);
    a.hitstop = b.hitstop = hs;
  }
}
