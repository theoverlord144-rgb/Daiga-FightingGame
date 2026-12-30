// The combo test rules (data/system/combo-test.json, Jay Dec 26): the twelve trial changes, run with the test on.
// Every other test runs on the normal rules, which this file also checks are untouched by the overlay.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, createWorld, step } from '../src/core/game.js';
import { compileCharacter } from '../src/core/character.js';
import { starterOf } from '../src/core/combat.js';
import { withComboTest, comboTestChar } from '../src/core/combo-test.js';
import { px } from '../src/core/fixed.js';
import { RAW } from '../src/core/input.js';
import { SYSTEM, loadJSON, loadWorld, script } from './helpers.js';

const TEST = loadJSON('data/system/combo-test.json');
const BASE = { combo: loadJSON('data/system/combo.json'), battle: loadJSON('data/system/battle.json'), systems: loadJSON('data/system/systems.json') };
const AV = 'data/characters/avner/avner.toska.json', NE = 'data/characters/neta/neta.toska.json';

function testWorld(a = AV, b = a) {
  const R = withComboTest(TEST, BASE);
  const sys = { ...SYSTEM, systems: R.systems };
  const ch = (rel) => compileCharacter(comboTestChar(TEST, loadJSON(rel)), sys);
  return createWorld({ input: loadJSON('data/system/input.json'), battle: R.battle, movement: SYSTEM.movement, combo: R.combo, meter: SYSTEM.meter, systems: R.systems, burst: SYSTEM.burst, chars: [ch(a), ch(b)] });
}
function setup(world, gap) {
  const g = createGame(world);
  g.players[0].x = px(-gap / 2); g.players[1].x = px(gap / 2);
  return g;
}
/** Run P1's script against P2's held input; returns every hit / counter / block cue. */
function play(world, g, p1, p2 = 0, more = 0) {
  const cues = [];
  const ins = [...script(p1), ...Array(more).fill(0)];
  for (const r of ins) { step(g, [r, p2], world); for (const c of g.cues) if (['hit', 'counter', 'witness', 'block'].includes(c.type)) cues.push({ ...c, frame: g.frame }); }
  return cues;
}

test('the overlay leaves the normal rules alone', () => {
  const before = JSON.stringify(BASE);
  const file = loadJSON(AV), text = JSON.stringify(file);
  withComboTest(TEST, BASE); comboTestChar(TEST, file);
  assert.equal(JSON.stringify(BASE), before);
  assert.equal(JSON.stringify(file), text);
  const W = loadWorld(AV, AV);
  assert.equal(W.combo.juggleLimit, 10);
  assert.equal(W.chars[0].states['5H'].move.hitstop, 25);
  assert.equal(W.battle.proximityGuardUnits, 0);
});

test('juggle budget, decay, repeat rule and Absolve cost carry the test numbers', () => {
  const W = testWorld();
  assert.equal(W.combo.juggleLimit, 16);
  assert.equal(W.combo.softLaunchCost, 2);
  assert.deepEqual(W.combo.hitstunDecay.map((r) => r[1]), [10000, 8500, 6500, 4500, 0]);
  assert.deepEqual(W.combo.untechDecay.map((r) => r[1]), [10000, 8000, 5500, 3500, 0]);
  assert.equal(W.combo.techOutAt, 480);
  assert.equal(W.combo.repeatHitstun, 10000);
  assert.equal(W.combo.repeatDamage, 5000);
  assert.equal(W.sys.absolve.cost, 100 * 100);
  assert.equal(W.sys.absolve.witnessCost, 200 * 100);
});

test("Avner's heavy hit freeze is shorter; the charged 5H keeps its own", () => {
  const m = (id) => testWorld().chars[0].states[id].move;
  assert.equal(m('5H').hitstop, 14);
  assert.equal(m('5S').hitstop, 14);
  assert.equal(m('j.H').hitstop, 13);
  assert.equal(m('j.S').hitstop, 13);
  assert.equal(m('5HC').hitstop, 24);
});

test('throws do 1,400', () => {
  const W = testWorld();
  assert.equal(W.chars[0].states['6H'].move.damage, 1400);
  assert.equal(W.chars[0].states['4H'].move.damage, 1400);
});

test('starters: lights 80%, air normals 80%, a low or overhead medium 90%, Avner 5M 100%', () => {
  const W = testWorld(AV, NE), C = W.combo;
  const av = (id) => starterOf(W.chars[0].states[id].move, C), ne = (id) => starterOf(W.chars[1].states[id].move, C);
  assert.equal(av('5L'), 8000);
  assert.equal(av('5M'), 10000);
  assert.equal(av('2M'), 9000); // a low that is not a light
  assert.equal(av('j.M'), 8000);
  assert.equal(av('5H'), 10000);
  assert.equal(ne('2M'), 9000);
  assert.equal(ne('5M'), 10000);
  assert.equal(ne('j.L'), 8000);
  assert.equal(ne('2L'), 8000);
});

test('each later hit is scaled by the button that hit: light 85%, medium 89%, heavy 92%', () => {
  const W = testWorld(NE, AV);
  for (const [btn, startScale, after] of [['L', 8000, 8000 * 0.85], ['M', 10000, 8900], ['H', 10000, 9200]]) {
    const g = setup(W, 100);
    const cues = play(W, g, `5+${btn} 5*30`);
    const hit = cues.find((c) => c.type === 'hit');
    assert.ok(hit, `5${btn} hits`);
    assert.equal(hit.hitScale, 10000);
    assert.equal(hit.scale, Math.round(after), `after 5${btn} (starter ${startScale})`);
  }
});

test('a counter hit does 10% more, and only the fighter who was hit freezes longer, by strength', () => {
  const W = testWorld(NE, AV);
  for (const [btn, add] of [['L', 1], ['M', 3], ['H', 8]]) {
    const move = W.chars[0].states[`5${btn}`].move;
    const g = setup(W, 100);
    g.players[1].forceCounter = 1;
    let seen = null;
    for (const r of script(`5+${btn} 5*30`)) {
      step(g, [r, 0], W);
      const c = g.cues.find((x) => x.type === 'counter');
      if (c) { seen = { c, a: g.players[0].hitstop, d: g.players[1].hitstop }; break; }
    }
    assert.ok(seen, `5${btn} counter hits`);
    assert.equal(seen.c.damage, Math.floor(move.damage * 1.1), 'ten percent more');
    assert.equal(seen.d, move.hitstop + add, 'the hit fighter freezes longer');
    assert.equal(seen.a, move.hitstop, 'the attacker does not');
  }
});

test('a crouching fighter is stunned 2 frames longer', () => {
  const W = testWorld(NE, AV);
  const stunOf = (p2) => {
    const g = setup(W, 100);
    for (let i = 0; i < 10; i++) step(g, [0, p2], W);
    const cues = play(W, g, '5+M 5*30', p2);
    return cues.find((c) => c.type === 'hit').stun;
  };
  assert.equal(stunOf(RAW.DOWN) - stunOf(0), 2);
});

test('chip: a blocked special takes 5% of its damage, a blocked normal none, and it never takes the last point', () => {
  const W = testWorld(AV, AV);
  const g = setup(W, 120);
  const d = g.players[1];
  const back = RAW.RIGHT; // P2 faces left: right is back
  let hp = d.health;
  let cues = play(W, g, '5+M 5*40', back);
  assert.ok(cues.some((c) => c.type === 'block'), 'the normal is blocked');
  assert.equal(d.health, hp, 'no chip from a normal');
  const sp = W.chars[0].states.waningL.move;
  g.players[0].x = d.x - px(110);
  cues = play(W, g, '2 1 4+L 5*50', back);
  assert.ok(cues.some((c) => c.type === 'block' && c.move === 'waningL'), 'the special is blocked');
  assert.equal(hp - d.health, Math.floor(sp.damage * 0.05));
  // At one point of health it takes nothing.
  const g2 = setup(W, 110);
  g2.players[1].health = 1;
  play(W, g2, '2 1 4+L 5*50', back);
  assert.equal(g2.players[1].health, 1);
});

test('in the corner the attacker slides back the whole pushback, as far as the defender would mid-screen', () => {
  const W = testWorld(NE, AV);
  const m = W.chars[0].states['5M'].move;
  // Mid-screen: how far the defender is pushed.
  let g = setup(W, 100);
  let x0 = g.players[1].x;
  play(W, g, '5+M 5*45');
  const mid = g.players[1].x - x0;
  assert.ok(mid > 0);
  // Cornered: the attacker goes back instead.
  g = createGame(W);
  const wall = W.battle.halfWidthUnits;
  g.players[1].x = wall - px(1); g.players[0].x = wall - px(101);
  for (let i = 0; i < 3; i++) step(g, [0, 0], W);
  x0 = g.players[0].x;
  play(W, g, '5+M 5*45');
  const back = x0 - g.players[0].x;
  assert.ok(m.selfPushback < m.pushbackHit, 'the move has a smaller self pushback');
  assert.ok(Math.abs(back - mid) <= px(1), `corner ${back} vs mid-screen ${mid}`);
});

test('guarding in place: holding back near an attack does not walk away; far away, or with nothing coming, it does; back dash still works', () => {
  const W = testWorld(NE, AV);
  const back = RAW.RIGHT;
  const run = (gap, p1) => {
    const g = setup(W, gap);
    const d = g.players[1];
    const seen = new Set();
    const x0 = d.x;
    for (const r of script(p1)) { step(g, [r, back], W); seen.add(d.state); }
    return { seen, moved: d.x - x0 };
  };
  // Near, attack coming (whiffing 5H from 240 px): the defender stands still while it is out.
  const g = setup(W, 240);
  const d = g.players[1];
  step(g, [RAW.H, back], W);
  const x1 = d.x;
  for (let i = 0; i < 15; i++) step(g, [0, back], W);
  assert.equal(d.x, x1, 'does not walk back during the startup');
  assert.notEqual(d.state, 'walkB');
  // Nothing coming: walks.
  assert.ok(run(240, '5*20').moved > 0);
  // Far: walks even with an attack out.
  const far = run(600, '5+H 5*15');
  assert.ok(far.seen.has('walkB'));
  // Back dash during the attack.
  const g3 = setup(W, 240);
  step(g3, [RAW.H, 0], W);
  for (const r of [back, 0, back, back, back]) step(g3, [0, r], W);
  assert.equal(g3.players[1].state, 'backdash');
});

test('pushback growth is built but off', () => {
  assert.equal(testWorld().combo.pushbackGrowth.on, false);
});
