// Avner's Moon Cycle, his Rite Cashout (Jay's brief, Dec 11: data/characters/avner/Avner_MoonCycle/Moon_Cycle_Brief.md;
// input R+H, Jay's call). 42 frames after the 30-frame freeze: he bolts through the opponent, the swipe on brief ticks
// 18-22, a skid past them, the moon bursts on ticks 35-36. The art and his path come from moon_cycle.json
// (scripts/moon-cycle-prep.mjs). Hit numbers are placeholders for Jay.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step } from '../src/core/game.js';
import { px } from '../src/core/fixed.js';
import { loadWorld, loadChar, loadJSON, script } from './helpers.js';

const A = loadChar('data/characters/avner/avner.toska.json');
const W = loadWorld('data/characters/avner/avner.toska.json', 'tests/fixtures/dummy/dummy.toska.json');
const FLASH = 30;

function run(keys, { gap = 150, rite = 5, stage = 2 } = {}) {
  const g = createGame(W);
  g.players[0].x = -px(150);
  g.players[1].x = -px(150) + px(gap);
  g.players[0].rite = rite;
  g.players[0].vars.moonStage = stage;
  const a = script(keys + ' 5*150');
  const states = new Set(), hits = [];
  let start = -1, end = null;
  for (let i = 0; i < a.length; i++) {
    step(g, [a[i], 0], W);
    const p = g.players[0];
    states.add(p.state);
    if (p.state === 'moonCycle' && start < 0) start = i;
    for (const c of g.cues) if (c.p === 0 && ['hit', 'counter', 'witness', 'block'].includes(c.type)) hits.push({ type: c.type, f: i - start, hits: c.hits });
    if (start >= 0 && p.state !== 'moonCycle' && !end) end = { x: (p.x + px(150)) / 100, ox: (g.players[1].x + px(150)) / 100, ost: g.players[1].state };
  }
  return { g, p: g.players[0], o: g.players[1], start, states, hits, end };
}

test('R+H is the Cashout: only with every Rite bar full; it costs 3 bars, lowers the max by 1 and sends his moon back to Dark', () => {
  const r = run('5+HR');
  assert.ok(r.states.has('moonCycle'));
  assert.equal(r.p.riteMax, 4);
  assert.equal(r.p.rite, 2);
  assert.equal(r.p.vars.moonStage, 0);
  assert.ok(!run('5+HR', { rite: 4 }).states.has('moonCycle'), 'one bar short: no Cashout');
  assert.ok(A.commands.find((c) => c.move === 'moonCycle').cashout);
});

test('the chord a frame apart either way still comes out (R first: the Rite move\'s bar comes back)', () => {
  for (const keys of ['5+R 5+HR', '5+H 5+HR', '6+R 6+HR']) {
    const r = run(keys);
    assert.ok(r.states.has('moonCycle'), keys);
    assert.equal(r.p.rite, 2, keys + ': only the Cashout\'s 3 bars');
  }
});

test('22 + H+R is still Moonrise H', () => {
  const r = run('2 5 2+HR');
  assert.ok(r.states.has('moonriseH'));
  assert.ok(!r.states.has('moonCycle'));
});

test('42 frames; the swipe on tick 18 and the burst on tick 35 (after the freeze and hit pauses); the burst knocks down', () => {
  assert.equal(A.states.moonCycle.duration, 42);
  const r = run('5+HR');
  assert.deepEqual(r.hits.map((h) => [h.type, h.f, h.hits]), [['hit', FLASH + 17, 1], ['hit', FLASH + 34 + 6, 2]]);
  assert.equal(r.end.ost, 'knockdown', 'down when he can move again');
});

test('he goes through: ends the brief\'s 1019 px (276.6 game px) on, past the opponent, then turns to face them', () => {
  const r = run('5+HR');
  assert.ok(Math.abs(r.end.x - 276.6) < 0.6, `ended ${r.end.x}`);
  assert.ok(r.end.x > r.end.ox, 'past them');
  assert.equal(r.p.facing, -1, 'facing back at them');
});

test('the drawing list matches the brief: one entry per frame, the right drawings, the moon cut on ticks 35-36', () => {
  const S = loadJSON('data/characters/avner/avner.toska.json').art.scripted.moonCycle;
  assert.equal(S.frames.length, 42);
  assert.equal(S.body.length, 42);
  const moon = S.frames.map((f) => f.find((e) => e[0] === 'moonBurst')?.[1] ?? -1);
  assert.deepEqual([moon[33], moon[34], moon[35], moon[36]], [2, 3, 3, 4]);
  assert.ok(S.frames[10].some((e) => e[0] === 'dashTrail' && e[4] === 1), 'the dash trail behind him');
  assert.ok(S.frames[10].some((e) => e[0] === 'dashPierce' && e[4] === 0), 'the pierce in front');
  assert.equal(S.layers.dashDust.blend, 'screen');
});
