// One fighter's frame, in stages the game runs for both fighters together (see game.js step()):
//   advanceAndDecide  -> timeline + input decisions (positions don't change, so both fighters see the same world)
//   move              -> one-shot events, physics, pushback slide
//   land              -> touching the ground ends air states
// All fighter data lives on the player object in the game state; the character definition is read-only.

import { BTN, readMotion, pressedWithin, relDirAt, dirMotionNow, chordWithin, motionAt, held as isHeld } from './input.js';
import { pct, px } from './fixed.js';
import { createRelic, relicAction } from './relic.js';
import { createPuppet, puppetAction } from './puppet.js';
import { createMoon, moonSpawn, useMoon } from './moon.js';

export const CONTACT = { NONE: 0, HIT: 1, BLOCK: 2, CLASH: 3 };
const BTN_INDEX = { L: 0, M: 1, H: 2, S: 3, R: 4 };
const ATTACK = ['L', 'M', 'H'];
/** Is the Rite gauge unlimited right now (the character's `unlimitedWhile` var is running)? */
export const riteUnlimited = (p, def) => !!def.rite?.gauge?.unlimitedWhile && (p.vars[def.rite.gauge.unlimitedWhile] | 0) > 0;

/** Frames the next Rite bar takes to refill (fastWhile: while that var of the fighter's runs, its own shorter time). */
const riteNeed = (p, g) => (g.fastWhile && (p.vars[g.fastWhile.var] | 0) > 0 ? g.fastWhile.rechargeFrames : g.rechargeFrames);

/** The Rite gauge refills one bar at a time, each taking rechargeFrames, up to the fighter's max (a Cashout lowers it). */
export function tickRite(p, def) {
  const g = def.rite?.gauge;
  if (!g) return;
  if (p.rite >= p.riteMax) { p.rite = p.riteMax; p.riteTimer = 0; return; }
  if (++p.riteTimer >= riteNeed(p, g)) { p.rite++; p.riteTimer = 0; }
}

/** Spend Rite bars (none while the gauge is unlimited). */
function spendRite(p, def, n) {
  if (!riteUnlimited(p, def)) p.rite = Math.max(0, p.rite - n);
}

/** Give back part of a Rite bar (pctOfBar out of 10000): it goes into the bar that is refilling. */
export function refundRite(p, def, pctOfBar) {
  const g = def.rite?.gauge;
  if (!g || p.rite >= p.riteMax || pctOfBar <= 0) return;
  const need = riteNeed(p, g);
  p.riteTimer += Math.trunc((need * pctOfBar) / 10000);
  if (p.riteTimer >= need) { p.rite++; p.riteTimer = p.rite >= p.riteMax ? 0 : p.riteTimer - need; }
}

/** Does the fighter have n Rite bars to spend (or an unlimited gauge)? */
const hasRite = (p, def, n) => n <= 0 || riteUnlimited(p, def) || p.rite >= n;

/** Hitstun states a fighter can tech out of once the combo has run past combo.json techOutAt. */
const TECH_OUT_STATES = new Set(['hitStand', 'hitStandHeavy', 'hitCrouch', 'hitAir', 'hitLaunch', 'hitBounce', 'hitSpin', 'hitTumble', 'slide', 'crumple']);

/**
 * The knockdown a fall ends in: the hard one (lying still, an OTG move can pick the fighter up) or the soft one
 * (a button gets them up early). The last hit decides (p.kd); a hit that names neither leaves it to the rule in
 * combo.json. Once the combo has used its OTG, every knockdown is the soft one.
 */
export function fallState(p, world) {
  const H = world.combo.hit;
  const hard = p.kd === 1 || (p.kd === 0 && H.landing === 'hardKD');
  return hard && !(p.combo && p.combo.otg > 0) ? 'knockdown' : 'knockdownSoft';
}

/** Fighter fields, merged into a player object. */
export function createFighter(def, side, x) {
  return {
    char: def.id,
    x,
    y: 0,
    vx: 0,
    vy: 0,
    facing: side === 0 ? 1 : -1,
    state: 'idle',
    frame: 0,
    stateTime: 0, // frames spent in the current state, loops included (held stances time out on it)
    stun: 0,
    hitstop: 0,
    freezeAge: 0, // hitstop frames since this fighter last acted: presses made during hitstop stay buffered
    health: def.stats.health,
    contact: CONTACT.NONE,
    hitsDone: 0, // bitmask of this move's hit ids that already connected (multi-hit moves)
    forceCounter: 0, // training only: 1 = every hit on this fighter is a counter hit, 2 = a Witness counter (0 in real play)
    armorUsed: 0,
    consumed: [-1, -1, -1, -1, -1], // game frame of the last press used per button, so one press = one move
    viaCancel: 0, // 1 = the current move was cancelled into (not started from a free state)
    string: {}, // reverse beat: how many times each normal has come out in the current string of chained normals
    debt: 0, // Vow: damage absorbed and still owed (health units)
    debtRate: 0, // how much of it drains away per frame once Vow is over
    atkFrame: -1000, // the last game frame this fighter was in an attack's active or recovery frames
    rite: def.rite?.gauge ? def.rite.gauge.charges : 0, // Rite meter: bars ready
    riteMax: def.rite?.gauge ? def.rite.gauge.charges : 0, // the most bars it holds this round (each Cashout lowers it)
    riteTimer: 0, // frames into refilling the next bar
    riteful: 0, // frames left of the Riteful state (after a Rite Cancel: the next special is its Riteful version)
    rcOk: 0, // 1 = the current move was cancelled into from a normal or special that had touched (a Rite Cancel can still take over in its first frames)
    cmdBtns: '', // the buttons of the command that started the current move ('' = not started by a command)
    hitFrame: -1, // the state frame on which this fighter's current move last hit with its body (the Forward Rite Cancel's window)
    vault: 0, // the Forward Rite Cancel's jump: 0 none, 1 going through the opponent (can't act), 2 past them, still steered to arrival
    vaultT: 0, // frames into it
    vaultEnd: 0, // the frame he arrives (steering ends)
    vaultDir: 0, // the side he jumps toward (+1 right, -1 left)
    vaultVy: 0, // its upward speed (units/frame)
    vaultState: '', // the jump state it uses (anything else ends it)
    jumpDir: 8,
    airJumpsUsed: 0,
    airDashesUsed: 0,
    airUsed: [], // `perJump` groups already used this jump
    slide: 0, // pushback still to travel (signed, units), spread over slideLeft frames
    slideLeft: 0,
    slid: 0, // how far the slide moved the fighter this frame (for corner transfer)
    skid: 0, // the dash skid still being carried (signed, units/frame; skidInto)
    airHits: 0, // air momentum: air-to-air hits landed this combo (each shrinks the next lift); 0 on landing / combo end
    airPushed: 0, // 1 = an air normal pushed him forward this jump (his forward speed outlasts the landing)
    landKeep: 0, // frames his landing still carries landVx (units/frame, signed)
    landVx: 0,
    combo: null, // while this fighter is being comboed: { hits, damage, time, scale, used: { moveId: n }, wb, gb }
    lastCombo: null, // the last finished combo against this fighter (for the HUD and training mode)
    wbX: 0, // pending wall bounce (rebound speed, units; 0 = none)
    wbY: 0,
    gbY: 0, // pending ground bounce (upward speed, units; 0 = none)
    kd: 0, // the knockdown the last hit asked for: 0 = the system's, 1 = hard, 2 = soft
    slideV: 0, // pending slide: the speed the fighter skids at once they reach the ground (signed, units; 0 = none)
    slideT: 0, // and for how many frames
    throwBy: -1, // while being thrown: the attacker's id
    heldBy: -1, // while in `grabbed` or carried (a `carry` move): the id of the fighter holding them
    throwMove: '',
    throwWait: 0, // frames this throw waits after the hold before it hits (the move's throwHit)
    throwHeld: 0, // how long the hold of the throw this fighter is in lasts (the break window is its first frames)
    meter: def.meterStart ?? 0, // Devotion, game units (one point is 100 units; a bar is 10000)
    spGain: 0, // Devotion the current move gave for being a special (taken back if it turns into its EX version)
    burst: 0, // burst gauge (set from burst.json when the game is created)
    gauge: def.mechanic?.gauge ? def.mechanic.gauge.start : 0, // the character mechanic's gauge
    vars: Object.fromEntries(Object.entries(def.mechanic?.vars || {}).map(([k, v]) => [k, v.start])), // its counters
    varIdle: {}, // for vars that drain: frames since each last went up
    ...(def.relic ? { relic: createRelic() } : {}), // a character with a relic (Avner's lantern): its state (relic.js)
    ...(def.puppet ? { puppet: createPuppet(def, { x, y: 0, facing: side === 0 ? 1 : -1 }) } : {}), // a character with a puppet (Largos's imp): its state (puppet.js)
    ...(def.moon ? { moon: createMoon() } : {}), // a character who draws a Moon (Avner's Moon kit): its state (moon.js)
  };
}

// ---------- Resources: meter, the mechanic gauge and vars ----------

const clampTo = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/** Add meter / gauge / vars, clamped to their limits. r = { meter, gauge, vars: { name: n } } */
export function applyResources(p, def, r) {
  if (!r) return;
  if (r.meter) p.meter = clampTo(p.meter + r.meter, 0, def.meterMax);
  const g = def.mechanic?.gauge;
  if (g && r.gauge) p.gauge = clampTo(p.gauge + r.gauge, 0, g.max);
  for (const [k, n] of Object.entries(r.vars || {})) {
    const v = def.mechanic.vars[k];
    if (v) p.vars[k] = clampTo(p.vars[k] + n, v.min, v.max);
    if (v && v.drain && n > 0) p.varIdle[k] = 0;
  }
}

/** Vars that drain: after `after` frames without going up, the var drops by `by` (and again every `after` frames). */
export function tickDrains(p, def) {
  for (const [k, v] of Object.entries(def.mechanic.vars)) {
    if (!v.drain) continue;
    if (p.vars[k] <= v.min) { p.varIdle[k] = 0; continue; }
    const idle = (p.varIdle[k] | 0) + 1;
    if (idle >= v.drain.after) { p.vars[k] = clampTo(p.vars[k] - v.drain.by, v.min, v.max); p.varIdle[k] = 0; } else p.varIdle[k] = idle;
  }
}

/**
 * Give a fighter Devotion from a named source. `give` = it came from the Give side (attacking): the opponent's
 * current combo keeps the total, because Absolve wipes it. The combo it belongs to (the opponent's for Give, the
 * fighter's own for Take) also keeps a tally per source, for the training readouts. Returns what was actually
 * gained (the meter may be full).
 */
export function gainDevotion(game, p, def, amount, source, give = false) {
  if (amount <= 0) return 0;
  const before = p.meter;
  applyResources(p, def, { meter: amount });
  const got = p.meter - before;
  if (got > 0) {
    const c = give ? game.players[1 - p.id].combo : p.combo;
    if (c) {
      if (give) c.gave += got;
      c.by[source] = (c.by[source] || 0) + got;
    }
  }
  return got;
}

/** Do the fighter's resources satisfy a requirement { meter, gauge, vars: { name: [min, max] or min } }? */
export function meets(p, req) {
  if (!req) return true;
  if (req.held && !isHeld(p.input, BTN[req.held])) return false;
  if (req.looped && p.stateTime <= p.frame) return false; // only once a looping state has come round (not on entry)
  if (p.meter < (req.meter | 0) || p.gauge < (req.gauge | 0)) return false;
  for (const [k, range] of Object.entries(req.vars || {})) {
    const [lo, hi] = Array.isArray(range) ? range : [range, Infinity];
    const v = p.vars[k] ?? 0;
    if (v < lo || v > hi) return false;
  }
  return true;
}

/** Can the fighter pay a cost { meter, gauge, vars: { name: n } }? */
function affords(p, cost) {
  if (!cost) return true;
  if (p.meter < cost.meter || p.gauge < cost.gauge) return false;
  for (const [k, n] of Object.entries(cost.vars)) if ((p.vars[k] ?? 0) < n) return false;
  return true;
}

const negate = (cost) => ({ meter: -cost.meter, gauge: -cost.gauge, vars: Object.fromEntries(Object.entries(cost.vars).map(([k, n]) => [k, -n])) });

export const isAirborne = (def, p) => def.states[p.state].stance === 'air';

/** Is fighter p inside a projectile's zone (a light cast on the ground)? box = [x, y, w, h] from the projectile, y from the floor. */
export const inZone = (pr, zone, p) => p.x >= pr.x + zone.box[0] && p.x <= pr.x + zone.box[0] + zone.box[2] && p.y >= zone.box[1] && p.y <= zone.box[1] + zone.box[3];

/** Switch state. Velocity rules: ground states stop the fighter unless the state keeps velocity. */
/** The rules of the first var with a `mode` that is running (a super's install), or null. */
export function modeOf(p, def) {
  const vars = def.mechanic?.vars;
  if (!vars) return null;
  for (const k in vars) if (vars[k].mode && p.vars[k] > 0) return vars[k].mode;
  return null;
}
/** The state that starts in place of `name` under the running mode (the same name when none replaces it). */
export function modeState(p, def, name) {
  const m = modeOf(p, def);
  return (m && m.states[name]) || name;
}

export function enterState(p, def, name) {
  name = modeState(p, def, name);
  const st = def.states[name];
  if (!st) throw new Error(`${def.id}: no state ${name}`);
  // Leaving a move that never touched anyone: the move's on-whiff effects (a whiff builds no Devotion). Not when
  // the fighter is knocked out of it by a hit, a block or a throw: that's an interruption, not a whiff.
  const old = def.states[p.state]?.move;
  if (old && p.contact === CONTACT.NONE && p.hitsDone === 0 && !st.stun && !st.throwVictim) applyResources(p, def, old.onWhiff);
  p.skid = skidInto(p, def, p.state, name, st);
  if (p.vault && name !== p.vaultState) p.vault = 0; // hit, an air move, landing: the Forward Rite Cancel's jump is over
  p.state = name;
  p.frame = 0;
  p.stateTime = 0;
  p.rcOk = 0;
  p.cmdBtns = '';
  p.contact = CONTACT.NONE;
  p.hitFrame = -1;
  p.hitsDone = 0;
  p.armorUsed = 0;
  if (!st.keepVel && st.stance !== 'air') { p.vx = 0; p.vy = 0; }
  if (st.stun || st.throwVictim) p.landKeep = 0; // hit or thrown: the landing slide is over
  // Air normal momentum: on its first frame, hit or not, a forward push, his forward speed capped.
  const AM = def.airMomentum, am = st.move?.airMomentum;
  if (AM && am && st.stance === 'air') {
    p.vx += am.push * p.facing;
    if (p.vx * p.facing > AM.max) p.vx = AM.max * p.facing;
    p.airPushed = 1;
  }
}

/**
 * The dash skid (Jay, Nov 29): a forward dash that ends, or a ground normal cancelled out of it, keeps a little
 * speed (stat dashSkid, units/frame) that is lost over the next frames (move()). It carries on through dashStop and
 * into idle, crouch and ground normals that don't move by themselves; anything else ends it.
 */
function skidInto(p, def, from, name, st) {
  const S = def.stats.dashSkid;
  if (!S || st.stance === 'air' || st.ownVel) return 0;
  // idle and crouch are free ground states without a velocity of their own (walking has one, so it ends the skid)
  if (!(name === 'dashStop' || st.free || st.kind === 'normal')) return 0;
  if (from === 'dashF' && (name === 'dashStop' || st.kind === 'normal')) return p.facing * S;
  return p.skid || 0;
}

/** Fire the one-shot events of the fighter's current frame. */
export function fireOnEnter(game, p, def, world) {
  const st = def.states[p.state];
  const shots = st.onEnter[p.frame < st.onEnter.length ? p.frame : st.onEnter.length - 1];
  if (!shots || !shots.length) return;
  // An event's `when` is judged once, before its first one-shot runs (its own addVar can't stop its setVar).
  let judged = null;
  for (const s of shots) {
    if (s.when) {
      judged ??= new Map();
      if (!judged.has(s.when)) judged.set(s.when, meets(p, s.when));
      if (!judged.get(s.when)) continue;
    }
    const v = s.value;
    switch (s.type) {
      case 'vel':
        if (v.x !== undefined) p.vx = v.x * p.facing;
        if (v.y !== undefined) p.vy = v.y;
        break;
      case 'addVel':
        if (v.x !== undefined) p.vx += v.x * p.facing;
        if (v.y !== undefined) p.vy += v.y;
        break;
      case 'velScale':
        if (v.x !== undefined) p.vx = pct(p.vx, v.x);
        if (v.y !== undefined) p.vy = pct(p.vy, v.y);
        break;
      case 'jump': {
        // Three jump kinds, each with its own numbers: normal, super, air (double jump).
        const s2 = def.stats;
        const k = v === 'super' ? 'superJump' : v === 'air' ? 'airJump' : 'jump';
        const d = p.jumpDir;
        p.vy = s2[`${k}Up`];
        p.vx = (d === 9 ? s2[`${k}Forward`] : d === 7 ? -s2[`${k}Back`] : 0) * p.facing;
        break;
      }
      case 'sound':
      case 'fx':
        game.cues.push({ p: p.id, type: s.type, name: v, x: p.x, y: p.y, facing: p.facing });
        break;
      case 'superFlash':
        // The whole game freezes for v frames (the screen dims); presses made meanwhile stay buffered.
        game.flash = v;
        game.flashBy = p.id;
        game.cues.push({ p: p.id, type: 'superflash', frames: v, x: p.x, y: p.y });
        break;
      case 'meter':
        applyResources(p, def, { meter: v });
        break;
      case 'gauge':
        applyResources(p, def, { gauge: v });
        break;
      case 'addVar':
        applyResources(p, def, { vars: v });
        break;
      case 'toOpponent': {
        // Slide to the opponent, stopping v.to units in front of them (Lightstep). Pushboxes still keep the two apart.
        const o = game.players[1 - p.id];
        const gap = o.x - p.x;
        const dir = gap === 0 ? p.facing : gap > 0 ? 1 : -1;
        const dist = (gap < 0 ? -gap : gap) - v.to;
        startSlide(p, dist > 0 ? dir * dist : 0, v.frames);
        break;
      }
      case 'spawn':
        // A projectile: its own object in the game state from here on (see combat.js). v: its name, or
        // { name, x, y, under, wait, byVar } (spawnProjectile).
        spawnProjectile(game, world, p, def, v);
        break;
      case 'warp': {
        // An instant move: a step, to the far side of the opponent, or trading places with them.
        const o = game.players[1 - p.id];
        const fx = p.x, fy = p.y;
        // toMoon (Moonstep): out of his Moon, on the floor under it, facing the opponent; the Moon is used up.
        // With no Moon out he stays where he is.
        if (v.toMoon) {
          if (!p.moon?.on) break;
          p.x = p.moon.x; p.y = 0; p.vx = 0; p.vy = 0; p.slide = 0; p.slideLeft = 0;
          p.facing = o.x > p.x ? 1 : o.x < p.x ? -1 : p.facing;
          useMoon(game, world, p, 'step', 1);
          game.cues.push({ p: p.id, type: 'warp', fromX: fx, fromY: fy, x: p.x, y: p.y, facing: p.facing, toMoon: 1 });
          break;
        }
        const behind = v.behind || (!!v.behindIf && (p.vars[v.behindIf] | 0) > 0);
        if (v.swap) { p.x = o.x; o.x = fx; }
        else if (behind) {
          p.x = o.x + (o.x > p.x ? 1 : o.x < p.x ? -1 : p.facing) * v.gap;
          if (v.above !== null) { p.y = o.y + (o.y > 0 && v.aboveAir !== null ? v.aboveAir : v.above); p.vx = 0; p.vy = 0; }
        }
        else {
          let to = p.x + p.facing * v.x;
          // stop: a forward step never carries him through a grounded opponent; it ends that far in front of them.
          if (v.stop > 0 && v.x > 0 && o.y <= 0 && (o.x - p.x) * p.facing > 0) {
            const limit = o.x - p.facing * v.stop;
            if ((to - limit) * p.facing > 0) to = (limit - p.x) * p.facing > 0 ? limit : p.x;
          }
          p.x = to; p.y = Math.max(0, p.y + v.y);
          // face: a step that ends on the other side of the opponent turns him to face them (nothing else turns a fighter in the air).
          if (v.face && (o.x - fx) * (o.x - p.x) < 0) p.facing = o.x > p.x ? 1 : -1;
        }
        if (v.swap || behind) {
          p.facing = o.x > p.x ? 1 : o.x < p.x ? -1 : p.facing;
          if (v.swap && world.chars[o.id].states[o.state].free) o.facing = -p.facing;
          p.slide = 0; p.slideLeft = 0;
        }
        game.cues.push({ p: p.id, type: 'warp', fromX: fx, fromY: fy, x: p.x, y: p.y, facing: p.facing });
        break;
      }
      case 'wakeTraps': {
        // Every waiting trap of those kinds the fighter owns wakes now (as if the opponent had come near it).
        for (const q of game.projectiles) if (q.owner === p.id && v.includes(q.kind) && !q.end && q.woke < 0) q.woke = q.age;
        break;
      }
      case 'detonate': {
        // The fighter's burst projectiles of this kind burst v.collapse frames from now, at the strength the owner's
        // var gives them now. Those close together burst as one, bigger.
        const d = def.projectiles[v.name];
        const B = d.burst;
        const list = game.projectiles.filter((q) => q.owner === p.id && q.kind === v.name && !q.end && !q.hit && q.age < q.boom + B.delay + B.active);
        const lv = B.scale ? Math.trunc((p.vars[B.scale.var] | 0) / B.scale.per) : 0;
        const done = new Set();
        for (const q of list) {
          if (done.has(q)) continue;
          // Everything joined to q through neighbours within the gap.
          const group = [q];
          done.add(q);
          if (B.resonate) {
            for (let i = 0; i < group.length; i++) {
              for (const r of list) {
                if (done.has(r)) continue;
                const dx = r.x - group[i].x, dy = r.y - group[i].y;
                if ((dx < 0 ? -dx : dx) <= B.resonate.gap && (dy < 0 ? -dy : dy) <= B.resonate.gap) { group.push(r); done.add(r); }
              }
            }
          }
          const many = group.length > 1;
          if (many) {
            q.x = Math.trunc(group.reduce((s, r) => s + r.x, 0) / group.length);
            q.y = Math.trunc(group.reduce((s, r) => s + r.y, 0) / group.length);
            for (const r of group) if (r !== q) r.end = 1;
          }
          q.lv = lv;
          q.size = pct(10000 + lv * (B.scale ? B.scale.sizePct : 0), many ? B.resonate.pct : 10000);
          q.dmg = pct(10000 + lv * (B.scale ? B.scale.damagePct : 0), many ? B.resonate.pct : 10000);
          q.fuse = q.age;
          q.boom = q.age + v.collapse;
          q.joined = many ? group.length : 0;
        }
        game.cues.push({ p: p.id, type: 'detonate', name: v.name, count: list.length, x: p.x, y: p.y });
        break;
      }
      case 'endProjectile':
        // The fighter's own projectiles of this kind end this frame (resolveProjectiles removes them).
        for (const pr of game.projectiles) if (pr.owner === p.id && pr.kind === v) pr.end = 1;
        break;
      case 'puppet':
        // The character's puppet carries out one of its named orders (puppet.js): a throw, a lunge, holding a post.
        puppetAction(game, p, def, world, v);
        break;
      case 'relic':
        // The character's relic does one of its named actions (relic.js): set it down, recall it, swing it, pulse it.
        relicAction(game, p, def, world, v);
        break;
      case 'moon':
        // The Rite draws the Moon at one of its placements (moon.js): "5R", "2R", "6R" or "JR".
        moonSpawn(game, p, def, world, v);
        break;
      case 'setVar':
        for (const [k, n] of Object.entries(v)) {
          const d = def.mechanic.vars[k];
          if (d) p.vars[k] = clampTo(n, d.min, d.max);
        }
        break;
    }
  }
}

/** Is a command's direction/stance satisfied right now? */
function stanceOk(cmd, def, p, dir) {
  if (cmd.air !== isAirborne(def, p)) return false;
  if (cmd.motion || cmd.anyDir) return true;
  const d = cmd.dir;
  if (d === '5') return cmd.air ? true : dir >= 4; // any non-down
  if (d === '2') return dir <= 3;
  return String(dir) === d;
}

/**
 * Is this command's input there? Returns the press frame per button used ({ L: frame, ... }) or null.
 * One button: the usual press (or release, for negative edge) within the buffer, after the motion if any.
 * Several buttons (a chord, e.g. EX 236LS): all pressed within chordWindow frames of each other.
 */
// reuse = button letters whose press may be used again although the move being replaced already used it (EX
// upgrades, and an S launcher swapped for what the attack button pressed with it asks for).
function commandInput(game, p, cmd, world, buffer, reuse = '') {
  const inp = p.input;
  const rules = world.input;
  if (cmd.buttons.length === 1) {
    const b = cmd.buttons;
    const age = cmd.motion
      ? readMotion(inp, rules, cmd.motion, BTN[b], p.facing, { negativeEdge: cmd.negativeEdge, pressBuffer: buffer })
      : pressedWithin(inp, BTN[b], buffer, cmd.negativeEdge);
    if (age < 0) return null;
    const f = game.frame - age;
    return f < p.consumed[BTN_INDEX[b]] || (f === p.consumed[BTN_INDEX[b]] && !reuse.includes(b)) ? null : { [b]: f };
  }
  const bs = [...cmd.buttons];
  const ch = chordWithin(inp, bs.map((b) => BTN[b]), buffer, rules.chordWindow ?? 3);
  if (!ch) return null;
  if (cmd.motion && !motionAt(inp, rules, cmd.motion, p.facing, Math.max(...ch.ages))) return null;
  const out = {};
  for (let i = 0; i < bs.length; i++) {
    const f = game.frame - ch.ages[i];
    const used = p.consumed[BTN_INDEX[bs[i]]];
    if (f < used || (f === used && !reuse.includes(bs[i]))) return null;
    out[bs[i]] = f;
  }
  return out;
}

/**
 * Find the command to start this frame, if any. `allowed(cmd)` filters by cancel rules.
 *
 * S next to an attack button: S pressed within chordWindow frames of L, M or H is never the S move. With a motion
 * the pair is the EX version (a two-button command, found first); otherwise the attack button's own move comes out
 * and the S press is used up with it. The S move only comes out if nothing the attack button asks for can.
 */
function pickCommand(game, p, def, world, allowed, reuse = '') {
  const inp = p.input;
  const cw = world.input.chordWindow ?? 3;
  const buffer = Math.max(world.input.pressBuffer, def.states[p.state]?.bufferAll ? p.stateTime + 1 : 0) + p.freezeAge;
  const dir = relDirAt(inp, 0, p.facing);
  const sAge = pressedWithin(inp, BTN.S, buffer + cw);
  const sFrame = game.frame - sAge;
  const sFree = sAge >= 0 && sFrame > p.consumed[BTN_INDEX.S];
  const near = (f) => (f > sFrame ? f - sFrame : sFrame - f) <= cw;
  const withAttack = sAge >= 0 && ATTACK.some((b) => {
    const a = pressedWithin(inp, BTN[b], buffer + cw);
    return a >= 0 && game.frame - a > p.consumed[BTN_INDEX[b]] && near(game.frame - a);
  });
  for (const pass of withAttack ? [0, 1] : [1]) {
    for (const cmd of def.commands) {
      if (pass === 0 && cmd.buttons === 'S' && !cmd.motion) continue; // first, everything but the plain S moves
      if (!allowed(cmd) || !stanceOk(cmd, def, p, dir)) continue;
      if (!affords(p, cmd.cost) || !meets(p, cmd.requires)) continue;
      if (!riteAffords(p, def, world, cmd)) continue;
      if (cmd.perCombo && overCombo(game.players[1 - p.id], cmd)) continue;
      if (cmd.throw && !throwInRange(game, p, def, world, cmd)) continue;
      if (cmd.oneAtATime && game.projectiles.some((q) => q.owner === p.id && cmd.oneAtATime.includes(q.kind))) continue;
      if (cmd.perJump && p.airUsed.includes(cmd.perJump)) continue;
      if (cmd.needsOut && !game.projectiles.some((q) => q.owner === p.id && q.kind === cmd.needsOut && !q.end)) continue;
      const presses = commandInput(game, p, cmd, world, buffer, reuse);
      if (!presses) continue;
      // An attack button's move takes the S pressed with it along, so that S can't start anything later.
      if (sFree && presses.S === undefined && ATTACK.some((b) => presses[b] !== undefined && near(presses[b]))) presses.S = sFrame;
      return { cmd, presses };
    }
  }
  return null;
}

/** What a command costs in Rite bars: a Rite move 1, the parry rite.parryCost, the Cashout rite.cashout.cost. */
function riteCost(world, cmd) {
  const RS = world.sys.rite;
  if (cmd.cashout) return RS ? RS.cashout.cost : 0;
  if (cmd.kind === 'parry') return RS ? RS.parryCost : 0;
  return cmd.rite ? 1 : 0;
}

/**
 * Can the fighter pay the command's Rite bars? The Cashout also needs every bar full and the max still at its cost
 * or more (an unlimited gauge doesn't make it free: it is the character's last resort, paid in max bars).
 */
function riteAffords(p, def, world, cmd) {
  if (cmd.cashout) {
    const RS = world.sys.rite;
    return !!RS && !!def.rite?.gauge && p.riteMax >= RS.cashout.cost && p.rite >= p.riteMax;
  }
  return hasRite(p, def, riteCost(world, cmd));
}

/** The opponent's current combo already took this move as many times as it's allowed. */
/** Reverse beat's limit: a normal already used its share of times in this string of chained normals. */
function usedUp(p, cmd, world) {
  const rule = world.combo.chainUses;
  if (!rule || cmd.kind !== 'normal') return false;
  return (p.string[cmd.move] || 0) >= (rule[cmd.buttons] ?? rule.default ?? 1);
}
const overCombo = (o, cmd) => !!o.combo && (o.combo.used[cmd.move] || 0) >= cmd.perCombo;

/**
 * Would this throw grab the opponent as they stand right now? A throw command only comes out in range of an
 * opponent who can be thrown; otherwise the input falls through to the next command it matches (4H: back throw up
 * close, the Back Heavy strike from farther away), so a throw never whiffs by accident.
 */
function throwInRange(game, p, def, world, cmd) {
  const o = game.players[1 - p.id];
  const ost = world.chars[o.id].states[o.state];
  if (ost.stance === 'air' || ost.stun || o.y !== 0) return false; // the same rule the grab itself uses (combat.js)
  const fo = ost.frames[o.frame < ost.frames.length ? o.frame : ost.frames.length - 1];
  if (fo.invThrow) return false;
  const st = def.states[cmd.move];
  const grab = st.frames[Math.min(st.move.startup - 1, st.frames.length - 1)].throw;
  const span = (q, [x, y, w, h]) => {
    const l = q.facing > 0 ? q.x + x : q.x - x - w;
    return [l, q.y + y, l + w, q.y + y + h];
  };
  for (const tb of grab) {
    const a = span(p, tb);
    for (const hb of fo.throwHurt) {
      const b = span(o, hb);
      if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) return true;
    }
  }
  return false;
}

/**
 * Start a command's move: mark its presses used and pay its cost. In the Riteful state a special (not a Rite move)
 * comes out as its Riteful version when it has one, and uses the state up either way.
 */
function startCommand(game, p, def, world, pick, viaCancel = p.viaCancel) {
  const old = def.states[p.state];
  // A Rite Cancel can still take over this move in its first frames if it was cancelled out of a normal or special
  // that had touched (the R+S chord's second button arriving a frame or two late).
  const rcOk = viaCancel && (old.kind === 'normal' || old.kind === 'special') && p.contact !== CONTACT.NONE ? 1 : 0;
  // A string is normals chained one into the next. Anything else before this move starts a new one.
  if (!viaCancel || old.kind !== 'normal') p.string = {};
  if (pick.cmd.kind === 'normal') p.string[pick.cmd.move] = (p.string[pick.cmd.move] || 0) + 1;
  p.viaCancel = viaCancel ? 1 : 0;
  for (const [b, f] of Object.entries(pick.presses)) p.consumed[BTN_INDEX[b]] = f;
  if (pick.cmd.perJump && !p.airUsed.includes(pick.cmd.perJump)) p.airUsed.push(pick.cmd.perJump);
  let to = pick.to ?? pick.cmd.move;
  let riteful = false;
  if (p.riteful > 0 && pick.cmd.kind === 'special' && !pick.cmd.riteMove && !pick.cmd.cashout) {
    p.riteful = 0;
    if (!pick.to && def.states[`${pick.cmd.move}_rf`]) { to = `${pick.cmd.move}_rf`; riteful = true; }
  }
  enterState(p, def, to);
  p.rcOk = rcOk;
  p.cmdBtns = pick.cmd.buttons;
  applyResources(p, def, negate(pick.cmd.cost));
  if (pick.cmd.cashout) {
    // The Cashout: its bars, and the max comes down for the rest of the round.
    const C = world.sys.rite.cashout;
    p.rite = Math.max(0, p.rite - C.cost);
    p.riteMax = Math.max(0, p.riteMax - C.maxLoss);
    p.rite = Math.min(p.rite, p.riteMax);
    p.riteTimer = 0;
    game.cues.push({ p: p.id, type: 'cashout', move: to, max: p.riteMax, x: p.x, y: p.y });
  } else spendRite(p, def, riteCost(world, pick.cmd)); // a Rite move's bar, the parry's
  if (riteful) game.cues.push({ p: p.id, type: 'riteful', move: to, x: p.x, y: p.y });
  // Vow is free from neutral; cancelling a normal into it costs Devotion.
  if (pick.cmd.move === 'vow_start' && p.viaCancel) p.meter = Math.max(0, p.meter - world.sys.vow.cancelCost);
  // Doing a special move builds a little Devotion (not one paid for with Devotion, like War'Teun's Swap: as the EX was).
  const mv = def.states[to].move;
  p.spGain = mv.kind === 'special' && !pick.cmd.cost.meter ? gainDevotion(game, p, def, world.meter?.gain.special ?? 0, 'special', true) : 0;
}

/** The R+S chord of a Rite Cancel, its presses unused (reuse: letters a move being replaced already used). */
function riteChord(game, p, world, reuse = '') {
  const cw = world.input.chordWindow ?? 3;
  const ch = chordWithin(p.input, [BTN.R, BTN.S], world.input.pressBuffer + p.freezeAge, cw);
  if (!ch) return null;
  const f = [game.frame - ch.ages[0], game.frame - ch.ages[1]];
  const used = [p.consumed[BTN_INDEX.R], p.consumed[BTN_INDEX.S]];
  for (let i = 0; i < 2; i++) if (f[i] < used[i] || (f[i] === used[i] && !reuse.includes('RS'[i]))) return null;
  return f;
}

/**
 * Rite Cancel (Jay, Dec 4): R+S during a normal or special that has hit or been blocked. Costs rite.cancel.cost
 * bars; both fighters freeze rite.cancel.freeze frames (so the advantage is what it was); the canceller is free at
 * once (standing, or falling in the air, keeping its speed) and Riteful for rite.cancel.window frames. If the move
 * it cancels was itself started a frame or two ago by R or S out of such a move (the chord's other button came
 * late), it takes over from that move and refunds it. On a whiff (Jay, Dec 5; rite.cancel.whiff, null = not
 * allowed): a normal or special that has touched nothing can be cancelled too, for whiff.cost bars, Riteful only if
 * whiff.riteful, the opponent frozen only if whiff.freezeOpponent; its cue says whiff (drawn green). Returns true when
 * it happened.
 */
function riteCancel(game, p, opp, def, world, st) {
  const RS = world.sys.rite;
  if (!RS || !def.rite?.gauge) return false;
  const kindOk = st.kind === 'normal' || st.kind === 'special';
  // (Or the state such a move handed over to when it hit or was blocked: j.S's crashFall. It keeps the contact.)
  const direct = p.contact !== CONTACT.NONE && ((kindOk && !!st.move) || !!st.handOff);
  const late = !direct && kindOk && p.rcOk === 1 && p.frame <= (world.input.chordWindow ?? 3) && /[RS]/.test(p.cmdBtns);
  const whiff = !direct && !late && !!RS.cancel.whiff && kindOk && !!st.move && p.contact === CONTACT.NONE;
  if (!direct && !late && !whiff) return false;
  const cost = whiff ? RS.cancel.whiff.cost : RS.cancel.cost;
  // The move the first button started gives its Rite bar back when the cancel takes over from it.
  const cmd = late ? def.commands.find((c) => c.move === p.state || `${c.move}_rf` === p.state) : null;
  const back = cmd && !riteUnlimited(p, def) ? riteCost(world, cmd) : 0;
  if (!riteUnlimited(p, def) && p.rite + back < cost) return false;
  const presses = riteChord(game, p, world, late ? p.cmdBtns : '');
  if (!presses) return false;
  if (late) {
    // Take back that move: its costs, its Rite bar, its Devotion for being a special.
    applyResources(p, def, st.move.cost);
    p.rite = Math.min(p.riteMax, p.rite + back);
    undoSpecialGain(game, p);
  }
  const F = direct && p.contact === CONTACT.HIT ? RS.cancel.forward : null;
  const fwd = F && forwardRite(game, p, opp, world, F, presses);
  p.consumed[BTN_INDEX.R] = presses[0];
  p.consumed[BTN_INDEX.S] = presses[1];
  spendRite(p, def, cost);
  const air = isAirborne(def, p);
  p.contact = CONTACT.HIT; // no on-whiff effects for the cancelled move
  enterState(p, def, air ? 'fall' : 'idle');
  // Momentum (Jay, Dec 5: full stop): 'stop' = no speed left, in the air he falls straight down from where he is;
  // 'rising' = only the upward part is cut; 'keep' = the move's speed carries on.
  const mo = RS.cancel.momentum;
  if (mo === 'stop') { p.vx = 0; p.vy = 0; p.skid = 0; p.landKeep = 0; p.landVx = 0; }
  else if (mo === 'rising' && p.vy > 0) p.vy = 0;
  p.viaCancel = 0;
  p.string = {};
  if (!whiff || RS.cancel.whiff.riteful) p.riteful = RS.cancel.window;
  p.hitstop = Math.max(p.hitstop, RS.cancel.freeze);
  if (!whiff || RS.cancel.whiff.freezeOpponent) opp.hitstop = Math.max(opp.hitstop, RS.cancel.freeze);
  const cue = { p: p.id, type: 'ritecancel', x: p.x, y: p.y, air, whiff };
  if (fwd) Object.assign(cue, startVault(game, p, opp, def, world, F), { forward: F.name });
  game.cues.push(cue);
  return true;
}

// ---------- The Forward Rite Cancel (Jay's brief, Dec 13; numbers in systems.json rite.cancel.forward) ----------

/**
 * Is this Rite Cancel the forward one? Decided from game state only: the move (5S), its hit (a body hit, not a
 * block, parry or whiff), how long since the hit (until F.after frames after its freeze ended; the hit's own freeze
 * is buffered by the press reading), forward held (now, or when the chord's later button was pressed) and an
 * opponent in the air in hitstun (an armoured hit or one that didn't launch is a plain cancel).
 */
function forwardRite(game, p, opp, world, F, presses) {
  if (p.state !== F.move || p.hitFrame < 0 || p.frame - p.hitFrame > F.after) return false;
  const ost = world.chars[opp.id].states[opp.state];
  if (!ost.stun || ost.stance !== 'air' || opp.heldBy >= 0) return false;
  const fwd = (d) => d === 3 || d === 6 || d === 9;
  return fwd(relDirAt(p.input, 0, p.facing)) || fwd(relDirAt(p.input, game.frame - Math.max(presses[0], presses[1]), p.facing));
}

/** His body's width and height (units): his standing hurtbox. */
function bodySize(def) {
  const b = def.stats.standHurt?.[0];
  return b ? [b[2], b[3]] : [px(76), px(171)];
}

/**
 * Start the jump (after the cancel's usual freeze): his own jump state, no pre-jump. The upward speed is set once
 * here: the one nearest his normal jump's that brings him level with the opponent when he arrives (the first frame
 * from minArrive on, still rising, that he is at or above them, else the top of his jump). The opponent's flight
 * is foreseen from their speed and the gravity on them now. If they would have less than followUp hitstun left
 * when he arrives, they get the rest (returned as `added`, with the plan, for the cue).
 */
function startVault(game, p, opp, def, world, F) {
  const odef = world.chars[opp.id];
  const g = def.stats.gravity, og = gravityOf(game, opp, odef, world);
  const [, bh] = bodySize(def);
  const tol = pct(bh, F.levelPct);
  const up = def.stats.jumpUp;
  const plan = (vy0) => {
    let y = p.y, vy = vy0, oy = opp.y, ovy = opp.vy;
    for (let t = 1; t < 240; t++) {
      y += vy; vy -= g;
      oy = Math.max(0, oy + ovy); ovy -= og;
      if ((t >= F.minArrive && y >= oy) || vy <= 0) return { t, gap: Math.abs(y - oy) };
    }
    return { t: 240, gap: Infinity };
  };
  let best = null;
  for (let d = 0; d <= 15000; d += 100) {
    for (const k of d ? [10000 + d, 10000 - d] : [10000]) {
      if (k < F.riseMinPct || k > F.riseMaxPct) continue;
      const vy0 = pct(up, k), r = plan(vy0);
      if (!best || r.gap < best.gap) best = { vy0, ...r };
      if (r.gap <= tol) { best = { vy0, ...r }; d = Infinity; break; }
    }
  }
  p.jumpDir = 9;
  enterState(p, def, 'jump');
  p.vault = 1;
  p.vaultState = p.state;
  p.vaultT = 0;
  p.vaultEnd = best.t;
  p.vaultVy = best.vy0;
  p.vaultDir = opp.x !== p.x ? Math.sign(opp.x - p.x) : p.facing;
  const added = Math.max(0, F.followUp - (opp.stun - best.t));
  opp.stun += added;
  return { arrive: best.t, rise: best.vy0, added };
}

/**
 * Each frame of the jump (in move, after its one-shot events): on its first frame his upward speed; until he arrives,
 * the forward speed that puts him `behind` past the opponent's centre on the arrival frame, worked out again every
 * frame from where they are now, capped at maxSpeed times his normal forward jump speed. On the arrival frame he
 * matches the opponent's sideways speed (staying behind them) and the steering ends; if he never got past them
 * (out of reach), he is let go there. Passing them is noticed in separate() (combat.js).
 */
function steerVault(game, p, def, world) {
  const F = world.sys.rite.cancel.forward;
  const opp = game.players[1 - p.id];
  if (p.vaultT === 0) p.vy = p.vaultVy;
  const left = p.vaultEnd - p.vaultT;
  if (left > 0) {
    const target = opp.x + p.vaultDir * pct(bodySize(def)[0], F.behindPct);
    const max = pct(def.stats.jumpForward, F.maxSpeedPct);
    const v = Math.trunc((target - p.x) / left) * p.vaultDir;
    p.vx = Math.max(0, Math.min(max, v)) * p.vaultDir;
  } else {
    if (p.vault === 2) p.vx = opp.vx;
    p.vault = 0;
  }
  p.vaultT++;
}

/** Take back what the current move gave for being a special (it is being replaced before it did anything). */
function undoSpecialGain(game, p) {
  if (!p.spGain) return;
  p.meter -= p.spGain;
  const c = game.players[1 - p.id].combo;
  if (c) { c.gave = Math.max(0, c.gave - p.spGain); c.by.special = Math.max(0, (c.by.special || 0) - p.spGain); }
  p.spGain = 0;
}

/** Cancel windows of the current state that are open on this frame for this contact. */
function openCancels(st, p) {
  const out = [];
  for (const c of st.cancels) {
    if (p.frame < c.from || p.frame > c.to) continue;
    const ok = p.contact === CONTACT.HIT ? c.hit : p.contact === CONTACT.NONE ? c.whiff : c.block; // a clash counts as block
    if (ok) out.push(c);
  }
  return out;
}

/** Decide what to do this frame: start a move, cancel, jump, crouch, walk, stand. */
function decide(game, p, opp, def, world) {
  if (p.vault === 1) return; // the Forward Rite Cancel's jump: nothing until he is past the opponent
  const st = def.states[p.state];
  const air = st.stance === 'air';
  // Rite Cancel: R+S out of a normal or special that has touched (before anything else the buttons could start).
  if (riteCancel(game, p, opp, def, world, st)) return;

  // Chord upgrade: the second button of a chord arrived a frame or two after the one-button version started.
  const ups = def.upgrades[p.state];
  if (ups && p.frame <= (world.input.chordWindow ?? 3)) {
    const buffer = world.input.pressBuffer + p.freezeAge;
    // The Rite bar the one-button version took (R before H: a Rite move, then the Cashout's chord) comes back too.
    const was = def.commands.find((c) => c.move === p.state);
    const riteBack = was && !riteUnlimited(p, def) ? Math.min(riteCost(world, was), p.riteMax - p.rite) : 0;
    for (const cmd of ups) {
      if (!meets(p, cmd.requires) || !riteAffords({ ...p, rite: p.rite + riteBack }, def, world, cmd)) continue;
      const paid = def.states[p.state].move.cost;
      // What the fighter had before the one-button version started: its cost back, and without the Devotion it
      // gave for being a special (that must never be what pays for the EX).
      const refunded = { ...p, vars: { ...p.vars }, meter: p.meter + paid.meter - p.spGain, gauge: p.gauge + paid.gauge };
      if (!affords(refunded, cmd.cost)) continue;
      if (cmd.move === 'vow_start' && p.viaCancel && refunded.meter < world.sys.vow.cancelCost) continue;
      if (cmd.kind === 'parry' && p.viaCancel) continue; // the parry starts from neutral only (parry_success is neutral)
      const presses = commandInput(game, p, cmd, world, buffer, cmd.buttons);
      if (presses) {
        // Refund the one-button version's cost (and take back its Devotion), then start the chord version.
        applyResources(p, def, paid);
        p.rite += riteBack;
        undoSpecialGain(game, p);
        p.contact = CONTACT.HIT; // no on-whiff effects for the swap
        startCommand(game, p, def, world, { cmd, presses });
        return;
      }
    }
  }

  if (st.vow) {
    // Vow's guard: no blocking, walking or jumping. Dash out (for Devotion), keep holding, or let go to strike.
    const V = world.sys.vow;
    if (p.meter >= V.dashCost) {
      const f = dirMotionNow(p.input, world.input, '66', p.facing);
      if (f || dirMotionNow(p.input, world.input, '44', p.facing)) {
        p.meter -= V.dashCost;
        enterState(p, def, f ? 'dashF' : 'backdash');
        return;
      }
    }
    const heldFor = V.startup + p.stateTime;
    if (heldFor >= V.maxHold || !(isHeld(p.input, BTN.M) || isHeld(p.input, BTN.H))) {
      enterState(p, def, heldFor < V.strikeAt ? 'vow_strike_quick' : heldFor < V.fullAt ? 'vow_strike' : 'vow_strike_full');
      game.cues.push({ p: p.id, type: 'vowrelease', held: heldFor, x: p.x, y: p.y });
    }
    return;
  }

  const cw = world.input.chordWindow ?? 3;
  if (def.sOnly.has(p.state) && p.frame <= cw && p.hitsDone === 0) {
    // The S move started, and an attack button arrived a frame or two later: the two were pressed together, so
    // S doesn't count. The S move is swapped for what the attack button asks for (the EX version with a motion and
    // the meter, else its special, else its normal). After a cancel only specials and supers may take over.
    const pick = pickCommand(game, p, def, world,
      (cmd) => cmd.neutral && cmd.buttons !== 'S' && ATTACK.some((b) => cmd.buttons.includes(b)) && (!p.viaCancel || cmd.kind !== 'normal'), 'S');
    if (pick) {
      applyResources(p, def, def.states[p.state].move.cost);
      undoSpecialGain(game, p);
      p.contact = CONTACT.HIT; // no on-whiff effects for the swap
      startCommand(game, p, def, world, pick);
      return;
    }
  }
  if (def.attackOnly.has(p.state) && p.frame <= cw) {
    // An attack button's move started and S arrived a frame or two later (and it wasn't an EX): S is ignored.
    const a = pressedWithin(p.input, BTN.S, cw + 1 + p.freezeAge);
    if (a >= 0 && game.frame - a > p.consumed[BTN_INDEX.S]) p.consumed[BTN_INDEX.S] = game.frame - a;
  }

  // A held stance: holding back steps out of it (a pressed follow-up wins, below).
  const backOut = () => {
    if (!st.onBack) return false;
    const d = relDirAt(p.input, 0, p.facing);
    if (d !== 1 && d !== 4 && d !== 7) return false;
    enterState(p, def, st.onBack);
    return true;
  };
  const windows = st.free ? null : openCancels(st, p);
  if (!st.free && !windows.length) { backOut(); return; }
  if (st.free && !air) {
    if (opp.x > p.x) p.facing = 1;
    else if (opp.x < p.x) p.facing = -1;
  }

  // A move with neutral: false only comes out of a cancel window that names it (chains, follow-ups).
  // Vow: from neutral, or cancelled from a normal wherever a special could be (that costs Devotion).
  const vowOk = world.sys.vow.enabled && (st.free
    ? true
    : st.kind === 'normal' && p.meter >= world.sys.vow.cancelCost && windows.some((w) => w.into.has('#special')));
  const allowed = st.free
    ? (cmd) => cmd.neutral && (cmd.kind !== 'vow' || vowOk)
    : (cmd) => (cmd.kind === 'vow' ? vowOk : false) || (!(st.kind === 'normal' && usedUp(p, cmd, world)) && windows.some((w) => w.into.has(cmd.move) || (cmd.neutral && w.into.has(`#${cmd.kind}`))));
  const pick = pickCommand(game, p, def, world, allowed);
  if (pick) {
    // A chase: cancelled into from a move that hit, a move with `chase` starts that state instead (no tell).
    if (!st.free && p.contact === CONTACT.HIT && pick.cmd.chase) pick.to = pick.cmd.chase;
    startCommand(game, p, def, world, pick, !st.free);
    return;
  }
  if (backOut()) return;

  const inp = p.input;
  const rules = world.input;
  const dir = relDirAt(inp, 0, p.facing);
  const freshUp = dir >= 7 && relDirAt(inp, 1, p.facing) < 7;
  const mode = modeOf(p, def);
  const canJump = !mode?.noJump && (st.free || windows.some((w) => w.into.has('#jump')));
  const canDash = st.free || windows.some((w) => w.into.has('#dash'));
  // Launcher: on hit, up goes straight into a super jump (no pre-jump), following the opponent up.
  if (!st.free && !air && dir >= 7 && !mode?.noJump && windows.some((w) => w.into.has('#superjump'))) {
    p.jumpDir = dir;
    enterState(p, def, 'superJump');
    return;
  }
  const stats = def.stats;

  if (air) {
    // Airdash (66 / 44) and double jump (a fresh up), each limited per jump.
    if (canDash && p.airDashesUsed < stats.airDashes) {
      const f = dirMotionNow(inp, rules, '66', p.facing);
      if (f || dirMotionNow(inp, rules, '44', p.facing)) {
        p.airDashesUsed++;
        enterState(p, def, f ? 'airdashF' : 'airdashB');
        return;
      }
    }
    // Out of a hit's freeze, a jump cancel also takes an up pressed during the freeze (or on the hit frame itself):
    // pressing jump as the hit lands is the natural timing, and those frames never reach this decision.
    let upDir = freshUp ? dir : 0;
    if (!upDir && !st.free && canJump && p.freezeAge > 0) {
      for (let age = 1; age <= p.freezeAge + 2 && !upDir; age++) {
        const d = relDirAt(inp, age, p.facing);
        if (d >= 7 && relDirAt(inp, age + 1, p.facing) < 7) upDir = d;
      }
    }
    if (canJump && upDir && p.airJumpsUsed < stats.airJumps) {
      p.airJumpsUsed++;
      p.jumpDir = upDir;
      enterState(p, def, 'airJump');
    }
    return;
  }

  if (canJump && dir >= 7) {
    p.jumpDir = dir;
    // Down then up quickly (28) is a super jump.
    enterState(p, def, dirMotionNow(inp, rules, '28', p.facing) ? 'superJumpSquat' : 'jumpSquat');
    return;
  }
  if (canDash) {
    if (dirMotionNow(inp, rules, '66', p.facing)) { enterState(p, def, 'dashF'); return; }
    if (dirMotionNow(inp, rules, '44', p.facing)) { enterState(p, def, 'backdash'); return; }
  }
  if (!st.free) return;
  const want = modeState(p, def, dir <= 3 ? 'crouch' : dir === 6 ? 'walkF' : dir === 4 ? 'walkB' : 'idle');
  // stopAt: let go to idle only as a drawing starts, so the one on screen finishes (Toyle's shuffle walks).
  if (dir === 5 && st.stopAt && !st.stopAt.includes(p.frame)) return;
  if (p.state !== want) enterState(p, def, want);
}

/** Stage A: advance the timeline, then decide. Returns false if the fighter is frozen in hitstop. */
export function advanceAndDecide(game, p, opp, def, world, hooks) {
  const st = def.states[p.state];
  if (st.stun) {
    if (p.stun > 0) {
      p.stun--; p.frame++;
      // The hold has just ended and the throw's hit is still to come: a back throw turns the fighters round now.
      if (st.throwVictim && p.throwWait > 0 && p.stun === p.throwWait - 1) hooks.throwTurns(p);
      if (st.throwVictim && p.throwWait > 0 && hooks.throwStrikes) hooks.throwStrikes(p); // the throw's extra hits (throwHits)
    } else {
      if (st.throwVictim) hooks.throwLands(p);
      enterState(p, def, st.next === 'knockdown' ? fallState(p, world) : st.next);
    }
  } else {
    p.frame++;
    p.stateTime++;
    const branch = st.branchIf.length ? st.branchIf.find((b) => b.at === p.frame && meets(p, b.when)) : null;
    if (branch) enterState(p, def, branch.to);
    else if (st.timeout && p.stateTime >= st.timeout) enterState(p, def, st.timeoutTo);
    else if (p.frame >= st.duration) {
      if (st.loop) p.frame = st.loopFrom;
      else enterState(p, def, (st.nextIf.find((b) => meets(p, b.when)) || { to: st.next }).to);
    }
  }
  // Absolve: while being comboed, once per round (the gauge), with enough Devotion, the Absolve buttons together.
  const B = world.burst;
  const absolveCost = p.combo && p.combo.witness ? world.sys.absolve.witnessCost : world.sys.absolve.cost;
  if (B && B.enabled && p.burst >= B.gaugeMax && B.stateSet.has(p.state) && p.meter >= absolveCost) {
    const ch = chordWithin(p.input, B.bits, world.input.pressBuffer + p.freezeAge, world.input.chordWindow ?? 3);
    if (ch && ch.ages.every((a, i) => game.frame - a > p.consumed[BTN_INDEX[B.buttons[i]]])) {
      ch.ages.forEach((a, i) => { p.consumed[BTN_INDEX[B.buttons[i]]] = game.frame - a; });
      p.burst = 0;
      p.meter -= absolveCost;
      // The slate is wiped: the attacker loses the Devotion this combo gave them.
      const wiped = p.combo ? Math.min(opp.meter, p.combo.gave) : 0;
      opp.meter -= wiped;
      p.stun = 0;
      p.wbX = p.wbY = p.gbY = 0;
      p.slideV = p.slideT = 0;
      enterState(p, def, isAirborne(def, p) ? 'absolve_air' : 'absolve');
      game.cues.push({ p: p.id, type: 'burst', x: p.x, y: p.y, cost: absolveCost, wiped });
      p.freezeAge = 0;
      return;
    }
  }
  // Air tech: once the untechable time is over, any button recovers. And once a combo has run past techOutAt,
  // any button techs out of hitstun itself, in the air or on the ground.
  const st1 = def.states[p.state];
  const late = !!p.combo && p.combo.time - p.combo.extend >= (world.combo.techOutAt ?? Infinity) && TECH_OUT_STATES.has(p.state);
  const lying = p.state === 'knockdownSoft' && p.stateTime < world.combo.hit.softKD_techFrom; // not yet: a moment on the floor first
  if ((st1.techable && !lying) || late) {
    const buffer = world.input.pressBuffer + p.freezeAge;
    if ([BTN.L, BTN.M, BTN.H, BTN.S, BTN.R].some((b) => pressedWithin(p.input, b, buffer) >= 0)) {
      const air = st1.stance === 'air';
      p.stun = 0;
      p.wbX = p.wbY = p.gbY = 0;
      p.slideV = p.slideT = 0;
      if (!air) { p.slide = 0; p.slideLeft = 0; }
      enterState(p, def, air ? 'airTech' : 'groundTech');
      if (late) game.cues.push({ p: p.id, type: 'techout', x: p.x, y: p.y });
    }
  }
  if (p.state === 'jumpSquat' || p.state === 'superJumpSquat') {
    const d = relDirAt(p.input, 0, p.facing);
    if (d >= 7) p.jumpDir = d;
  }
  decide(game, p, opp, def, world);
  p.freezeAge = 0;
}

/** The gravity pulling on a fighter this frame (units/frame per frame), in its current state. */
function gravityOf(game, p, def, world) {
  const st = def.states[p.state];
  let g = def.stats.gravity;
  if (st.gravityPct !== 10000) g = pct(g, st.gravityPct);
  // Air normal momentum: he hangs while he swings (startup and active frames), full gravity in recovery.
  const mv = st.move;
  if (mv?.airMomentum && def.airMomentum && p.frame < mv.startup - 1 + mv.active) g = pct(g, def.airMomentum.gravity);
  const share = world.combo.hit.gravity[p.state]; // spin and tumble fall at their own share of gravity
  if (share) g = pct(g, share);
  // Juggle gravity: the longer the combo, the faster a juggled fighter falls.
  if (p.combo && (st.stun || st.techable)) {
    const C = world.combo;
    g = pct(g, 10000 + Math.min(C.juggleGravityMax, p.combo.hits * C.juggleGravityPerHit));
  }
  // Inside an opponent's light (a projectile with a zone) a fighter floats: a share of their gravity.
  for (const pr of game.projectiles) {
    if (pr.owner === p.id) continue;
    const z = world.chars[pr.owner].projectiles[pr.kind].zone;
    if (z && z.gravityPct !== 10000 && inZone(pr, z, p)) g = pct(g, z.gravityPct);
  }
  return g;
}

/** Stage B: one-shot events, physics, pushback slide. */
export function move(game, p, def, world) {
  fireOnEnter(game, p, def, world);
  if (p.vault) steerVault(game, p, def, world);
  const st = def.states[p.state];
  const fr = st.frames[p.frame < st.frames.length ? p.frame : st.frames.length - 1];
  p.x += p.vx;
  p.y += p.vy;
  if (fr.gravity) p.vy -= gravityOf(game, p, def, world);
  if (p.state === 'slide') p.vx = pct(p.vx, world.combo.hit.slide.frictionPct); // the skid slows down
  if (p.skid && !p.hitstop) {
    // The dash skid (skidInto): moves the fighter on top of their own speed, a little less each frame.
    p.x += p.skid;
    p.skid = pct(p.skid, def.stats.dashSkidKeep);
    if (Math.abs(p.skid) < px(0.25)) p.skid = 0;
  }
  if (p.landKeep > 0) {
    // Air normal momentum: his forward speed carries on for a few frames after he lands, then stops.
    p.x += p.landVx;
    if (--p.landKeep === 0) p.landVx = 0;
  }
  p.slid = 0;
  if (p.slideLeft > 0) {
    // Pushback slides over several frames, fastest first: frame i of n moves 2(n-i)/(n(n+1)) of the total.
    const n = p.slideLeft;
    const d = n === 1 ? p.slide : Math.trunc((p.slide * 2) / (n + 1));
    p.x += d;
    p.slid = d;
    p.slide -= d;
    p.slideLeft--;
  }
}

/** Stage D: landing. */
export function land(game, p, def, world) {
  const st = def.states[p.state];
  if (st.stance === 'air' && p.y <= 0 && p.vy < 0 && p.gbY > 0 && p.combo) {
    // Ground bounce: back up instead of a knockdown.
    p.y = 0;
    p.vy = p.gbY;
    p.gbY = 0;
    p.combo.gb++;
    enterState(p, def, def.states.hitBounce ? 'hitBounce' : 'hitAir'); // hitBounce: the fighter's own bounce drawings (acts as hitAir)
    p.stun = world.combo.bounceUntech;
    game.cues.push({ type: 'groundbounce', p: p.id, x: p.x, y: 0 });
    return;
  }
  if (st.stance === 'air' && p.y <= 0 && p.vy < 0 && p.slideV !== 0 && p.combo) {
    // Slide: slammed down, the fighter skids along the ground (still airborne for combos) before the knockdown.
    p.y = 0;
    p.vy = 0;
    enterState(p, def, 'slide');
    p.vx = p.slideV;
    p.stun = p.slideT;
    p.slideV = p.slideT = 0;
    game.cues.push({ type: 'slide', p: p.id, x: p.x, y: 0 });
    return;
  }
  if (st.stance === 'air' && p.y <= 0 && p.vy < 0) {
    p.y = 0;
    p.vy = 0;
    // Air normal momentum: landing out of a pushed jump (not knocked down) keeps the speed for landKeep frames.
    if (p.airPushed && def.airMomentum && !st.stun) { p.landVx = p.vx; p.landKeep = def.airMomentum.landKeep; }
    p.airPushed = 0;
    p.airHits = 0;
    p.vx = 0;
    p.stun = 0;
    p.airJumpsUsed = 0;
    p.airDashesUsed = 0;
    p.airUsed = [];
    p.slideV = p.slideT = 0;
    enterState(p, def, st.landTo === 'knockdown' ? fallState(p, world) : st.landTo);
    fireOnEnter(game, p, def, world);
  } else if (st.stance !== 'air' && p.y !== 0) {
    p.y = 0;
  }
}

/** Start a pushback slide of `dist` units (signed, world direction). */
export function startSlide(p, dist, frames) {
  p.slide = dist;
  p.slideLeft = dist === 0 ? 0 : Math.max(1, frames);
}

/**
 * A projectile: its own object in the game state from here on (see combat.js). v: its name, or { name, x, y, under }
 * to place this one elsewhere (under the opponent; another distance). at: where it comes from ({ x, y, facing }: the
 * fighter, or something of theirs, like the imp in puppet.js).
 */
/** Whole-number square root (rounded down), integers only. */
function isqrt(n) {
  if (n < 2) return n;
  let x = n, y = Math.trunc((x + 1) / 2);
  while (y < x) { x = y; y = Math.trunc((x + Math.trunc(n / x)) / 2); }
  return x;
}

export function spawnProjectile(game, world, p, def, v, at = p) {
  // wait: it is made now (and placed now) but its age starts at -wait, so its phases, drawing and life all come that
  // much later (Jay's Dec 1 Moonrise: the spot is locked on the plant, the moon rises after the warning).
  // byVar: { var, names }: the projectile is names[the owner's var now] (none for a missing entry).
  const name = typeof v === 'string' ? v : v.byVar ? v.byVar.names[p.vars[v.byVar.var] | 0] : v.name;
  const d = name ? def.projectiles[name] : null;
  if (!d) return;
  const lim = world.battle.halfWidthUnits - px(30); // nothing is placed past the wall (owner, Nov 30)
  const x0 = v.under === 'opponent' ? game.players[1 - p.id].x : at.x + at.facing * (v.x ?? d.spawn[0]);
  const x = Math.max(-lim, Math.min(lim, x0));
  const pr = { owner: p.id, kind: name, x, y: (d.fromGround ? 0 : at.y) + (v.y ?? d.spawn[1]), facing: at.facing, age: v.wait ? -v.wait : 0 };
  if (v.wait) pr.wait = v.wait; // drawing only reads it (how long the warning has been up)
  if (d.persist) pr.hit = 0; // 1 once it has hit: it stays, and hits no more
  if (d.wake) {
    pr.woke = -1; // the age it woke at
    if (d.wake.limit > 0) {
      const out = game.projectiles.filter((q) => q.owner === p.id && q.kind === name && !q.end);
      if (out.length >= d.wake.limit) out[0].end = 1; // the oldest goes
    }
  }
  if (d.limit > 0) {
    const out = game.projectiles.filter((q) => q.owner === p.id && q.kind === name && !q.end);
    if (out.length >= d.limit) out[0].end = 1; // the oldest goes
  }
  if (d.fall) pr.vy = d.speedY; // an arc: its upward speed falls off each frame
  if (d.fall && d.aimAt) {
    // An aimed arc: with one of the owner's listed projectiles lying ahead, it comes down on that one instead.
    // (ahead of the owner, not of the throw: a helper throwing it may already stand past the spill)
    const ahead = game.projectiles.filter((q) => q.owner === p.id && !q.end && d.aimAt.includes(q.kind) && (q.x - p.x) * at.facing > 0);
    if (ahead.length) {
      const t = ahead.reduce((m, q) => (Math.abs(q.x - pr.x) < Math.abs(m.x - pr.x) ? q : m));
      let y = pr.y, vy = d.speedY, n = 0;
      while (y > 0 && n < d.lifetime) { y += vy; vy -= d.fall; n++; }
      if (n > 0) pr.vx = Math.trunc((t.x - pr.x) / n);
    }
  }
  if (d.lob) {
    // A lobbed projectile: where it left the hand, and the spot it will come down on (inside the stage).
    const edge = world.battle.halfWidthUnits - d.lob.margin;
    pr.x0 = pr.x; pr.y0 = pr.y;
    pr.tx = Math.max(-edge, Math.min(edge, at.x + at.facing * d.lob.land));
  }
  if ((v.aim !== undefined && v.aim !== null) || v.dir) {
    // Aimed (a helper's shot): straight at the opponent's body (v.aim = units above their feet) or along v.dir
    // ([forward, up]), at the projectile's own speed.
    const o = game.players[1 - p.id];
    const dx = v.dir ? v.dir[0] * at.facing : o.x - pr.x, dy = v.dir ? v.dir[1] : o.y + v.aim - pr.y;
    const len = isqrt(dx * dx + dy * dy);
    if (len > 0) {
      pr.vx = Math.trunc((d.speed * dx) / len);
      pr.vy = Math.trunc((d.speed * dy) / len);
      if (pr.vx !== 0) pr.facing = pr.vx > 0 ? 1 : -1;
    }
  }
  if (d.ownerOnHit) pr.from = p.state; // the move that made it
  if (d.path) { pr.x0 = pr.x; pr.y0 = pr.y; } // a curling projectile: its path is measured from here
  if (d.carry) pr.carrying = 0; // set once it hits: the opponent rides along with it (combat.js moveProjectiles)
  if (d.burst) {
    // A burst projectile (a vacuum): fuse = the age its collapse starts, boom = the age it bursts.
    // lv / size / dmg are set when it bursts (from the owner's var then), or by a detonation.
    const B = d.burst;
    if (B.limit > 0) {
      // One more than the limit: the oldest one still waiting collapses now.
      const waiting = game.projectiles.filter((q) => q.owner === p.id && q.kind === name && !q.end && q.age < q.boom);
      if (waiting.length >= B.limit) {
        const old = waiting.find((q) => q.age < q.fuse) || waiting[0];
        if (old.age < old.fuse) { old.boom = old.age + (old.boom - old.fuse); old.fuse = old.age; }
      }
    }
    pr.fuse = v.fuse ?? B.fuse;
    pr.boom = pr.fuse + (v.collapse ?? B.collapse);
    pr.lv = -1;
    pr.size = 10000;
    pr.dmg = 10000;
    pr.hit = 0;
  }
  game.projectiles.push(pr);
  game.cues.push({ p: p.id, type: 'spawn', name, x: at.x, y: at.y, facing: at.facing });
}
