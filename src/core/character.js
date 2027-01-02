// Characters: import a Toska file (any supported version), then compile it into the runtime definition the
// simulation reads. The definition is static data; it never lives in the game state (only names point into it).
// Format reference: docs/toska-format.md.

import { px, PCT } from './fixed.js';
import { movementStats } from './movement.js';
import { universalContent, HIT_REACTIONS, compileSystems } from './systems.js';

export const LATEST_VERSION = 2;
const SUPPORTED = [1, 2];

// ---------- Import (any version -> latest) ----------

/** Validate and upgrade a Toska file to the latest version. Returns a new object; the input is untouched. */
export function importToska(file) {
  if (!file || file.engine !== 'Toska') throw new Error('Not a Toska file (engine must be "Toska")');
  if (!SUPPORTED.includes(file.version)) throw new Error(`Unsupported Toska version ${file.version}`);
  if (!file.character || !Array.isArray(file.moves)) throw new Error('A Toska file needs "character" and "moves"');
  let f = structuredClone(file);
  if (f.version === 1) f = upgrade1to2(f);
  return f;
}

/** Version 1 -> 2: fill the fields version 2 expects. Version 1 data itself is kept as-is. */
function upgrade1to2(f) {
  const moves = f.moves.map((m) => {
    const id = m.id ?? m.input ?? m.name;
    if (!id) throw new Error('A move needs an id, input or name');
    return { ...m, id };
  });
  return {
    engine: 'Toska',
    version: 2,
    character: { stats: {}, ...f.character },
    moves,
    states: {},
    upgradedFrom: 1,
  };
}

// ---------- Commands (numpad notation) ----------

const BUTTON_LETTERS = 'LMHSR';

/** "j.236L" -> { air, motion, dir, buttons }. motion = "236" etc., dir = single digit for normals. */
export function parseInput(input) {
  if (typeof input !== 'string' || !input) return null;
  let s = input.trim();
  const air = s.startsWith('j.');
  if (air) s = s.slice(2);
  let i = s.length;
  while (i > 0 && BUTTON_LETTERS.includes(s[i - 1])) i--;
  const buttons = s.slice(i);
  const dirs = s.slice(0, i);
  if (!buttons) return null;
  if (dirs.length <= 1) return { air, motion: null, dir: dirs || '5', buttons };
  return { air, motion: dirs, dir: null, buttons };
}

const KIND_RANK = { super: 3, special: 2, vow: 1.5, parry: 1.5, normal: 1 };

function inferKind(m, parsed) {
  if (m.kind) return m.kind;
  if (parsed && parsed.motion && parsed.motion.length >= 6) return 'super'; // 236236, 214214
  return parsed && parsed.motion ? 'special' : 'normal';
}

function inferStance(m, parsed) {
  if (m.stance) return m.stance;
  if (!parsed) return 'stand';
  if (parsed.air) return 'air';
  if (parsed.dir && '123'.includes(parsed.dir)) return 'crouch';
  return 'stand';
}

// ---------- Compile ----------

// Stats counted in frames, counts or percentages (everything else is a distance or speed, converted to units).
const FRAME_STATS = new Set(['health', 'prejump', 'landing', 'throwBreak', 'throwHold', 'airTech', 'airTechInvuln', 'dashFrames', 'dashCancel', 'dashRecovery',
  'backdashFrames', 'backdashInvuln', 'backdashRecovery', 'airdashFrames', 'airdashMinTicks', 'airdashCancel', 'airdashBackFrames',
  'airdashKeep', 'dashSkidKeep', 'airJumps', 'airDashes', 'meterBars', 'meterStart']);
const BOX_STATS = new Set(['standHurt', 'crouchHurt', 'airHurt', 'standPush', 'crouchPush', 'airPush']);

const boxes = (list) => (list || []).map(([x, y, w, h]) => [px(x), px(y), px(w), px(h)]);

/**
 * defaults < the movement baseline (movement.json, with the character's own `stats.movement` on top) < own stats.
 * arcs: each jump kind's gravity (1/256 units). A character with its own gravity, or its own launch speed for that
 * jump, keeps falling at stats.gravity (arc 0), as it was tuned.
 */
function compileStats(defaults, own, movement) {
  const base = movementStats({ ...movement.values, ...(own.movement || {}) }, movement.k);
  const raw = { ...defaults, ...base, ...own, vaultUp: own.jumpUp ?? defaults.vaultUp, launchJumpUp: own.superJumpUp ?? defaults.launchJumpUp, vaultSpeed: own.jumpForward ?? defaults.vaultSpeed };
  raw.arcs = Object.fromEntries(Object.entries(base.arcs).map(([k, g]) => [k, own[`${k}Up`] === undefined && own.gravity === undefined ? g : 0]));
  const out = {};
  for (const [k, v] of Object.entries(raw)) {
    if (FRAME_STATS.has(k)) out[k] = Math.round(v);
    else if (BOX_STATS.has(k)) out[k] = boxes(v);
    else if (typeof v === 'number') out[k] = px(v);
    else out[k] = v;
  }
  return { raw, units: out };
}

/** Resolve "@stat" / "-@stat" references. kind: 'px' converts to units, 'frames' keeps whole frames. */
function ref(v, stats, kind) {
  if (typeof v === 'string') {
    const neg = v.startsWith('-');
    const name = v.replace(/^-?@/, '');
    if (!(name in stats.raw)) throw new Error(`Unknown stat reference ${v}`);
    const base = stats.raw[name];
    const n = kind === 'frames' ? Math.round(base) : px(base);
    return neg ? -n : n;
  }
  if (typeof v !== 'number') return v;
  return kind === 'frames' ? Math.round(v) : px(v);
}

const LASTING = ['sprite', 'hit', 'hitProps', 'hurt', 'push', 'throw', 'throwHurt', 'invuln', 'armor', 'counter', 'gravity', 'catch', 'hold', 'tip'];
const ONE_SHOT = ['vel', 'addVel', 'velScale', 'sound', 'fx', 'jump', 'superFlash', 'freeze', 'meter', 'gauge', 'addVar', 'setVar', 'toOpponent', 'tug', 'sling', 'steer', 'aim', 'recall', 'fire', 'trace', 'spawn', 'endProjectile', 'warp', 'detonate', 'relic', 'moon', 'wakeTraps', 'puppet'];

const STANCE_BOX = { stand: ['standHurt', 'standPush'], crouch: ['crouchHurt', 'crouchPush'], air: ['airHurt', 'airPush'] };

/**
 * Resource changes: { meter, gauge, vars: { name: n } } -> the same with defaults filled in. `meter` is written
 * in Devotion points; `unit` turns it into game units.
 */
function resources(r, unit = 1) {
  if (!r) return null;
  return { meter: Math.round((r.meter ?? 0) * unit), gauge: r.gauge | 0, vars: { ...(r.vars || {}) } };
}

/** Frame data of a move, converted to units (distances) and frames. ctx = { kind, meter (the Devotion rules) }. */
function compileMoveData(m, ctx = {}) {
  const kind = ctx.kind ?? 'normal';
  const M = ctx.meter;
  const U = M?.unit ?? 1;
  const cost = resources(m.cost, U) ?? { meter: 0, gauge: 0, vars: {} };
  // A super's level (1 or 3) sets its cost; a move may name its own (`meterCost`, Devotion). EX moves are gone
  // (Jay, Dec 4): a special's stronger version is its Riteful one, paid for in Rite bars by the Rite Cancel.
  const level = kind === 'super' ? m.level ?? 1 : 0;
  if (M && level && M.superCost[level] === undefined) throw new Error(`A super's level must be one of ${Object.keys(M.superCost).join(', ')} (got ${level})`);
  if (m.meterCost !== undefined) cost.meter = Math.round(m.meterCost * U);
  else if (!m.cost?.meter && M) cost.meter = kind === 'super' ? M.superCost[level] : 0;
  const own = (v) => (v === undefined ? null : Math.round(v * U));
  // Launch: "hard" | "soft" (the system's speeds) or { type, x, y } (its own). No type = soft; `launcher: true` = hard.
  const lsrc = m.launch;
  // The hit reaction (hit states, combo.json): the older flags `knockdown` and `crumple` still mean hardKD and crumple.
  const hitReaction = m.hitReaction ?? (m.knockdown ? 'hardKD' : m.crumple ? 'crumple' : 'normal');
  for (const r of [hitReaction, m.counterReaction, m.airReaction]) if (r != null && !HIT_REACTIONS.includes(r)) throw new Error(`hitReaction must be one of ${HIT_REACTIONS.join(', ')} (got ${JSON.stringify(r)})`);
  // inZone: { hitReaction, airReaction, juggleCost }: what the hit does instead while the fighter it lands on stands in
  // a zone of the attacker's (a projectile with `zone`: Avner's moonlight). Anything left out stays the move's own.
  const zsrc = m.inZone ?? null;
  for (const r of [zsrc?.hitReaction, zsrc?.airReaction]) if (r != null && !HIT_REACTIONS.includes(r)) throw new Error(`inZone reactions must be one of ${HIT_REACTIONS.join(', ')} (got ${JSON.stringify(r)})`);
  // whileVar: { var, hitReaction, airReaction, juggleCost, slideEnds, launch: "none", airHit }: what the hit does
  // instead while that var of the attacker's is above 0 (War'Teun's explosion after Silent Drop landed). It wins over
  // inZone. launch "none" = the move's launch is left out; airHit = the speed an airborne fighter is sent at.
  const vsrc = m.whileVar ?? null;
  if (vsrc && typeof vsrc.var !== 'string') throw new Error('whileVar needs "var": the name of a var of the mechanic');
  for (const r of [vsrc?.hitReaction, vsrc?.airReaction]) if (r != null && !HIT_REACTIONS.includes(r)) throw new Error(`whileVar reactions must be one of ${HIT_REACTIONS.join(', ')} (got ${JSON.stringify(r)})`);
  for (const e of [m.slideEnds, vsrc?.slideEnds]) if (e != null && e !== 'hardKD' && e !== 'softKD') throw new Error(`slideEnds must be "hardKD" or "softKD" (got ${JSON.stringify(e)})`);
  // spin and tumble are air states: a move that names one and no launch pops a grounded fighter up (a soft launch).
  const launchType = typeof lsrc === 'string' ? lsrc : lsrc ? lsrc.type ?? (m.launcher ? 'hard' : 'soft') : ['spin', 'tumble', 'backflip', 'airSpin'].includes(hitReaction) ? 'soft' : null;
  if (launchType && launchType !== 'hard' && launchType !== 'soft') throw new Error(`launch must be "hard", "soft" or { type, x, y } (got ${JSON.stringify(lsrc)})`);
  const launchVel = lsrc && typeof lsrc === 'object' && (lsrc.x !== undefined || lsrc.y !== undefined) ? { x: px(lsrc.x ?? 0), y: px(lsrc.y ?? 0) } : null;
  return {
    kind,
    strength: ctx.strength ?? null, // a normal's button (L / M / H / S), for rules that go by strength; null for anything else
    airNormal: !!ctx.airNormal,
    riteful: !!m.ritefulOf, // the Riteful version of a special (made by ritefulVersions)
    awakenOf: m.awakenOf ?? null, // AWAKENING: the move this is the awakened version of (drawing falls back to its art)
    cashout: !!m.cashout, // the character's Rite Cashout (only with every Rite bar full; lowers the max)
    level,
    startup: m.startup ?? 1,
    active: m.active ?? 0,
    recovery: m.recovery ?? 0,
    damage: m.damage ?? 0,
    hitstun: m.hitstun ?? 0,
    blockstun: m.blockstun ?? 0,
    hitstop: m.hitstop ?? 0,
    pushbackHit: px(m.pushbackHit ?? 0),
    pushbackBlock: px(m.pushbackBlock ?? 0),
    selfPushback: px(m.selfPushback ?? 0),
    recoil: px(m.recoil ?? 0), // the attacker slides back this far whenever the move touches (hit or block)
    recoilBlock: px(m.recoilBlock ?? 0), // ... and this much more when it is blocked
    stayAtWall: !!m.stayAtWall, // the hit's pushback stops at the wall: the attacker is not pushed back off a cornered defender
    pushbackFrames: m.pushbackFrames ?? null, // the hit's pushback lasts this many frames (a long skid) instead of battle.pushbackFrames
    hitstunByUse: m.hitstunByUse ?? null, // [first, second, ...]: hitstun for each use in one combo (the last repeats); replaces the repeat penalty on hitstun
    guard: m.guard ?? 'mid',
    reach: px(m.reach ?? 0),
    chip: m.chip ?? 0,
    blockHitstop: m.blockHitstop ?? m.hitstop ?? 0,
    airBlockable: m.airBlockable ?? true,
    knockdown: hitReaction === 'hardKD',
    hitReaction, // normal | slide | spin | tumble | crumple | softKD | hardKD
    // A heavy hit: a standing fighter whose file has a hitStandHeavy state plays it instead of hitStand. H normals
    // are heavy unless they say `heavyHit: false`; any other move (or one hit, in hitProps) can say `heavyHit: true`.
    heavyHit: m.heavyHit ?? !!ctx.heavy,
    // launchPose: a launch by this move on a fighter standing on the ground plays their launched drawings (hitLaunch,
    // when their file has it). S normals do unless they say `launchPose: false`; any other move can say true (Jay, Dec 7).
    launchPose: m.launchPose ?? !!ctx.sNormal,
    airReaction: m.airReaction ?? null, // the reaction on a fighter already in the air (null = the same as hitReaction)
    counterReaction: m.counterReaction ?? null, // the reaction when the hit is a counter or Witness counter (null = the same)
    otg: !!m.otg, // can hit a fighter lying in a hard knockdown (once per combo, for a share of its damage)
    launchType, // 'hard' | 'soft' | null (no launch)
    launch: launchVel, // its own launch speeds; null with a launchType = the system's (combo.json)
    juggleCost: m.juggleCost ?? null, // null = the default in combo.json
    zoneHit: zsrc ? { hitReaction: zsrc.hitReaction ?? null, airReaction: zsrc.airReaction ?? null, juggleCost: zsrc.juggleCost ?? null } : null, // inside the attacker's zone
    varHit: vsrc ? { var: vsrc.var, hitReaction: vsrc.hitReaction ?? null, airReaction: vsrc.airReaction ?? null, juggleCost: vsrc.juggleCost ?? null, slideEnds: vsrc.slideEnds ?? null, noLaunch: vsrc.launch === 'none', airHit: vsrc.airHit ? { x: px(vsrc.airHit.x ?? 0), y: px(vsrc.airHit.y ?? 0) } : null } : null, // while the attacker's var runs
    slideEnds: m.slideEnds ?? null, // the knockdown its slide ends in: "hardKD" | "softKD" (null = the system's, combo.json)
    airHit: m.airHit ? { x: px(m.airHit.x ?? 0), y: px(m.airHit.y ?? 0) } : null,
    // Air normal momentum (the character's top-level airMomentum has the shared rules): push = forward speed added on
    // its first frame (px/frame), lift = upward speed on an air-to-air hit (px/frame).
    airMomentum: m.airMomentum ? { push: px(m.airMomentum.push ?? 0), lift: px(m.airMomentum.lift ?? 0) } : null,
    throwSwap: !!m.throwSwap,
    throwDistance: px(m.throwDistance ?? 70),
    throwHit: m.throwHit ?? 0, // frames after the hold ends before the throw's damage and knockdown (the hit drawing)
    throwFx: m.throwFx ? [px(m.throwFx[0]), px(m.throwFx[1])] : null, // where its hit spark shows: [forward, up] from the thrower
    // extra damage-only hits while the thrown fighter is still held, before the throw lands: [{ at, damage, fx }] (at = frames
    // after the hold ends, like throwHit; the throw's own hit at throwHit carries the knockdown)
    throwHits: (m.throwHits || []).map((h) => ({ at: h.at, damage: h.damage ?? 0, fx: h.fx ? [px(h.fx[0]), px(h.fx[1])] : null })),
    // Combo (Phase 5). null = use the default in data/system/combo.json.
    starterProration: m.starterProration ?? null,
    comboProration: m.comboProration ?? null,
    untech: m.untech ?? null,
    launcher: launchType === 'hard',
    wallBounce: m.wallBounce ? { x: px(m.wallBounce.x ?? 0), y: px(m.wallBounce.y ?? 0) } : null,
    groundBounce: m.groundBounce ? { y: px(m.groundBounce.y ?? 0) } : null,
    bounceLimit: m.bounceLimit ?? null,
    // swat: { kinds, by, into: { value: { spawn, setVar, fx } }, else }: see swats in combat.js
    swat: m.swat ? { kinds: m.swat.kinds ?? [], by: m.swat.by ?? null, into: m.swat.into ?? {}, else: m.swat.else ?? null } : null,
    // pickUp: { range px, into: { projectile kind: { state, fx } } }: see pickUps in combat.js
    pickUp: m.pickUp ? { range: px(m.pickUp.range ?? 90), into: m.pickUp.into } : null,
    // Pull-in: on hit the defender slides toward the attacker, ending `to` px in front of them, over `frames`.
    pull: m.pull ? { to: px(m.pull.to ?? 70), frames: Math.max(1, m.pull.frames ?? 8), push: !!m.pull.push } : null,
    perCombo: m.perCombo ?? 0, // > 0: the move can hit at most this many times in one combo (no loops)
    // Used again in the same combo, a move's own share of damage, hitstun and launch height (out of 10000 each; null
    // = combo.json's repeat rules; repeatLaunch applies once per earlier use, so each one goes lower).
    repeatDamage: m.repeatDamage ?? null,
    repeatHitstun: m.repeatHitstun ?? null,
    repeatLaunch: m.repeatLaunch ?? null,
    // slideLimit: { perCombo, then }: this move's slide is counted on its own, not against the shared slide limit;
    // past perCombo it does `then` (a hit reaction) instead. key: the count it shares (default: the move's own).
    slideLimit: m.slideLimit ? { perCombo: m.slideLimit.perCombo ?? 1, then: m.slideLimit.then ?? 'hardKD', key: m.slideLimit.key ?? null } : null,
    slideTo: m.slideTo ?? null, // "relic": the slide it starts heads for the attacker's set lantern (away from them if none)
    // toRelic: { speed, maxUp, grace }: on hit the fighter is thrown at the attacker's set lantern (relic.js bounces
    // them off it). Nothing without a set lantern with a flame.
    toRelic: m.toRelic ? { speed: px(m.toRelic.speed ?? 14), maxUp: px(m.toRelic.maxUp ?? 16), grace: m.toRelic.grace ?? 12 } : null,
    // Conditions on the attacker's own resources (same shape as `requires`), read at the moment of the hit:
    hitRequires: m.hitRequires ? condition(m.hitRequires) : null, // unmet: the hitbox touches nothing at all
    stagger: m.stagger ? { when: condition(m.stagger.when), hitstun: m.stagger.hitstun | 0 } : null, // met: extra hitstun
    // tipBreak: hit fields (like hitProps) for a hit whose `tip` boxes broke a block (Riteful Waning's guard pierce).
    tipBreak: m.tipBreak ? propsOf(m.tipBreak) : null,
    onBlockState: m.onBlockState ?? null, // when it is blocked the attacker switches to this state (Absolve's bait)
    onHitState: m.onHitState ?? null, // on hit (not block) the attacker switches to this state (an animation branch)
    // carry: a state name. A hit on an airborne fighter sends the attacker there instead of onHitState, and the fighter
    // is carried along by that state's `hold` (combat.js carryVictim) until they land or the hold ends.
    carry: m.carry ?? null,
    remote: !!m.remote, // the hit lands wherever the opponent is (no box check)
    pierce: !!m.pierce, // hits through Vow's guard (supers always do)
    crumple: hitReaction === 'crumple', // a grounded hit puts the opponent in the crumple (Vow's stronger strikes)
    vowStrike: !!m.vowStrike, // Vow's release strike: landing it forgives the Debt
    oneAtATime: m.oneAtATime ? [m.oneAtATime].flat() : null, // projectile names: the move can't start while the fighter has one of them out
    needsOut: m.needsOut ?? null, // a projectile name: the move only starts while the fighter has one out
    needsNear: m.needsNear ? { kinds: [m.needsNear.kinds].flat(), range: px(m.needsNear.range) } : null, // only starts while one of his listed projectiles stands within range px of him
    perJump: m.perJump ?? null, // a group name: one move of that group per jump (counted until the fighter lands)
    noZoneMark: !!m.noZoneMark, // true: this hit never adds a zone's mark (the hit that spends the mark)
    hitsAirborne: m.hitsAirborne !== false, // false: the hit passes through a fighter who is in the air
    hitsGrounded: m.hitsGrounded !== false, // false: the hit passes through a fighter who is on the ground
    // grab: a hit that takes hold instead of knocking away (an air command grab): it cannot be blocked, passes through a
    // fighter in blockstun, and puts the one it touches in `grabbed`, kept where the grabber's frames say (`hold`).
    grab: !!m.grab,
    // lock: a hit (not a block) that takes hold of the fighter like a grab, on the ground or in the air, so the move's
    // onHitState can keep them where its frames' `hold` says (Avner's Lunar's Advent, Jay Dec 7). Blockable as usual.
    lock: !!m.lock,
    setsDown: !!m.setsDown, // this hit puts an airborne or held fighter on their feet, in the standing stun (the end of a throw that leaves them standing)
    noFallOut: !!m.noFallOut, // this hit keeps its stun and reaction past the juggle limit (the hits of a grab)
    // moonUse (moon.js): touching its owner's Moon in frames from..to (default: its active frames) with its hitbox, or
    // with his body when body is true, uses the Moon up and makes projectile `crescent` / `full` (by the Moon's phase)
    // at the Moon's centre. quiet: that projectile's drawing replaces the Moon's shatter.
    moonUse: m.moonUse ? { crescent: m.moonUse.crescent ?? null, full: m.moonUse.full ?? m.moonUse.crescent ?? null, body: !!m.moonUse.body, from: m.moonUse.from ?? null, to: m.moonUse.to ?? null, quiet: !!m.moonUse.quiet } : null,
    // moonTrace (moon.js, Jay Nov 29): its hit can leave a Moon. The trace starts once the move is past frame `after`
    // (the end of its smear drawing) and is centred `at` ([forward, up] px from his feet: the middle of the smear).
    moonTrace: m.moonTrace ? { after: m.moonTrace.after ?? 0, at: [px(m.moonTrace.at?.[0] ?? 0), px(m.moonTrace.at?.[1] ?? 0)] } : null,
    // Drawing only (the core never reads these): a chain drawn from the hand to the hit, and an effect on hit.
    chain: m.chain ?? null,
    hitFx: m.hitFx ?? null,
    sound: m.sound ?? null, // sound only: { whiff, material, strength, layer } (src/ui/sound-plan.js)
    sparkAt: m.sparkAt ?? null, // drawing only: px above the fighter hit's feet (at their x) where its hit cue goes, in place of the boxes' overlap
    slashSize: m.slashSize ?? null, // drawing only: the slash hit's size for this hit (null = by damage)
    cutAngle: m.cutAngle ?? null, // drawing only: the way the blade travels on the hit, degrees (0 forward, 90 up), for the slash hit
    pinFx: m.pinFx ?? null, // drawing only: { effect, fromSprite } an effect pinned to the lantern from that drawing on
    // Devotion and the character mechanic. `meter: { hit, block }` on a move replaces the usual gain from damage
    // (Devotion points, before the character's give); null = the usual rule.
    devGain: m.meter ? { hit: own(m.meter.hit), block: own(m.meter.block) } : null,
    cost, // paid when the move starts: { meter, gauge, vars }
    requires: m.requires ? resources(m.requires, U) : null,
    onHit: resources(m.onHit, U),
    onBlock: resources(m.onBlock, U),
    onWhiff: resources(m.onWhiff, U),
  };
}

/** A condition on a fighter's resources: { meter, gauge, vars: { name: min or [min, max] } }. */
// held: a button ('L' | 'M' | 'H' | 'S' | 'R') that must still be held (a charged move's branch, Avner's Rites).
const condition = (r) => ({ meter: r?.meter | 0, gauge: r?.gauge | 0, vars: { ...(r?.vars || {}) }, held: r?.held ?? null, looped: !!r?.looped });

/**
 * Projectiles: objects a move spawns with a `spawn` timeline event. Each lives in the game state (position, age),
 * flies straight, and hits once with its own frame data (the same fields as a move's).
 *   projectiles: { name: { speed, spawn: [x, y], hitbox: [x, y, w, h] (from its leading edge), lifetime, ...frame data } }
 */
function compileProjectiles(src, meter) {
  const out = {};
  for (const [name, p] of Object.entries(src || {})) {
    const sp = p.spawn ?? [0, 0];
    out[name] = {
      name,
      speed: px(p.speed ?? 0),
      speedY: px(p.speedY ?? 0), // per frame, up is positive (a rising or diving projectile)
      track: px(p.track ?? 0), // per frame: it slides along x toward the opponent at most this far (0 = it never follows)
      spawn: [px(sp[0]), px(sp[1])],
      fromGround: !!p.fromGround, // spawn[1] is a height above the floor, not above the fighter (it erupts from the ground)
      // hitbox: one box, or a list of boxes (a slanted beam drawn as a staircase of boxes)
      hitbox: boxes(Array.isArray(p.hitbox?.[0]) ? p.hitbox : [p.hitbox ?? [0, 0, 0, 0]]),
      // wakesTraps: { names, range }: every waiting trap of those kinds its owner has within range px (along x) wakes as it passes
      wakesTraps: p.wakesTraps ? { names: p.wakesTraps.names ?? [], range: px(p.wakesTraps.range ?? 40) } : null,
      // phases: [[fromAge, toAge, [x, y, w, h]]]: the hitbox is only out during these ages, with that box or list of boxes (none
      // given = its `hitbox`). Without phases the hitbox is out all its life.
      // A fourth entry { ...hit fields } makes that phase its own hit (Jay's Dec 1 Moonrise: the rise, then the
      // explosion): those fields laid over the projectile's, and each such phase hits once, however the others went.
      phases: p.phases ? p.phases.map(([from, to, box, hit]) => ({ from, to, box: boxes(((b) => (Array.isArray(b[0]) ? b : [b]))(box ?? p.hitbox ?? [0, 0, 0, 0])), move: hit ? compileMoveData({ ...p, ...hit }, { kind: 'special', meter }) : null })) : null,
      noHit: !!p.noHit, // true: it never hits anything (a marker in the world, like a light or a beam that is only seen)
      persist: !!p.persist, // it stays after its hit (it still hits only once) and never clashes with other projectiles
      // zone: { box: [x, y, w, h] from its position, gravityPct, markVar }: an opponent inside falls at gravityPct of
      // their gravity, and any hit their attacker lands on them there adds 1 to the attacker's var markVar.
      // juggled: true = only an opponent being juggled (in hitstun in the air) floats in it, and only until it has hit.
      zone: p.zone ? { box: boxes([p.zone.box])[0], gravityPct: p.zone.gravityPct ?? 10000, markVar: p.zone.markVar ?? null, juggled: !!p.zone.juggled } : null,
      onEnd: p.onEnd?.setVar ?? null, // { var: n }: set on its owner when it ends, however it ends
      ownerOnBlock: p.ownerOnBlock ?? null, // the same when it is blocked (a longer recovery)
      ownerOnHit: p.ownerOnHit ?? null, // on hit, an owner still in the move that made it switches to this state
      endsOnGround: !!p.endsOnGround, // it ends when it reaches the floor (a diving projectile)
      minY: p.minY === undefined ? null : px(p.minY), // px above the floor it never goes below (it dives, then skims along at that height)
      hits: Math.max(1, p.hits ?? 1), // how many times it hits before it is used up
      throughMoon: p.throughMoon ?? null, // a projectile name: passing through its owner's Moon it becomes that one (moon.js)
      // path: [[forward, up] px per age, from where it was made] (Jay's Dec 1 Crescent Throw, worked out by
      // scripts/arc-path.mjs): it flies along it instead of by speed / speedY
      path: p.path ? p.path.map(([x, y]) => [px(x), px(y)]) : null,
      layered: p.layered ?? null, // drawing only: drawn as a layered effect of art.moon ({ effect, holds | every, loop, scale, glints })
      rehit: Math.max(1, p.rehit ?? 8), // frames between those hits
      // carry: px (true = 30): once it hits, the opponent moves along x with it (out and, on a boomerang path, back)
      // while they are still in hitstun, until it is gone, and is drawn in (6 px a frame at most) to stand that far
      // ahead of its leading edge, so its later hits keep landing (Jay's Dec 1 EX Crescent Throw)
      carry: p.carry ? px(p.carry === true ? 30 : p.carry) : 0,
      // bend: { range, rangeY, pull, through, into, floorY }: near its owner's set relic it curves toward it (pull px a
      // frame, within range px ahead and rangeY above or below); through it (its hitbox touching the relic's body grown
      // by `through` px) it spends a flame and becomes the projectile `into` (relic.js).
      bend: p.bend ? { range: px(p.bend.range ?? 70), rangeY: px(p.bend.rangeY ?? p.bend.range ?? 70), pull: px(p.bend.pull ?? 1.5), through: px(p.bend.through ?? 8), into: p.bend.into, floorY: px(p.bend.floorY ?? 24) } : null,
      homeTurn: px(p.homeTurn ?? 2), // homing (a projectile made by `bend` on a marked opponent): how fast it turns, px a frame
      // burst: a projectile that waits, pulls, then bursts once (a vacuum). All numbers in px / frames / percent:
      //   fuse (frames before the collapse), collapse (frames of pull before the burst), active (frames the burst's
      //   box is out), linger (frames it stays after, for its drawing), limit (most of them out; one more makes the
      //   oldest collapse now), pull { range, reachY, speed, markVar, markRangePct } (an opponent this near slides
      //   toward it during the collapse; wider while the owner's markVar runs), scale { var, per, sizePct, damagePct }
      //   (each `per` of the owner's var makes the burst that much bigger and stronger), resonate { gap, pct }
      //   (detonated together within `gap` of each other, they burst as one, pct of the size and damage).
      // Its hit knocks away from its centre and is blocked holding either way. A spawn may give its own fuse / collapse.
      burst: p.burst ? {
        fuse: p.burst.fuse ?? 0, collapse: p.burst.collapse ?? 0, delay: Math.max(0, p.burst.delay ?? 0), active: Math.max(1, p.burst.active ?? 1), linger: p.burst.linger ?? 0, limit: p.burst.limit ?? 0,
        pull: p.burst.pull ? { range: px(p.burst.pull.range ?? 0), reachY: px(p.burst.pull.reachY ?? 9999), bodyY: px(p.burst.pull.bodyY ?? 0), speed: px(p.burst.pull.speed ?? 0), markVar: p.burst.pull.markVar ?? null, markRangePct: Math.round((p.burst.pull.markRangePct ?? 100) * 100) } : null,
        scale: p.burst.scale ? { var: p.burst.scale.var, per: Math.max(1, p.burst.scale.per ?? 1), sizePct: Math.round((p.burst.scale.sizePct ?? 0) * 100), damagePct: Math.round((p.burst.scale.damagePct ?? 0) * 100) } : null,
        resonate: p.burst.resonate ? { gap: px(p.burst.resonate.gap ?? 0), pct: Math.round((p.burst.resonate.pct ?? 100) * 100) } : null,
      } : null,
      // lob: a thrown projectile (src/core/lob.js): it rises for `rise` frames along an arc to `apex` px above the floor,
      // over the spot `land` px ahead of its owner (kept `margin` px inside the stage walls), hangs `hang` frames (with
      // `track` it slides toward the opponent, at most that many px a frame), drops for `drop` frames, stays `impact`
      // frames on the floor, then is `back` frames on its way home before it is gone (a move with `oneAtATime` is
      // locked until then). Its hitboxes are its `phases`, by age; give it `persist` so a hit does not remove it.
      lob: p.lob ? { rise: Math.max(1, p.lob.rise | 0), hang: Math.max(0, p.lob.hang | 0), drop: Math.max(1, p.lob.drop | 0), land: px(p.lob.land ?? 0), apex: px(p.lob.apex ?? 0),
        track: px(p.lob.track ?? 0), impact: Math.max(0, p.lob.impact | 0), back: Math.max(0, p.lob.back | 0), margin: px(p.lob.margin ?? 40) } : null,
      // wake: a trap. It waits with no hitbox until the opponent comes within range (x) / reachY of it; then it pulls them
      // toward its centre at `pull` px a frame and its box is out from `delay` frames after waking, for `active` frames,
      // then it is gone. limit = at most that many out at once (a new one ends the oldest); endVar = when the owner's var
      // runs out, every waiting one wakes at once. arm = its first frames, when it can't wake yet; grounded = only an
      // opponent on the ground wakes it; linger = frames it stays after its box is gone, for its drawing;
      // juggle = an opponent being juggled wakes it at once, arm or no arm (Neta's pool).
      wake: p.wake ? { range: px(p.wake.range ?? 0), reachY: px(p.wake.reachY ?? 9999), pull: px(p.wake.pull ?? 0), delay: Math.max(0, p.wake.delay | 0),
        active: Math.max(1, p.wake.active ?? 1), linger: Math.max(0, p.wake.linger | 0), arm: Math.max(0, p.wake.arm | 0), grounded: !!p.wake.grounded, juggle: !!p.wake.juggle, limit: p.wake.limit | 0, endVar: p.wake.endVar ?? null,
        // limitWith: the kinds counted together for `limit` (default: its own). auto: it wakes by itself at that age and
        // by nothing else. then: once its hit and linger are over it becomes this projectile, where it is (Riteful
        // Gehenna: the first spike's pool, then the one the second spike comes out of).
        limitWith: p.wake.limitWith ?? [name], auto: Math.max(0, p.wake.auto | 0), then: p.wake.then ?? null } : null,
      // It vanishes when its owner is hit or thrown: true (a trap only while it still waits), "always" (a trap at any
      // time), "waiting" (only before a spawn's `wait` has run out).
      endsWhenHit: p.endsWhenHit || false,
      hotInto: p.hotInto ?? null, // what it becomes when a `sling` with `heat` set it counting down and the count ran out (pr.hot)
      // charge { full, hold, hot } (Jay's Overclock gauge, Dec 28): it charges for `full` frames (pr.chg), is then
      // overclocked for `hold` frames (pr.oc), then counts down `hot` frames (pr.hot) and becomes its hotInto.
      charge: p.charge ? { full: Math.max(1, p.charge.full | 0), hold: Math.max(0, p.charge.hold | 0), hot: Math.max(1, p.charge.hot | 0) } : null,
      // link { after, max, into, over }: two of the owner's standing projectiles with a link, both at least `after` old
      // and at most `max` px apart, fire projectile `into` between them once (`over` once more when both are
      // overclocked). span: true = its hitboxes are as wide as the gap it was made across (pr.span).
      link: p.link ? { after: p.link.after | 0, max: px(p.link.max ?? 9999), into: p.link.into, over: p.link.over ?? null } : null,
      span: !!p.span,
      behind: !!p.behind, // drawing only: drawn behind both fighters
      over: p.over ?? null, // drawing only: a second sheet on top of its own, drawing for drawing (over-sheet.js)
      lobArt: p.lobArt ?? null, // drawing only: a lobbed projectile's layers
      // fall: px per frame per frame taken off its upward speed each frame (a thrown flask's arc; starts at speedY).
      fall: px(p.fall ?? 0),
      // aimAt: [projectile kinds]: with one of the owner's lying ahead, an arcing throw lands on it (speed set at spawn).
      aimAt: p.aimAt ?? null,
      // limit: at most this many of this kind out at once (a new one ends the oldest). Traps keep wake.limit.
      limit: p.limit | 0,
      // burstInto: { name, ground, react: { range, with: { kind: name } } } (ground: the burst sits on the floor under where it ended): when it ends on the ground, on a hit or on a block
      // it becomes the projectile `name` where it ended; but if one of its owner's projectiles of a kind listed in
      // react.with lies within react.range px (along x), that one is used up and becomes the listed projectile in its
      // place (a flask thrown onto a spill sets it off).
      burstInto: p.burstInto ? { name: p.burstInto.name, air: p.burstInto.air ?? null, ground: !!p.burstInto.ground, react: p.burstInto.react ? { range: px(p.burstInto.react.range ?? 60), with: p.burstInto.react.with ?? {} } : null } : null,
      // pops: it does not hit by itself: touching the opponent, the floor or the wall, or at the end of its life, it ends
      // and becomes its burstInto, whose own box is the hit (Neta's dart).
      pops: !!p.pops,
      // turnsInto: { at, name, aim }: at that age it ends and becomes the projectile `name` where it is, flying straight at
      // the opponent's body as they stand now (aim = px above their feet). Neta's floating ball.
      turnsInto: p.turnsInto ? { at: Math.max(1, p.turnsInto.at | 0), name: p.turnsInto.name, aim: px(p.turnsInto.aim ?? 80) } : null,
      faceFlight: !!p.faceFlight, // drawing only: its drawing (pointing right) is turned the way it flies
      endFx: p.endFx ?? null, // drawing only: { why: effect name } played where it ended (why = hit, block, ground, edge...)
      lifetime: p.lifetime ?? (p.lob ? Math.max(1, p.lob.rise | 0) + Math.max(0, p.lob.hang | 0) + Math.max(1, p.lob.drop | 0) + Math.max(0, p.lob.impact | 0) + Math.max(0, p.lob.back | 0) : 600),
      move: compileMoveData(p, { kind: 'special', meter }),
      sprite: p.sprite ?? null, // drawing only
      anim: p.anim ?? null,
      echoes: p.echoes ?? null, // drawing only: copies trailing a curling projectile ({ lag, alpha, tint })
      spin: p.spin ?? 0, // drawing only: degrees it turns a frame (clockwise facing right; mirrored facing left)
      grow: p.grow ?? null, // drawing only: its size share on its first frames ([0.45, 0.72] = 45%, 72%, then full)
      burstArt: p.burstArt ?? null, // drawing only: which drawings a burst projectile shows in each phase
      riseArt: p.riseArt ?? null, // drawing only: a moon rising out of the ground (warning, rise, lift, break; renderer drawRise)
    };
  }
  return out;
}

/**
 * The character mechanic slot: a named gauge and named counters ("vars") that moves and timeline events can
 * require, spend and build. All values are integers kept in the game state.
 *   mechanic: { name, gauge: { max, start, perFrame, onHit, onBlock, onHurt, label },
 *               vars: { name: { start, min, max, perFrame, label } },
 *               modifiers: [{ when: { gauge: n, vars: { name: [min, max] } }, damagePct }] }
 */
function compileMechanic(src) {
  if (!src) return { name: null, gauge: null, vars: {}, modifiers: [] };
  const g = src.gauge;
  const gauge = g ? { max: g.max ?? 10000, start: g.start ?? 0, perFrame: g.perFrame ?? 0, onHit: g.onHit ?? 0,
    onBlock: g.onBlock ?? 0, onHurt: g.onHurt ?? 0, label: g.label ?? src.name ?? 'Gauge' } : null;
  const vars = {};
  for (const [k, v] of Object.entries(src.vars || {})) {
    vars[k] = { start: v.start ?? 0, min: v.min ?? 0, max: v.max ?? 99, perFrame: v.perFrame ?? 0, label: v.label ?? k, show: v.show ?? true,
      display: v.display ?? 'count', // HUD only: 'count', 'timer' (frames shown as a draining bar) or 'pips' (levels of `per`)
      per: v.per ?? 1, // HUD only, for 'pips': how much of the var is one level
      // drain: { after, by }: after that many frames without the var going up, it drops by that much (and again each time).
      drain: v.drain ? { after: Math.max(1, v.drain.after | 0), by: v.drain.by | 0 } : null,
      mark: v.mark ?? null, // drawing only: a colour; while the var is above 0 the opponent glows with it (a brand)
      // Drawing only, while the var is above 0 (an install): `aura` = [{ effect, behind }], named effects looping on the
      // fighter; `art` = { state: otherState }, that state is drawn with the other state's drawings.
      aura: v.aura ?? null, art: v.art ?? null,
      // mode (rules, not drawing): while the var is above 0 the fighter plays by other rules. states: { state: other }
      // = that state is replaced by the other wherever it would start (a slow walk, a glide for a dash); noJump; pushbackPct
      // = the share of pushback he takes; keepFooting = hits on him on the ground never launch or knock down (supers and
      // throws still do).
      mode: v.mode ? { states: v.mode.states ?? {}, noJump: !!v.mode.noJump, pushbackPct: Math.round((v.mode.pushbackPct ?? 100) * 100), keepFooting: !!v.mode.keepFooting } : null,
      // onZero: { setVar: { var: n }, unlessVar }: when the var runs down to 0 by itself (its perFrame), set those vars,
      // unless the var unlessVar is above 0 (then that one is set back to 0 instead): a form that wears off into a crash.
      onZero: v.onZero ? { setVar: v.onZero.setVar ?? {}, unlessVar: v.onZero.unlessVar ?? null } : null };
  }
  const modifiers = (src.modifiers || []).map((x) => ({ when: x.when || {}, damagePct: x.damagePct ?? 10000 }));
  return { name: src.name ?? null, gauge, vars, modifiers };
}

/**
 * The Moon (moon.js): an object the character draws with the Rite (Avner's Moon kit). Distances in px, times in frames.
 *   moon: { moonScale (its diameter on screen, px: its box and every Moon drawing use it), hitboxPct (its box's side,
 *           percent of moonScale), life, halfAt / fullAt (frames to Half / Full on the timer), cooldown, absorbCost,
 *           moonOffset5R / 2R / 6R / JR / On ([forward, up] px from the owner's feet, or the opponent's for On, to its
 *           centre), wax: { half, full, range } (hits to Half / Full; range = how near the opponent must be, percent of
 *           moonScale from the Moon's centre to a hurtbox's centre), breaks: { crescent, half } (opponent hits or
 *           projectiles it takes before it breaks), traceFrames (the Moon Trace's length), vars: { state, cool } }
 * It has no body: nothing it touches is hit (Jay, Nov 29: the touch hit is dropped).
 */
/**
 * Air normal momentum (Jay's AIR NORMAL MOMENTUM brief, Nov 29): the shared rules for moves with an `airMomentum`.
 *   airMomentum: { liftDecay (each earlier air hit in the combo multiplies the lift by this), opponentExtraLift (px/frame
 *   the opponent rises faster than him), maxAirForwardSpeed (px/frame), attackGravityScale (his gravity during the
 *   move's startup and active frames), landingKeep (frames his forward speed lasts after landing from one) }
 * Rules in fighter.js (push, gravity, landing) and combat.js (the lift, air-to-air hits only).
 */
function compileAirMomentum(src) {
  if (!src) return null;
  return {
    decay: Math.round((src.liftDecay ?? 0.85) * PCT),
    extra: px(src.opponentExtraLift ?? 1),
    max: px(src.maxAirForwardSpeed ?? 6),
    gravity: Math.round((src.attackGravityScale ?? 0.5) * PCT),
    landKeep: src.landingKeep ?? 4,
  };
}

function compileMoon(src) {
  if (!src) return null;
  const P = (a) => [px(a[0]), px(a[1])];
  const offsets = {};
  // On: from the opponent instead of from him (the stance's R puts it right on them).
  for (const key of ['5R', '2R', '6R', 'JR', 'On']) if (src[`moonOffset${key}`]) offsets[key] = P(src[`moonOffset${key}`]);
  const size = px(src.moonScale ?? 96);
  const fullAt = src.fullAt ?? 45;
  return {
    vars: { state: src.vars?.state ?? 'moon', cool: src.vars?.cool ?? 'moonCool' },
    size, box: Math.trunc((size * (src.hitboxPct ?? 80)) / 100),
    life: src.life ?? 210, halfAt: src.halfAt ?? fullAt, fullAt, cooldown: src.cooldown ?? 60, absorbCost: src.absorbCost ?? 60,
    offsets,
    wax: { half: src.wax?.half ?? 3, full: src.wax?.full ?? 6, range: Math.trunc((size * (src.wax?.range ?? 150)) / 100) },
    breaks: { crescent: src.breaks?.crescent ?? 1, half: src.breaks?.half ?? 2 },
    traceFrames: src.traceFrames ?? 16,
  };
}

/**
 * The relic (relic.js): an object the character owns and sets down (Avner's lantern). Distances in px, times in
 * frames, all turned into game units here.
 *   relic: { vars: { state, flames, mark }, flames, relight, autoReturn, darkFrames, strikeLock, struckShow,
 *            returnSpeed, margin, body, aim, markFrames, heights: { low, high }, hurtbox, catch: { state, at },
 *            toss: { reach, reachY, bounce: [x, y], untech, markFloat, markUntech }, actions: { name: {...} } }
 */
/**
 * The puppet (puppet.js): a helper that floats beside its owner and acts on orders. Distances in px, times in frames.
 *   puppet: { vars: { out, posted }, hp, downFrames, strikeLock, struckShow, follow: [behind, up], speed, dashSpeed,
 *             margin, hurtbox, actions: { name: { type: 'post', dist, height, frames } |
 *                                               { frames, at, spawn, x, y, postX, spawns: [{ at, name, x, y, postX, aim, aimY, dir }],
 *                                                 lunge: { from, frames, dist },
 *                                                 goto: { x, y, frames, from }, hideFrom, hideTo } } ,
 *             view: { edge: [x, top, bottom] } }
 *   goto: it flies to a spot relative to its owner (x forward of him, y up from the floor) over its first `frames`
 *   frames (from frame `from`, default 0), then acts there (a pour lands exactly under it). hideFrom: from that frame of
 *   the order it is not drawn (it has become what it threw); hideTo: until that frame (then it is back, e.g. popping out
 *   of its own explosion). view: the fight camera's numbers (data/system/camera.json, mirrored here because
 *   the rules can't read drawing settings): the imp is kept inside what the camera aims to show, edge px in from it.
 */
function compilePuppet(src) {
  if (!src) return null;
  const actions = {};
  for (const [name, a] of Object.entries(src.actions || {})) {
    if (a.type === 'post') { actions[name] = { name, type: 'post', dist: px(a.dist ?? 300), height: px(a.height ?? 150), frames: Math.max(1, a.frames ?? 12) }; continue; }
    const frames = Math.max(1, a.frames ?? 24);
    actions[name] = {
      name, type: 'order', frames, at: a.at ?? 0, spawn: a.spawn ?? a.spawns?.[0]?.name ?? null,
      // spawns: several throws in one order, each { at, name, x, y, postX, aim, dir } (aim: true = flies straight at the
      // opponent's body, aimY px above their feet; dir: [forward, up] = flies that way). A plain `spawn` is one of them.
      spawns: (a.spawns ?? (a.spawn ? [{ at: a.at ?? 0, name: a.spawn, x: a.x, y: a.y, postX: a.postX }] : [])).map((s) => ({
        at: s.at ?? 0, name: s.name, x: s.x === undefined ? undefined : px(s.x), y: s.y === undefined ? undefined : px(s.y),
        postX: s.postX === undefined ? null : px(s.postX), aim: s.aim ? px(s.aimY ?? 90) : null, dir: s.dir ?? null,
      })),
      lastAt: Math.max(a.at ?? 0, ...(a.spawns ?? []).map((s) => s.at ?? 0)),
      x: a.x === undefined ? undefined : px(a.x), y: a.y === undefined ? undefined : px(a.y), // where it throws from: [forward, up] px from its body centre (none: the projectile's own spawn)
      postX: a.postX === undefined ? null : px(a.postX), // forward px from it while it holds a post (it throws from where it stands)
      lunge: a.lunge ? { from: a.lunge.from ?? 0, frames: Math.max(1, a.lunge.frames ?? 1), step: Math.trunc(px(a.lunge.dist ?? 0) / Math.max(1, a.lunge.frames ?? 1)) } : null,
      goto: a.goto ? { x: px(a.goto.x ?? 0), y: px(a.goto.y ?? 0), frames: Math.max(1, a.goto.frames ?? 8), from: a.goto.from ?? 0 } : null,
      hideFrom: a.hideFrom ?? null, hideTo: a.hideTo ?? null,
    };
  }
  return {
    vars: { out: src.vars?.out ?? null, posted: src.vars?.posted ?? null, down: src.vars?.down ?? null },
    fx: { down: src.fx?.down ?? null, back: src.fx?.back ?? null, struck: src.fx?.struck ?? null }, // drawing only: named effects at it
    hp: src.hp ?? 3, downFrames: src.downFrames ?? 300, strikeLock: src.strikeLock ?? 20, struckShow: src.struckShow ?? 8,
    follow: [px(src.follow?.[0] ?? 70), px(src.follow?.[1] ?? 150)], speed: px(src.speed ?? 12), dashSpeed: px(src.dashSpeed ?? 40),
    margin: px(src.margin ?? 30), hurt: boxes([src.hurtbox ?? [-35, -50, 70, 100]]),
    lungeKinds: Object.values(src.actions || {}).filter((a) => a.lunge && a.spawn).map((a) => a.spawn),
    actions,
    view: src.view ? { ...src.view, edge: src.view.edge ?? [60, 70, 40] } : null,
  };
}

function compileRelic(src, meter) {
  if (!src) return null;
  const P = (a) => (a ? [px(a[0]), px(a[1])] : null);
  const hit = (h) => (h ? compileMoveData(h, { kind: 'special', meter }) : null);
  const actions = {};
  for (const [name, a] of Object.entries(src.actions || {})) {
    if (!['place', 'slide', 'recall', 'pendulum', 'pulse', 'moon', 'fx', 'beckon'].includes(a.type)) throw new Error(`relic action ${name}: type must be place, slide, recall, pendulum, pulse, moon, fx or beckon (got ${a.type})`);
    const hitAt = a.hitAt ?? [];
    actions[name] = {
      name, type: a.type,
      from: P(a.from), // where it leaves his hand: [forward, up] px from his position, in the release drawing
      to: P(a.to), // where it is set: [forward, up] from his position (none: it stays where it left his hand)
      frames: Math.max(1, a.frames ?? 1), arc: px(a.arc ?? 0), // its travel, and how much the travel rises
      dist: px(a.dist ?? 0), floor: px(a.floor ?? 0), drop: Math.max(1, a.drop ?? 1), // slide: how far, at what height, how fast it gets there
      hitFrom: a.hitFrom ?? 0, pastBy: px(a.pastBy ?? 30), sliding: a.sliding ? { speed: px(a.sliding.speed ?? 6), frames: a.sliding.frames ?? 10 } : null,
      hold: a.hold ?? 0, button: a.button ?? 'R', speed: px(a.speed ?? 14), // recall
      hitAt, half: hitAt.length > 1 ? hitAt[1] - hitAt[0] : 30, // pendulum: the ages it passes the bottom (and hits)
      near: px(a.near ?? 0), // pulse: within this of the lantern it always hits
      fx: a.fx ?? null,
      cost: a.cost ?? 0, // flames it spends when it fires (the second moon)
      trail: a.trail ?? null, // drawing only: named effects that follow it while it travels (the slide's sparks and dust)
      // beckon: it flies at `speed` px a frame (taking at most `frames`) to where the opponent stood, hits once on the
      // way, and stays set there. countsAs: the move its hit counts as in the combo, so that move's perCombo sees it.
      countsAs: a.countsAs ?? null,
      box: boxes(a.box ? [a.box] : []), // its hitbox from the ring, [x, y, w, h] px (y up)
      hit: hit(a.hit), far: a.hit && a.far ? hit({ ...a.hit, ...a.far }) : null,
    };
  }
  const T = src.toss ?? {};
  return {
    vars: { state: src.vars?.state ?? 'lantern', flames: src.vars?.flames ?? 'flames', mark: src.vars?.mark ?? 'mark' },
    flames: src.flames ?? 3, relight: src.relight ?? 120, autoReturn: src.autoReturn ?? 480, darkFrames: src.darkFrames ?? 30,
    strikeLock: src.strikeLock ?? 20, struckShow: src.struckShow ?? 6, returnSpeed: px(src.returnSpeed ?? 12), margin: px(src.margin ?? 20),
    body: px(src.body ?? 22), aim: px(src.aim ?? 85), markFrames: src.markFrames ?? 300,
    heights: { low: px(src.heights?.low ?? 50), high: px(src.heights?.high ?? 170) },
    hurt: boxes([src.hurtbox ?? [-12, -46, 24, 40]]),
    // catch: the state he plays when it reaches his hand standing free, where his hand is in its first drawing (from
    // his position as he stands now, empty-handed), and how far back his position moves as it starts (his two stances
    // stand at different places over the same rear foot).
    catch: { state: src.catch?.state ?? null, at: P(src.catch?.at ?? [0, 90]), shift: px(src.catch?.shift ?? 0), during: src.catch?.during ?? [] }, // during: moves that end in the catch too (the Recall)
    toss: { reach: px(T.reach ?? 40), reachY: px(T.reachY ?? 60), bounce: P(T.bounce ?? [6, 12]), untech: T.untech ?? 30, markFloat: px(T.markFloat ?? 4), markUntech: T.markUntech ?? 10 },
    actions,
  };
}

/**
 * Riteful versions (Jay, Dec 4). A special with `riteful: { ...overrides }` gets a second move, `<id>_rf`, made of
 * the normal move with the overrides laid over it (a field the overrides name replaces the normal one whole). It
 * has no input of its own: a fighter in the Riteful state (after a Rite Cancel) who starts the special gets this
 * version instead (fighter.js startCommand).
 */
/** Where a move keeps its Riteful overrides: 'riteful', or 'ex' in older files, or null (the editors use it too). */
export const ritefulKey = (m) => (m?.riteful && typeof m.riteful === 'object' ? 'riteful' : m?.ex && typeof m.ex === 'object' ? 'ex' : null);

function ritefulVersions(charId, moves) {
  const out = [];
  for (const mm of moves) {
    // Older files (the archived kits) still say `ex`: an overrides object is read as the Riteful version, the flag is
    // ignored (EX moves are gone).
    const m = mm.ex && typeof mm.ex === 'object' && !mm.riteful ? { ...mm, riteful: mm.ex } : mm;
    if (!m.riteful) continue;
    if (typeof m.riteful !== 'object') throw new Error(`${charId}: move ${m.id}: "riteful" must be an object of overrides`);
    const p = parseInput(m.input);
    if (!p || !p.motion) throw new Error(`${charId}: move ${m.id} has a Riteful version, so it must be a special (an input with a motion; got ${m.input})`);
    const { riteful, input, ex, ...base } = m;
    // It has no input, so it keeps the stance the special's input gave it (an air special stays in the air).
    out.push({ ...base, ...riteful, id: `${m.id}_rf`, name: riteful.name ?? `${m.name ?? m.id} (Riteful)`, kind: 'special', ritefulOf: m.id,
      stance: riteful.stance ?? inferStance(m, p) });
  }
  return out;
}

/**
 * Awakenings (Jay, Dec 30; docs/toska-format.md "Awakenings"). A character's top-level `awakenings` is a list of
 * { id, name, text, colour, effects: [...] }; a player picks one (world.awk) and it switches on once per round
 * (game.js). Effects, all data:
 *   { type: "moves", ids: [..], change: { ...overrides } }: while it is on, starting one of those moves starts
 *     `<id>_aw<k>` instead: the move with the overrides laid over it (like a Riteful version; fighter.js startCommand).
 *   { type: "projectiles", change: { <name>: { limit, lives, as } } }: his projectile of that name has another limit,
 *     outlives that many combos on its owner (for one that endsWhenHit), or is made as another projectile `as`.
 *   { type: "guard", var, gain: { L, M, H, S, special, projectile }, lossPct, discharge: { stun, push, fx } }: blocking
 *     charges the mechanic var; at its max the next strike he blocks stuns the attacker (combat.js).
 */
function awakenVersions(charId, moves, list) {
  const out = [];
  (list || []).forEach((A, k) => {
    for (const e of A.effects || []) {
      if (e.type !== 'moves') continue;
      for (const id of e.ids || []) {
        const m = moves.find((x) => x.id === id);
        if (!m) throw new Error(`${charId}: awakening ${A.id}: unknown move ${id}`);
        const { riteful, input, ex, ...base } = m;
        const p = parseInput(input);
        out.push({ ...base, ...e.change, id: `${id}_aw${k}`, name: `${m.name ?? id} (${A.name ?? A.id})`, awakenOf: id, kind: inferKind(m, p), stance: e.change?.stance ?? inferStance(m, p) });
      }
    }
  });
  return out;
}

function compileAwakenings(charId, list, mechanic, projectiles) {
  return (list || []).map((A, k) => {
    if (!A.id || !A.name) throw new Error(`${charId}: every awakening needs an id and a name`);
    const swap = {}, proj = {};
    let guard = null;
    for (const e of A.effects || []) {
      if (e.type === 'moves') for (const id of e.ids || []) swap[id] = `${id}_aw${k}`;
      else if (e.type === 'projectiles') {
        for (const [name, c] of Object.entries(e.change || {})) {
          if (!projectiles[name]) throw new Error(`${charId}: awakening ${A.id}: unknown projectile ${name}`);
          if (c.as && !projectiles[c.as]) throw new Error(`${charId}: awakening ${A.id}: unknown projectile ${c.as}`);
          proj[name] = { limit: c.limit ?? null, lives: c.lives ?? 0, as: c.as ?? null };
        }
      } else if (e.type === 'guard') {
        if (!mechanic.vars[e.var]) throw new Error(`${charId}: awakening ${A.id}: unknown var ${e.var}`);
        guard = { var: e.var, gain: { ...e.gain }, lossPct: e.lossPct ?? 50, discharge: { stun: e.discharge?.stun ?? 40, push: px(e.discharge?.push ?? 80), fx: e.discharge?.fx ?? null } };
      } else throw new Error(`${charId}: awakening ${A.id}: unknown effect type ${e.type}`);
    }
    return { id: A.id, name: A.name, text: A.text ?? '', colour: A.colour ?? null, swap, projectiles: proj, guard, demo: A.demo ?? null }; // demo: the select card's demonstration (src/ui/awakening-demo.js; the core never reads it)
  });
}

/** Sprite timeline from a sheet: [{ at, index }]. holds[i] frames per sprite; missing = spread evenly. */
function spriteEvents(sheet, duration) {
  if (!sheet || !sheet.count) return [];
  const out = [];
  if (Array.isArray(sheet.holds) && sheet.holds.length) {
    let t = 0;
    for (let i = 0; i < sheet.count && t < duration; i++) {
      out.push({ at: t, index: i });
      t += Math.max(1, sheet.holds[i] ?? sheet.holds[sheet.holds.length - 1]);
    }
  } else {
    for (let i = 0; i < sheet.count; i++) {
      const at = Math.floor((i * duration) / sheet.count);
      if (!out.length || out[out.length - 1].at !== at) out.push({ at, index: i });
    }
  }
  return out;
}

/**
 * A shared state as long as a stat (air dashes, the pre-jump) can be longer than the drawings were timed for: the last
 * drawing with its own hold stays up for the rest, instead of moving on to drawings that belong to something else.
 */
function stretched(sheet, duration) {
  const total = sheet.holds.reduce((a, b) => a + b, 0);
  return total >= duration ? sheet : { ...sheet, holds: [...sheet.holds.slice(0, -1), sheet.holds.at(-1) + duration - total] };
}

/** Turn a state description (system state or move) into per-frame tables. */
function compileState(name, src, stats, extra = {}) {
  const stance = src.stance ?? 'stand';
  const isMove = !!extra.move;
  let duration;
  // Stun states last as long as the stun counter; their table is only as long as their art (holds), and the last
  // frame repeats (frameOf clamps), so a block can show its pushback drawing, then hold the guard.
  if (src.stun) duration = Array.isArray(extra.sheet?.holds) ? Math.max(1, extra.sheet.holds.slice(0, extra.sheet.count).reduce((a, b) => a + b, 0)) : 1;
  else if (src.duration !== undefined) duration = ref(src.duration, stats, 'frames');
  else if (isMove) duration = Math.max(1, extra.move.startup - 1 + extra.move.active + extra.move.recovery);
  else duration = 1;

  if (typeof src.duration === 'string' && Array.isArray(extra.sheet?.holds) && extra.sheet.holds.length) extra = { ...extra, sheet: stretched(extra.sheet, duration) };

  // Collect events: generated ones first (from frame data and the sprite sheet), then explicit ones.
  const events = [];
  const [hurtStat, pushStat] = STANCE_BOX[stance] ?? STANCE_BOX.stand;
  events.push({ at: 0, hurt: stats.units[hurtStat], push: stats.units[pushStat], throwHurt: stats.units[pushStat], gravity: stance === 'air' });
  if (isMove) {
    const m = extra.move;
    const first = m.startup - 1;
    if (extra.hurtboxes) events.push({ at: 0, hurt: boxes(extra.hurtboxes) });
    // A remote hit has no real box: an empty-sized one keeps the usual "a hit is out" bookkeeping (hit ids).
    const hb = extra.hitboxes ?? (m.remote ? [[0, 0, 0, 0]] : null);
    if (hb && m.active > 0) {
      events.push({ at: first, hit: boxes(hb) });
      events.push({ at: first + m.active, hit: [] });
    }
    if (extra.throwboxes && m.active > 0) {
      events.push({ at: first, throw: boxes(extra.throwboxes) });
      events.push({ at: first + m.active, throw: [] });
    }
    // Counter state per frame: 1 = startup and active frames (a hit here is a counter hit), 2 = recovery (a hit
    // here is a Witness counter), 0 = neither. counterHit: "none" turns both off for the move.
    const ch = extra.counterHit ?? 'all';
    events.push({ at: 0, counter: ch !== 'none' ? 1 : 0 });
    if (ch !== 'none') events.push({ at: first + m.active, counter: ch === 'startup+active' ? 0 : 2 });
  }
  for (const s of spriteEvents(extra.sheet, duration)) events.push({ at: s.at, sprite: { sheet: extra.sheetName, index: s.index } });
  for (const e of src.timeline || []) events.push(normalizeEvent(e, stats, extra.sheetName));

  // Expand ranges into set + revert, then walk frame by frame.
  const sets = [];
  for (const e of events) {
    if (e.from !== undefined) {
      const { from, to, for: count, ...fields } = e;
      const last = count !== undefined ? from + count - 1 : to ?? from;
      sets.push({ at: from, fields, revertAt: last + 1 });
    } else {
      const { at, ...fields } = e;
      sets.push({ at: at ?? 0, fields });
    }
  }
  sets.forEach((s, i) => (s.order = i));
  sets.sort((a, b) => a.at - b.at || a.order - b.order);

  const cur = { sprite: null, hit: [], hitProps: null, hurt: [], push: [], throw: [], throwHurt: [], invuln: { strike: false, throw: false }, armor: 0, counter: 0, gravity: stance === 'air', catch: null, hold: null, tip: [] };
  const frames = [];
  const onEnter = [];
  const reverts = []; // { at, fields }
  let hitId = 0;
  let curHitId = 0;
  let si = 0;
  for (let f = 0; f < duration; f++) {
    const shots = [];
    for (const r of reverts.filter((r) => r.at === f)) Object.assign(cur, r.fields);
    while (si < sets.length && sets[si].at <= f) {
      const { fields, revertAt } = sets[si++];
      if (revertAt !== undefined) {
        const old = {};
        for (const k of Object.keys(fields)) if (LASTING.includes(k)) old[k] = cur[k];
        reverts.push({ at: revertAt, fields: old });
      }
      for (const [k, v] of Object.entries(fields)) {
        if (LASTING.includes(k)) {
          cur[k] = v;
          // sameHit: the hit changes shape (a longer reach on one drawing) but stays the hit already out: one hit, not two.
          if (k === 'hit') curHitId = v.length ? (fields.sameHit && curHitId ? curHitId : ++hitId) : 0;
        } else if (ONE_SHOT.includes(k)) {
          // when: the event fires only if the fighter meets it then (fighter.js meets: held button, vars). One object
          // per event, so all its one-shots are judged together, before any of them runs (Halved Moon's spends).
          shots.push(fields.when ? { type: k, value: v, when: fields.when } : { type: k, value: v });
        }
      }
    }
    frames.push({
      sprite: cur.sprite,
      hit: cur.hit,
      hitId: curHitId,
      hitProps: cur.hitProps,
      hurt: cur.hurt,
      push: cur.push,
      throw: cur.throw,
      throwHurt: cur.throwHurt,
      invStrike: !!cur.invuln?.strike,
      invThrow: !!cur.invuln?.throw,
      armor: cur.armor | 0,
      counter: cur.counter === true ? 1 : cur.counter | 0,
      gravity: !!cur.gravity,
      catch: cur.catch || null,
      hold: cur.hold || null,
      tip: cur.tip, // guard-pierce boxes: a blocked hit whose tip touches the defender breaks the block (combat.js)
    });
    onEnter.push(shots);
  }

  const cancels = (extra.cancels || src.cancels || []).map((c) => ({
    from: ref(c.from ?? 0, stats, 'frames'),
    to: ref(c.to ?? duration - 1, stats, 'frames'),
    into: new Set(c.into || []),
    hit: (c.on || ['hit', 'block']).includes('hit'),
    block: (c.on || ['hit', 'block']).includes('block'),
    whiff: (c.on || ['hit', 'block']).includes('whiff'),
  }));

  return {
    name,
    stance,
    kind: extra.kind ?? 'system',
    free: !!src.free,
    loop: !!src.loop,
    loopFrom: src.loopFrom ?? 0,
    stun: !!src.stun,
    keepVel: !!src.keepVel,
    // A free state that only lets go to idle on these frames (a drawn walk finishing its drawing before he stands).
    stopAt: Array.isArray(src.stopAt) ? src.stopAt.map((f) => ref(f, stats, 'frames')) : null,
    ownVel: onEnter.some((shots) => shots.some((s) => s.type === 'vel' || s.type === 'addVel')), // moves itself (a step): no dash skid
    throwVictim: !!src.throwVictim,
    vow: !!src.vow, // Vow's guard: hits are absorbed into Debt
    // bufferAll: a press made any time in this state still counts when one of its cancel windows opens (a held
    // pose that ignores buttons for a while, then takes the one pressed during it: Riteful Air Crescents' hold).
    bufferAll: !!src.bufferAll,
    blocking: !!src.blocking, // counts as a block state: further hits can be blocked
    guardFrom: src.guardFrom ?? null, // from this frame on, holding back blocks here (a feint he can block out of)
    techable: !!src.techable,
    floor: !!src.floor, // lying in a hard knockdown: only an OTG move can touch the fighter
    next: src.next ?? (stance === 'air' ? 'fall' : 'idle'),
    // Branches and held stances (all optional):
    nextIf: (src.nextIf || []).map((b) => ({ when: condition(b.when), to: b.to })), // at the end: the first whose condition holds, else `next`
    // branchIf: [{ at, when, to }]: partway through, as the state reaches frame `at`, it switches to `to` if `when` holds
    // (a charged normal: Avner's 5H, still holding H as the sword is raised; its own frames from `at` never play).
    branchIf: (src.branchIf || []).map((b) => ({ at: b.at | 0, when: condition(b.when), to: b.to })),
    timeout: src.timeout ?? 0, // frames in the state (loops included) before it leaves by itself to timeoutTo
    timeoutTo: src.timeoutTo ?? src.next ?? 'idle',
    onBack: src.onBack ?? null, // holding back leaves to this state (a pressed follow-up wins)
    layers: src.layers ?? null, // drawing only: effects drawn in step with the state's sprite
    landTo: src.landTo ?? 'land',
    airdash: /airdash/i.test(name), // an air dash holds his height without ending his jump's arc
    gravityPct: src.gravityPct ?? 10000, // this state's share of gravity (15000 = falls half as fast again)
    duration,
    move: extra.move ?? null,
    frames,
    onEnter,
    cancels,
  };
}

/** Convert one explicit timeline event: units for distances, stat references resolved. */
function normalizeEvent(e, stats, sheetName) {
  const out = {};
  for (const [k, v] of Object.entries(e)) {
    if (['at', 'from', 'to', 'for'].includes(k)) out[k] = ref(v, stats, 'frames');
    else if (['hit', 'hurt', 'push', 'throw', 'throwHurt', 'tip'].includes(k)) out[k] = boxes(v);
    else if (k === 'velScale') out[k] = { x: v.x === undefined ? undefined : ref(v.x, stats, 'frames'), y: v.y === undefined ? undefined : ref(v.y, stats, 'frames') };
    else if (k === 'vel' || k === 'addVel') {
      out[k] = {};
      if (v.x !== undefined) out[k].x = ref(v.x, stats, 'px');
      if (v.y !== undefined) out[k].y = ref(v.y, stats, 'px');
    } else if (k === 'sprite') out[k] = typeof v === 'number' ? { sheet: sheetName, index: v } : v;
    // A hit's own frame data: converted like the move's (distances to units), keeping only the fields it names.
    else if (k === 'hitProps') out[k] = propsOf(v);
    // hold: where the fighter this one has grabbed is kept, from this fighter's feet: { x (forward), y (up) } px, and
    // rot (degrees, drawing only). null lets go. See holdVictims in combat.js.
    // still: true keeps them exactly where they are (x / y unused); pose: a state of theirs whose first drawing they
    // show while held (drawing only; default their air hit drawing).
    else if (k === 'hold') out[k] = v ? { x: px(v.x ?? 0), y: px(v.y ?? 0), rot: v.rot ?? 0, still: !!v.still, pose: v.pose ?? null, front: v.front ?? null } : null;
    else if (k === 'toOpponent') out[k] = { to: ref(v.to ?? 70, stats, 'px'), frames: Math.max(1, v.frames ?? 6) };
    // aim: the falling opponent he just threw is steered to land on one of his own projectiles: { toward: [names], min, max, shock }. See fighter.js.
    else if (k === 'aim') out[k] = { toward: v.toward ?? [], min: v.min ?? 0, max: v.max ?? 1000, shock: v.shock ?? null, heat: !!v.heat, elseSpawn: v.elseSpawn ?? null };
    // steer: his sideways speed becomes `forward` / `back` px a frame (toward where he faces) while that direction is held. See fighter.js.
    else if (k === 'steer') out[k] = { forward: v.forward === undefined ? null : px(v.forward), back: v.back === undefined ? null : px(v.back) };
    // sling: thrown off one of his own projectiles standing near: { near: [names], range, x, y }. See fighter.js.
    else if (k === 'sling') out[k] = { forward: !!v.forward, setVar: v.setVar ?? null, heat: v.heat ?? 0, overclock: !!v.overclock, near: v.near ?? [], range: px(v.range ?? 100), x: v.x === undefined ? undefined : ref(v.x, stats, 'px'), y: v.y === undefined ? undefined : ref(v.y, stats, 'px') };
    // tug: pull the opponent (not a hit): { toward: [projectile names], dist, else, gap, frames }. See fighter.js.
    else if (k === 'tug') out[k] = { toward: v.toward ?? [], dist: px(v.dist ?? 0), else: px(v.else ?? 0), gap: px(v.gap ?? 70), frames: Math.max(1, v.frames ?? 10), through: !!v.through, lying: !!v.lying,
      shock: v.shock ? { name: v.shock.name, wait: v.shock.wait ?? 0, over: v.shock.over ?? null } : null }; // shock: a projectile of his made at the rod when the pull will bring them to it
    // recall: one of the fighter's own projectiles flies back to him: { kinds, into, to: [forward, up] px, frames, count }. See fighter.js.
    else if (k === 'recall') out[k] = { kinds: v.kinds ?? [], into: v.into, to: [px(v.to?.[0] ?? 0), px(v.to?.[1] ?? 0)], frames: Math.max(1, v.frames ?? 12), count: v.count ?? null };
    // fire: every one of the fighter's own listed projectiles is used up and becomes another: { kinds, into, hot, link, linkMax }. See fighter.js.
    else if (k === 'fire') out[k] = { kinds: v.kinds ?? [], into: v.into, hot: !!v.hot, link: v.link ?? null, linkMax: px(v.linkMax ?? 0) };
    // trace: a spanning projectile of his from him to each of his own listed projectiles: { kinds, with, x } (x px ahead of him). See fighter.js.
    else if (k === 'trace') out[k] = { kinds: v.kinds ?? [], with: v.with, x: px(v.x ?? 0) };
    // spawn: a projectile name, or { name, x, y, under: "opponent" } to put this one somewhere else than its own spawn point.
    else if (k === 'spawn' && typeof v === 'object') out[k] = { name: v.name, x: v.x === undefined ? null : px(v.x), y: v.y === undefined ? null : px(v.y), under: v.under ?? null, fuse: v.fuse ?? null, collapse: v.collapse ?? null,
      reach: v.reach ? px(v.reach) : 0, // it strikes this far ahead of where it is made: that spot is kept inside the stage, and it moves back with it
      charged: !!v.charged, wait: Math.max(0, v.wait | 0), byVar: v.byVar ? { var: v.byVar.var, names: v.byVar.names } : null }; // wait / byVar: see fighter.js spawn
    // warp: an instant move. { x, y } px (x forward), or behind: true (to the far side of the opponent, `gap` px past
    // them), behindIf: "<var>" (behind only while that var of the fighter's runs, else x / y), or swap: true (the two
    // fighters trade places). After behind / swap the fighter faces the opponent. above: px with behind = he also
    // arrives that far above the opponent's feet, wherever they are (War'Teun's Wiretap Pursuit); aboveAir: px = the
    // height used instead while the opponent is off the ground (0 = level with them).
    else if (k === 'warp') out[k] = { x: px(v.x ?? 0), y: px(v.y ?? 0), behind: !!v.behind, behindIf: v.behindIf ?? null, gap: px(v.gap ?? 70), swap: !!v.swap, stop: px(v.stop ?? 0), face: !!v.face, above: v.above === undefined ? null : px(v.above), aboveAir: v.aboveAir === undefined ? null : px(v.aboveAir), toMoon: !!v.toMoon };
    // detonate: { name, collapse }: the fighter's projectiles of that kind burst `collapse` frames from now.
    else if (k === 'detonate') out[k] = typeof v === 'string' ? { name: v, collapse: 0 } : { name: v.name, collapse: v.collapse | 0 };
    // wakeTraps: [names]: every waiting trap (a `wake` projectile) of those kinds the fighter owns wakes now.
    else if (k === 'wakeTraps') out[k] = Array.isArray(v) ? v : [v];
    // catch: { to, hitstop }: while it lasts, a strike that would hit is caught instead: no damage, the fighter
    // switches to state `to`, the attacker freezes for `hitstop`. Throws and supers are not caught; projectiles only
    // with projectiles: true (the projectile is used up). parry: true = the universal parry (it gives Devotion).
    else if (k === 'catch') out[k] = v ? { to: v.to, hitstop: v.hitstop | 0, projectiles: !!v.projectiles, parry: !!v.parry } : null;
    else out[k] = v;
  }
  return out;
}

/**
 * Another move's drawings, for a universal move or state that has none of its own yet (artFrom). The holds are
 * left out, so the drawings spread evenly over whatever length the borrower has.
 */
function borrowArt(t, from) {
  const m = from ? t.moves.find((x) => x.id === from && x.sprite) : null;
  if (!m) return undefined;
  const { holds, ...sprite } = m.sprite;
  return { id: m.id, sprite };
}

/**
 * Compile an imported Toska file (any version) plus the shared system data into a runtime character.
 * system = { defaults: fighter-defaults.json, common: common-states.json, movement: compileMovement(movement.json) }
 */
export function compileCharacter(file, system) {
  const t = importToska(file);
  const ch = t.character;
  if (!ch.id) throw new Error('character.id is required');
  const stats = compileStats(system.defaults.stats, ch.stats || {}, system.movement);
  const states = {};
  const sheets = {};
  const commands = [];
  const mechanic = compileMechanic(t.mechanic ?? file.mechanic);
  const rfMoves = ritefulVersions(ch.id, t.moves);
  const awSrc = t.awakenings ?? file.awakenings ?? [];
  const awMoves = awakenVersions(ch.id, t.moves, awSrc); // AWAKENING: <id>_aw<k>, the move as it is while that Awakening is on
  const moveIds = new Set([...t.moves, ...rfMoves, ...awMoves].map((m) => m.id));
  if (moveIds.size !== t.moves.length + rfMoves.length + awMoves.length) throw new Error(`${ch.id}: duplicate move ids`);

  // System states, with character overrides (v2 "states") and v1-style sprite moves sharing a system name.
  const content = universalContent(system);
  const common = content.states;
  for (const [name, base] of Object.entries(common)) {
    const over = t.states?.[name] || {};
    // artFrom: a universal state with no drawings of its own shows another state's (the parry shows the Vow guard).
    const spriteMove = t.moves.find((m) => m.id === name) ?? borrowArt(t, base.artFrom);
    const src = { ...base, ...over, timeline: [...(base.timeline || []), ...(over.timeline || []), ...(spriteMove?.timeline || [])] };
    if (spriteMove?.sprite) sheets[name] = spriteMove.sprite;
    states[name] = compileState(name, src, stats, { sheet: spriteMove?.sprite, sheetName: name });
  }
  // A character's own states (stances, animation branches) can carry art, like moves do.
  for (const [name, src] of Object.entries(t.states || {})) {
    if (states[name]) continue;
    if (src.sprite) sheets[name] = src.sprite;
    states[name] = compileState(name, src, stats, { sheet: src.sprite, sheetName: name });
  }
  const projectiles = compileProjectiles(t.projectiles ?? file.projectiles, system.meter);
  const relic = compileRelic(t.relic ?? file.relic, system.meter);
  const puppet = compilePuppet(t.puppet ?? file.puppet);
  if (puppet) {
    for (const v of Object.values(puppet.vars)) if (v && !mechanic.vars[v]) throw new Error(`${ch.id}: puppet names var ${v}, which the mechanic doesn't declare`);
    for (const a of Object.values(puppet.actions)) for (const sp of a.spawns ?? []) if (!projectiles[sp.name]) throw new Error(`${ch.id}: puppet action ${a.name} throws unknown projectile ${sp.name}`);
  }
  if (relic) {
    for (const v of Object.values(relic.vars)) if (!mechanic.vars[v]) throw new Error(`${ch.id}: relic names var ${v}, which the mechanic doesn't declare`);
    for (const p of Object.values(projectiles)) if (p.bend && !projectiles[p.bend.into]) throw new Error(`${ch.id}: projectile ${p.name} bends into unknown projectile ${p.bend.into}`);
  }
  const moon = compileMoon(t.moon ?? file.moon);
  const airMomentum = compileAirMomentum(t.airMomentum ?? file.airMomentum);
  if (moon) for (const v of Object.values(moon.vars)) if (!mechanic.vars[v]) throw new Error(`${ch.id}: the moon names var ${v}, which the mechanic doesn't declare`);
  for (const p of Object.values(projectiles)) checkVars(ch.id, p.name, mechanic, [p.move.onHit, p.move.onBlock, p.move.stagger?.when, { vars: p.onEnd || {} }, { vars: p.zone?.markVar ? { [p.zone.markVar]: 1 } : {} }]);

  // Universal moves (burst, Vow). A character's own move with the same id is laid over the universal one, so it
  // can give just the art, or its own boxes and frame data.
  // noUniversal: [ids] = universal moves this character does without (owner, Nov 29).
  const noUniversal = new Set(t.noUniversal ?? file.noUniversal ?? []);
  const universal = Object.entries(content.moves).filter(([id]) => !moveIds.has(id) && !noUniversal.has(id)).map(([id, m]) => {
    const art = m.sprite ? null : borrowArt(t, m.artFrom); // drawn as another move until it has its own
    return { ...m, id, ...(art ? { sprite: art.sprite } : {}) };
  });
  // The Rite meter and Rite moves (the R button): `rite: { gauge: { charges, rechargeFrames, unlimitedWhile,
  // fastWhile }, moves: [ids] }`. Every character has the gauge (Jay, Dec 4: the Rite meter): its bars default to
  // systems.json rite.bars, refilling every rite.barFrames; a character's own numbers win (how many bars it has is
  // what tells the cast apart). The ids name moves in the list above whose input uses R: they count as specials
  // unless they say otherwise, and each use spends a bar.
  const riteSrc = t.rite ?? file.rite ?? null;
  const riteIds = new Set(riteSrc?.moves || []);
  for (const id of riteIds) {
    const m = t.moves.find((x) => x.id === id);
    if (!m) throw new Error(`${ch.id}: rite names unknown move ${id}`);
    if (!String(m.input || '').includes('R')) throw new Error(`${ch.id}: Rite move ${id} must use the R button (its input is "${m.input}")`);
  }
  const RS = compileSystems(system.systems).rite;
  const rg = riteSrc?.gauge ?? (RS ? {} : null);
  if (rg && rg.unlimitedWhile && !mechanic.vars[rg.unlimitedWhile]) throw new Error(`${ch.id}: rite gauge names unknown var ${rg.unlimitedWhile}`);
  if (rg && rg.fastWhile && !mechanic.vars[rg.fastWhile.var]) throw new Error(`${ch.id}: rite gauge names unknown var ${rg.fastWhile.var}`);
  const rite = riteSrc || rg ? { moves: [...riteIds],
    gauge: rg ? { charges: rg.charges ?? RS?.bars ?? 1, rechargeFrames: rg.rechargeFrames ?? RS?.barFrames ?? 60, unlimitedWhile: rg.unlimitedWhile ?? null, fastWhile: rg.fastWhile ? { var: rg.fastWhile.var, rechargeFrames: Math.max(1, rg.fastWhile.rechargeFrames | 0) } : null } : null } : null;
  // A character's own entry over a universal move (its drawings, boxes, numbers): the universal move's timeline stays and the
  // character's is added after it (Jan 1: Augustus's Absolve drawings had replaced its invincibility).
  const own = t.moves.map((m) => (content.moves[m.id] ? { ...content.moves[m.id], ...m, ...(content.moves[m.id].timeline && m.timeline ? { timeline: [...content.moves[m.id].timeline, ...m.timeline] } : {}) } : m))
    .map((m) => (riteIds.has(m.id) && !m.kind ? { ...m, kind: 'special' } : m));

  // Moves.
  for (const m of [...own, ...rfMoves, ...awMoves, ...universal]) {
    if (common[m.id]) continue; // a sprite for a system state, handled above
    const parsed = parseInput(m.input);
    const kind = inferKind(m, parsed);
    const stance = inferStance(m, parsed);
    const move = compileMoveData(m, { kind, meter: system.meter, chord: !!parsed && parsed.buttons.length > 1, heavy: kind === 'normal' && parsed?.buttons === 'H', sNormal: kind === 'normal' && parsed?.buttons === 'S',
      strength: kind === 'normal' && parsed?.buttons.length === 1 ? parsed.buttons : null, airNormal: kind === 'normal' && !!parsed?.air });
    checkVars(ch.id, m.id, mechanic, [move.cost, move.requires, move.onHit, move.onBlock, move.onWhiff, move.hitRequires, move.stagger?.when]);
    for (const name of [...(move.oneAtATime || []), move.needsOut].filter(Boolean)) if (!projectiles[name]) throw new Error(`${ch.id}: move ${m.id} names unknown projectile ${name}`);
    if (m.sprite) sheets[m.id] = m.sprite;
    const cancels = [...(m.cancels || []), ...gatlingCancels(m, t.gatlings?.[m.id] ?? t.gatlings?.[m.ritefulOf] ?? t.gatlings?.[m.awakenOf], kind, move)];
    states[m.id] = compileState(m.id, { ...m, stance, next: m.next ?? (stance === 'air' ? 'fall' : stance === 'crouch' ? 'crouch' : 'idle') }, stats, {
      move, kind, sheet: m.sprite, sheetName: m.id, hitboxes: m.hitboxes, throwboxes: m.throwboxes, hurtboxes: m.hurtboxes, counterHit: m.counterHit, cancels,
    });
    if (parsed) {
      commands.push({
        move: m.id,
        kind,
        air: parsed.air,
        motion: parsed.motion,
        dir: parsed.dir,
        anyDir: !!m.anyDir, // a plain button that works whatever direction is held (stance follow-ups)
        rite: riteIds.has(m.id) && !!rite?.gauge, // spends a bar of the Rite gauge
        riteMove: riteIds.has(m.id), // a Rite move: doesn't use up the Riteful state
        cashout: !!m.cashout, // the Rite Cashout: every bar full, costs rite.cashout.cost bars and lowers the max
        oneAtATime: move.oneAtATime,
        needsOut: move.needsOut,
        needsNear: move.needsNear,
        perJump: move.perJump,
        buttons: parsed.buttons,
        negativeEdge: !!m.negativeEdge,
        neutral: m.neutral !== false, // false: only reachable from a cancel window that names it (chains, follow-ups)
        byName: !!m.cancelByName, // out of a cancel window only when the window names it (never through its #kind)
        chase: m.chase ?? null, // cancelled into from a move that HIT, this state starts instead (a warp skips its tell)
        cost: move.cost,
        requires: move.requires,
        perCombo: move.perCombo,
        perComboOf: m.perComboOf ?? null, // count these names' hits instead of the move's own (its projectiles, or a group)
        throw: !!(m.throwboxes && m.throwboxes.length && move.active > 0), // a throw only comes out with the opponent in range
      });
    }
  }

  // Validate references so mistakes show up at load, not mid-match.
  for (const st of Object.values(states)) {
    for (const shots of st.onEnter) {
      for (const s of shots) {
        if (s.when?.vars) checkVars(ch.id, st.name, mechanic, [{ vars: s.when.vars }]);
        if (s.type === 'addVar' || s.type === 'setVar') checkVars(ch.id, st.name, mechanic, [{ vars: s.value }]);
        if (s.type === 'meter') s.value = Math.round(s.value * (system.meter?.unit ?? 1)); // written in Devotion points
        if (s.type === 'gauge' && !mechanic.gauge) throw new Error(`${ch.id}: ${st.name} changes the gauge, but the mechanic has none`);
        if (s.type === 'spawn') for (const n of s.value?.byVar ? s.value.byVar.names.filter(Boolean) : [s.value?.name ?? s.value]) if (!projectiles[n]) throw new Error(`${ch.id}: ${st.name} spawns unknown projectile ${n}`);
        if (s.type === 'puppet' && !puppet?.actions[s.value]) throw new Error(`${ch.id}: ${st.name} names puppet action ${s.value}, which the puppet doesn't have`);
        if (s.type === 'relic' && !relic?.actions[s.value]) throw new Error(`${ch.id}: ${st.name} names relic action ${s.value}, which the relic doesn't have`);
        if (s.type === 'moon' && !moon?.offsets[s.value]) throw new Error(`${ch.id}: ${st.name} draws a moon at ${s.value}, which the moon has no offset for (moonOffset${s.value})`);
        if (s.type === 'endProjectile' && !projectiles[s.value]) throw new Error(`${ch.id}: ${st.name} ends unknown projectile ${s.value}`);
        if (s.type === 'wakeTraps') for (const n of s.value) if (!projectiles[n]?.wake) throw new Error(`${ch.id}: ${st.name} wakes ${n}, which is not a trap (wake) projectile`);
        if (s.type === 'detonate' && !projectiles[s.value.name]?.burst) throw new Error(`${ch.id}: ${st.name} detonates ${s.value.name}, which is not a burst projectile`);
        if (s.type === 'warp' && s.value.behindIf && !mechanic.vars[s.value.behindIf]) throw new Error(`${ch.id}: ${st.name} warps by unknown var ${s.value.behindIf}`);
      }
    }
    for (const to of [st.next, st.timeout ? st.timeoutTo : null, st.onBack, st.move?.onHitState, st.move?.onBlockState, st.move?.carry, ...st.nextIf.map((b) => b.to), ...st.branchIf.map((b) => b.to)]) {
      if (to && !states[to]) throw new Error(`${ch.id}: state ${st.name} goes to unknown state ${to}`);
    }
    for (const b of [...st.nextIf, ...st.branchIf]) checkVars(ch.id, st.name, mechanic, [b.when]);
  }
  // The states a normal or special hands over to on hit or block (onHitState / onBlockState) are still that use of
  // the move (combat.js keeps its contact), so a Rite Cancel can come out of them too (fighter.js riteCancel).
  for (const st of Object.values(states)) {
    if (st.move?.kind !== 'normal' && st.move?.kind !== 'special') continue;
    for (const to of [st.move.onHitState, st.move.onBlockState, st.move.carry]) if (to && !states[to].move) states[to].handOff = true;
  }
  for (const p of Object.values(projectiles)) if (p.move.varHit && !mechanic.vars[p.move.varHit.var]) throw new Error(`${ch.id}: projectile ${p.name} reads var "${p.move.varHit.var}", which the mechanic doesn't declare`);
  for (const st of Object.values(states)) if (st.move?.varHit && !mechanic.vars[st.move.varHit.var]) throw new Error(`${ch.id}: move ${st.name} reads var "${st.move.varHit.var}", which the mechanic doesn't declare`);
  if (relic?.catch.state && !states[relic.catch.state]) throw new Error(`${ch.id}: the relic's catch state ${relic.catch.state} does not exist`);
  for (const c of commands) if (c.chase && !states[c.chase]) throw new Error(`${ch.id}: move ${c.move} chases into unknown state ${c.chase}`);
  for (const p of Object.values(projectiles)) if (p.wake?.then && !projectiles[p.wake.then]) throw new Error(`${ch.id}: projectile ${p.name} becomes unknown projectile ${p.wake.then}`);
  for (const p of Object.values(projectiles)) if (p.ownerOnBlock && !states[p.ownerOnBlock]) throw new Error(`${ch.id}: projectile ${p.name} sends its owner to unknown state ${p.ownerOnBlock}`);
  for (const p of Object.values(projectiles)) if (p.ownerOnHit && !states[p.ownerOnHit]) throw new Error(`${ch.id}: projectile ${p.name} sends its owner to unknown state ${p.ownerOnHit}`);
  for (const st of Object.values(states)) {
    for (const c of st.cancels) {
      for (const into of c.into) {
        if (!into.startsWith('#') && !states[into]) throw new Error(`${ch.id}: ${st.name} cancels into unknown move ${into}`);
      }
    }
  }

  // Priority: supers, then specials (longer motions first; chords like EX before single buttons), then
  // exact-direction normals, then the rest.
  commands.sort((a, b) =>
    KIND_RANK[b.kind] - KIND_RANK[a.kind] ||
    (b.motion?.length ?? 0) - (a.motion?.length ?? 0) ||
    b.buttons.length - a.buttons.length ||
    dirRank(a.dir) - dirRank(b.dir));

  // Chord upgrades: a chord command (the parry's M+H) can take over its one-button version (5M) during the chord
  // window, because a player's two buttons rarely land on the very same frame.
  const upgrades = {};
  for (const c of commands) {
    if (c.buttons.length < 2) continue;
    for (const d of commands) {
      if (d === c || d.buttons.length !== 1 || d.motion !== c.motion || d.air !== c.air) continue;
      // Same direction; or a two-button move that takes any direction (Vow) over a plain normal.
      if (d.dir !== c.dir && !(c.anyDir && d.kind === 'normal' && d.neutral && !d.anyDir)) continue;
      if (c.buttons.includes(d.buttons)) (upgrades[d.move] ||= []).push(c);
    }
  }

  // S next to an attack button. `sOnly`: moves started by S alone with no motion (the launchers); `attackOnly`:
  // moves started by one attack button. fighter.js uses them so "attack + S" never reads as the S move.
  const sOnly = new Set(commands.filter((c) => c.buttons === 'S' && !c.motion && c.neutral).map((c) => c.move));
  const attackOnly = new Set(commands.filter((c) => c.buttons.length === 1 && 'LMH'.includes(c.buttons)).map((c) => c.move));

  const meterMax = stats.units.meterBars * (system.meter?.barSize ?? 10000);
  const meterStart = stats.units.meterStart * (system.meter?.unit ?? 1);
  return { id: ch.id, name: ch.name ?? ch.id, version: t.version, upgradedFrom: t.upgradedFrom ?? null, stats: stats.units, states, commands,
    sheets, mechanic, meterMax, meterStart, rite, upgrades, awakenings: compileAwakenings(ch.id, awSrc, mechanic, projectiles), sOnly, attackOnly, projectiles, relic, puppet, moon, airMomentum, chainUses: t.chainUses ?? file.chainUses ?? null, palettes: compilePalettes(ch.id, t.palettes),
    effects: t.effects ?? file.effects ?? {},
    art: t.art ?? file.art ?? {} }; // drawing only: carried-over drawings, the guard pose, the lantern's moon phase // drawing only: named sheet effects for `fx` cues
}

// Placeholder colours for characters that don't list any (index 0 body, 1 limbs, 2 dark detail).
const DEFAULT_PALETTES = {
  base: ['#d9534f', '#ff8a7a', '#7a2622'],
  colors: [
    { name: 'Red', colors: ['#d9534f', '#ff8a7a', '#7a2622'] },
    { name: 'Blue', colors: ['#4f8fd9', '#8ac2ff', '#223f7a'] },
    { name: 'Green', colors: ['#4fae6a', '#8de0a2', '#1f5a33'] },
    { name: 'Gold', colors: ['#c9a23a', '#f1d27a', '#5f4a12'] },
  ],
};

/**
 * Palettes (presentation data: the game never reads them). Sprites are drawn in the `base` colours only (an
 * indexed palette); each entry in `colors` replaces base colour i with its colour i. Every set must have exactly
 * as many colours as `base`, all "#rrggbb". Painted sheets are recoloured by colour range instead (src/render/
 * palette.js): optional `regions` (named hue ranges), a set's `shift` ({ region: { hue, sat, val, levels } }) and
 * `regionSheets` (the sheet paths a shift applies to; all when left out). A set's `colors` still colour the
 * placeholder figure and portraits.
 */
function compilePalettes(id, src) {
  const p = src ?? DEFAULT_PALETTES;
  const hex = /^#[0-9a-fA-F]{6}$/;
  const num = (v) => typeof v === 'number' && Number.isFinite(v);
  if (!Array.isArray(p.base) || !p.base.length || !p.base.every((c) => hex.test(c))) throw new Error(`${id}: palettes.base must be a list of "#rrggbb" colours`);
  if (!Array.isArray(p.colors) || !p.colors.length) throw new Error(`${id}: palettes.colors needs at least one colour set`);
  const regions = p.regions ?? [];
  if (!Array.isArray(regions)) throw new Error(`${id}: palettes.regions must be a list`);
  for (const r of regions) {
    if (typeof r.name !== 'string' || !Array.isArray(r.hue) || r.hue.length !== 2 || !r.hue.every((h) => num(h) && h >= 0 && h <= 360)) {
      throw new Error(`${id}: palette region ${r.name ?? '(unnamed)'} needs a name and a hue range [from, to] in degrees`);
    }
    for (const k of ['feather', 'minSat', 'maxSat', 'minVal', 'maxVal']) if (r[k] !== undefined && !num(r[k])) throw new Error(`${id}: palette region ${r.name}: ${k} must be a number`);
  }
  if (p.regionSheets !== undefined && !(Array.isArray(p.regionSheets) && p.regionSheets.every((s) => typeof s === 'string'))) {
    throw new Error(`${id}: palettes.regionSheets must be a list of sheet paths`);
  }
  for (const [i, set] of p.colors.entries()) {
    if (!Array.isArray(set.colors) || set.colors.length !== p.base.length || !set.colors.every((c) => hex.test(c))) {
      throw new Error(`${id}: palette ${i + 1} (${set.name ?? 'unnamed'}) must have ${p.base.length} "#rrggbb" colours, like base`);
    }
    for (const [name, want] of Object.entries(set.shift ?? {})) {
      if (!regions.some((r) => r.name === name)) throw new Error(`${id}: palette ${i + 1} (${set.name ?? 'unnamed'}) shifts "${name}", which is not in palettes.regions`);
      for (const k of Object.keys(want)) {
        if (k === 'levels') { if (!(Array.isArray(want.levels) && want.levels.length === 4 && want.levels.every(num) && want.levels[1] > want.levels[0])) throw new Error(`${id}: palette ${i + 1} (${set.name ?? 'unnamed'}) shift ${name}.levels must be [inLow, inHigh, outLow, outHigh]`); continue; }
        if (!['hue', 'sat', 'val'].includes(k) || !num(want[k])) throw new Error(`${id}: palette ${i + 1} (${set.name ?? 'unnamed'}) shift ${name}.${k} must be hue, sat or val, a number`);
      }
    }
  }
  const out = {
    base: p.base.map((c) => c.toLowerCase()),
    colors: p.colors.map((s, i) => ({ name: s.name ?? `Colour ${i + 1}`, colors: s.colors.map((c) => c.toLowerCase()), ...(s.shift ? { shift: s.shift } : {}), ...(s.sheetSuffix ? { sheetSuffix: String(s.sheetSuffix) } : {}) })), // sheetSuffix: this colour has its own painted sheets, <sheet><suffix>.png (Augustus, Dec 27)
  };
  if (regions.length) out.regions = regions;
  if (p.regionSheets) out.regionSheets = p.regionSheets;
  return out;
}

/**
 * Turn a move's gatling list and cancel flags into cancel windows. The window opens on the first active frame and
 * lasts to the end of the move (cancelTo overrides); it only matters after contact, because each needs a hit or block.
 *   gatling: ["5M", "2M"] (on hit or block) or { into: [...], on: ["hit"] }
 *   specialCancel: normals default to true (on hit or block); "hit" = on hit only; false = never
 *   superCancel: defaults to specialCancel
 *   jumpCancel: "hit" | "block" | true (both) | false (default)
 *   a hard launch (launch: "hard", or launcher: true) adds a super-jump cancel on hit
 *   a soft launch adds a jump cancel on hit, unless the move sets jumpCancel itself
 */
function gatlingCancels(m, gatling, kind, move) {
  const from = m.cancelFrom ?? move.startup - 1;
  const to = m.cancelTo ?? move.startup - 1 + move.active + move.recovery - 1;
  const on = (flag, dflt) => (flag === undefined ? dflt : flag === true ? ['hit', 'block'] : flag === false ? [] : [flag].flat());
  const out = [];
  if (gatling) {
    const g = Array.isArray(gatling) ? { into: gatling } : gatling;
    if (g.into.length) out.push({ from, to, into: g.into, on: g.on || ['hit', 'block'] });
  }
  const isNormal = kind === 'normal';
  const sp = on(m.specialCancel, isNormal ? ['hit', 'block'] : []);
  if (sp.length) out.push({ from, to, into: ['#special'], on: sp });
  const su = on(m.superCancel, kind === 'super' ? [] : sp.length ? sp : ['hit', 'block']);
  if (su.length && kind !== 'super') out.push({ from, to, into: ['#super'], on: su });
  const jc = on(m.jumpCancel, move.launchType === 'soft' ? ['hit'] : []);
  if (jc.length) out.push({ from, to, into: ['#jump'], on: jc });
  if (move.launchType === 'hard') out.push({ from, to, into: ['#superjump'], on: ['hit'] });
  return out;
}

/** Every var a move mentions must be declared in the mechanic, so typos fail at load. */
function checkVars(charId, moveId, mechanic, list) {
  for (const r of list) {
    for (const k of Object.keys(r?.vars || {})) {
      if (!mechanic.vars[k]) throw new Error(`${charId}: move ${moveId} uses var "${k}", which the mechanic doesn't declare`);
    }
  }
}

/** Exact single directions beat the broad 5 (any non-down) and 2 (any down). */
const dirRank = (d) => (d === null ? 0 : d === '5' || d === '2' ? 2 : 1);

/** The frame table entry for a fighter's current state and frame. */
export function frameOf(def, stateName, frame) {
  const st = def.states[stateName];
  return st.frames[frame < st.frames.length ? frame : st.frames.length - 1];
}

/** A hit's own frame data (hitProps, tipBreak): converted like the move's (distances to units), keeping only the fields it names. */
function propsOf(v) {
  const full = compileMoveData(v);
  const out = Object.fromEntries(Object.keys(v).filter((f) => f in full).map((f) => [f, full[f]]));
  if ('launch' in v) { out.launchType = full.launchType; out.launcher = full.launcher; }
  if ('airReaction' in v) out.airReaction = full.airReaction;
  if ('knockdown' in v || 'crumple' in v || 'hitReaction' in v) { out.hitReaction = full.hitReaction; out.knockdown = full.knockdown; out.crumple = full.crumple; }
  return out;
}
