// Character voices (Jay, Dec 11: Avner's VoiceLines). src/ui/voice-plan.js decides the line from the game after each
// step; the lines are data in the character file's art.voice. Avner: picked, round 1's intro (its own against Toyle),
// a forward dash, an H normal (not a throw), each Rite.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createGame, step } from '../src/core/game.js';
import { px } from '../src/core/fixed.js';
import { createVoiceWatch, heavyMoves, introFor } from '../src/ui/voice-plan.js';
import { loadWorld, loadChar, script } from './helpers.js';

const A = loadChar('data/characters/avner/avner.toska.json');
const W = loadWorld('data/characters/avner/avner.toska.json', 'tests/fixtures/dummy/dummy.toska.json');

/** Lines Avner (P1) says while playing the keys, in order: [frame, file]. */
function lines(keys, { gap = 300, stage = 0, world = W, match = false, random } = {}) {
  const g = createGame(world);
  g.players[0].x = -px(gap / 2); g.players[1].x = px(gap / 2);
  g.players[0].vars.moonStage = stage;
  const v = createVoiceWatch(random ? { random } : {}), out = [];
  script(keys).forEach((r, i) => { step(g, [r, 0], world); for (const l of v.update(g, world)) if (l.p === 0) out.push([i, l.file.replace('VoiceLines/', '')]); });
  return out;
}

test('every voice file Avner names exists', () => {
  const V = A.art.voice, files = [V.select, V.heavy, ...V.intro.map((l) => l.play), ...Object.values(V.on).flat()];
  for (const f of files) assert.ok(fs.existsSync(`data/characters/avner/${f}`), f);
  for (const s of Object.keys(V.on)) assert.ok(A.states[s], `state ${s}`);
});

test('a forward dash says Dashing once; walking and standing say nothing', () => {
  assert.deepEqual(lines('5*3 6*20 5*30'), []);
  assert.deepEqual(lines('5*3 6 5 6 5*40').map((l) => l[1]), ['Dashing.mp3']);
});

test('H normals say HeavyHit once each; L / M normals and throws do not', () => {
  const H = heavyMoves(A);
  for (const m of ['5H', '2H', 'j.H', 'backHeavy']) assert.ok(H.has(m), m);
  assert.ok(!H.has('6H') && !H.has('4H'), 'throws are not heavy attacks');
  assert.ok(!H.has('5L') && !H.has('5M'));
  assert.deepEqual(lines('5*3 5+H 5*60').map((l) => l[1]), ['HeavyHit.mp3']);
  assert.deepEqual(lines('5*3 5+L 5*30 5+M 5*40'), []);
});

test('Rite 1 says Rite_1 when the quick one swings, Rite_1_Charged when the charged one does', () => {
  assert.deepEqual(lines('5*3 5+R 5*90').map((l) => l[1]), ['Rite_1.mp3']);
  assert.deepEqual(lines('5*3 5+R*40 5*90').map((l) => l[1]), ['Rite_1_Charged.mp3']);
  const [[pressed], [quick]] = [[3], lines('5*3 5+R 5*90')[0]];
  assert.ok(quick > pressed, 'the quick line waits for the swing');
});

test('Waning (214 + L / M / H) says one of its two lines, picked at random', () => {
  for (const b of ['L', 'M', 'H']) {
    assert.deepEqual(lines(`5*3 2 1 4+${b} 5*60`, { random: () => 0 }).map((l) => l[1]), ['SpecialMove_Wanning.mp3'], b);
    assert.deepEqual(lines(`5*3 2 1 4+${b} 5*60`, { random: () => 0.99 }).map((l) => l[1]), ['SpecialMove_Wanning_2Option.mp3'], b);
  }
});

test('Rite 2 and Rite 3 say their lines (the Rite his moon stage picks)', () => {
  for (const n of [2, 3]) {
    const out = lines('5*3 5+R 5*90', { stage: n - 1 }).map((l) => l[1]);
    assert.deepEqual(out, [`Rite_${n}.mp3`], `Rite ${n}`);
  }
});

test('round 1\'s intro: Intro, or Intro_Vs_Toyle against Toyle; nothing in training (no rounds)', () => {
  assert.equal(introFor(A, 'toyle'), 'VoiceLines/Intro_Vs_Toyle.mp3');
  assert.equal(introFor(A, 'warteun'), 'VoiceLines/Intro.mp3');
  const M = loadWorld('data/characters/avner/avner.toska.json', 'tests/fixtures/dummy/dummy.toska.json', { match: JSON.parse(fs.readFileSync('data/system/match.json', 'utf8')) });
  const out = lines('5*30', { world: M });
  assert.deepEqual(out, [[0, 'Intro.mp3']]);
  assert.deepEqual(lines('5*30'), []);
});
