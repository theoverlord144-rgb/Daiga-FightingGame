// Mission mode (Dec 11): the lesson data and the goal checker (src/ui/missions.js), driven by real inputs through the
// training dummy, the way the mission screen runs it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { step } from '../src/core/game.js';
import { px } from '../src/core/fixed.js';
import { createTraining, defaultSettings, OPTIONS } from '../src/ui/training/training.js';
import { createMission, lessonSettings, moveInfo, MISSIONS } from '../src/ui/missions.js';
import { loadWorld, loadJSON, script } from './helpers.js';

const W = loadWorld();
const CAST = ['avner', 'largos', 'warteun', 'khairo', 'toyle', 'neta'];
const lessonNamed = (name) => MISSIONS.lessons.find((l) => l.name === name);

/** Plays `inputs` (P1 raw per frame) in a lesson; returns the mission after it. gap = px between the fighters. */
function play(lesson, inputs, { gap = null, world = W } = {}) {
  const tr = createTraining(world, lessonSettings(defaultSettings(), lesson));
  const m = createMission(world, lesson);
  const g = tr.newGame();
  if (gap != null) { g.players[0].x = -px(gap / 2); g.players[1].x = px(gap / 2); }
  for (const raw of inputs) {
    step(g, tr.inputs(g, [raw, 0]), world);
    tr.afterStep(g);
    m.update(g);
  }
  return m;
}

test('every lesson is well formed: known goal types, dummy settings the training menu offers, every state in the cast', () => {
  const types = new Set(['frames', 'enter', 'jump', 'hit', 'cue']);
  const cast = CAST.map((id) => loadWorld(`data/characters/${id}/${id}.toska.json`).chars[0]);
  assert.ok(MISSIONS.lessons.length >= 10);
  for (const l of MISSIONS.lessons) {
    assert.ok(l.name && l.text && l.keys, `${l.name}: name, text and keys`);
    for (const [k, v] of Object.entries(l.dummy ?? {})) assert.ok(OPTIONS[k]?.includes(v), `${l.name}: dummy ${k} = ${v}`);
    for (const g of l.goals) {
      assert.ok(types.has(g.type), `${l.name}: goal type ${g.type}`);
      assert.ok(g.need >= 1 && g.label, `${l.name}: need and label`);
      for (const s of g.states ?? []) for (const def of [W.chars[0], ...cast]) assert.ok(def.states[s], `${l.name}: ${def.id} has state ${s}`);
    }
  }
});

test('walking: a second each way clears it; half a second does not', () => {
  const L = lessonNamed('Walking');
  assert.equal(play(L, script('6*30 4*30')).done, false);
  assert.equal(play(L, script('6*65 4*65')).done, true);
});

test('jumping: neutral, forward and back jumps are told apart', () => {
  const L = lessonNamed('Jumping');
  const m = play(L, script('8*2 5*60 9*2 5*60'));
  assert.deepEqual(m.goals.map((g) => g.have), [1, 1, 0]);
  assert.equal(play(L, script('8*2 5*60 9*2 5*60 7*2 5*60')).done, true);
});

test('dashing: a double tap forward and a double tap back', () => {
  const L = lessonNamed('Dashing');
  assert.equal(play(L, script('6 5 6 5*40 4 5 4 5*40')).done, true);
  assert.equal(play(L, script('6*40')).done, false);
});

test('attacks: each button counts only its own normal, and only on a hit', () => {
  const L = lessonNamed('Attacks');
  const m = play(L, script('5+L 5*40'), { gap: 70 });
  assert.deepEqual(m.goals.map((g) => g.have), [1, 0, 0]);
  assert.equal(play(L, script('5+L 5*40'), { gap: 600 }).goals[0].have, 0, 'a whiff counts nothing');
  assert.equal(play(L, script('5+L 5*40 5+M 5*50 5+H 5*70'), { gap: 70 }).done, true);
});

test('throws: forward + H up close throws the blocking dummy', () => {
  const L = lessonNamed('Throws');
  assert.equal(play(L, script('6+H 5*80'), { gap: 60 }).done, true);
});

test('hit goals read the combo count, the air and the kind; cue goals read who did it', () => {
  const lesson = { goals: [
    { label: 'combo', type: 'hit', minHits: 3, need: 1 },
    { label: 'air', type: 'hit', air: true, need: 1 },
    { label: 'blocked', type: 'cue', cue: 'block', by: 'dummy', need: 2 },
    { label: 'rc', type: 'cue', cue: 'ritecancel', by: 'you', whiff: false, need: 1 },
  ] };
  const m = createMission(W, lesson);
  const game = (cues, y = 0) => ({ cues, players: [{ state: 'idle', frame: 0, y, vx: 0, facing: 1 }, { state: 'idle' }] });
  m.update(game([{ type: 'hit', p: 0, move: '5L', hits: 2 }]));
  m.update(game([{ type: 'hit', p: 1, move: '5L', hits: 3 }])); // the dummy's hit: not yours
  m.update(game([{ type: 'block', p: 0 }, { type: 'ritecancel', p: 0, whiff: true }])); // you were blocked; a whiff cancel
  assert.deepEqual(m.goals.map((g) => g.have), [0, 0, 0, 0]);
  m.update(game([{ type: 'counter', p: 0, move: '5M', hits: 3 }], px(40)));
  m.update(game([{ type: 'block', p: 1 }, { type: 'block', p: 1 }, { type: 'ritecancel', p: 0, whiff: false }]));
  assert.deepEqual(m.goals.map((g) => g.have), [1, 1, 2, 1]);
  assert.equal(m.done, true);
});

test('moveInfo: normals by button, a projectile counts as a special', () => {
  const info = moveInfo(W.chars[0]);
  assert.deepEqual(info('5L'), { kind: 'normal', buttons: 'L' });
  assert.equal(info('2H').buttons, 'H');
  const avner = loadWorld('data/characters/avner/avner.toska.json').chars[0];
  const proj = Object.keys(avner.projectiles ?? {})[0];
  if (proj) assert.equal(moveInfo(avner)(proj).kind, 'special');
});

test('the mission data file is the one the screen reads', () => {
  assert.deepEqual(MISSIONS, loadJSON('data/system/missions.json'));
});
