// The universal systems' rules (data/system/systems.json), turned into the whole numbers the game reads:
// multipliers become percentages out of 10000, distances become units. Devotion has its own file (devotion.js).

import { px } from './fixed.js';

const toPct = (n) => Math.round(n * 10000);

/** The Forward Rite Cancel's numbers (systems.json rite.cancel.forward). Shares are of the canceller's body. */
const forwardRule = (f) => ({
  name: f.name ?? 'Forward Rite Cancel', // working name (Jay hasn't named it): the one place it is written
  move: f.move ?? '5S', // the move it comes out of
  after: f.after ?? 6, // frames after the hit's freeze ends that the input still counts
  behindPct: toPct(f.behind ?? 0.5), // arrive this share of his body width past the opponent's centre
  levelPct: toPct(f.level ?? 0.25), // level = within this share of his body height of the opponent
  maxSpeedPct: toPct(f.maxSpeed ?? 1.5), // forward speed at most this times his normal forward jump speed
  riseMinPct: toPct(f.rise?.[0] ?? 0.5), // the upward speed may be scaled between these times his normal jump's
  riseMaxPct: toPct(f.rise?.[1] ?? 2),
  minArrive: f.minArrive ?? 10, // the soonest frame he can count as arriving
  followUp: f.followUp ?? 20, // hitstun the opponent must have left when he arrives (more is added if short)
});

/** Is M+H the parry (systems.json guardButton "parry" with a parry block) rather than Vow? */
const parryOn = (r) => r?.guardButton === 'parry' && !!r.parry;

/** raw = the parsed systems.json (or nothing: every rule then takes its default). */
export function compileSystems(raw) {
  const r = raw || {};
  const c = r.counter || {};
  const w = r.witness || {};
  const v = r.vow || {};
  const ab = r.absolve || {};
  const rt = r.rite || {};
  const unit = r.devotion?.unit ?? 100;
  return {
    // Counter hit: a hit during the opponent's startup (or a normal's active frames).
    counter: {
      hitstunPct: toPct(c.hitstun ?? 1.2),
      hitstopAdd: c.hitstopAdd ?? 0,
      damagePct: toPct(c.damage ?? 1),
      hitstopBy: c.hitstopBy ?? null, // extra freeze by the button of the normal that hit ({ L, M, H, S, default }); null = hitstopAdd for all
      victimOnly: !!c.victimOnly, // the extra freeze is the hit fighter's alone (the attacker gets time to confirm)
    },
    // Witness counter: a hit during the opponent's recovery, or during a special or super that has touched nothing.
    witness: {
      hitstunPct: toPct(w.hitstun ?? 1.5),
      hitstopAdd: w.hitstopAdd ?? 0,
      damagePct: toPct(w.damage ?? 1),
      softHits: w.softHits ?? 3, // the first hits of the combo whose scaling is softened
      softenPct: toPct(w.soften ?? 0.5), // how much of each of those hits' scaling is taken away
      decayExtend: w.decayExtend ?? 120, // frames added to the combo's hitstun-decay timer
      slowFrames: w.slowFrames ?? 10, // slow motion, drawing only (the game runs normally)
      mustBeWhiff: w.activeMustBeWhiff ?? true,
    },
    // Absolve: what the combo breaker costs (the move and its once-per-round gauge are burst.json).
    absolve: {
      cost: Math.round((ab.cost ?? 0) * unit),
      witnessCost: Math.round((ab.witnessCost ?? ab.cost ?? 0) * unit),
    },
    // The Rite meter (Jay, Dec 4): bars every character has, refilling all the time. Without a rite block (older
    // test worlds) there is no Rite Cancel and the parry is free, as before.
    rite: r.rite ? {
      bars: rt.bars ?? 3,
      barFrames: Math.max(1, rt.barFrames ?? 180),
      pauseInCombo: !!rt.pauseInCombo, // no refill while his own combo on the opponent is running (Jay, Dec 27)
      cancel: { cost: rt.cancel?.cost ?? 1, freeze: rt.cancel?.freeze ?? 8, window: rt.cancel?.window ?? 60, momentum: rt.cancel?.momentum ?? 'stop',
        // On a whiff (Jay, Dec 5): null = not allowed.
        whiff: rt.cancel?.whiff ? { cost: rt.cancel.whiff.cost ?? 2, riteful: !!rt.cancel.whiff.riteful, freezeOpponent: !!rt.cancel.whiff.freezeOpponent } : null,
        // The Forward Rite Cancel (Jay's brief, Dec 13): forward + R+S out of a 5S that hit jumps through the launched
        // opponent to their far side (fighter.js forwardRite / steerVault, combat.js separate). null = off.
        forward: rt.cancel?.forward ? forwardRule(rt.cancel.forward) : null },
      cashout: { cost: rt.cashout?.cost ?? 3, maxLoss: rt.cashout?.maxLoss ?? 1 },
      parryCost: rt.parryCost ?? 1,
      parryRefundPct: toPct(rt.parryRefund ?? 0.5), // share of a bar a caught strike gives back
    } : null,
    // Parry (owner, Nov 28, an experiment): M+H when guardButton is "parry" (then Vow is off).
    parry: {
      enabled: parryOn(r),
      devotion: Math.round((r.parry?.devotion ?? 0) * unit),
    },
    // Vow: the M+H guard that absorbs hits into Debt, and its release strike.
    vow: {
      enabled: !!r.vow && !parryOn(r),
      startup: v.startup ?? 4,
      maxHold: v.maxHold ?? 60,
      absorbHitstop: v.absorbHitstop ?? 6,
      strikeAt: v.strikeAt ?? 20,
      fullAt: v.fullAt ?? 45,
      cancelCost: Math.round((v.cancelCost ?? 100) * unit),
      dashCost: Math.round((v.dashCost ?? 100) * unit),
      drainFrames: v.debtDrainFrames ?? 180,
      penaltyPct: toPct(v.debtPenalty ?? 0.2),
      crumpleStun: v.crumpleStun ?? 45,
      witnessWindow: v.witnessWindow ?? 20,
    },
  };
}

/** A proration softened: `soften` (out of 10000) of the way back toward no scaling at all. */
export const soften = (proration, softenPct) => proration + Math.trunc(((10000 - proration) * softenPct) / 10000);

/**
 * The states and moves every character gets, as Toska data: the shared states (common-states.json), the burst
 * moves, and what the universal systems add (Vow's guard and strikes, the crumple). system = { common, burst,
 * systems } (systems = the parsed systems.json; without it only the older content is there).
 */
export function universalContent(system) {
  const states = { ...(system.common?.states || {}) };
  const moves = {};
  for (const [id, m] of Object.entries(system.burst?.moves || {})) moves[id] = { ...m, kind: 'burst' };
  Object.assign(states, system.burst?.recovery || {}); // Absolve's baited recovery
  const v = system.systems?.vow;
  const parry = parryOn(system.systems) ? system.systems.parry : null;
  if (v) {
    // Vow: M+H starts it (a command like any other, so it obeys buffers and cancel rules); the guard is a held
    // state; letting go picks a strike by the time held. With the parry on M+H, Vow keeps its states and art but
    // has no input.
    moves.vow_start = { ...(parry ? {} : { input: 'MH' }), anyDir: true, kind: 'vow', startup: (v.startup ?? 4) + 1, active: 0, recovery: 0, next: 'vow_hold',
      specialCancel: false, superCancel: false };
    states.vow_hold = { stance: 'stand', loop: true, duration: 60, vow: true };
    states.crumple = { stance: 'stand', stun: true, next: 'idle' };
    states.vow_absorb = { stance: 'stand', duration: 6, next: 'vow_hold', vow: true }; // drawing only: shown for a moment on each absorbed hit
    for (const [id, m] of Object.entries(v.moves || {})) {
      moves[id] = { specialCancel: false, superCancel: false, ...m, kind: 'vow', vowStrike: true };
    }
  }
  if (parry) {
    // Parry: a short window that catches a strike (the `catch` rule, as War'Teun's Listen uses it); caught, the
    // fighter goes to parry_success, a free state (attack, block, walk or parry again at once) while the attacker
    // is frozen. artFrom: until a character draws its own, the parry shows its Vow guard and absorb drawings.
    const s = parry.startup ?? 2, w = parry.window ?? 6;
    states.crumple ??= { stance: 'stand', stun: true, next: 'idle' };
    moves.parry_start = { input: 'MH', anyDir: true, kind: 'parry', startup: s, active: 0, recovery: w + (parry.recovery ?? 20),
      specialCancel: false, superCancel: false, artFrom: 'vow_hold',
      timeline: [{ from: s, to: s + w - 1, catch: { to: 'parry_success', hitstop: parry.freeze ?? 12, projectiles: parry.projectiles !== false, parry: true } }] };
    states.parry_success = { stance: 'stand', free: true, duration: parry.successFrames ?? 8, next: 'idle', artFrom: 'vow_absorb' };
  }
  return { states, moves };
}

/** The reactions a move's `hitReaction` may name (data/system/combo.json "hitStates"). */
export const HIT_REACTIONS = ['normal', 'slide', 'spin', 'tumble', 'backflip', 'airSpin', 'crumple', 'softKD', 'hardKD'];

/**
 * Hit states (combo.json "hitStates"), in game units. raw = that section, or nothing: then every knockdown is the
 * hard one and there is no OTG, as before hit states existed.
 */
export function compileHitStates(raw) {
  const r = raw || {};
  const R = r.reactions || {};
  const vel = (v, dx, dy) => ({ x: px(v?.x ?? dx), y: px(v?.y ?? dy) });
  const air = (s, dx, dy) => ({ launch: vel(s?.launch, dx, dy), untech: s?.untech ?? null, gravityPct: s?.gravityPct ?? 10000 });
  const sl = R.slide || {};
  const o = r.otg || {};
  const spin = air(R.spin, 5, 15);
  const tumble = air(R.tumble, 2, 19);
  // Jay, Jan 1: two more air reactions with their own drawings. backflip = knocked off their feet, flipping backward
  // end over end, floatier than a soft launch; airSpin = laid out flat, rolling, thrown further back.
  const backflip = air(R.backflip, 2, 17);
  const airSpin = air(R.airSpin, 6, 12);
  return {
    landing: r.landing === 'softKD' ? 'softKD' : 'hardKD', // what a fall ends in when the last hit names no knockdown
    normal: {}, softKD: {}, hardKD: {},
    spin,
    tumble,
    backflip,
    airSpin,
    slide: {
      speed: px(sl.speed ?? 13), // how fast the skid starts (px a frame, away from the attacker)
      frames: sl.frames ?? 34, // how long it lasts before the knockdown (shortened by combo time, like untechable time)
      frictionPct: sl.frictionPct ?? 9300, // share of the speed kept each frame
      slam: vel(sl.slam, 6, -16), // an airborne fighter is thrown down at this speed first (a move's own airHit wins)
      juggleCost: sl.juggleCost ?? 2,
      perCombo: sl.perCombo ?? 1,
      endsHard: sl.endsIn === 'hardKD',
    },
    crumple: { perCombo: R.crumple?.perCombo ?? 1 },
    softKD_techFrom: r.softKD?.techFrom ?? 6, // frames lying before a button gets the fighter up
    otg: {
      damagePct: o.damagePct ?? 5000,
      lift: vel(o.lift, 1, 10),
      untech: o.untech ?? 26,
      juggleCost: o.juggleCost ?? 3,
      perCombo: raw ? o.perCombo ?? 1 : 0,
      afterThrow: !!o.afterThrow,
    },
    gravity: { hitSpin: spin.gravityPct, hitTumble: tumble.gravityPct, hitBackflip: backflip.gravityPct, hitAirSpin: airSpin.gravityPct }, // by state: share of the fighter's gravity
  };
}
