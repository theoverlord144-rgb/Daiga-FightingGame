// Training mode controller. Sits between the controllers and the core:
//   - turns the settings into Player 2's controller input (the dummy), every frame: stance, guard, tech, throw tech,
//     Absolve, and reversals (reversal.js), all as real controller input,
//   - records the dummy into five slots and plays them back (one, random or in order; mirrored by facing),
//   - between frames, the training-only "set state" actions: health refill, resource overrides, position resets,
//     save and load states. A real match never runs this file, so no move behaves differently in a match.
// Pure (no DOM), so the tests drive it directly. Randomness is a seeded LCG, so a training session is repeatable.
// Settings, their values and the defaults are data: data/system/training.json.

import { RAW } from '../../core/input.js';
import { createGame } from '../../core/game.js';
import { cloneState } from '../../core/state.js';
import { px } from '../../core/fixed.js';
import { createCpu } from '../cpu.js';
import { STUN_STATES } from './frame-meter.js';
import { reversalChoices, framesUntilFree, TRIGGERS } from './reversal.js';
import DATA from '../../../data/system/training.json' with { type: 'json' };

export const TRAINING = DATA;

/** Fixed option lists from the data, by key. */
export const OPTIONS = Object.fromEntries(DATA.pages.flatMap((pg) => pg.options.filter((o) => o.values).map((o) => [o.key, o.values])));

export function defaultSettings() {
  const s = {};
  for (const pg of DATA.pages) for (const o of pg.options) s[o.key] = o.default ?? o.values?.[0] ?? 'none';
  s.res = {}; // per-player resource overrides built from the characters: 'devotion1', 'var2:moonStage', ...
  return s;
}

/** Resource rows for one player, from their character data: Devotion, Rite, Riteful, Absolve, then each gauge. */
export function resourceRows(def, world, i) {
  const P = `P${i + 1}`;
  const bars = Math.max(1, Math.round(def.meterMax / (world.meter?.barSize ?? 10000)));
  const rows = [
    { key: `devotion${i + 1}`, label: `${P} DEVOTION`, values: ['normal', 'full', 'empty', ...Array.from({ length: bars - 1 }, (_, k) => `${k + 1} bar${k ? 's' : ''}`)],
      help: 'Full and empty stay that way; a number of bars is locked there.' },
    { key: `rite${i + 1}`, label: `${P} RITE`, values: ['normal', 'full', 'empty'], help: 'The Rite bars (Rite moves, Rite Cancel). Full also brings back bars lost to a Cashout.' },
    { key: `riteful${i + 1}`, label: `${P} RITEFUL`, values: ['normal', 'always'], help: 'Always: every special comes out as its Riteful version.' },
  ];
  if (def.awakenings?.[world.awk?.[i]]) rows.push({ key: `awaken${i + 1}`, label: `${P} AWAKENING`, values: ['normal', 'always'], help: `Always: ${def.awakenings[world.awk[i]].name} is on from the start. Normal: it switches on at low health.` });
  if (world.burst) rows.push({ key: `absolve${i + 1}`, label: `${P} ABSOLVE`, values: ['normal', 'always'], help: 'Always: the once-a-round Absolve gauge stays full.' });
  for (const [name, v] of Object.entries(def.mechanic?.vars ?? {})) {
    if (!v.label || v.show === false) continue; // hidden working values (an aura timer, a mode switch): never shown, never set
    const span = v.max - v.min;
    const values = ['normal', ...(span <= 10 ? Array.from({ length: span + 1 }, (_, k) => String(v.min + k)) : ['empty', 'full'])];
    rows.push({ key: `var${i + 1}:${name}`, label: `${P} ${String(v.label).toUpperCase()}`, values, var: name,
      help: span <= 10 ? `${v.label}: locked at the number picked.` : `${v.label}: kept empty or full (empty = no cooldown for a cooldown timer).` });
  }
  return rows;
}

const DIRS = RAW.LEFT | RAW.RIGHT | RAW.UP | RAW.DOWN;
/** Screen raw input ⇄ facing-relative (bit 0 = back, bit 1 = forward), so a recording works from either side. */
export function toRelative(raw, facing) {
  if (facing > 0) return raw;
  return (raw & ~(RAW.LEFT | RAW.RIGHT)) | (raw & RAW.LEFT ? RAW.RIGHT : 0) | (raw & RAW.RIGHT ? RAW.LEFT : 0);
}
export const fromRelative = toRelative; // the same swap both ways

/** Slots as stored (run-length: [[raw, frames], ...]) ⇄ in memory (one raw per frame). */
export const packSlot = (inputs) => inputs.reduce((out, v) => { const l = out[out.length - 1]; if (l && l[0] === v) l[1]++; else out.push([v, 1]); return out; }, []);
export const unpackSlot = (runs) => (runs ?? []).flatMap(([v, n]) => Array(n).fill(v));

export function createTraining(world, settings = defaultSettings(), { seed = 12345, files = [null, null], cpuLevel = 'normal' } = {}) {
  let rng = seed >>> 0;
  const rand = () => { rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0; return rng >>> 16; };
  settings.res ??= {};
  const ddef = world.chars[1];
  const choices = reversalChoices(ddef, files[1]);
  const cpu = createCpu(world, 1, { level: cpuLevel, seed: seed & 0xffff }); // the dummy's "CPU" stance (training uses the game's CPU level)

  const t = {
    settings,
    choices, // the reversal list for the menu (labels), slots are added by name
    mode: 'dummy', // 'dummy' | 'countdown' | 'record' | 'playback'
    count: 0, // countdown frames left
    slots: Array.from({ length: DATA.slots }, () => ({ inputs: [], on: true })),
    playing: 0, // the slot playing back
    playIndex: 0,
    get recording() { return t.slots[t.playing]?.inputs ?? []; },
    blockLatch: false, // 'after first hit': blocking switched on
    calmFrames: 0,
    randomBlock: false,
    lastAttackStart: -1,
    freeFrames: 0,
    swapped: false,
    states: Array(DATA.saveSlots).fill(null), // save states (whole game snapshots)
    stateSlot: 0,
    reversal: null, // { frame, label }: the last reversal that came out on the first free frame
    revSlot: null, // a slot being played as a reversal: { slot, i }
    rolls: { throw: -1, throwTech: false, absolve: -1, absolveGo: false }, // escapes are rolled once per throw / combo
    prev: null, // the dummy's state before the step (for the REVERSAL tag)

    /** A fresh game. where: 'start' (the setting), 'left' / 'right' (a corner), 'swap' (the other side). */
    newGame(where = 'start') {
      if (where === 'swap') t.swapped = !t.swapped;
      const g = createGame(world);
      const half = world.battle.halfWidthUnits;
      const gap = px(140);
      const pos = where === 'left' ? 'left corner' : where === 'right' ? 'right corner' : settings.position;
      const youIn = settings.cornered === 'you';
      let at;
      if (pos === 'left corner') at = youIn ? [-half + px(40), -half + px(40) + gap] : [-half + px(40) + gap, -half + px(40)];
      else if (pos === 'right corner') at = youIn ? [half - px(40), half - px(40) - gap] : [half - px(40) - gap, half - px(40)];
      else at = [-world.battle.startXUnits, world.battle.startXUnits];
      if (t.swapped && pos === 'center') at = [at[1], at[0]];
      g.players[0].x = at[0];
      g.players[1].x = at[1];
      g.players[0].facing = g.players[1].x >= g.players[0].x ? 1 : -1;
      g.players[1].facing = -g.players[0].facing;
      t.blockLatch = false;
      t.calmFrames = 0;
      t.revSlot = null;
      t.reversal = null;
      t.applyResources(g, true);
      return g;
    },

    // Recording: a 3-2-1 countdown, then Player 1's controls drive the dummy until stopped.
    startRecording() { t.mode = 'countdown'; t.count = DATA.countdown * 3; },
    stopRecording() { if (t.mode === 'record' || t.mode === 'countdown') t.mode = 'dummy'; },
    get recordSlot() { return Math.max(0, Number(settings.slot) - 1); },
    startPlayback() {
      const next = t.pickSlot(true);
      if (next < 0) return false;
      t.mode = 'playback'; t.playing = next; t.playIndex = 0;
      return true;
    },
    stopPlayback() { if (t.mode === 'playback') t.mode = 'dummy'; },
    /** The slot to play: the chosen one, or by the playback setting among the slots that are on and have inputs. */
    pickSlot(first = false) {
      const ready = t.slots.map((s, i) => (s.on && s.inputs.length ? i : -1)).filter((i) => i >= 0);
      if (settings.playback === 'this slot' || !ready.length) return t.slots[t.recordSlot].inputs.length ? t.recordSlot : -1;
      if (settings.playback === 'random') return ready[rand() % ready.length];
      if (first) return ready[0];
      return ready[(ready.indexOf(t.playing) + 1) % ready.length]; // in order
    },
    clearSlot(i) { t.slots[i].inputs = []; if (t.mode === 'playback' && t.playing === i) t.mode = 'dummy'; },

    // Save states: the whole game at one frame; loading it brings back exactly that frame.
    saveState(game) { t.states[t.stateSlot] = cloneState(game); },
    loadState() { const s = t.states[t.stateSlot]; return s ? cloneState(s) : null; },
    nextStateSlot() { t.stateSlot = (t.stateSlot + 1) % t.states.length; },

    /** The controller inputs for this frame: [P1, P2]. dev = what the real controllers hold. */
    inputs(game, dev) {
      const d = game.players[1];
      t.prev = { state: d.state, free: !!ddef.states[d.state].free };
      d.holdGround = 0; // dummyInput switches it on for the frames it guards
      if (t.mode === 'countdown') {
        if (--t.count <= 0) { t.mode = 'record'; t.playing = t.recordSlot; t.slots[t.playing].inputs = []; }
        return [0, 0];
      }
      if (t.mode === 'record') {
        // Player 1's controller drives the dummy; Player 1's fighter stands still.
        t.slots[t.playing].inputs.push(toRelative(dev[0], d.facing));
        return [0, dev[0]];
      }
      if (t.mode === 'playback') {
        const rec = t.slots[t.playing].inputs;
        if (!rec.length) { t.mode = 'dummy'; return [dev[0], dev[1]]; }
        const raw = fromRelative(rec[t.playIndex], d.facing);
        if (++t.playIndex >= rec.length) { t.playIndex = 0; t.playing = Math.max(0, t.pickSlot()); }
        return [dev[0], raw];
      }
      return [dev[0], dev[1] | t.dummyInput(game)];
    },

    /** What the dummy holds this frame, decided from last frame's state. */
    dummyInput(game) {
      const [a, d] = game.players;
      const s = settings;
      if (s.stance === 'P2 controller') return 0;
      const away = a.x > d.x ? RAW.LEFT : a.x < d.x ? RAW.RIGHT : (d.facing > 0 ? RAW.LEFT : RAW.RIGHT);
      const tap = (game.frame & 1) === 0; // buttons go down every other frame, so each is a fresh press

      // A recording slot playing as a reversal.
      if (t.revSlot) {
        const rec = t.slots[t.revSlot.slot].inputs;
        if (t.revSlot.i < rec.length) return fromRelative(rec[t.revSlot.i++], d.facing);
        t.revSlot = null;
      }

      // Escapes: throw tech (H in the break window) and Absolve (its two buttons together), as the settings ask.
      if (d.state === 'thrown') {
        if (t.rolls.throw !== d.throwHeld) { t.rolls.throw = d.throwHeld; t.rolls.throwTech = s.throwTech === 'always' || (s.throwTech === 'random' && (rand() & 1) === 1); }
        if (t.rolls.throwTech) return tap ? RAW.H : 0;
      }
      if (!d.combo) t.rolls.absolve = -1;
      else if (s.absolveUse !== 'never' && world.burst?.stateSet?.has(d.state)) {
        if (t.rolls.absolve < 0) { t.rolls.absolve = 1; t.rolls.absolveGo = s.absolveUse !== 'random' || (rand() & 1) === 1; } // once per combo
        if (t.rolls.absolveGo && d.combo.hits >= (s.absolveUse === 'third hit' ? 3 : 1)) return tap ? RAW.R | RAW.S : 0;
      }

      // Tech: any button as soon as the engine allows it (in the air, and getting up from a soft knockdown).
      if (s.tech === 'air tech' && (d.state === 'tumble' || d.state === 'knockdownSoft')) return RAW.L;

      // Reversals: the move's input, timed so its button lands on the first free frame.
      const rev = t.reversalInput(game, d);
      if (rev !== null) return rev;

      if (s.stance === 'CPU') return cpu.input(game);
      let raw = s.stance === 'crouch' ? RAW.DOWN : s.stance === 'jump' ? RAW.UP : 0;

      // Blocking.
      const ast = world.chars[0].states[a.state];
      const attack = !!ast.move && ast.move.guard !== 'unblockable';
      // Something of Player 1's still on its way (a bolt, a spike, a trap once it has gone off), whatever they are doing.
      const shots = game.projectiles.filter((q) => {
        const pd = world.chars[q.owner].projectiles[q.kind];
        return q.owner === 0 && !q.end && !q.hit && !pd.noHit && !(pd.wake && q.woke < 0) && pd.move.guard !== 'unblockable';
      }).map((q) => world.chars[0].projectiles[q.kind].move.guard);
      const threat = attack || shots.length > 0;
      const guards = attack ? [ast.move.guard, ...shots] : shots;
      const inBlock = d.state.startsWith('block');
      if (attack && game.frame !== t.lastAttackStart && a.frame === 0) {
        t.lastAttackStart = game.frame;
        t.randomBlock = (rand() & 1) === 1;
      }
      let wantBlock = false;
      if (s.block === 'all') wantBlock = true;
      else if (s.block === 'random') wantBlock = t.randomBlock;
      else if (s.block === 'after first hit') {
        // Switches on when the dummy is hit, off again after a second of calm. It holds back through the hitstun,
        // so the first frame it is free it is already guarding: any gap in the string gets blocked.
        if (STUN_STATES.has(d.state) && !inBlock) t.blockLatch = true;
        const calm = !threat && ddef.states[d.state].free;
        t.calmFrames = calm ? t.calmFrames + 1 : 0;
        if (t.calmFrames > 60) t.blockLatch = false;
        wantBlock = t.blockLatch;
      }
      // While "after first hit" is switched on the dummy never lets the stick go back to neutral between hits (4, 5, 4
      // would be a back dash): it holds down-back, and back alone against an overhead or a high.
      const latched = s.block === 'after first hit' && wantBlock;
      if (wantBlock) d.holdGround = 1; // it guards on the spot: no walking back, no back dash
      if (latched && !threat && !inBlock) return (away | RAW.DOWN) & DIRS;
      if (wantBlock && (threat || inBlock)) {
        let low;
        if (s.blockGuard === 'stand only') low = false;
        else if (s.blockGuard === 'crouch only') low = true;
        else low = threat ? guards.includes('low') || (guards.every((x) => x === 'mid') && s.stance === 'crouch') : (d.state === 'blockCrouch' || s.stance === 'crouch');
        raw = away | (low ? RAW.DOWN : 0);
      }
      return raw & (DIRS | RAW.L);
    },

    /** The reversal input for this frame, or null when none is due. */
    reversalInput(game, d) {
      const key = Object.keys(TRIGGERS).find((k) => TRIGGERS[k].has(d.state));
      if (!key) return null;
      const pick = settings[key];
      if (!pick || pick === 'none') return null;
      const n = framesUntilFree(d, ddef);
      if (n === null || n < 1) return null;
      const slot = /^slot (\d)$/.exec(pick);
      if (slot) {
        // A recording as the reversal: it starts on the first free frame.
        if (n === 1 && t.slots[slot[1] - 1]?.inputs.length) { t.revSlot = { slot: slot[1] - 1, i: 1 }; return fromRelative(t.slots[slot[1] - 1].inputs[0], d.facing); }
        return null;
      }
      const c = choices.find((x) => x.label === pick);
      if (!c?.seq) return null;
      const k = c.seq.length - n;
      if (k < 0) return null;
      const raw = c.seq[k];
      // Only directions before the last frame: a button pressed early in a soft knockdown would tech instead.
      return fromRelative(k === c.seq.length - 1 ? raw : raw & DIRS, d.facing);
    },

    /** Between frames: health refill, resource overrides, and the REVERSAL tag. */
    afterStep(game) {
      const d = game.players[1];
      game.players[1].forceCounter = settings.counter === 'counter hit' ? 1 : settings.counter === 'Witness counter' ? 2 : 0;
      // A reversal: the dummy went straight from being stuck into a move, with no free frame between.
      const st = ddef.states[d.state];
      const acting = (st.move || (!st.free && !STUN_STATES.has(d.state))) && !Object.values(TRIGGERS).some((s) => s.has(d.state)); // a move, a dash, a jump
      if (t.prev && !t.prev.free && acting && d.state !== t.prev.state && Object.values(TRIGGERS).some((s) => s.has(t.prev.state))) {
        t.reversal = { frame: game.frame, move: d.state };
      }
      t.applyResources(game, false);
      if (settings.refill !== 'on') return;
      const free = game.players.every((p) => world.chars[p.id].states[p.state].free && !p.combo);
      t.freeFrames = free ? t.freeFrames + 1 : 0;
      if (t.freeFrames === 40) {
        for (const p of game.players) {
          p.health = Math.round((world.chars[p.id].stats.health * parseInt(settings[`health${p.id + 1}`] ?? '100', 10)) / 100);
          if (world.burst && p.burst < world.burst.gaugeMax) p.burst = world.burst.gaugeMax; // burst back too
        }
      }
    },

    /** Resource overrides, every frame (and on a reset, the health they start with). */
    applyResources(game, fresh) {
      for (const p of game.players) {
        const def = world.chars[p.id];
        const n = p.id + 1;
        const r = settings.res;
        if (fresh) p.health = Math.round((def.stats.health * parseInt(settings[`health${n}`] ?? '100', 10)) / 100);
        const dv = r[`devotion${n}`];
        const bar = world.meter?.barSize ?? 10000;
        if (dv === 'full') p.meter = def.meterMax;
        else if (dv === 'empty') p.meter = 0;
        else if (dv && dv !== 'normal') p.meter = Math.min(def.meterMax, parseInt(dv, 10) * bar);
        const rite = r[`rite${n}`];
        if (rite === 'full') { if (def.rite?.gauge) p.riteMax = def.rite.gauge.charges; p.rite = p.riteMax; }
        else if (rite === 'empty') p.rite = 0;
        if (r[`riteful${n}`] === 'always' && p.riteful < 2) p.riteful = 2;
        if (r[`awaken${n}`] === 'always' && p.awk >= 0) p.awake = 1; // AWAKENING
        if (r[`absolve${n}`] === 'always' && world.burst) p.burst = world.burst.gaugeMax;
        for (const [k, v] of Object.entries(r)) {
          const m = /^var(\d):(.+)$/.exec(k);
          if (!m || Number(m[1]) !== n || v === 'normal') continue;
          const spec = def.mechanic?.vars?.[m[2]];
          if (!spec) continue;
          p.vars[m[2]] = v === 'full' ? spec.max : v === 'empty' ? spec.min : Number(v);
        }
      }
    },
  };
  return t;
}
