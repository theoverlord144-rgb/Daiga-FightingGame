// The Rite meter (Jay, Dec 4; data/system/systems.json "rite"): Rite bars every character has, refilling all the time;
// the Rite Cancel (R+S out of a normal or special that has hit or been blocked); the Riteful state and Riteful
// specials; the Cashout; the parry's cost and refund. It replaced EX moves, Repel / Draw, Perfect Link and the Devotion
// archetypes. (the dummy's own bars and Rite moves are in tests/rite.test.js; the readout and training switch in
// tests/systems-readout.test.js.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step } from '../src/core/game.js';
import { compileCharacter } from '../src/core/character.js';
import { RAW } from '../src/core/input.js';
import { px } from '../src/core/fixed.js';
import { runSyncTest } from '../src/net/sync-test.js';
import { loadWorld, loadChar, loadJSON, script, lcg, SYSTEM } from './helpers.js';

const RULES = loadJSON('data/system/systems.json').rite;
const B = { startup: 4, active: 2, recovery: 10, damage: 300, hitstun: 30, untech: 30, blockstun: 20, hitstop: 8, pushbackHit: 0, pushbackBlock: 0, selfPushback: 0, hitboxes: [[0, 0, 200, 200]] };
const T = compileCharacter({ engine: 'Toska', version: 2, character: { id: 'rm', stats: {} },
  gatlings: { '5L': ['5M', '5S'], '5M': ['5S'] },
  rite: { gauge: { charges: 3 }, moves: ['r5'] },
  moves: [
    { ...B, id: '5L', input: '5L' },
    { ...B, id: '5M', input: '5M' },
    { ...B, id: '5S', input: '5S' },
    { ...B, id: 'j.M', input: 'j.M' },
    { ...B, id: 'fire', input: '236L', riteful: { damage: 900 } },
    { ...B, id: 'plain', input: '214L' },
    { ...B, id: 'r5', input: '5R' },
    { ...B, id: 'cash', input: '236R', cashout: true, damage: 2000 },
  ] }, SYSTEM);
const W = loadWorld(T, T);
const CW = W.input.chordWindow;
const R = W.sys.rite;

function setup(gap = 80, world = W) {
  const g = createGame(world);
  g.players[0].x = -px(gap / 2);
  g.players[1].x = px(gap / 2);
  return g;
}
/** Run P1's script (P2 holds p2), collecting cues and P1's states. */
function run(g, s, p2 = 0, world = W) {
  const cues = [], states = [];
  for (const r of script(s)) { step(g, [r, typeof p2 === 'function' ? p2(g) : p2], world); cues.push(...g.cues); states.push(g.players[0].state); }
  return { cues, states, has: (t) => cues.some((c) => c.type === t) };
}
/** P1's 5L has just hit (or been blocked, with P2 holding back): the step of the hit. */
function landed(block = false) {
  const g = setup();
  const back = block ? RAW.RIGHT : 0; // P2 stands on the right: right is back
  for (let i = 0; i < 10 && !g.cues.some((c) => c.type === (block ? 'block' : 'hit')); i++) step(g, [i === 0 ? RAW.L : 0, back], W);
  assert.ok(g.cues.some((c) => c.type === (block ? 'block' : 'hit')), block ? 'blocked' : 'hit');
  return g;
}

/** P1's 5L hit, R+S Rite Cancelled it, and the cancel's freeze is over: he is free and Riteful. */
function cancelled() {
  const g = landed();
  for (let i = 0; i < 20 && !g.cues.some((c) => c.type === 'ritecancel'); i++) step(g, [i === 0 ? RAW.R | RAW.S : 0, 0], W);
  assert.ok(g.cues.some((c) => c.type === 'ritecancel'), 'the Rite Cancel');
  run(g, `5*${R.cancel.freeze}`);
  assert.equal(g.players[0].hitstop, 0);
  assert.equal(g.players[0].riteful, R.cancel.window);
  return g;
}

// ---------- The bars ----------

test('the rules file holds Jay\'s numbers, and every character has bars: Avner 5, the rest 3, 180 frames each', () => {
  assert.deepEqual(RULES, { bars: 3, barFrames: 180, pauseInCombo: true, cancel: { cost: 1, freeze: 8, window: 180, momentum: 'stop', whiff: { cost: 2, riteful: false, freezeOpponent: false },
    forward: { name: 'Forward Rite Cancel', move: '5S', after: 6, behind: 0.5, level: 0.25, maxSpeed: 1.5, rise: [0.5, 2], minArrive: 10, followUp: 20 } }, cashout: { cost: 3, maxLoss: 1 }, parryCost: 1, parryRefund: 0.5 });
  assert.equal(R.parryRefundPct, 5000);
  for (const [id, bars] of [['avner', 5], ['largos', 3], ['warteun', 3], ['khairo', 3], ['toyle', 3], ['neta', 3]]) {
    const c = loadChar(`data/characters/${id}/${id}.toska.json`);
    assert.equal(c.rite.gauge.charges, bars, id);
    assert.equal(c.rite.gauge.rechargeFrames, 180, `${id}: the shared rate`);
    const g = createGame(loadWorld(c, c));
    assert.deepEqual([g.players[0].rite, g.players[0].riteMax], [bars, bars], `${id}: a game starts full`);
  }
});

test('the bars refill one at a time, 180 frames each, up to the max, whatever the fighter is doing', () => {
  const g = setup(900);
  const a = g.players[0];
  a.rite = 0; a.riteTimer = 0;
  run(g, '5*179');
  assert.equal(a.rite, 0);
  run(g, '5');
  assert.equal(a.rite, 1);
  run(g, '5+L 5*179'); // attacking doesn't stop it
  assert.equal(a.rite, 2);
  run(g, '5*500');
  assert.equal(a.rite, 3, 'never past the max');
});

// ---------- Rite Cancel ----------

test('no refill while he is doing a combo (Jay, Dec 27): the bar stands still, carries on when the combo ends; the one being hit still refills', () => {
  assert.equal(RULES.pauseInCombo, true);
  const g = setup();
  const [a, b] = g.players;
  a.rite = 1; a.riteTimer = 50; b.rite = 1; b.riteTimer = 50;
  let inCombo = 0, bWas = b.riteTimer;
  for (let f = 0; f < 60; f++) {
    const before = a.riteTimer;
    const had = !!b.combo;
    step(g, [f < 2 ? RAW.L : f > 16 && f < 19 ? RAW.M : 0, 0], W);
    if (had && b.combo) { inCombo++; assert.equal(a.riteTimer, before, 'frame ' + f); }
  }
  assert.ok(inCombo > 20, 'the combo ran (' + inCombo + ' frames)');
  assert.ok(!b.combo, 'the combo is over');
  assert.ok(a.riteTimer > 50, 'it carried on after the combo');
  assert.equal(b.rite * 1000 + b.riteTimer, 1000 + bWas + 60, 'the fighter being hit refilled the whole time');
  // a setting: without it, it refills through the combo
  const W2 = { ...W, sys: { ...W.sys, rite: { ...R, pauseInCombo: false } } };
  const g2 = setup(80, W2);
  g2.players[0].rite = 1;
  for (let f = 0; f < 40; f++) step(g2, [f < 2 ? RAW.L : 0, 0], W2);
  assert.equal(g2.players[0].riteTimer, 40);
});

test('Rite Cancel on hit: R+S costs a bar; both fighters freeze 8 frames; then he is free and Riteful for 60 frames', () => {
  const g = landed();
  const [a, d] = g.players;
  let at = -1;
  for (let i = 0; i < 20 && at < 0; i++) { step(g, [i === 0 ? RAW.R | RAW.S : 0, 0], W); if (g.cues.some((c) => c.type === 'ritecancel')) at = i; }
  assert.ok(at >= 0, 'it came out');
  assert.equal(a.state, 'idle', 'free at once, standing');
  assert.equal(a.rite, 2, 'one bar');
  assert.equal(a.riteful, R.cancel.window);
  assert.deepEqual([a.hitstop, d.hitstop], [R.cancel.freeze, R.cancel.freeze], 'both frozen the same: the advantage is what it was');
  // The defender's stun and the Riteful state both wait through the freeze.
  const stun = d.stun;
  run(g, `5*${R.cancel.freeze}`);
  assert.equal(d.stun, stun);
  assert.equal(a.riteful, R.cancel.window);
  run(g, '5*10');
  assert.equal(a.riteful, R.cancel.window - 10);
});

test('Rite Cancel on block works too', () => {
  const g = landed(true);
  const r = run(g, '5+RS 5*12', RAW.RIGHT);
  assert.ok(r.has('ritecancel'));
  assert.equal(r.cues.find((c) => c.type === 'ritecancel').whiff, false, 'drawn purple');
  assert.equal(g.players[0].rite, 2);
});

/** P1's 5L whiffs from far away; R+S during it. Returns the step's cues. */
function whiffCancel(world = W, bars = 3) {
  const g = setup(900, world);
  g.players[0].rite = bars;
  run(g, '5+L 5*3', 0, world);
  assert.equal(g.players[0].state, '5L');
  const r = run(g, '5+RS', 0, world);
  return { g, r };
}

test('Rite Cancel on a whiff (Jay, Dec 5): 2 bars, no Riteful, only the canceller freezes, the cue says whiff (drawn green)', () => {
  const { g, r } = whiffCancel();
  const [a, d] = g.players;
  const c = r.cues.find((x) => x.type === 'ritecancel');
  assert.ok(c, 'it came out');
  assert.equal(c.whiff, true);
  assert.equal(a.state, 'idle', 'free, standing');
  assert.equal(a.rite, 1, 'two bars');
  assert.equal(a.riteful, 0, 'no Riteful for a whiff');
  assert.deepEqual([a.hitstop, d.hitstop], [R.cancel.freeze, 0], 'he freezes, the opponent does not');
});

test('a whiff Rite Cancel needs both bars: with one, R+S leaves the move alone', () => {
  const { g, r } = whiffCancel(W, 1);
  assert.ok(!r.has('ritecancel'));
  run(g, '5*2');
  assert.equal(g.players[0].state, '5L', 'still in the 5L');
  assert.equal(g.players[0].rite, 1);
});

test('whiff Rite Cancels are a setting: without rite.cancel.whiff, R+S on a whiff does nothing', () => {
  const w = { ...W, sys: { ...W.sys, rite: { ...R, cancel: { ...R.cancel, whiff: null } } } };
  const { g, r } = whiffCancel(w);
  assert.ok(!r.has('ritecancel'));
  assert.equal(g.players[0].rite, 3);
});

test('Rite Cancel needs a bar: with none, R+S does not cancel', () => {
  const g = landed();
  g.players[0].rite = 0;
  g.players[0].riteTimer = 0;
  const r = run(g, '5+RS 5*12');
  assert.ok(!r.has('ritecancel'));
  assert.equal(g.players[0].rite, 0);
  assert.equal(g.players[0].riteful, 0);
});

/** P1 forward-jumps and his j.M hits on the way up: the step of the hit. */
function airHit(world = W) {
  const g = setup(160, world); // far enough apart that the bodies never push each other
  const a = g.players[0];
  let hit = false;
  for (const r of script('9 5*6 5+M 5*20')) { step(g, [r, 0], world); if (g.cues.some((c) => c.type === 'hit')) { hit = true; break; } }
  assert.ok(hit && a.y > 0, 'j.M hit in the air');
  assert.ok(a.vy > 0 && a.vx !== 0, 'still rising and drifting forward when it hit');
  return g;
}

/** R+S pressed after airHit: steps until the cancel comes out (it waits out the hit's freeze). Returns where he was
 *  and how fast he was going on the step before, and the cancel's cues. */
function airCancel(g, world = W) {
  const a = g.players[0];
  let before = null, cues = [];
  for (let i = 0; i < 20; i++) {
    before = { x: a.x, y: a.y, vx: a.vx, vy: a.vy };
    step(g, [i === 0 ? RAW.R | RAW.S : 0, 0], world);
    if (g.cues.some((c) => c.type === 'ritecancel')) { cues = g.cues.slice(); break; }
  }
  assert.ok(cues.length, 'the Rite Cancel came out');
  return { before, cues };
}

test('Rite Cancel in the air: full stop (Jay, Dec 5): no speed left, he falls straight down from where he was, Riteful', () => {
  const g = airHit();
  const a = g.players[0];
  const { before, cues } = airCancel(g);
  assert.ok(cues.find((c) => c.type === 'ritecancel').air);
  assert.equal(a.state, 'fall');
  assert.equal(a.x, before.x, 'no drift on the cancel');
  assert.ok(a.y <= before.y, 'no rise on the cancel');
  const x = a.x;
  let top = a.y;
  for (let i = 0; i < 90 && a.y > 0; i++) { run(g, '5'); top = Math.max(top, a.y); assert.equal(a.x, x, 'straight down: no drift'); }
  assert.ok(top <= before.y, 'never rises again');
  assert.equal(a.y, 0, 'he lands');
  assert.ok(a.riteful > 0);
});

test('Rite Cancel momentum is a setting: "rising" cuts only the upward speed, "keep" carries the move speed on', () => {
  for (const mo of ['rising', 'keep']) {
    const w = { ...W, sys: { ...W.sys, rite: { ...R, cancel: { ...R.cancel, momentum: mo } } } };
    const g = airHit(w);
    const a = g.players[0];
    const { before } = airCancel(g, w);
    assert.equal(a.state, 'fall', mo);
    assert.equal(a.x, before.x + before.vx, `${mo}: the forward drift carries on`);
    if (mo === 'keep') assert.ok(a.y > before.y, 'keep: still rising');
    else assert.ok(a.y <= before.y, 'rising: the rise is cut');
  }
});

test('the R+S chord: up to chordWindow frames apart in either order, even when the first button already started a move; further apart, no cancel', () => {
  for (let gap = 0; gap <= CW; gap++) {
    for (const [first, second] of [['S', 'R'], ['R', 'S']]) {
      const g = landed();
      run(g, `5*${B.hitstop + 1}`); // pressed after the hit's freeze, so the first button starts its move (5S, or the Rite move r5)
      const s = gap === 0 ? `5+${first}${second} 5*12` : `5+${first} ${gap > 1 ? `5*${gap - 1} ` : ''}5+${second} 5*12`;
      const r = run(g, s);
      assert.ok(r.has('ritecancel'), `${first} then ${second}, ${gap} apart`);
      assert.equal(g.players[0].rite, 2, `${first} then ${second}, ${gap} apart: one bar in all (a Rite move it took over gives its bar back)`);
      assert.equal(r.cues.filter((c) => c.type === 'ritecancel').length, 1);
    }
  }
  for (const [first, second] of [['S', 'R'], ['R', 'S']]) {
    const g = landed();
    run(g, `5*${B.hitstop + 1}`);
    const r = run(g, `5+${first} 5*${CW} 5+${second} 5*12`);
    assert.ok(!r.has('ritecancel'), `${first} then ${second}, ${CW + 1} apart`);
  }
});

// ---------- Riteful ----------

test('Riteful: the next special comes out as its Riteful version and uses the state up; after that, the plain one', () => {
  const g = cancelled();
  const a = g.players[0];
  const r = run(g, '2 3 6+L 5*30');
  assert.ok(r.states.includes('fire_rf'));
  assert.ok(r.has('riteful'));
  assert.equal(T.states.fire_rf.move.damage, 900, 'its overrides');
  assert.equal(r.cues.find((c) => c.type === 'hit')?.move, 'fire_rf', 'and it is what hit');
  assert.equal(a.riteful, 0);
  const again = run(g, '5*30 2 3 6+L 5*30');
  assert.ok(again.states.includes('fire') && !again.states.includes('fire_rf'));
});

test('Riteful: a special without a Riteful version still uses the state up; normals and Rite moves leave it alone', () => {
  let g = cancelled();
  let r = run(g, '2 1 4+L 5*30');
  assert.ok(r.states.includes('plain'));
  assert.equal(g.players[0].riteful, 0, 'used up by 214L');
  g = cancelled();
  const left = g.players[0].riteful;
  r = run(g, '5+L 5*2');
  assert.ok(r.states.includes('5L'));
  assert.equal(g.players[0].riteful, left - 3, 'a normal: only the time runs');
  r = run(g, '5*16 5+R 5*2');
  assert.ok(r.states.includes('r5'));
  assert.ok(g.players[0].riteful > 0, 'a Rite move leaves it');
  r = run(g, '5*16 2 3 6+L 5*4');
  assert.ok(r.states.includes('fire_rf'), 'still there for the special');
});

test('Riteful: the window runs out (180 frames, Jay Dec 7; was 60); a combo ending doesn\'t end it early', () => {
  const g = cancelled();
  run(g, `5*${R.cancel.window - 4}`);
  assert.ok(g.players[0].riteful > 0, 'still Riteful after the opponent has recovered');
  assert.equal(g.players[1].combo, null, 'the combo is over');
  const r = run(g, '2 3 6+L 5*4');
  assert.ok(r.states.includes('fire_rf'), 'a Riteful special in neutral');
  const late = cancelled();
  run(late, `5*${R.cancel.window}`);
  assert.equal(late.players[0].riteful, 0);
  assert.ok(run(late, '2 3 6+L 5*4').states.includes('fire'));
});

// ---------- Cashout ----------

test('Cashout: only with every bar full; costs 3 and lowers the max by 1 for the round; out of reach once the max is under 3', () => {
  const g = setup(300);
  const a = g.players[0];
  a.rite = 2;
  let r = run(g, '2 3 6+R 5*30');
  assert.ok(!r.states.includes('cash'), 'not with a bar missing (the R falls through to his Rite move)');
  run(g, '5*400');
  assert.equal(a.rite, 3);
  r = run(g, '2 3 6+R 5*2');
  assert.ok(r.states.includes('cash'));
  const cue = r.cues.find((c) => c.type === 'cashout');
  assert.ok(cue);
  assert.deepEqual([a.rite, a.riteMax, cue.max], [0, 2, 2]);
  run(g, '5*800');
  assert.equal(a.rite, 2, 'refills only to the new max');
  r = run(g, '2 3 6+R 5*30');
  assert.ok(!r.states.includes('cash'), 'a max of 2 can never pay 3');
});

test('Cashout: the max comes back the next round', () => {
  const w = loadWorld(T, T, { match: loadJSON('data/system/match.json') });
  const g = setup(80, w);
  for (let i = 0; i < 400 && g.match.phase !== 'fight'; i++) step(g, [0, 0], w);
  assert.equal(g.match.phase, 'fight');
  run(g, '2 3 6+R 5*40', 0, w);
  assert.equal(g.players[0].riteMax, 2);
  g.players[1].health = 1;
  run(g, '5+L 5*10', 0, w);
  for (let i = 0; i < 2000 && g.match.round === 1; i++) step(g, [0, 0], w);
  assert.equal(g.match.round, 2);
  assert.deepEqual([g.players[0].riteMax, g.players[0].rite], [3, 3]);
});

// ---------- Parry ----------

test('Parry: costs a bar (none without it); a caught strike gives half a bar back', () => {
  // No bar: M+H is no parry.
  let g = setup(80);
  g.players[1].rite = 0; g.players[1].riteTimer = 0;
  let seen = run(g, '5*8', (gg) => (gg.frame === 1 ? RAW.M | RAW.H : 0));
  assert.ok(!g.players[1].state.startsWith('parry') && !seen.has('parry'));
  // Time until P2's bar is back: a whiffed parry, then one that catches P1's 5L.
  const back = (catchIt) => {
    const gg = setup(80);
    const d = gg.players[1];
    let caught = false, n = 0;
    step(gg, [catchIt ? RAW.L : 0, RAW.M | RAW.H], W);
    assert.equal(d.state, 'parry_start');
    assert.equal(d.rite, 2, 'one bar');
    for (; n < 400 && d.rite < 3; n++) { step(gg, [0, 0], W); caught ||= gg.cues.some((c) => c.type === 'parry'); }
    assert.equal(caught, catchIt);
    return n;
  };
  const whiff = back(false), parried = back(true);
  assert.equal(whiff - parried, R.barFrames / 2, 'half a bar sooner');
});

// ---------- Rollback ----------

test('the Rite meter survives rollback: Rite Cancels (on hit, block and whiff), Riteful specials, Rite moves, Cashouts and parries, rewinding 8 frames every frame', () => {
  const rnd = lcg(1204);
  const plans = ['5+L 5*4 5+RS 5*12 2 3 6+L', '5+L 5*6 5+S 5+R', '5+M 5*3 5+R 5+S 5*8 2 1 4+L', '2 3 6+L', '5+R', '2 3 6+R', '5+MH', '9 5*5 5+M 5*3 5+RS', '5+H 5+RS 5*10', '6*8', '4*8', '5*10'];
  const queues = [[], []];
  const count = { ritecancel: 0, riteful: 0, cashout: 0, parry: 0, whiff: 0 };
  const r = runSyncTest(W, (g) => {
    for (const c of g.cues) { if (c.type in count) count[c.type]++; if (c.type === 'ritecancel' && c.whiff) count.whiff++; }
    return [0, 1].map((i) => {
      if (!queues[i].length) {
        let raws = script(plans[rnd() % plans.length]);
        if (g.players[i].facing < 0) raws = raws.map((x) => (x & ~3) | ((x & 1) << 1) | ((x & 2) >> 1));
        queues[i] = raws;
      }
      return queues[i].shift();
    });
  }, { frames: 4000, distance: 8 });
  assert.ok(r.ok, `desync at frame ${r.failFrame}: ${r.diff}`);
  assert.ok(count.ritecancel > 0 && count.riteful > 0 && count.whiff > 0, JSON.stringify(count));
});
