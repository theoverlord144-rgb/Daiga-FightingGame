// Avner's 22R Moonrise (Jay's Dec 1 brief, data/characters/avner/Avner_22R_Moonrise_Brief.md; replaces the Lunar
// Stance). He plants the blade; on the first plant frame the opponent's spot on the ground is locked, a Rite phase is
// spent, and after a warning (L 10 / M 18 / H 30 frames) a moon rises there and explodes: Crescent / Half / Full by the
// phase spent from. Engine: spawn `wait` and `byVar` (fighter.js), a projectile phase with its own hit (combat.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createGame, step } from '../src/core/game.js';
import { px } from '../src/core/fixed.js';
import { loadWorld, loadChar, script } from './helpers.js';

const FILE = 'data/characters/avner/avner.toska.json';
const A = loadChar(FILE);
const W = loadWorld(FILE, 'tests/fixtures/dummy/dummy.toska.json');
W.battle.maxGapUnits = 0;
const PLANT = 25; // the first plant frame of the move (idle 6 + gather 6 + aim 10 + drop 3)

function run(p1, { stage = 2, gap = 300, p2 = '' } = {}) {
  const g = createGame(W);
  g.players[0].x = -px(gap / 2);
  g.players[1].x = px(gap / 2);
  g.players[0].vars.moonStage = stage;
  if (stage === 3) g.players[0].vars.moonUp = 99;
  const a = script(p1), b = p2 ? script(p2) : [];
  const cues = [], states = [], stages = [], moons = [], dys = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    step(g, [a[i] ?? 0, b[i] ?? 0], W);
    for (const c of g.cues) cues.push({ ...c, at: i, dx: g.players[1].x, dy: g.players[1].y });
    states.push(g.players[0].state);
    stages.push(g.players[0].vars.moonStage);
    dys.push(g.players[1].y);
    const m = g.projectiles.find((q) => /^moonrise/.test(q.kind));
    moons.push(m ? { kind: m.kind, x: m.x, y: m.y, age: m.age } : null);
  }
  return { g, cues, states, stages, moons, dys, hits: (k) => cues.filter((c) => c.type === 'hit' && c.move === k) };
}

test('22R replaces the Lunar Stance: the stance is gone from his file and kept whole in the archive', () => {
  for (const gone of ['lunarEnter', 'lunarStance', 'lunarFeint', 'lunarStab', 'lunarRise', 'lunarOverhead']) assert.equal(A.states[gone], undefined, `${gone} removed`);
  const arch = JSON.parse(readFileSync('data/characters/_archive/avner_lunar/lunar-stance.json', 'utf8'));
  assert.deepEqual(arch.moves.map((m) => m.id), ['lunarEnter', 'lunarStab', 'lunarRise', 'lunarOverhead']);
  assert.deepEqual(Object.keys(arch.states), ['lunarStance', 'lunarFeint']);
  const r = run('2 5 2+R 5*10');
  assert.ok(r.states.includes('moonriseM'), '22R is Moonrise');
  assert.equal(A.states.moonriseM.frames.length, 57, 'the brief\'s 57 frames before he can act again');
});

test('the phase spent picks the moon and is spent on the plant; spending Full gives up the summon', () => {
  for (const [stage, kind] of [[1, 'moonrise1'], [2, 'moonrise2'], [3, 'moonrise3']]) {
    const r = run('2 5 2+R 5*100', { stage });
    const start = r.states.indexOf('moonriseM');
    const made = r.moons.findIndex(Boolean);
    assert.equal(made - start, PLANT, `stage ${stage}: made on the plant frame`);
    assert.equal(r.moons[made].kind, kind, `stage ${stage}: ${kind}`);
    assert.equal(r.stages[made - 1], stage, 'not spent before the plant');
    assert.equal(r.stages[made], stage - 1, 'spent on the plant');
  }
  assert.equal(run('2 5 2+R 5*40', { stage: 3 }).g.players[0].vars.moonUp, 0, 'Full spent: no summon this cycle');
  assert.equal(run('2 5 2+R 5*40', { stage: 2 }).g.players[0].vars.moonUp, 0);
});

test('the spot is locked on the plant: the moon comes up there even after the opponent walks away, and on the ground under a jumper', () => {
  // Crescent (the smallest moon), the dummy walking back after the plant: it rises where he stood and misses him
  const away = run('2 5 2+R 5*100', { stage: 1, p2: '5*28 6*60' });
  const m = away.moons.find(Boolean);
  assert.equal(m.x, px(150), 'where he stood on the plant');
  assert.equal(away.hits('moonrise1').length, 0, 'he walked out of it');
  assert.ok(away.moons.every((q) => !q || q.x === px(150)), 'it never follows him');
  // the dummy in the air on the plant: still on the ground under him
  const jump = run('2 5 2+R 5*100', { stage: 2, p2: '5*20 8 5*60' });
  const j = jump.moons.find(Boolean);
  const made = jump.moons.findIndex(Boolean);
  assert.ok(jump.dys[made] > px(20), 'he is in the air on the plant');
  assert.equal(j.y, 0, 'on the ground');
});

test('the warning by button: the rise hits 10 / 18 / 30 frames after the plant (L / M / H), and the explosion follows', () => {
  for (const [b, input, wait] of [['L', '2+LR', 10], ['M', '2+R', 18], ['H', '2+HR', 30]]) {
    const r = run(`2 5 ${input} 5*110`, { stage: 2 });
    assert.ok(r.states.includes(`moonrise${b}`), `${b}: its own version`);
    const made = r.moons.findIndex(Boolean);
    const hits = r.hits('moonrise2');
    assert.equal(hits.length, 2, `${b}: the rise and the explosion`);
    assert.equal(hits[0].at - made, wait + 1, `${b}: rises after ${wait} frames of warning`);
  }
});

test('each phase: Crescent pops a little, Half and Full launch and the explosion knocks down; Full is the strongest', () => {
  const dmg = {};
  for (const stage of [1, 2, 3]) {
    const r = run('2 5 2+R 5*140', { stage });
    const k = `moonrise${stage}`, hits = r.hits(k);
    assert.equal(hits.length, 2, `${k}: both hits`);
    assert.ok(hits[1].dy > 0, `${k}: the explosion catches them in the air`);
    dmg[stage] = 10000 - r.g.players[1].health;
  }
  assert.ok(dmg[1] < dmg[2] && dmg[2] < dmg[3], `damage grows with the phase (${dmg[1]} / ${dmg[2]} / ${dmg[3]})`);
  assert.equal(A.projectiles.moonrise2.phases[1].move.knockdown, true);
  assert.equal(A.projectiles.moonrise3.phases[1].move.knockdown, true);
  assert.equal(A.projectiles.moonrise1.phases[1].move.knockdown, false, 'Crescent\'s burst is a light hit');
  // the rise reaches higher the bigger the moon (launch height)
  assert.ok(A.projectiles.moonrise1.move.launch.y < A.projectiles.moonrise2.move.launch.y && A.projectiles.moonrise2.move.launch.y < A.projectiles.moonrise3.move.launch.y);
});

test('the rise is blocked mid; a blocked rise leaves the opponent standing', () => {
  const r = run('2 5 2+R 5*100', { stage: 2, p2: '5*30 6*60' });
  assert.equal(r.hits('moonrise2').length, 0);
  assert.ok(r.cues.some((c) => c.type === 'block' && c.move === 'moonrise2'), 'blocked standing');
  assert.equal(A.projectiles.moonrise2.move.guard, 'mid');
});

test('hit before the plant: nothing spent, no moon; hit after it: the moon still comes', () => {
  const early = run('2 5 2+R 5*80', { stage: 2, gap: 100, p2: '5*8 5+H 5*60' });
  assert.ok(early.states.includes('moonriseM') && !early.moons.some(Boolean), 'no moon');
  assert.equal(early.g.players[0].vars.moonStage, 2, 'nothing spent');
  // the dummy reaches him with 5H during the settle (after the plant): the moon rises under where the dummy was anyway
  const late = run('2 5 2+R 5*80', { stage: 2, gap: 100, p2: '5*27 5+H 5*60' });
  assert.ok(late.moons.some(Boolean), 'made on the plant');
  const made = late.moons.findIndex(Boolean);
  assert.ok(late.cues.some((c) => ['hit', 'counter', 'witness'].includes(c.type) && c.move === '5H' && c.at > made), 'probe: Avner was hit after the plant (a Witness: his recovery)');
  assert.equal(late.cues.filter((c) => ['hit', 'counter', 'witness'].includes(c.type) && c.move === 'moonrise2').length, 2, 'and the moon still rose and exploded on the dummy');
});

test('at Dark Moon 22R fizzles: no moon, nothing spent, a short miss', () => {
  const r = run('2 5 2+R 5*60', { stage: 0 });
  assert.ok(r.states.includes('moonriseFizzle'), 'the fizzle, not Rite 1');
  assert.ok(!r.moons.some(Boolean));
  assert.equal(r.g.players[0].vars.moonStage, 0);
  assert.equal(A.states.moonriseFizzle.frames.length, 40);
});
