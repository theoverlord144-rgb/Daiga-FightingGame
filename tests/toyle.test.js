// Toyle (owner, Nov 26): only his idle and forward walk are drawn, and by the owner's word that is all he has for
// now. He loads, stands and walks in his own art and can be put in a match; he has no attacks of his own.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createGame, step } from '../src/core/game.js';
import { loadWorld, loadChar, loadJSON, script } from './helpers.js';
import { advantageFromData } from '../src/ui/training/frame-meter.js';

const PATH = 'data/characters/toyle/toyle.toska.json';
const AVNER = 'data/characters/avner/avner.toska.json';

test('Toyle: loads, and stands and walks in his Dec 10 drawings, every drawing shown', () => {
  const c = loadChar(PATH);
  assert.equal(c.id, 'toyle');
  assert.equal(c.name, 'Toyle');
  for (const [state, sheet, length, n] of [['idle', 'idle-v2', 44, 8], ['walkF', 'walk-v2', 30, 5], ['walkB', 'walk-back-v2', 28, 5]]) {
    const st = c.states[state];
    assert.equal(st.duration, length, state);
    assert.ok(st.frames.every((f) => f.sprite), `${state}: every frame is drawn`);
    assert.deepEqual([...new Set(st.frames.map((f) => f.sprite.index))], [...Array(n).keys()], `${state}: every drawing`);
    assert.ok(fs.existsSync(`data/characters/toyle/sheets/${sheet}.png`), sheet);
  }
  const raw = loadJSON(PATH).moves;
  assert.deepEqual(raw.find((m) => m.id === 'idle').sprite.holds, [8, 5, 5, 4, 8, 4, 5, 5], 'the brief ping-pong holds');
});

// The brief's x_offsets (drawn px) at 185 / 1369 game px per drawn px: where he stands on each drawing of the loop.
const K = 185 / 1369;
const walkPlaces = (dirKey, n) => {
  const world = loadWorld(PATH, AVNER), game = createGame(world), p = game.players[0];
  p.x = -20000; game.players[1].x = 20000; world.battle.maxGapUnits = 0;
  const x0 = p.x, at = [];
  for (let i = 0; i < n; i++) { step(game, [script(dirKey)[0], 0], world); at.push({ x: (p.x - x0) * p.facing, frame: p.frame, state: p.state }); }
  return { at, game, world };
};

test('Toyle: the walks move in the brief steps, the planted foot never slides (owner, Dec 10)', () => {
  for (const [key, holds, offs, travel] of [['6', [6, 6, 6, 6, 6], [0, 86, 135, 136, 317], 309], ['4', [6, 5, 6, 6, 5], [0, -70, -71, -271, -382], -407]]) {
    const len = holds.reduce((a, b) => a + b, 0);
    const { at } = walkPlaces(key, 1 + len * 2);
    const starts = holds.map((_, i) => holds.slice(0, i).reduce((a, b) => a + b, 0));
    // frame 0 of the walk is the step that starts it (the first press); then two whole loops
    for (let loop = 0; loop < 2; loop++) for (let i = 0; i < holds.length; i++) for (let h = 0; h < holds[i]; h++) {
      const want = (loop * travel + offs[i]) * K;
      const got = at[loop * len + starts[i] + h].x / 100;
      assert.ok(Math.abs(got - want) < 0.05, `${key}: loop ${loop} drawing ${i + 1} frame ${h}: ${got} vs ${want}`);
    }
  }
});

test('Toyle: letting go of a walk finishes the drawing on screen, then he stands (owner, Dec 10)', () => {
  const world = loadWorld(PATH, AVNER), game = createGame(world), p = game.players[0];
  p.x = -20000; game.players[1].x = 20000;
  for (let i = 0; i < 8; i++) step(game, [script('6')[0], 0], world); // on FN's second frame (frames 6-11)
  const x = p.x;
  const seen = [];
  for (let i = 0; i < 5; i++) { step(game, [0, 0], world); seen.push(p.state); }
  assert.deepEqual(seen, ['walkF', 'walkF', 'walkF', 'walkF', 'idle'], 'FN plays to its end (frame 11), idle on frame 12');
  assert.equal(p.x, x, 'and he does not move while it finishes');
  // anything else still comes out at once
  for (let i = 0; i < 30; i++) step(game, [0, 0], world);
  for (let i = 0; i < 2; i++) step(game, [script('6')[0], 0], world);
  assert.equal(p.state, 'walkF');
  step(game, [script('2')[0], 0], world);
  assert.equal(p.state, 'crouch');
});

test('Toyle: every sprite block in his file matches the cut sheet', () => {
  const file = loadJSON(PATH), manifest = loadJSON('data/characters/toyle/sheets/manifest.json');
  for (const m of file.moves) {
    const name = /^sheets\/(.+)\.png$/.exec(m.sprite.image)[1];
    // states that show only a sheet's first drawing(s) (the dash ends, the pre-jump and landing), or one drawing picked by
    // their timeline (holds: [whole length], after an air dash): same sheet and placement
    if (m.sprite.count < manifest[name].sprite.count || (m.sprite.holds?.length === 1 && m.sprite.count > 1)) { const { count, holds, ...rest } = m.sprite, { count: c2, holds: h2, ...want } = manifest[name].sprite; assert.deepEqual(rest, want, m.id); assert.ok(count >= 1, m.id); continue; }
    assert.deepEqual(m.sprite, manifest[name].sprite, m.id);
  }
});

test('Toyle: in a match he walks both ways; his attacks are 5L (and its mash), 5M, 5H and 6H (owner, Nov 27 / Dec 10)', () => {
  const world = loadWorld(PATH, AVNER);
  const own = loadJSON(PATH).moves.filter((m) => m.input);
  assert.deepEqual(own.map((m) => m.input), ['5L', '5L', '5M', '5H', '6H'], 'his standing normals and 6H');
  let game = createGame(world);
  const x0 = game.players[0].x;
  for (let i = 0; i < 20; i++) step(game, [script('6')[0], 0], world);
  assert.equal(game.players[0].state, 'walkF');
  assert.ok(game.players[0].x > x0, 'forward');
  game = createGame(world);
  for (let i = 0; i < 20; i++) step(game, [script('4')[0], 0], world);
  assert.equal(game.players[0].state, 'walkB');
  assert.ok(game.players[0].x < x0, 'back');
  // L is his Knife Flurry, H his Lunging Thrust.
  game = createGame(world);
  for (const raw of script('5+L')) step(game, [raw, 0], world);
  assert.equal(game.players[0].state, '5L');
  for (const raw of script('5*20 5+H')) step(game, [raw, 0], world);
  assert.equal(game.players[0].state, '5H');
  // He can be hit like anyone.
  const w2 = loadWorld(AVNER, PATH), g2 = createGame(w2);
  g2.players[0].x = -3000; g2.players[1].x = 3000;
  const hp = g2.players[1].health;
  for (const raw of script('5+L 5*12')) step(g2, [raw, 0], w2);
  assert.ok(g2.players[1].health < hp, 'Avner\'s light hits him');
});

test('Toyle: 5H Lunging Thrust (Dec 10) and 6H Spin Elbow Drop are the owner\'s frame data (Nov 27)', () => {
  const def = loadChar(PATH);
  const k = def.states['5H'], e = def.states['6H'];
  assert.deepEqual([k.move.startup, k.move.active, k.move.recovery, k.frames.length], [9, 5, 10, 23], 'the brief holds 8 / 5 / 4 / 6, the thrust on frames 8-12');
  assert.deepEqual([e.move.startup, e.move.active, e.move.recovery, e.frames.length], [22, 4, 20, 45]);
  assert.equal(k.move.guard, 'mid');
  assert.equal(e.move.guard, 'high', 'overhead');
  assert.equal(advantageFromData(e.move, { block: true }), -6);
  assert.equal(e.move.blockstun, 17);
  assert.ok(e.move.knockdown, 'hard knockdown');
  const raw = loadJSON(PATH).moves;
  assert.deepEqual(raw.find((m) => m.id === '5H').sprite.holds, [8, 5, 4, 6]);
  assert.deepEqual(raw.find((m) => m.id === '6H').sprite.holds, [2, 2, 2, 2, 2, 3, 4, 4, 2, 2, 8, 12], 'his holds, the last one 10 to 12 to fill his 45 frames');
  assert.equal(raw.find((m) => m.id === '6H').specialCancel, 'hit', 'specials on hit only');
});

test('Toyle: 6H\'s spin hits first (owner, Nov 27), mid, and on hit the elbow drop combos after it', () => {
  // Toyle 100 px from a standing Avner presses 6H: the spin hits on frame 7, the elbow on 22 while Avner is still in hitstun.
  const world = loadWorld(PATH, AVNER), g = createGame(world);
  g.players[0].x = -5000; g.players[1].x = 5000;
  const hits = [];
  for (let f = 0; f < 60; f++) {
    const before = g.players[1].state;
    step(g, [f === 2 ? script('6+H')[0] : 0, 0], world);
    for (const c of g.cues) if (c.type === 'hit' && c.p === 0) hits.push({ frame: g.players[0].frame + 1, damage: c.damage, before, combo: g.players[1].combo?.hits ?? null });
  }
  assert.deepEqual(hits.map((h) => h.frame), [7, 22], 'the spin on frame 7, the elbow on frame 22');
  assert.equal(hits[0].damage, 300);
  // 6H is a heavy normal and Avner has a heavy hit reaction (Nov 29), so the spin's hitstun is that one.
  assert.equal(hits[1].before, 'hitStandHeavy', 'still in the spin\'s hitstun when the elbow lands');
  assert.equal(g.players[1].state === 'knockdown' || g.players[1].state === 'wakeup', true, 'the elbow still knocks down');
  // Crouch-blocking the spin (it is mid) leaves him open to the overhead elbow.
  const w2 = loadWorld(PATH, AVNER), g2 = createGame(w2);
  g2.players[0].x = -5000; g2.players[1].x = 5000;
  const seen = [];
  for (let f = 0; f < 60; f++) { step(g2, [f === 2 ? script('6+H')[0] : 0, script('3')[0]], w2); for (const c of g2.cues) if (c.p === 0 && (c.type === 'hit' || c.type === 'block')) seen.push(c.type); }
  assert.deepEqual(seen, ['block', 'hit']);
});

test('Toyle: the dashes glide smoothly (no backward steps, so the camera stays calm) to x3 / x2 the brief distance (owner, Dec 10)', () => {
  for (const [taps, len, end, state] of [['6 5 6', 20, 520 * 3, 'dashF'], ['4 5 4', 15, -460 * 2, 'backdash']]) {
    const world = loadWorld(PATH, AVNER), game = createGame(world), p = game.players[0];
    p.x = 0; game.players[1].x = 60000; world.battle.maxGapUnits = 0;
    const x0 = p.x, raws = script(taps), sign = Math.sign(end);
    for (let i = 0; i < raws.length - 1; i++) step(game, [raws[i], 0], world);
    let last = 0, biggest = 0;
    for (let t = 0; t < len; t++) {
      step(game, [t === 0 ? raws.at(-1) : 0, 0], world);
      assert.equal(p.state, state, `${state} frame ${t}`);
      const moved = (p.x - x0) * sign;
      assert.ok(moved >= last, `${state} frame ${t}: never steps back`);
      biggest = Math.max(biggest, moved - last); last = moved;
    }
    assert.ok(biggest <= 2800, `${state}: at most 28 px a frame (${biggest / 100})`);
    step(game, [0, 0], world);
    step(game, [0, 0], world);
    assert.equal(p.state, 'idle');
    assert.ok(Math.abs((p.x - x0) / 100 - end * K) < 0.05, `${state} goes ${end * K} px`);
  }
  const c = loadChar(PATH);
  assert.ok(c.states.backdash.frames.slice(0, 6).every((f) => f.invStrike && f.invThrow), 'back dash invulnerable on its first 6 frames');
  assert.ok(c.states.backdash.frames.slice(6, 8).every((f) => !f.invStrike && f.invThrow), 'then throw invulnerable while airborne');
  assert.ok(c.states.dashF.cancels.some((w) => w.from === 12), 'forward dash cancels from the pull-up');
});

test('Toyle: crouch and jump are his Dec 10 drawings (owner)', () => {
  const c = loadChar(PATH), raw = loadJSON(PATH);
  const cr = c.states.crouch;
  assert.equal(cr.duration, 47);
  assert.deepEqual(cr.frames.slice(0, 3).map((f) => f.sprite.index), [0, 0, 0], 'going down: 3 frames');
  assert.deepEqual([...new Set(cr.frames.slice(3).map((f) => f.sprite.index))], [1, 2, 3, 4, 5, 6, 7, 8], 'then the breathing loop');
  assert.equal(cr.loopFrom, 3, 'the loop skips the going-down drawing');
  for (const s of ['jumpSquat', 'superJumpSquat', 'land']) assert.equal(c.states[s].frames[0].sprite.sheet === undefined ? 0 : c.states[s].frames[0].sprite.index, 0, s);
  // in the air: rise, top, fall by vertical speed
  const pick = (vy) => raw.art.byVy.pick.find((r) => r.above === undefined || vy > r.above).index;
  assert.deepEqual([pick(17), pick(0), pick(-15)], [1, 2, 3]);
  const world = loadWorld(PATH, AVNER), game = createGame(world), p = game.players[0];
  const seen = new Set();
  step(game, [script('8')[0], 0], world);
  for (let i = 0; i < 60 && (i < 5 || p.state !== 'idle'); i++) { step(game, [0, 0], world); if (p.state === 'jump') seen.add(pick(p.vy / 100)); }
  assert.deepEqual([...seen], [1, 2, 3], 'a neutral jump shows rise, top, fall in order');
});

test('Toyle: air dashes are his Dec 10 drawings, travelling the brief distances x1.4 with no gravity (owner)', () => {
  const c = loadChar(PATH);
  assert.equal(c.states.airdashF.duration, 15);
  assert.equal(c.states.airdashB.duration, 13);
  assert.equal(c.states.airdashEnd.frames[0].sprite.index, 3, 'then the fall drawing');
  for (const [taps, state, want, n] of [['9 9 5 6 5 6', 'airdashF', (30 + 650) * 1.4, 15], ['7 7 5 4 5 4', 'airdashB', -(30 + 520) * 1.4, 13]]) {
    const world = loadWorld(PATH, AVNER), game = createGame(world), p = game.players[0];
    p.x = 0; game.players[1].x = 60000; world.battle.maxGapUnits = 0;
    const raws = script(taps);
    for (let i = 0; i < 12; i++) step(game, [raws[Math.min(i, 1)], 0], world); // jump, rise a little
    let started = null;
    for (const raw of raws.slice(2)) { step(game, [raw, 0], world); if (p.state === state && started === null) started = { x: p.x, y: p.y }; }
    assert.ok(started, `${state} came out`);
    while (p.state === state) step(game, [0, 0], world);
    assert.equal(p.state, 'airdashEnd');
    // within one frame's movement of the brief's total (the frame the dash began on is counted by the press)
    assert.ok(Math.abs((p.x - started.x) / 100 - want * K) < 8, `${state}: ${(p.x - started.x) / 100} vs ${want * K}`);
    assert.ok(Math.abs(p.y - started.y) < 300, `${state}: holds its height`);
  }
});

test('Toyle: standing normals follow the brief holds and their hits land where the knife is drawn (owner, Dec 10)', () => {
  const c = loadChar(PATH);
  assert.equal(c.states['5L'].frames.length, 11, '5L: 2 / 3 / 3 / 3');
  assert.equal(c.states['5L2'].frames.length, 9, 'the mash: forehand 3, backhand 3, chamber 3');
  assert.equal(c.states['5M'].frames.length, 21, '5M: 5 / 2 / 4 / 3 / 4 / 3');
  // Which of his moves touch a standing Avner, and on which of his frames, at a given gap (px).
  const run = (gap, taps) => {
    const world = loadWorld(PATH, AVNER), g = createGame(world);
    g.players[0].x = -gap * 50; g.players[1].x = gap * 50;
    const hits = [], raws = script(taps);
    for (let f = 0; f < 70; f++) {
      step(g, [raws[f] ?? 0, 0], world);
      for (const q of g.cues) if ((q.type === 'hit' || q.type === 'block') && q.p === 0) hits.push(g.players[0].state + '@' + g.players[0].frame);
    }
    return hits;
  };
  assert.deepEqual(run(100, '5+L'), ['5L@2', '5L@5'], 'forehand and backhand both hit up close');
  assert.deepEqual(run(100, '5+L 5*20 5+L'), ['5L@2', '5L@5', '5L2@0'], 'L again in the backhand: the third hit');
  assert.deepEqual(run(250, '5+M'), ['5M@7', '5M@14'], '5M: the thrown knife hits at range, yanks them in, and the swipe follows');
  assert.deepEqual(run(140, '5+M'), ['5M@7', '5M@14'], 'the owner widened the throw box back along the rope (editor, Dec 10): both land at mid range too');
  assert.equal(run(320, '5+M').length, 0, 'out of reach past the knife');
  assert.equal(run(200, '5+H').length, 1, '5H: the thrust reaches 200 px');
});

test('Toyle: every knife hit shows the slash hit (owner, Dec 10)', () => {
  for (const id of ['5L', '5L2', '5M', '5H']) assert.equal(loadChar(PATH).states[id].move.hitFx, 'slash', id);
});
