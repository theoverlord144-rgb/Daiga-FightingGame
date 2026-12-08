// Avner's Lunar's Advent (Jay's brief, Dec 7: data/characters/avner/Avner_LunarsAdvent/Avner_LunarsAdvent_Brief.md;
// it replaced Halved Moon on 236236S, which is archived in data/characters/_archive/avner_halved/). He dashes through
// the opponent cutting them, skids out behind, turns and cuts again; the Moonrite he has (moonStage 0-3, all of it
// spent on frame 0) adds 2 falling crescents each, and at 3 an explosion. Every hit lands on the brief's frame (frame 0
// = the super's first frame, the 30-frame freeze included). The opponent is held still, standing hit, 149 px (550 brief
// canvas px) in front of where he started; the last hit knocks them down. Engine: move `lock`, hold `still` / `pose`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step } from '../src/core/game.js';
import { px } from '../src/core/fixed.js';
import { loadWorld, loadChar, script } from './helpers.js';

const A = loadChar('data/characters/avner/avner.toska.json');
const W = loadWorld('data/characters/avner/avner.toska.json', 'data/characters/malik/malik.toska.json');
const RIGHT = 2;

// The brief's hit frames and lengths by Moonrite spent (section 3 and 6).
const HITS = [[32, 45], [32, 45, 67, 69], [32, 45, 67, 69, 75, 77], [32, 45, 67, 69, 75, 77, 83, 85, 91]];
const LENGTH = [90, 114, 122, 160];

function run(n, { gap = 149, meter = 40000, block = false } = {}) {
  const g = createGame(W);
  g.players[0].x = -px(100);
  g.players[1].x = -px(100) + px(gap);
  g.players[0].meter = meter;
  g.players[0].vars.moonStage = n;
  if (n === 3) g.players[0].vars.moonUp = 99;
  const a = script('2 3 6 2 3 6+S 5*240');
  let start = -1, last = -1, held = null, free = -1;
  const hits = [], states = new Set();
  for (let i = 0; i < a.length; i++) {
    step(g, [a[i], block && i < 40 ? RIGHT : 0], W);
    const p = g.players[0], o = g.players[1];
    if (p.state.startsWith('lunarAdvent')) { if (start < 0) start = i; last = i; states.add(p.state); }
    for (const c of g.cues) if (c.p === 0 && ['hit', 'counter', 'witness', 'block'].includes(c.type)) hits.push([c.type, i - start, c]);
    if (start >= 0 && i - start === 60) held = { state: o.state, x: o.x, ax: p.x, facing: p.facing };
    if (last >= 0 && i > last && free < 0 && W.chars[1].states[o.state].free) free = i - last - 1;
  }
  return { g, p: g.players[0], o: g.players[1], start, length: last - start + 1, hits, held, states: [...states], free };
}

test('236236S is Lunar\'s Advent: a level 1 super picked by the Moonrite he has, all of it spent; Halved Moon is gone', () => {
  assert.equal(A.states.halvedMoon, undefined);
  for (const n of [0, 1, 2, 3]) {
    assert.equal(A.states[`lunarAdvent${n}`].move.kind, 'super');
    const r = run(n);
    assert.ok(r.start >= 0 && r.states.includes(`lunarAdvent${n}`), `${n}: it comes out`);
    assert.equal(r.p.vars.moonStage, 0, `${n}: Moonrite spent`);
    assert.equal(r.p.vars.moonUp, 0, `${n}: the Full Moon behind him goes`);
  }
  assert.equal(run(2, { meter: 0 }).start, -1, 'no bar: no super');
});

test('every hit lands on the brief\'s frame, and the super lasts the brief\'s length', () => {
  for (const n of [0, 1, 2, 3]) {
    const r = run(n);
    assert.deepEqual(r.hits.map(([t, f]) => f), HITS[n], `${n} Moonrite`);
    assert.ok(r.hits.every(([t]) => t !== 'block'));
    assert.equal(r.length, LENGTH[n], `${n} Moonrite: ${LENGTH[n]} frames`);
  }
});

test('he dashes 315 px (1160 brief px) through them and ends facing back; they are held still 149 px from his start, standing hit', () => {
  for (const gap of [149, 250]) {
    const r = run(1, { gap });
    assert.equal(r.held.state, 'grabbed');
    assert.ok(Math.abs(r.held.x - (-px(100) + px(149))) <= px(3), `from ${gap} px they are brought to 149 px from his start`);
    assert.ok(Math.abs(r.held.ax - (-px(100) + px(315))) <= px(3), 'he is 315 px from where he started');
    assert.equal(r.held.facing, -1, 'turned round');
    assert.equal(r.p.facing, -1);
  }
  const hold = A.states.lunarAdvent3Hit.frames[40].hold;
  assert.ok(hold.still && hold.pose === 'hitStand', 'held still, shown standing hit');
});

test('the last hit lets go with a hard knockdown; damage grows with the Moonrite spent', () => {
  let before = 0;
  for (const n of [0, 1, 2, 3]) {
    const r = run(n);
    const dmg = 10000 - r.o.health;
    assert.ok(dmg > before, `${n}: ${dmg} more than ${before}`);
    before = dmg;
    const lastHit = r.hits[r.hits.length - 1][2];
    assert.equal(lastHit.react, 'hardKD', `${n}: hard knockdown`);
    assert.ok(r.free >= 0, `${n}: Avner recovers before they get up (+${r.free})`);
  }
});

test('the slash hits play at the opponent\'s chest at size 0.9 (cut 0 then 10); the crescents and the explosion have no spark', () => {
  const r = run(3);
  const [h1, h2, ...rest] = r.hits.map(([, , c]) => c);
  for (const [c, cut] of [[h1, 0], [h2, 10]]) {
    assert.equal(c.fx, 'slash');
    assert.equal(c.slashSize, 0.9);
    assert.equal(c.cut, cut);
    assert.equal(c.y, px(119), 'chest: 440 brief px up');
  }
  assert.ok(rest.every((c) => c.fx === 'none'));
});

test('blocked or missed, he still dashes through and turns; no crescents, the second cut comes from behind', () => {
  const r = run(3, { block: true });
  assert.equal(r.hits[0][0], 'block');
  assert.deepEqual(r.hits.map(([, f]) => f), [32, 45], 'the cut from behind only (the dummy stops blocking)');
  assert.ok(!r.states.some((s) => s.endsWith('Hit')), 'no hit branch');
  assert.equal(r.length, LENGTH[0]);
  assert.equal(r.p.facing, -1);
  const far = run(2, { gap: 700 });
  assert.equal(far.hits.length, 0, 'out of reach: nothing hits');
  assert.equal(far.p.vars.moonStage, 0, 'the Moonrite is spent anyway');
});

test('art: one sheet of the ten drawings; the crescents and the explosion are drawn from the opponent\'s feet', () => {
  const E = A.effects;
  for (const k of ['adventCresA', 'adventCresB', 'adventBoom']) assert.ok(E[k]?.onOpponent, k);
  assert.deepEqual([E.adventCresA.at[0], E.adventCresA.sprite.angle], [12, 16]);
  assert.deepEqual([E.adventCresB.at[0], E.adventCresB.sprite.angle], [-12, -16]);
  assert.deepEqual(E.adventBoom.wash, { from: 2, to: 4, alpha: 0.2 });
  assert.equal(A.sheets.lunarAdvent0.image, 'sheets/lunar-advent-new.png');
});
