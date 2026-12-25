// Training mode (Jay's brief, Dec 8; report docs/reports/training-mode.md): save and load states, the gap counter,
// reversals on the first free frame, the five recording slots, resources for every character, the attack data.
// The frame meter's startup / active / recovery / advantage tests are in training.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { step } from '../src/core/game.js';
import { hashState, serializeState } from '../src/core/state.js';
import { RAW } from '../src/core/input.js';
import { px } from '../src/core/fixed.js';
import { createFrameMeter } from '../src/ui/training/frame-meter.js';
import { createSystemsReadout } from '../src/ui/training/systems-readout.js';
import { createTraining, defaultSettings, resourceRows, packSlot, unpackSlot, TRAINING } from '../src/ui/training/training.js';
import { framesUntilFree, inputSequence, reversalChoices } from '../src/ui/training/reversal.js';
import { loadWorld, loadChar, loadJSON, fightInputs } from './helpers.js';

const FX = 'tests/fixtures/fighter.toska.json';
const A = loadChar(FX);
const W = loadWorld(FX, FX);
const CAST = ['avner', 'largos', 'warteun', 'khairo', 'toyle', 'neta'];
const BTN = { L: RAW.L, M: RAW.M, H: RAW.H, S: RAW.S };

/** P1 presses `presses` ({ frame: raw }) against the dummy for `frames` frames; returns everything measured. */
function run(settings, presses, { gap = 70, frames = 160, keep = true } = {}) {
  const tr = createTraining(W, { ...defaultSettings(), refill: 'off', ...settings });
  const g = tr.newGame();
  g.players[0].x = -px(gap / 2);
  g.players[1].x = px(gap / 2);
  const meter = createFrameMeter();
  const readout = createSystemsReadout();
  const log = [];
  for (let f = 0; f < frames; f++) {
    step(g, tr.inputs(g, [presses[f] ?? 0, 0]), W);
    tr.afterStep(g);
    meter.update(g, W);
    readout.update(g, W);
    log.push({ f, p1: g.players[0].state, d: g.players[1].state, free: !!W.chars[1].states[g.players[1].state].free, cues: g.cues.map((c) => c.type) });
    if (keep) g.players[0].x = Math.min(g.players[0].x, g.players[1].x - px(gap)); // stay in range of each other
  }
  return { tr, g, meter, readout, log };
}

test('save and load state: the same 300 frames from a loaded state end byte-identical, ten times over', () => {
  const tr = createTraining(W, { ...defaultSettings(), refill: 'off' });
  let g = tr.newGame();
  const plan = fightInputs(7);
  const warm = [];
  for (let f = 0; f < 120; f++) { warm.push(plan(g)); step(g, warm[f], W); } // somewhere in the middle of a fight
  tr.saveState(g);
  const ends = new Set();
  const rec = []; // the 300 frames, recorded on the first run and played again on the other nine
  for (let n = 0; n < 10; n++) {
    g = tr.loadState();
    for (let f = 0; f < 300; f++) { if (n === 0) rec.push(plan(g)); step(g, rec[f], W); }
    ends.add(serializeState(g));
  }
  assert.equal(ends.size, 1, 'every run ends in exactly the same state');
  // And the snapshot itself is untouched by the runs played from it.
  const again = tr.loadState();
  const fresh = tr.newGame();
  for (let f = 0; f < 120; f++) step(fresh, warm[f], W);
  assert.equal(hashState(again), hashState(fresh));
  // Three slots: each keeps its own.
  tr.nextStateSlot();
  assert.equal(tr.loadState(), null, 'slot 2 starts empty');
  tr.nextStateSlot(); tr.nextStateSlot();
  assert.equal(hashState(tr.loadState()), hashState(fresh), 'back round to slot 1');
});

test('advantage on hit and block matches the move data worked out by hand, for three moves on two characters', () => {
  const DUMMY = 'tests/fixtures/dummy/dummy.toska.json';
  for (const [path, ids] of [[FX, ['5L', '5M', '5H']], [DUMMY, ['5L', '2M', '5H']]]) {
    const file = loadJSON(path);
    const w = loadWorld(path, path);
    for (const id of ids) {
      const m = file.moves.find((x) => x.id === id);
      for (const block of [false, true]) {
        const tr = createTraining(w, { ...defaultSettings(), refill: 'off', block: block ? 'all' : 'none' });
        const g = tr.newGame();
        g.players[0].x = -px(30); g.players[1].x = px(30);
        const meter = createFrameMeter();
        const dir = id[0] === '2' ? RAW.DOWN : 0;
        for (let f = 0; f < 120; f++) { step(g, tr.inputs(g, [f === 0 ? dir | BTN[id[1]] : f < 3 ? dir : 0, 0]), w); meter.update(g, w); }
        // By hand: a hit on the first active frame leaves the attacker (active - 1) + recovery frames; the defender is
        // stuck for the hit- or blockstun.
        const hand = (block ? m.blockstun : m.hitstun) - (m.active - 1 + m.recovery);
        assert.equal(meter.advantage.value, hand, `${path} ${id} on ${block ? 'block' : 'hit'}`);
        assert.equal(meter.advantage.kind, block ? 'block' : 'hit');
      }
    }
  }
});

test('gap: a link with a one-frame hole shows GAP 1 and is blocked under "after first hit"; a true combo shows neither', () => {
  // 5L, then a second 5L pressed later and later after it: find the first press that leaves the dummy a free frame.
  const end = A.states['5L'].duration;
  let hole = null, combo = null;
  for (let wait = 0; wait < 16 && hole === null; wait++) {
    const r = run({ block: 'none' }, { 0: RAW.L, [end + wait]: RAW.L }, { gap: 40, frames: 70 });
    const hits = r.log.flatMap((l) => l.cues).filter((c) => c === 'hit').length;
    if (hits < 2) continue;
    if (r.meter.gap) hole = { wait, gap: r.meter.gap.frames };
    else combo = { wait, hits: r.g.players[1].combo?.hits ?? r.readout.combo[0]?.hits };
  }
  assert.ok(combo && hole, 'there is a linking 5L and one that leaves a hole');
  assert.equal(hole.gap, 1, 'the first late press leaves exactly one free frame');
  assert.equal(combo.hits, 2, 'the link before it is a true combo: 2 hits, no gap');
  const late = run({ block: 'after first hit' }, { 0: RAW.L, [end + hole.wait]: RAW.L }, { gap: 40, frames: 70 });
  assert.deepEqual(late.log.flatMap((l) => l.cues).filter((c) => c === 'hit' || c === 'block'), ['hit', 'block'], 'the hole gets blocked');
  assert.equal(late.meter.gap.frames, 1, 'and shows GAP 1');
  const tight = run({ block: 'after first hit' }, { 0: RAW.L, [end + combo.wait]: RAW.L }, { gap: 40, frames: 70 });
  assert.deepEqual(tight.log.flatMap((l) => l.cues).filter((c) => c === 'hit' || c === 'block'), ['hit', 'hit'], 'the true combo still hits');
  assert.equal(tight.meter.gap, null);
});

/** The first frame the dummy is free after the exchange that `presses` starts, with no reversal set. */
function firstFree(settings, presses, opts) {
  const r = run(settings, presses, opts);
  const hitAt = r.log.findIndex((l) => l.cues.some((c) => ['hit', 'block'].includes(c)));
  return r.log.findIndex((l, i) => i > hitAt && l.free);
}

test('reversals come out on the first frame the dummy can act: after blockstun, after hitstun, on wake-up', () => {
  const tr = createTraining(W);
  const jab = tr.choices.find((c) => c.move === '5L').label;
  for (const [setting, settings, presses] of [
    ['revBlock', { block: 'all' }, { 0: RAW.H }],
    ['revHit', { block: 'none' }, { 0: RAW.H }],
    ['revWake', { block: 'none', tech: 'no tech' }, { 0: RAW.DOWN | RAW.H, 1: RAW.DOWN }],
  ]) {
    const opts = { frames: 200 };
    const free = firstFree(settings, presses, opts);
    assert.ok(free > 0, `${setting}: the dummy gets free`);
    const r = run({ ...settings, [setting]: jab }, presses, opts);
    const hitAt = r.log.findIndex((l) => l.cues.some((c) => ['hit', 'block'].includes(c)));
    const out = r.log.findIndex((l, i) => i > hitAt && l.d === '5L');
    assert.equal(out, free, `${setting}: the jab starts on frame ${free}, the first free one (it came on ${out})`);
    assert.equal(r.tr.reversal?.move, '5L', `${setting}: tagged REVERSAL`);
  }
});

test('reversals: motions are played as their real inputs, and the list offers every ground move version', () => {
  const avner = loadChar('data/characters/avner/avner.toska.json');
  const file = loadJSON('data/characters/avner/avner.toska.json');
  const waning = avner.commands.find((c) => c.move === 'waningL');
  assert.deepEqual(inputSequence(waning), [RAW.DOWN, RAW.DOWN | RAW.LEFT, RAW.LEFT | RAW.L], '214L');
  const list = reversalChoices(avner, file).map((c) => c.label);
  for (const want of ['none', 'jump', 'back dash', 'Waning (L)', 'Waning (H)', "Lunar's Advent"]) assert.ok(list.includes(want), want);
  assert.ok(!list.some((l) => /Throw$/.test(l) && /Forward|Back/.test(l)), 'no throws');
  // A 214 out of blockstun on the first frame, with Avner as the dummy.
  const w = loadWorld(FX, 'data/characters/avner/avner.toska.json');
  for (const pick of ['Waning (L)', 'back dash']) {
    let free = -1, out = -1;
    for (const rev of ['none', pick]) {
      const tr = createTraining(w, { ...defaultSettings(), refill: 'off', block: 'all', revBlock: rev }, { files: [null, file] });
      const g = tr.newGame();
      g.players[0].x = -px(35); g.players[1].x = px(35);
      let hit = -1;
      for (let f = 0; f < 120; f++) {
        step(g, tr.inputs(g, [f === 0 ? RAW.H : 0, 0]), w);
        tr.afterStep(g);
        const d = g.players[1];
        if (hit < 0 && g.cues.some((c) => c.type === 'block')) hit = f;
        if (hit >= 0 && rev === 'none' && free < 0 && w.chars[1].states[d.state].free) free = f;
        if (hit >= 0 && rev !== 'none' && out < 0 && !d.state.startsWith('block')) out = f;
      }
      if (rev !== 'none') {
        const tr2 = tr;
        assert.equal(out, free, `${pick}: out on the first free frame`);
        assert.ok(tr2.reversal, `${pick}: tagged`);
      }
    }
  }
});

test('framesUntilFree counts blockstun, hitstun and the knockdown to wake-up chain', () => {
  const p = { state: 'blockStand', stun: 9, hitstop: 4, frame: 0 };
  assert.equal(framesUntilFree(p, A), 4 + 9 + 1);
  assert.equal(framesUntilFree({ state: 'wakeup', frame: 3, hitstop: 0, stun: 0 }, A), A.states.wakeup.duration - 3);
  assert.equal(framesUntilFree({ state: 'knockdown', frame: 0, hitstop: 0, stun: 0 }, A), A.states.knockdown.duration + A.states.wakeup.duration);
  assert.equal(framesUntilFree({ state: 'idle', frame: 0, hitstop: 0, stun: 0 }, A), 0);
});

test('recording: five slots; random and in-order playback use the slots that are on; slots pack and unpack', () => {
  const tr = createTraining(W, { ...defaultSettings(), refill: 'off' });
  assert.equal(tr.slots.length, TRAINING.slots);
  tr.slots[0].inputs = [RAW.L, 0];
  tr.slots[2].inputs = [RAW.M, 0, 0];
  tr.slots[3].inputs = [RAW.H];
  tr.slots[3].on = false;
  tr.settings.playback = 'in order';
  assert.ok(tr.startPlayback());
  const g = tr.newGame();
  const played = [];
  for (let f = 0; f < 10; f++) { played.push(tr.playing); tr.inputs(g, [0, 0]); }
  assert.deepEqual([...new Set(played)], [0, 2], 'slots 1 and 3, never the switched-off 4');
  tr.settings.playback = 'random';
  const seen = new Set();
  for (let f = 0; f < 200; f++) { tr.inputs(g, [0, 0]); seen.add(tr.playing); }
  assert.deepEqual([...seen].sort(), [0, 2]);
  const long = [0, 0, 0, RAW.L, RAW.L, 0];
  assert.deepEqual(packSlot(long), [[0, 3], [RAW.L, 2], [0, 1]]);
  assert.deepEqual(unpackSlot(packSlot(long)), long);
});

test('recording mirror: a forward dash recorded facing right still dashes toward the opponent when facing left', () => {
  const tr = createTraining(W, { ...defaultSettings(), refill: 'off' });
  let g = tr.newGame();
  // Record on the left side (dummy facing right): forward dash = right, neutral, right.
  [g.players[0].x, g.players[1].x] = [px(150), -px(150)];
  g.players[0].facing = -1; g.players[1].facing = 1;
  tr.startRecording();
  for (let f = 0; f < TRAINING.countdown * 3; f++) step(g, tr.inputs(g, [0, 0]), W);
  const dash = [RAW.RIGHT, 0, RAW.RIGHT, RAW.RIGHT, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (const raw of dash) step(g, tr.inputs(g, [raw, 0]), W);
  tr.stopRecording();
  assert.ok(g.players[1].x > -px(150), 'it dashed right, toward P1');
  // Now on the right side, facing left: the playback dashes left, toward P1.
  g = tr.newGame();
  const x0 = g.players[1].x;
  tr.startPlayback();
  let dashed = false;
  for (let f = 0; f < dash.length; f++) { step(g, tr.inputs(g, [0, 0]), W); if (g.players[1].state === 'dashF') dashed = true; }
  assert.ok(dashed, 'a forward dash, not a back dash');
  assert.ok(g.players[1].x < x0, 'toward the opponent');
});

test('resources: every mode works for every resource of every character', () => {
  for (const id of CAST) {
    const path = `data/characters/${id}/${id}.toska.json`;
    const w = loadWorld(path, path);
    for (const i of [0, 1]) {
      const def = w.chars[i];
      for (const row of resourceRows(def, w, i)) {
        for (const v of row.values) {
          const tr = createTraining(w, { ...defaultSettings(), refill: 'off', res: { [row.key]: v } });
          const g = tr.newGame();
          const p = g.players[i];
          // Spend everything, run a frame, see what the setting made of it.
          p.meter = 0; p.rite = 0; p.burst = 0; p.riteful = 0;
          for (const [k, spec] of Object.entries(def.mechanic?.vars ?? {})) p.vars[k] = spec.max;
          const before = { meter: 0, rite: 0, burst: 0, riteful: 0, vars: { ...p.vars } };
          step(g, [0, 0], w);
          tr.afterStep(g);
          const what = `${id} P${i + 1} ${row.key} = ${v}`;
          if (v === 'normal') {
            if (row.var) assert.ok(p.vars[row.var] <= before.vars[row.var], `${what}: left to the game`);
            continue;
          }
          if (row.key.startsWith('devotion')) assert.equal(p.meter, v === 'full' ? def.meterMax : v === 'empty' ? 0 : parseInt(v, 10) * (w.meter?.barSize ?? 10000), what);
          else if (row.key.startsWith('rite')) {
            if (row.key.startsWith('riteful')) assert.ok(p.riteful > 0, what);
            else assert.equal(p.rite, v === 'full' ? p.riteMax : 0, what);
          } else if (row.key.startsWith('absolve')) assert.equal(p.burst, w.burst.gaugeMax, what);
          else if (row.var) {
            const spec = def.mechanic.vars[row.var];
            assert.equal(p.vars[row.var], v === 'full' ? spec.max : v === 'empty' ? spec.min : Number(v), what);
          }
        }
      }
    }
  }
  // Avner's Moonrite is one of his rows, picked up from his data.
  const wa = loadWorld('data/characters/avner/avner.toska.json', FX);
  const rows = resourceRows(wa.chars[0], wa, 0);
  assert.deepEqual(rows.find((r) => r.var === 'moonStage').values, ['normal', '0', '1', '2', '3']);
  // Health: the refill brings it back to the share picked.
  const r = run({ refill: 'on', health2: '50%' }, { 0: RAW.H }, { frames: 140 });
  assert.equal(r.g.players[1].health, Math.round(A.stats.health / 2));
});

test('attack data: raw damage, the scaling it got, the damage dealt, the stun and guard, from the core\'s own report', () => {
  const r = run({ block: 'none' }, { 0: RAW.L, 9: RAW.M }, { gap: 40, frames: 60 });
  const h = r.readout.hit(0);
  const m = A.states['5M'].move;
  assert.equal(h.move, '5M');
  assert.equal(h.raw, m.damage);
  assert.ok(h.scalePct < 100, 'the second hit is scaled');
  const scaled = Math.trunc((m.damage * h.scalePct) / 100);
  assert.ok(h.damage <= scaled && h.damage >= scaled * 0.9, 'damage = raw x scaling, less the guts');
  assert.equal(r.readout.combo[0].damage, A.stats.health - r.g.players[1].health, 'the combo total is the health lost');
  assert.equal(h.guard, m.guard);
  assert.ok(h.stun > 0 && h.stun <= m.hitstun);
  assert.equal(r.readout.combo[0].hits, 2);
  const b = run({ block: 'all' }, { 0: RAW.H }, { gap: 40, frames: 60 }).readout.hit(0);
  assert.deepEqual([b.kind, b.stun], ['block', A.states['5H'].move.blockstun]);
});

test('throw tech and Absolve: the dummy escapes when told to', () => {
  const thrown = (throwTech) => run({ throwTech }, { 0: RAW.RIGHT | RAW.H, 1: RAW.RIGHT }, { gap: 40, frames: 60 }).log.some((l) => l.cues.includes('tech'));
  assert.equal(thrown('always'), true);
  assert.equal(thrown('never'), false);
  const W2 = W;
  const absolved = (absolveUse) => run({ absolveUse, block: 'none', res: { devotion2: 'full', absolve2: 'always' } }, { 0: RAW.L, 9: RAW.L, 18: RAW.M }, { gap: 40, frames: 60 }).log.some((l) => l.cues.includes('burst'));
  assert.ok(W2.burst?.enabled);
  assert.equal(absolved('first hit'), true);
  assert.equal(absolved('never'), false);
});
