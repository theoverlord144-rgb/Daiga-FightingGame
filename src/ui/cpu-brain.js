// The thinking CPU (levels with `brain: true` in cpu.js). Like the simple CPU it is only an input device: it looks
// at the game and returns the buttons it holds. It never touches the game state, uses its own seeded random numbers,
// and no DOM, so a CPU match is repeatable.
//
// How it thinks: the game is one plain object that can be copied and stepped, so before it presses anything it tries
// the idea on a private copy of the fight ("if I press this now, and the opponent carries on as they are, what
// happens?") and reads the result: did it come out, did it hit, was it blocked, did I get hit, can I carry on after.
// Nothing about any character is written here: its moves, routes, anti-airs and punishes all come from trying the
// character's own command list against the real rules.
//
//   Defence   every frame: "if I stand still, am I hit in the next few frames?" If so, find the guard (or the way
//             out) that takes no damage. Reaction time and a per-attack chance to miss it come from the level.
//   Combos    when its move touches: try every move its cancel windows allow. Carry on with the weakest one that
//             still connects and can itself be cancelled (L > M > H > launcher > jump > air normals ...), and finish
//             with the most damaging ender when nothing carries on. A Rite Cancel is tried last, to extend.
//   Punishes  when the opponent is stuck (recovering, in the air, being comboed): the best starter that really hits.
//   Offence   when the opponent is free: now and then, something that would hit them as they stand (a throw or the
//             right height if they are holding guard); otherwise it moves: walk, dash, jump in, back off.

import { RAW, frameAt, dirOf, buttonsOf } from '../core/input.js';
import { step, COMBO_STATES } from '../core/game.js';
import { CONTACT } from '../core/fighter.js';
import { frameOf } from '../core/character.js';
import { inputSequence, framesUntilFree } from './training/reversal.js';

const UNIT = 100;
const FWD = RAW.RIGHT; // plans are written as if facing right...
const BACK = RAW.LEFT;
const AWAY = 1 << 10; // ...or by where the opponent is: away from them (guarding), toward them
const TOWARD = 1 << 11;
const DIR_RAW = [0, RAW.DOWN | RAW.LEFT, RAW.DOWN, RAW.DOWN | RAW.RIGHT, RAW.LEFT, 0, RAW.RIGHT, RAW.UP | RAW.LEFT, RAW.UP, RAW.UP | RAW.RIGHT];
const SKIP_KINDS = new Set(['burst', 'parry', 'vow']);
const DASH_GAP = 16; // frames between two taps of one side that could still be read as a dash
const HARD_CAP = 400; // ...and where a try already running is abandoned
const STEP_CAP = 240; // copies of the fight stepped per real frame, at most; what is left over is tried next frame

function lcg(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s >>> 8;
  };
}

/** A copy of the game to try things on. The state is plain data (state.js), so a plain walk copies it; this is
 * several times quicker than structuredClone, and the CPU makes dozens of copies a frame. */
function copy(v) {
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) {
    const n = v.length;
    const out = new Array(n);
    for (let i = 0; i < n; i++) out[i] = copy(v[i]);
    return out;
  }
  const out = {};
  for (const k in v) out[k] = copy(v[k]);
  return out;
}

/** A plan frame (facing-relative, or toward / away) as real stick bits for this fighter now. */
function toAbs(rel, me, op) {
  let raw = rel & ~(RAW.LEFT | RAW.RIGHT | AWAY | TOWARD);
  const fwd = me.facing > 0 ? RAW.RIGHT : RAW.LEFT;
  if (rel & FWD) raw |= fwd;
  if (rel & BACK) raw |= fwd ^ 3;
  const toward = op.x >= me.x ? RAW.RIGHT : RAW.LEFT;
  if (rel & TOWARD) raw |= toward;
  if (rel & AWAY) raw |= toward ^ 3;
  return raw;
}

/** What the opponent held last frame, as raw bits (the guess for what they keep doing). */
function lastRaw(p) {
  const f = frameAt(p.input, 0);
  return (DIR_RAW[dirOf(f)] ?? 0) | (buttonsOf(f) << 4);
}

/** Does the state still have a hit to come from `frame` on that hasn't connected yet? */
function hitAhead(def, p, from = p.frame) {
  const st = def.states[p.state];
  if (!st) return false;
  for (let i = from; i < st.frames.length; i++) {
    const f = st.frames[i];
    if (f.throw.length) return true;
    if (f.hit.length && f.hitId && p.hitsDone !== -1 && !(p.hitsDone & (1 << f.hitId))) return true;
  }
  return false;
}

/** Gap (units) from `me` to the nearest edge of the opponent's hurtboxes along x. */
function gapTo(me, op, opDef) {
  const fr = frameOf(opDef, op.state, op.frame);
  let best = Infinity;
  for (const [bx, , bw] of fr.hurt) {
    const lo = op.facing > 0 ? op.x + bx : op.x - bx - bw;
    const hi = lo + bw;
    const d = me.x < lo ? lo - me.x : me.x > hi ? me.x - hi : 0;
    if (d < best) best = d;
  }
  return best === Infinity ? Math.abs(op.x - me.x) : best;
}

export function createBrain(world, side, L, seed) {
  const rnd = lcg(seed * 7919 + side + 1);
  const roll = (chance) => rnd() % 10000 < chance;
  const myDef = world.chars[side];
  const opDef = world.chars[1 - side];
  const motions = world.input.motions;

  // ----- What it can press: one entry per different input, from the character's command list. -----
  const cands = [];
  const seen = new Map();
  for (const c of myDef.commands) {
    if (SKIP_KINDS.has(c.kind) || c.cashout) continue;
    if (c.motion && !motions[c.motion]?.steps) continue; // charge motions: not played yet
    const st = myDef.states[c.move];
    const m = st?.move;
    if (!m) continue;
    const plan = inputSequence(c, motions);
    const key = `${c.air ? 'a' : 'g'}:${plan.join(',')}`;
    const ranged = st.onEnter.some((shots) => shots.some((s) => s.type === 'spawn' || s.type === 'puppet' || s.type === 'relic' || s.type === 'warp'))
      || !!(st.next && myDef.states[st.next] && !myDef.states[st.next].free); // or it leads on into another state: can't judge its reach here
    const had = seen.get(key);
    if (had) { // the same input picks another version by a gauge: keep the longest reach, the lowest tier
      had.reach = Math.max(had.reach, m.reach || 0);
      had.ranged ||= ranged;
      had.ids.add(c.move);
      continue;
    }
    const tier = c.kind === 'normal' ? (m.damage || 0) / 100000 : c.kind === 'super' ? 3 : 2;
    const e = { cmd: c, plan, air: !!c.air, kind: c.kind, reach: m.reach || 0, ranged, ids: new Set([c.move]), damage: m.damage || 0,
      startup: m.startup || 0, tier, high: m.guard === 'high', neutral: c.neutral, bars: c.kind === 'super' ? 1 : 0, isThrow: c.throw };
    seen.set(key, e);
    cands.push(e);
  }
  const JUMP_UP = { special: 'jump', plan: [RAW.UP, RAW.UP, RAW.UP], tier: 1, tags: ['#jump', '#superjump'], ids: new Set() };
  const JUMP_FWD = { special: 'jump', plan: [RAW.UP | TOWARD, RAW.UP | TOWARD, RAW.UP | TOWARD], tier: 1.1, tags: ['#jump', '#superjump'], ids: new Set() };
  const DASH = { special: 'dash', plan: [TOWARD, 0, TOWARD], tier: 1.2, tags: ['#dash'], ids: new Set() };
  const RITE_CANCEL = { special: 'rc', plan: [RAW.R | RAW.S], tier: 5, tags: [], ids: new Set() };
  const groundReach = cands.filter((c) => !c.air && c.kind === 'normal' && c.reach > 0).map((c) => c.reach).sort((a, b) => a - b);
  const longest = groundReach.length ? groundReach[groundReach.length - 1] : 100 * UNIT;
  const preferred = groundReach.length ? groundReach[groundReach.length >> 1] : 80 * UNIT;
  // How far the opponent's ground normals reach: inside that, standing about is a risk.
  const theirReach = opDef.commands.reduce((a, c) => (c.kind === 'normal' && !c.air ? Math.max(a, opDef.states[c.move]?.move?.reach || 0) : a), 0);

  // ----- Trying an idea on a copy of the fight. -----
  let steps = 0; // copies stepped this real frame
  let rot = 0; // where the next evaluation starts in its list (a capped one carries on from where it stopped)
  const turned = (list) => (list.length ? list.map((_, i) => list[(i + rot) % list.length]) : list);

  /**
   * Play `plan` (then hold `hold`) on a copy, the opponent repeating `opRaw`. Stops early once the answer is known.
   * → { came, hit, blocked, whiff, hurt, t, tHurt, dmg, took, kill, canCancel, link, follow, kd, adv, spent }
   */
  function sim(game, plan, o = {}) {
    const max = o.max ?? 70;
    const hold = o.hold ?? 0;
    const g = copy(game);
    steps += 3;
    const me = g.players[side];
    const op = g.players[1 - side];
    const opRaw = o.opRaw ?? lastRaw(op);
    const h0 = op.health, m0 = me.health, hits0 = op.combo ? op.combo.hits : 0, s0 = me.state, rite0 = me.rite, meter0 = me.meter;
    const wasCombo = COMBO_STATES.has(me.state);
    const proj0 = g.projectiles.reduce((n, q) => n + (q.owner === side ? 1 : 0), 0);
    const expect = o.expect ?? 'move';
    const r = { came: expect === 'none', hit: false, blocked: false, whiff: false, hurt: false, t: 0, tHurt: -1, dmg: 0, took: 0, kill: false,
      canCancel: false, link: false, follow: false, kd: false, adv: 0, spent: 0, state: s0, guardable: false };
    let lastF = me.frame;
    let live = 0;
    let tOp = -1, tMe = -1; // after a block: when each of us is free again
    for (let i = 0; live < max && i < max + 120; i++) {
      const frozen = g.flash > 0 || me.hitstop > 0;
      const raw = toAbs(i < plan.length ? plan[i] : hold, me, op);
      step(g, side === 0 ? [raw, opRaw] : [opRaw, raw], world);
      if (++steps > HARD_CAP && expect !== 'none') { r.came = false; r.cut = true; return r; } // out of time this frame: no answer
      if (!frozen) live++;
      r.t = live;
      if (me.health < m0 || (!wasCombo && COMBO_STATES.has(me.state))) { r.hurt = true; r.tHurt = live; break; }
      if (expect === 'none') continue; // a defence look-ahead: only "am I hit?" matters
      const st = myDef.states[me.state];
      if (!r.came) {
        const moved = me.state !== s0 || (!frozen && me.frame < lastF);
        if (expect === 'move') r.came = moved && !st.free && !st.stun;
        else if (expect === 'jump') r.came = me.state !== s0 && /jump/i.test(me.state);
        else if (expect === 'dash') r.came = me.state !== s0 && /dash/i.test(me.state);
        else if (expect === 'rc') r.came = me.rite < rite0 && st.free;
        if (r.came) r.state = me.state;
        else if (i >= plan.length + 5 && !frozen) break; // the press is out of the buffer: it isn't coming
      }
      lastF = me.frame;
      // Before it lands: were they free on the ground at any point? Then they could have guarded it.
      if (!r.hit) { const os = opDef.states[op.state]; if (os.free && os.stance !== 'air' && op.hitstop === 0) r.guardable = true; }
      if (!r.came) continue;
      if (op.health <= 0) { r.hit = true; r.kill = true; break; }
      if (!r.hit && (op.health < h0 || (op.combo && op.combo.hits > hits0))) {
        r.hit = true;
        if (i + 1 >= (o.freeAt ?? Infinity)) r.guardable = true; // it landed on or after the frame they could act again
        r.canCancel = st.cancels.some((c) => c.hit && c.to >= me.frame && c.into.size > 0);
        if (r.canCancel && !o.full) break;
      }
      if (!r.hit && !r.blocked && me.contact === CONTACT.BLOCK) r.blocked = true;
      if (r.blocked && !r.hit) { // run on until both are free: who gets there first is the frame advantage
        if (tOp < 0 && !opDef.states[op.state].stun) tOp = live;
        if (tMe < 0 && st.free) tMe = live;
        if (tOp >= 0 && tMe >= 0) break;
        continue;
      }
      if (expect === 'jump' || expect === 'dash' || expect === 'rc') { if (live >= plan.length + (o.settle ?? 12)) break; continue; }
      if (st.free && me.hitstop === 0) break;
      if (!r.hit && !r.blocked && st.move && !hitAhead(myDef, me) && !(st.next && myDef.states[st.next] && !myDef.states[st.next].free)
        && g.projectiles.reduce((n, q) => n + (q.owner === side ? 1 : 0), 0) <= proj0) { r.whiff = true; break; }
    }
    r.dmg = h0 - op.health;
    r.took = m0 - me.health;
    r.spent = Math.max(0, meter0 - me.meter);
    const opStuck = !!op.combo && COMBO_STATES.has(op.state);
    r.kd = opStuck && /knockdown|koDown/.test(op.state);
    const meFree = myDef.states[me.state].free;
    // Can it carry on? Free with them still reeling (a link), or up in the air beside a launched opponent.
    r.link = r.hit && meFree && opStuck && !r.kd && (op.stun >= 4 || op.y > 0);
    r.follow = opStuck && !r.kd && Math.abs(op.x - me.x) < 170 * UNIT && Math.abs(op.y - me.y) < 150 * UNIT && (op.y > 0 || op.stun >= 6);
    if (r.blocked) r.adv = (tOp < 0 ? live + 10 : tOp) - (tMe < 0 ? live + 10 : tMe);
    r.x = me.x; r.y = me.y; r.opState = op.state;
    return r;
  }

  const expectOf = (c) => c.special ?? 'move';
  const tryIt = (game, c, o = {}) => sim(game, c.plan, { expect: expectOf(c), ...o });
  // What didn't come out is not tried again for a while (no meter for it, once a combo, a gauge it needs...).
  let deadFor = ''; // the move instance the list below belongs to ('' = from a free state)
  const dead = new Map(); // entry → the game frame it may be tried again
  const alive = (game, c, inst = '') => { if (inst !== deadFor) { deadFor = inst; dead.clear(); } return !(dead.get(c) > game.frame); };
  const bury = (game, c, frames) => dead.set(c, game.frame + frames);

  // ----- Memory between frames. -----
  let plan = null; // the input being played: { seq, i }
  let decided = ''; // the hit we've already chosen an answer for
  let comboSteps = 0; // choices made in the current combo
  let rcUsed = false;
  let threatSeen = ''; // the attack we've rolled a block for
  let willBlock = true;
  let slow = false; // this attack needs the reaction time (it didn't come inside a string already being guarded)
  let guardedAt = -100; // the last frame we were guarding
  let punishSeen = '';
  let willPunish = true;
  let nextThink = 0;
  let nextPoke = 40;
  let throwSeen = '';
  let stringLen = 0; // blocked moves in a row (pressure)
  let moveUntil = 0;
  let moveRaw = 0;

  let why = ''; // what the last plan was for (shown by stats(), for tests and tuning)
  const play = (seq, reason = '') => { plan = { seq, i: 0 }; why = reason; };

  /** Which entries the current state's cancel windows could let through, for this contact. */
  function cancelOptions(me, st, air, onHit) {
    const open = st.cancels.filter((c) => (onHit ? c.hit : c.block) && c.to >= me.frame && c.from <= me.frame + 4); // open now, or within the press buffer
    if (!open.length) return [];
    const ok = (c) => open.some((w) => (c.special ? c.tags.some((t) => w.into.has(t)) : w.into.has(`#${c.kind}`) || [...c.ids].some((id) => w.into.has(id))));
    const out = cands.filter((c) => c.air === air && ok(c));
    for (const c of [JUMP_UP, JUMP_FWD, DASH]) if (ok(c)) out.push(c);
    return out;
  }

  /** From the tries that hit: carry on with the gentlest one that can be continued, or finish with the best ender. */
  function comboPick(tried, curDamage) {
    const good = tried.filter((x) => x.r.came && x.r.hit && !x.r.hurt);
    const follow = tried.filter((x) => x.r.came && x.c.special && !x.r.hurt && x.r.follow); // a jump, dash or Rite Cancel that keeps them in reach
    const kills = good.filter((x) => x.r.kill).sort((a, b) => a.r.spent - b.r.spent);
    if (kills.length) return kills[0];
    const conts = [...good.filter((x) => x.r.canCancel || x.r.link), ...follow.filter((x) => x.c.special !== 'rc')];
    if (conts.length && comboSteps < (L.comboDepth ?? 99)) {
      const key = (x) => x.c.tier + (x.c.kind === 'normal' && x.c.damage < curDamage ? 0.5 : 0) + (x.r.spent > 0 ? 1 : 0);
      conts.sort((a, b) => key(a) - key(b));
      return conts[0];
    }
    const enders = good.filter((x) => x.r.dmg > 0).sort((a, b) => (b.r.dmg + (b.r.kd ? 150 : 0) - b.r.spent * 0.045) - (a.r.dmg + (a.r.kd ? 150 : 0) - a.r.spent * 0.045));
    // Nothing carries on by itself: a Rite Cancel can, if the level uses them and a bar is to spare.
    const rc = follow.find((x) => x.c.special === 'rc');
    if (rc && L.rc && !rcUsed && (!enders.length || enders[0].r.dmg < 900)) return rc;
    return enders[0] ?? rc ?? null;
  }

  function commit(pick) {
    if (pick.c.special === 'rc') rcUsed = true;
    comboSteps++;
    play(pick.c.plan, 'combo');
  }

  // ----- Defence. -----
  function defend(game, me, op, mySt) {
    const blocking = mySt.stun && /^block/.test(me.state);
    if (blocking) guardedAt = game.frame;
    if (me.state === 'thrown') { // break the throw: one press, if the roll for this throw allowed it
      const id = `t@${game.frame - me.frame}`;
      if (id !== throwSeen) { throwSeen = id; return roll(L.tech) ? RAW.H : 0; }
      return 0;
    }
    if (COMBO_STATES.has(me.state)) {
      plan = null;
      // Being comboed: hold guard for when it ends; in a tumble, tech out.
      const tech = me.state === 'tumble' && game.frame % 2 === 0 ? RAW.L : 0;
      return toAbs(AWAY | RAW.DOWN, me, op) | tech;
    }
    if (mySt.move && !blocking) return null; // committed to its own move
    const opSt = opDef.states[op.state];
    const danger = !!opSt.move || opSt.stance === 'air' || game.projectiles.some((q) => q.owner !== side) || op.relic || op.puppet || op.moon;
    if (!danger && !blocking) return null;
    const look = L.look ?? 16;
    const base = sim(game, [], { expect: 'none', max: look });
    if (!base.hurt) return null;
    // A new attack: roll once whether it is blocked at all, and start the reaction clock (a string already being
    // guarded needs no new reaction).
    const shot = game.projectiles.find((q) => q.owner !== side);
    const id = opSt.move ? `${op.state}@${game.frame - op.frame}` : shot ? `shot@${game.frame - (shot.age | 0)}` : 'loose';
    if (id !== threatSeen) {
      threatSeen = id;
      const inString = game.frame - guardedAt < 30;
      willBlock = inString ? roll(L.blockString ?? 10000) : roll(L.block);
      slow = !inString;
    }
    if (!willBlock) return null;
    // Reaction time: a new attack isn't seen until it has been out this many frames.
    if (slow && (opSt.move ? op.frame : shot ? shot.age | 0 : 99) < (L.react ?? 0)) return null;
    const airborne = mySt.stance === 'air';
    for (const g of airborne ? [AWAY] : [AWAY | RAW.DOWN, AWAY]) {
      if (!sim(game, [], { expect: 'none', hold: g, max: base.tHurt + 3 }).hurt) { plan = null; return toAbs(g, me, op); }
    }
    if (!airborne && mySt.free) { // it can't be guarded (a throw, a grab): get out
      for (const seq of [[RAW.UP | AWAY, RAW.UP | AWAY, RAW.UP | AWAY], [RAW.UP, RAW.UP, RAW.UP], [BACK, 0, BACK]]) {
        if (!sim(game, seq, { expect: 'none', max: base.tHurt + 6 }).hurt) { play(seq); return null; }
      }
    }
    plan = null;
    return toAbs(AWAY | (airborne ? 0 : RAW.DOWN), me, op);
  }

  // ----- Its own move touched: carry the combo on, or keep the pressure up. -----
  function confirm(game, me, op, mySt) {
    if (me.contact !== CONTACT.HIT && me.contact !== CONTACT.BLOCK) return;
    const onHit = me.contact === CONTACT.HIT && !!op.combo;
    const key = `${me.state}@${game.frame - me.frame}#${me.contact}#${op.combo ? op.combo.hits : 0}`;
    if (key === decided) return;
    if (hitAhead(myDef, me, me.frame + 1) && onHit) return; // more hits of this move still to land
    if (game.frame % 2 && me.hitstop === 0) return; // every other frame is plenty (presses are buffered 4 frames)
    const air = mySt.stance === 'air';
    const options = cancelOptions(me, mySt, air, onHit);
    if (onHit && L.rc && !rcUsed && me.rite >= 2 && myDef.rite?.gauge) options.push(RITE_CANCEL);
    if (!options.length) { decided = key; return; }
    const tried = [];
    const keepGuard = onHit ? {} : { opRaw: (op.x >= me.x ? RAW.RIGHT : RAW.LEFT) | (lastRaw(op) & RAW.DOWN) }; // blocked: they keep guarding
    let capped = false;
    const inst = `${me.state}@${game.frame - me.frame}`;
    for (const c of turned(options)) {
      if (!alive(game, c, inst)) continue;
      if (steps > STEP_CAP) { capped = true; break; }
      const r = tryIt(game, c, c.special ? { full: true, settle: c.special === 'rc' ? 10 : 12 } : keepGuard);
      if (!r.came && !r.cut) bury(game, c, 6);
      tried.push({ c, r });
    }
    rot += tried.length;
    if (!tried.some((x) => x.r.came)) return; // nothing comes out yet (a window that opens later): look again
    if (onHit) {
      const pick = comboPick(tried, mySt.move?.damage || 0);
      if (!pick && capped) return; // not everything was tried: the rest next frame
      decided = key;
      if (pick && roll(L.combo ?? 10000)) commit(pick); // (a failed roll: dropped it)
      return;
    }
    decided = key;
    // Blocked: carry the string on with the next normal up, now and then; the string ends by itself after a few.
    stringLen++;
    if (stringLen > (L.stringMax ?? 3) || !roll(L.pressure ?? 0)) return;
    const cur = mySt.move?.damage || 0;
    const next = tried.filter((x) => x.r.came && !x.r.hurt && x.c.kind === 'normal' && (x.r.hit || (x.r.blocked && x.r.adv >= (L.risk ?? -3))) && x.c.damage >= cur).sort((a, b) => a.c.tier - b.c.tier)[0];
    if (next) play(next.c.plan, 'string');
  }

  /** The entries worth trying from a free state at this distance. */
  function neutralOptions(me, air, gap) {
    return cands.filter((c) => c.air === air && c.neutral && (air || c.ranged || !c.reach || gap <= c.reach + 60 * UNIT)
      && (c.kind !== 'super' || (L.supers && me.meter >= 10000)));
  }

  // ----- Free to act. -----
  function think(game, me, op, mySt) {
    const air = mySt.stance === 'air';
    const gap = gapTo(me, op, opDef);
    const opSt = opDef.states[op.state];
    const down = /knockdown|wakeup|koDown/.test(op.state); // on the floor: nothing to do but get in place
    const reeling = !!op.combo && COMBO_STATES.has(op.state) && !down;
    const stuck = reeling || (!down && ((!opSt.free && !opSt.stun) || opSt.stance === 'air'));
    if (!reeling && !op.combo) { comboSteps = 0; rcUsed = false; }
    if (!mySt.move) stringLen = 0;

    if (stuck && game.frame >= nextThink) {
      nextThink = game.frame + 2;
      let go = true;
      if (!reeling) { // a punish or an anti-air: roll once per opening
        const id = `${op.state}@${game.frame - op.frame}`;
        if (id !== punishSeen) { punishSeen = id; willPunish = roll(opSt.stance === 'air' ? (L.antiAir ?? L.punish) : L.punish); }
        go = willPunish && op.frame >= (L.react ?? 0) / 2; // a moment to see it
      } else if (!roll(L.combo ?? 10000)) go = false;
      if (go) {
        const tried = [];
        // The step on which they can act again (and so guard): a punish has to land before it.
        const freeAt = reeling || opSt.stance === 'air' ? Infinity : framesUntilFree(op, opDef) ?? Infinity;
        for (const c of turned(neutralOptions(me, air, gap))) {
          if (steps > STEP_CAP) { nextThink = game.frame + 1; break; }
          if (!reeling && !air && !(c.reach > 0 && gap <= c.reach + 60 * UNIT)) continue; // a punish has to reach
          if (!alive(game, c)) continue;
          const r = tryIt(game, c, { max: 50, freeAt });
          if (!r.came && !r.cut) bury(game, c, 20);
          tried.push({ c, r });
        }
        rot += tried.length;
        if (reeling) {
          const pick = comboPick(tried, 0);
          if (pick) { commit(pick); return; }
        } else {
          const clean = tried.filter((x) => x.r.came && x.r.hit && !x.r.hurt && !x.r.blocked && !x.r.guardable); // lands while they are still stuck
          const kill = clean.find((x) => x.r.kill);
          const value = (x) => (x.r.canCancel || x.r.link ? 2000 : 0) + x.c.damage + x.r.dmg - x.r.spent * 0.05;
          const pick = kill ?? clean.sort((a, b) => value(b) - value(a))[0];
          if (pick) { comboSteps = 1; play(pick.c.plan, 'punish'); return; }
        }
      }
      if (reeling && !air) { hold(game, TOWARD, 2); return; } // nothing reaches yet: close in
    }

    // The opponent is free: now and then, something that would touch them as they are.
    if (!stuck && game.frame >= nextPoke && (air ? gap < 260 * UNIT : gap <= longest + 40 * UNIT)) {
      nextPoke = game.frame + (L.pokeEvery ?? 30) + (rnd() % (L.pokeEvery ?? 30));
      if (roll(L.aggro ?? 5000)) {
        const tried = [];
        for (const c of turned(neutralOptions(me, air, gap))) {
          if (c.kind === 'super') continue; // never a raw super at a free opponent
          if (steps > STEP_CAP) { nextPoke = game.frame + 1; break; }
          if (!alive(game, c)) continue;
          const r = tryIt(game, c);
          if (!r.came && !r.cut) bury(game, c, 20);
          tried.push({ c, r });
        }
        // These would hit an opponent who stays as they are, but a free opponent can guard: of the best few, leave
        // out what would be punished if they do. A throw is worth more against someone holding guard.
        rot += tried.length;
        const awayRaw = op.x >= me.x ? RAW.RIGHT : RAW.LEFT;
        const guarding = (lastRaw(op) & (op.x >= me.x ? RAW.RIGHT : RAW.LEFT)) !== 0;
        const value = (x) => (x.r.canCancel ? 600 : 0) + x.r.dmg - x.c.startup * 40 + (x.c.isThrow ? (guarding ? 600 : -400) : 0);
        const hits = tried.filter((x) => x.r.came && x.r.hit && !x.r.hurt).map((x) => ({ x, v: value(x) + (rnd() % 400) })).sort((a, b) => b.v - a.v).slice(0, 5);
        for (const { x } of hits) {
          if (steps > STEP_CAP) break;
          if (!x.c.isThrow) {
            const rb = tryIt(game, x.c, { opRaw: awayRaw | (x.c.high ? 0 : RAW.DOWN) }); // guarded the right way
            if (rb.hurt || (!rb.hit && !rb.blocked) || (rb.blocked && rb.adv < (L.risk ?? -3))) continue; // it must still touch if they stop and guard
          }
          comboSteps = 1;
          play(x.c.plan, 'poke');
          return;
        }
        const safe = tried.filter((x) => x.r.came && x.r.blocked && !x.r.hurt && x.r.adv >= (L.risk ?? -3) && (!x.c.reach || gap <= x.c.reach - 12 * UNIT));
        if (safe.length && roll(L.pressure ?? 0)) { play(safe[rnd() % safe.length].c.plan, 'pressure'); return; }
        const shots = tried.filter((x) => x.r.came && !x.r.hurt && !x.r.whiff && !x.r.hit && !x.r.blocked && x.c.ranged);
        if (shots.length && gap > longest && roll(L.zone ?? 0)) { play(shots[rnd() % shots.length].c.plan, 'zone'); return; }
      }
      if (air) nextPoke = game.frame + 3; // in the air the moment passes quickly: look again soon
    }
    wander(game, me, op, mySt, air, gap, stuck);
  }

  function hold(game, raw, frames) { moveRaw = raw; moveUntil = game.frame + frames; }

  /** Footsies: where to stand, and how to get there. */
  function wander(game, me, op, mySt, air, gap, stuck) {
    if (air || game.frame < moveUntil) return;
    const r = rnd() % 10000;
    if (gap > longest + 20 * UNIT) {
      const far = gap > longest + 240 * UNIT; // a dash can't guard: only from where it ends out of their reach
      if (far && myDef.states.dashF && r < (L.dash ?? 0)) { play([TOWARD, 0, TOWARD, 0, 0, 0, 0, 0]); return; }
      if (!stuck && r > 10000 - (L.jump ?? 0) && gap < 420 * UNIT) { play([RAW.UP | TOWARD, RAW.UP | TOWARD, RAW.UP | TOWARD]); return; }
      hold(game, TOWARD, 6 + (rnd() % 10));
      return;
    }
    // In their reach with nothing to do: sit on guard some of the time, as a person holds down-back (a fast poke
    // can't be reacted to, but it can be expected).
    if (gap <= theirReach + 30 * UNIT && r % 100 < (L.guardUp ?? 0) / 100) { hold(game, AWAY | RAW.DOWN, 10 + (rnd() % 14)); return; }
    if (gap > preferred) { hold(game, r < 7000 ? TOWARD : 0, 4 + (rnd() % 8)); return; }
    if (r < (L.backOff ?? 0)) { hold(game, AWAY, 8 + (rnd() % 14)); return; }
    if (r > 10000 - (L.jump ?? 0) / 3) { play([RAW.UP | (rnd() % 2 ? AWAY : 0), RAW.UP, RAW.UP]); return; }
    hold(game, 0, 3 + (rnd() % 6));
  }

  function input(game) {
    steps = 0;
    const me = game.players[side];
    const op = game.players[1 - side];
    if (game.match && game.match.phase !== 'fight') { plan = null; moveUntil = 0; return 0; }
    const mySt = myDef.states[me.state];

    const guard = defend(game, me, op, mySt);
    if (guard !== null) return guard;

    if (plan) {
      const raw = toAbs(plan.seq[plan.i++], me, op);
      if (plan.i >= plan.seq.length) { plan = null; nextThink = game.frame + 4; }
      return raw;
    }
    const dashing = /^dash/.test(me.state) || /^airdash/.test(me.state);
    if (mySt.move || (!mySt.free && !dashing)) {
      if (mySt.move) confirm(game, me, op, mySt);
      if (plan) { const raw = toAbs(plan.seq[plan.i++], me, op); if (plan.i >= plan.seq.length) plan = null; return raw; }
      return 0;
    }
    think(game, me, op, mySt);
    if (plan) {
      const raw = toAbs(plan.seq[plan.i++], me, op);
      if (plan.i >= plan.seq.length) { plan = null; nextThink = game.frame + 4; }
      return raw;
    }
    return walk(game, game.frame < moveUntil ? toAbs(moveRaw, me, op) : 0);
  }

  // Walking in steps (toward, stop, toward) would read as a double tap and dash by accident: after letting go of a
  // side, don't press the same side again until the dash window has passed.
  let walkSide = 0; // the side held last frame (RAW.LEFT / RAW.RIGHT / 0)
  const letGo = { [RAW.LEFT]: -100, [RAW.RIGHT]: -100 }; // the frame each side was last let go
  function walk(game, raw) {
    let side = raw & (RAW.LEFT | RAW.RIGHT);
    if (side && side !== walkSide && game.frame - letGo[side] < DASH_GAP) { raw &= ~side; side = 0; }
    if (walkSide && side !== walkSide) letGo[walkSide] = game.frame;
    walkSide = side;
    return raw;
  }

  return { input, level: L, stats: () => ({ steps, why }) };
}
