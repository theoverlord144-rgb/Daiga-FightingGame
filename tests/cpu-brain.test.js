// The thinking CPU (src/ui/cpu-brain.js; levels "expert" and "master"). These run on the frozen test fighter, so
// retuning the cast never changes them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step } from '../src/core/game.js';
import { px } from '../src/core/fixed.js';
import { hashState } from '../src/core/state.js';
import { createCpu, CPU_LEVELS } from '../src/ui/cpu.js';
import { loadWorld, loadJSON, script } from './helpers.js';

const W = loadWorld();
const MASTER = CPU_LEVELS.master;
const QUIET = { ...MASTER, aggro: 0, jump: 0, dash: 0, backOff: 0, guardUp: 0 }; // never starts anything by itself
const WALL = { ...QUIET, antiAir: 0, punish: 0 }; // ...and only guards

function setup(gap, world = W) {
  const g = createGame(world);
  g.players[0].x = -px(gap / 2);
  g.players[1].x = px(gap / 2);
  return g;
}
/** Run P1's script against the CPU on P2; returns P2's states seen. */
function vs(g, cpu, s, extra = 0) {
  const seen = [];
  const raws = script(s);
  for (let i = 0; i < raws.length + extra; i++) {
    step(g, [raws[i] ?? 0, cpu.input(g)], W);
    seen.push(g.players[1].state);
  }
  return seen;
}

test('the thinking CPU only reads the game: asking it for input changes nothing', () => {
  const g = setup(120);
  const cpu = createCpu(W, 1, { level: 'master', seed: 5 });
  for (let i = 0; i < 400; i++) {
    const before = hashState(g);
    const raw = cpu.input(g);
    assert.equal(hashState(g), before, `frame ${i}`);
    step(g, [i % 40 < 6 ? 16 : 0, raw], W);
  }
});

test('it guards low attacks crouching and jump-ins standing, and takes no damage', () => {
  let g = setup(90);
  let cpu = createCpu(W, 1, { level: QUIET });
  const hp = g.players[1].health;
  const seen = vs(g, cpu, '2+M 5*30 2+M 5*30');
  assert.ok(seen.includes('blockCrouch'), [...new Set(seen)].join(' '));
  assert.equal(g.players[1].health, hp);
  g = setup(100); // a late jump-in that can't be ducked: guarded standing
  cpu = createCpu(W, 1, { level: WALL });
  const seen2 = vs(g, cpu, '9 5*26 5+H 5*40');
  assert.ok(seen2.includes('blockStand'), [...new Set(seen2)].join(' '));
  assert.equal(g.players[1].health, hp, 'no damage');
});

test('no jump-in gets through: every air button, early to late, from three distances', () => {
  // It may guard standing, or simply duck one that would miss a crouching fighter: either way, no damage.
  for (const gap of [100, 140, 180]) for (const b of ['L', 'M', 'H', 'S']) for (let wait = 14; wait <= 30; wait += 2) {
    const g = setup(gap);
    const cpu = createCpu(W, 1, { level: WALL });
    vs(g, cpu, `9 5*${wait} 5+${b} 5*40`);
    assert.equal(g.players[1].health, W.chars[1].stats.health, `j.${b} after ${wait} frames from ${gap} px`);
  }
});

test('it guards a move that is unsafe on block, then punishes with a real combo', () => {
  const g = setup(80);
  const cpu = createCpu(W, 1, { level: QUIET });
  let best = 0;
  const raws = script('5+S');
  for (let i = 0; i < 200; i++) {
    step(g, [raws[i] ?? 0, cpu.input(g)], W);
    if (g.players[0].combo) best = Math.max(best, g.players[0].combo.hits);
  }
  assert.equal(g.players[1].health, W.chars[1].stats.health, 'took nothing');
  assert.ok(best >= 2, `the punish was a combo of ${best}`);
});

test('it leaves a safe attack alone: no punish attempt that could be guarded', () => {
  const g = setup(600);
  const cpu = createCpu(W, 1, { level: QUIET });
  const seen = vs(g, cpu, '5+H', 30);
  assert.ok(!seen.some((s) => W.chars[1].states[s].move), 'it did not swing at someone out of reach');
});

test('given an opponent who stands still, it finds the launcher route: launcher, super jump, air hits', () => {
  // (The test fighter has no specials: launcher > super jump > two air normals is the longest route its kit holds.)
  const g = setup(200);
  const cpu = createCpu(W, 1, { level: 'master', seed: 3 });
  let best = 0;
  let airHits = false;
  for (let i = 0; i < 900; i++) {
    step(g, [0, cpu.input(g)], W);
    const c = g.players[0].combo;
    if (c) best = Math.max(best, c.hits);
    if (c && c.hits >= 3 && W.chars[1].states[g.players[1].state].stance === 'air') airHits = true;
  }
  assert.ok(best >= 4, `longest combo ${best}`);
  assert.ok(airHits, 'it followed the launcher into the air');
});

test('its thinking stays inside the per-frame budget, and a match is repeatable from its seed', () => {
  const rules = loadJSON('data/system/match.json');
  const w = loadWorld(undefined, undefined, { match: rules });
  const run = (seed) => {
    const g = createGame(w);
    const a = createCpu(w, 0, { level: 'expert', seed });
    const b = createCpu(w, 1, { level: 'master', seed: seed + 1 });
    let most = 0;
    for (let i = 0; i < 2400; i++) {
      const ra = a.input(g);
      most = Math.max(most, a.stats().steps);
      const rb = b.input(g);
      most = Math.max(most, b.stats().steps);
      if (g.match.phase === 'intro') assert.equal(ra | rb, 0);
      step(g, [ra, rb], w);
    }
    return { hash: hashState(g), most, hp: g.players.map((p) => p.health) };
  };
  const r1 = run(3);
  assert.equal(r1.hash, run(3).hash, 'same seed, same match');
  assert.ok(r1.most <= 700, `most copies of the fight stepped in one frame: ${r1.most}`);
  assert.ok(r1.hp.some((h) => h < w.chars[0].stats.health), 'they fought');
});

test('Master beats the old Hard CPU', () => {
  const rules = loadJSON('data/system/match.json');
  const w = loadWorld(undefined, undefined, { match: rules });
  let won = 0, lost = 0;
  for (const seed of [1, 2, 3]) {
    const g = createGame(w);
    const a = createCpu(w, 0, { level: 'master', seed });
    const b = createCpu(w, 1, { level: 'hard', seed: seed + 10 });
    for (let i = 0; i < 9000 && g.match.phase !== 'end'; i++) step(g, [a.input(g), b.input(g)], w);
    won += g.match.wins[0];
    lost += g.match.wins[1];
  }
  assert.ok(won >= lost * 2 && won >= 4, `rounds ${won}-${lost}`);
});
