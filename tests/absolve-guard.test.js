// Universal systems, section 7 (docs/specs/universal-systems.md): Absolve (R+S while being comboed). Repel and Draw
// (two attack buttons during blockstun) were removed with the Rite meter (Jay, Dec 4); their tests went with them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compileCharacter } from '../src/core/character.js';
import { createGame, step } from '../src/core/game.js';
import { enterState } from '../src/core/fighter.js';
import { RAW } from '../src/core/input.js';
import { px } from '../src/core/fixed.js';
import { runSyncTest } from '../src/net/sync-test.js';
import { loadWorld, loadJSON, lcg, SYSTEM, wideStage } from './helpers.js';

const RULES = loadJSON('data/system/systems.json');
const BURST = loadJSON('data/system/burst.json');
const BIG = [[0, 0, 400, 300]];
const base = { startup: 4, active: 2, recovery: 8, damage: 500, hitstun: 20, untech: 20, blockstun: 10, hitstop: 8,
  pushbackHit: 0, pushbackBlock: 0, selfPushback: 0, hitboxes: BIG };
const file = () => ({ engine: 'Toska', version: 2, character: { id: 'g-balanced', stats: {} },
  projectiles: { ball: { speed: 10, spawn: [40, 60], hitbox: [-20, -20, 40, 40], lifetime: 200, damage: 300, hitstun: 20, blockstun: 20, hitstop: 4 } },
  moves: [
    { ...base, id: '5L', input: '5L' },
    { ...base, id: '5M', input: '5M', damage: 800 },
    { ...base, id: 'long', input: '5H', startup: 4, active: 2, recovery: 40, blockstun: 30 },
    { ...base, id: 'slow', input: '5S', startup: 12, active: 4, recovery: 20, hitboxes: [[900, 0, 10, 10]] },
    { ...base, id: 'up', input: '2S', launch: { x: 0, y: 14 } },
    { ...base, id: 'throwBall', input: '214L', startup: 6, active: 0, recovery: 30, hitboxes: undefined, timeline: [{ at: 6, spawn: 'ball' }] },
  ] });
const T = compileCharacter(file(), SYSTEM);
const W = wideStage(loadWorld(T, T));
const D = SYSTEM.meter.unit;
const RS = RAW.R | RAW.S;
const BACK2 = RAW.RIGHT; // Player 2 stands on the right: right is back

function setup(x1 = -50, x2 = 50, world = W) {
  const g = createGame(world);
  g.players[0].x = px(x1);
  g.players[1].x = px(x2);
  return g;
}
function arrange(g, i, state, frame = 0, world = W) {
  const p = g.players[i];
  enterState(p, world.chars[i], state);
  p.frame = frame - 1;
}
const go = (g, n, raw = [0, 0], world = W) => { for (let i = 0; i < n; i++) step(g, raw, world); };
/** P1's `move` lands on the next step while P2 holds `raw2`. */
function strike(g, move = '5L', raw2 = 0, world = W) {
  arrange(g, 0, move, world.chars[0].states[move].move.startup - 1, world);
  step(g, [0, raw2], world);
}
/** Step with P2 holding `raw2` until a cue of `type` shows (returns it), or `max` frames pass (returns null). */
function until(g, type, raw2, max = 20, raw1 = 0, world = W) {
  for (let i = 0; i < max; i++) {
    step(g, [raw1, raw2], world);
    const c = g.cues.find((x) => x.type === type);
    if (c) return c;
  }
  return null;
}

// ---------- Absolve ----------

/** P2 has just been hit by P1's 5L and holds `meter` Devotion. */
function comboed(meter = 400, { witness = false } = {}) {
  const g = setup();
  if (witness) arrange(g, 1, 'slow', 20);
  strike(g);
  assert.equal(g.players[1].state, 'hitStand');
  assert.equal(g.players[1].combo.witness, witness ? 1 : 0);
  g.players[1].meter = meter * D;
  return g;
}

test('the rules files hold the spec\'s numbers', () => {
  assert.deepEqual(RULES.absolve, { cost: 200, witnessCost: 300 });
  assert.equal(BURST.buttons, 'RS');
  assert.equal(BURST.moves.absolve.pushbackHit, 480, 'half of the 960 pixel screen');
  assert.equal(BURST.recovery.absolve_recovery.duration, 40);
  assert.equal(RULES.repel, undefined, 'Repel is gone (Dec 4)');
  assert.equal(RULES.draw, undefined, 'Draw is gone (Dec 4)');
  assert.deepEqual([BURST.perFrame, BURST.hurtPct, BURST.start], [0, 0, BURST.gaugeMax], 'once per round: full at the start, never refills by itself');
});

test('Absolve costs 200 Devotion and cannot be used with less', () => {
  let g = comboed(250);
  assert.ok(until(g, 'burst', RS));
  assert.equal(g.players[1].state, 'absolve');
  assert.equal(g.players[1].meter, 50 * D);
  assert.equal(g.players[1].combo, null, 'the combo is over');
  g = comboed(200);
  assert.ok(until(g, 'burst', RS));
  assert.equal(g.players[1].meter, 0);
  g = comboed(199);
  assert.equal(until(g, 'burst', RS), null);
  assert.equal(g.players[1].meter, 199 * D, 'nothing was paid');
  assert.equal(g.players[1].burst, BURST.gaugeMax, 'and it is still available');
});

test('Absolve costs 300 against a combo that began with a Witness counter', () => {
  let g = comboed(299, { witness: true });
  assert.equal(until(g, 'burst', RS), null, '299 is not enough');
  g = comboed(350, { witness: true });
  const cue = until(g, 'burst', RS);
  assert.ok(cue);
  assert.equal(cue.cost, 300 * D);
  assert.equal(g.players[1].meter, 50 * D);
});

test('Absolve: once per round', () => {
  const g = comboed(400);
  const d = g.players[1];
  assert.ok(until(g, 'burst', RS));
  assert.equal(d.burst, 0);
  go(g, 80);
  assert.equal(d.state, 'idle');
  // Comboed again with plenty of Devotion: no second Absolve.
  g.players[0].x = d.x - px(100);
  enterState(g.players[0], T, 'idle');
  strike(g);
  assert.equal(d.state, 'hitStand');
  assert.equal(d.meter >= 200 * D, true);
  assert.equal(until(g, 'burst', RS), null);
  // A new round refills it (tests/match.test.js checks the refill itself): with the gauge back, it works again.
  d.burst = BURST.gaugeMax;
  strike(g);
  assert.ok(until(g, 'burst', RS));
});

test('Absolve only works while being comboed, and only with R+S', () => {
  const g = setup();
  g.players[1].meter = 400 * D;
  assert.equal(until(g, 'burst', RS, 6), null, 'standing free');
  for (const buttons of [RAW.H | RAW.S, RAW.R, RAW.S, RAW.R | RAW.L]) {
    const g2 = comboed(400);
    assert.equal(until(g2, 'burst', buttons, 6), null);
  }
  // While blocking: no.
  const g3 = setup();
  g3.players[1].meter = 400 * D;
  strike(g3, '5L', BACK2);
  assert.equal(g3.players[1].state, 'blockStand');
  assert.equal(until(g3, 'burst', RS | BACK2, 8), null);
});

test('Absolve: 20 frames of invincibility', () => {
  const g = comboed(400);
  const d = g.players[1];
  assert.ok(until(g, 'burst', RS));
  const hp = d.health;
  // P1 swings again and again into the first frames of the Absolve.
  enterState(g.players[0], T, 'idle');
  strike(g, '5M');
  assert.equal(d.health, hp, 'no damage');
  assert.equal(d.state, 'absolve');
  const frames = T.states.absolve.frames;
  assert.equal(frames.filter((f) => f.invStrike && f.invThrow).length, 20);
  assert.ok(frames.slice(0, 20).every((f) => f.invStrike));
});

test('Absolve knocks the attacker back half a screen', () => {
  const g = comboed(400);
  const a = g.players[0];
  const x = a.x;
  assert.ok(until(g, 'burst', RS));
  assert.ok(until(g, 'hit', 0, 30), 'the Absolve hits the attacker'); // (30, was 20: the freeze below)
  assert.equal(a.state, 'hitStand');
  go(g, 30);
  assert.equal(x - a.x, px(480));
  assert.equal(a.health, T.stats.health, 'it does no damage');
});

test('Absolve wipes the slate: the attacker loses all the Devotion that combo gave them', () => {
  const g = setup();
  const [a, d] = g.players;
  a.meter = 70 * D; // had this before the combo
  strike(g);
  go(g, 12);
  strike(g, '5M');
  const gave = d.combo.gave;
  assert.ok(gave > 0);
  assert.equal(a.meter, 70 * D + gave);
  d.meter = 400 * D;
  const cue = until(g, 'burst', RS);
  assert.equal(cue.wiped, gave);
  assert.equal(a.meter, 70 * D, 'back to what they had before the combo');
  // If they already spent some of it, they lose what is left, never below zero.
  const g2 = setup();
  strike(g2);
  g2.players[0].meter = 3 * D;
  g2.players[1].meter = 400 * D;
  assert.ok(until(g2, 'burst', RS));
  assert.equal(g2.players[0].meter, 0);
});

test('the bait: if the attacker blocks it, the burster has 40 frames of recovery and can be punished', () => {
  const g = comboed(400);
  const [a, d] = g.players;
  assert.ok(until(g, 'burst', RS));
  // The attacker stops and holds back.
  enterState(a, T, 'idle');
  assert.ok(until(g, 'block', 0, 30, RAW.LEFT), 'blocked');
  assert.equal(d.state, 'absolve_recovery');
  assert.equal(T.states.absolve_recovery.duration, 40);
  assert.ok(T.states.absolve_recovery.frames.every((f) => !f.invStrike), 'not invincible');
  // 40 frames stuck (after the block's hitstop), then free.
  go(g, d.hitstop);
  let stuck = 0;
  const probe = JSON.parse(JSON.stringify(g));
  while (probe.players[1].state === 'absolve_recovery' && stuck < 100) { step(probe, [0, 0], W); stuck++; }
  assert.equal(stuck, 40);
  // The punish: the attacker's blockstun (12) is long over; their hit lands.
  go(g, 14);
  assert.equal(a.state, 'idle');
  assert.equal(d.state, 'absolve_recovery');
  strike(g, '5M');
  assert.equal(d.state, 'hitStand');
  assert.equal(d.health, T.stats.health - 500 - 800);
  // When it hits instead, the burster recovers normally.
  const g2 = comboed(400);
  assert.ok(until(g2, 'burst', RS));
  assert.ok(until(g2, 'hit', 0, 30));
  assert.equal(g2.players[1].state, 'absolve');
});

test('Absolve in the air: it hangs there; blocked, the burster falls helpless and recovers on landing', () => {
  const g = setup();
  const [a, d] = g.players;
  strike(g, 'up');
  go(g, 14);
  assert.equal(d.state, 'hitAir');
  d.meter = 400 * D;
  assert.ok(until(g, 'burst', RS));
  assert.equal(d.state, 'absolve_air');
  const y = d.y;
  go(g, 4);
  assert.equal(d.y, y, 'no gravity during it');
  enterState(a, T, 'idle');
  if (until(g, 'block', 0, 20, RAW.LEFT)) {
    assert.equal(d.state, 'absolve_recovery_air');
    for (let i = 0; i < 120 && d.state === 'absolve_recovery_air'; i++) step(g, [0, 0], W);
    assert.equal(d.state, 'absolve_recovery');
  }
});

// ---------- Rollback ----------

test('Absolve and the Rite Cancel survive rollback: 4000 frames, rewinding 8 frames every frame', () => {
  const rnd = lcg(4242);
  let absolves = 0, cancels = 0;
  const r = runSyncTest(W, (g) => {
    for (const c of g.cues) { if (c.type === 'burst') absolves++; if (c.type === 'ritecancel') cancels++; }
    return [0, 1].map((i) => {
      const p = g.players[i];
      const o = g.players[1 - i];
      // Both start with full Devotion (set before the first step, so every rewind sees it).
      if (g.frame === 0) p.meter = 400 * D;
      const toward = o.x > p.x ? RAW.RIGHT : RAW.LEFT;
      const awayDir = toward === RAW.RIGHT ? RAW.LEFT : RAW.RIGHT;
      const roll = rnd() % 100;
      if (p.state.startsWith('block')) return awayDir;
      if (W.chars[p.id].states[p.state].move && p.contact) return roll < 30 ? RS : 0; // a Rite Cancel off a hit or block
      if (p.state === 'hitStand') return roll < 40 ? RS : 0;
      if (W.chars[o.id].states[o.state].move) return roll < 92 ? awayDir : 0;
      return roll < 8 ? toward | [RAW.L, RAW.M, RAW.H][rnd() % 3] : roll < 40 ? toward : 0;
    });
  }, { frames: 4000, distance: 8 });
  assert.ok(r.ok, `desync at frame ${r.failFrame}: ${r.diff}`);
  assert.ok(cancels > 0 && absolves > 0, `Rite Cancels ${cancels}, Absolves ${absolves}`);
});

// Jay's Absolve effect brief (Jan 1): the fight freezes on the press, the burst hits on tick 24.
test('Absolve opens with a 17-frame freeze of the whole game, and its burst hits 24 frames after the press', () => {
  for (const id of ['absolve', 'absolve_air']) assert.deepEqual(BURST.moves[id].timeline[0], { at: 0, freeze: 17 }, id);
  const g = comboed(400);
  const [a, d] = g.players;
  assert.ok(until(g, 'burst', RS));
  assert.ok(g.cues.some((c) => c.type === 'freeze' && c.frames === 17 && c.p === 1), 'the freeze starts on the press');
  assert.ok(!g.cues.some((c) => c.type === 'superflash'), 'not a super flash: no super effects, no cut-in');
  assert.equal(g.flash, 17);
  const ax = a.x, frame = d.frame;
  go(g, 17);
  assert.equal(g.flash, 0);
  assert.deepEqual([a.x, d.frame], [ax, frame], 'nobody moved');
  let n = 17, hit = null;
  while (!hit && n < 40) { step(g, [0, 0], W); n++; hit = g.cues.find((c) => c.type === 'hit'); }
  assert.equal(n, 24, 'the hit lands on tick 24');
});

test('a character\'s own drawings on Absolve keep its invincibility and freeze (Augustus)', () => {
  const A = compileCharacter(loadJSON('data/characters/augustus/augustus.toska.json'), SYSTEM);
  for (const id of ['absolve', 'absolve_air']) {
    assert.ok(A.states[id].frames.slice(0, 20).every((f) => f.invStrike && f.invThrow), id + ' is invincible for 20 frames');
    assert.ok(A.states[id].onEnter[0].some((e) => e.type === 'freeze' && e.value === 17), id + ' freezes');
    assert.equal(A.states[id].frames[0].sprite.index, 1, 'he holds his curl through the freeze');
    assert.equal(A.states[id].frames[7].sprite.index, 4, 'his burst drawing on the hit');
  }
});
