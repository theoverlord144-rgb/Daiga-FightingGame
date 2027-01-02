// The movement and camera baseline (Jay's brief, Dec 25; data/system/movement.json): every setting does what its name
// says, in the game itself. Distances in the file are the brief's px (a character 700 tall; the game's is 190).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step } from '../src/core/game.js';
import { compileCharacter } from '../src/core/character.js';
import { compileMovement, cameraTarget, solveJump, flight } from '../src/core/movement.js';
import { startSlide } from '../src/core/fighter.js';
import { px } from '../src/core/fixed.js';
import { cleanTuning, stepped, GROUPS, hasOwn } from '../src/ui/movement-tuning.js';
import { loadJSON, loadChar, loadWorld, script, SYSTEM } from './helpers.js';

const FILE = loadJSON('data/system/movement.json');
const CAMERA = loadJSON('data/system/camera.json');
const V = SYSTEM.movement.values;
const K = 190 / 700;
const U = (n) => n * K * 100; // the brief's px in game units
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} against ${b}`);
const plain = (stats = {}, movement = SYSTEM.movement) => compileCharacter({ engine: 'Toska', version: 2, character: { id: 'p', stats }, moves: [] }, { ...SYSTEM, movement });
const W = loadWorld(plain({ airJumps: 1 }), plain());
const at = (a, b, w = W) => { const g = createGame(w); g.players[0].x = Math.round(a); g.players[1].x = Math.round(b); return g; };
const gap = (g) => Math.abs(g.players[0].x - g.players[1].x);
const zoomOf = (g, w = W) => cameraTarget(w.battle.view, ...g.players.map((p) => ({ x: p.x / 100, y: p.y / 100 })), w.battle.stage.halfWidth);

/** Run P1's script; the frames spent off the ground, the peak and how far he went. */
function jump(s, w = W, g = at(-U(700), U(700), w)) {
  const x0 = g.players[0].x;
  let air = 0, top = 0;
  for (const r of script(s)) {
    const up = g.players[0].y > 0;
    step(g, [r, 0], w);
    const y = g.players[0].y;
    if (up || y > 0) air++;
    top = Math.max(top, y);
  }
  return { air, top, dist: g.players[0].x - x0 };
}

// The brief's values, with the framing (max separation, start distance, widest zoom) as Jay's two screenshots of Dec 25 show
// it, and the rest zoom from his camera scale brief of Dec 31 (55%: 594 / 700 = 0.8486; he chose 55% over the brief's 60% the same day).
test('the settings are the brief\'s, each named once, in three groups', () => {
  assert.deepEqual(V, {
    camera_zoom_rest: 0.8486, camera_zoom_out_start: 1300, camera_zoom_min: 0.65, max_separation: 2650, stage_width: 4000, round_start_distance: 900, camera_pan_up_start: 600,
    prejump_ticks: 4, jump_height: 560, jump_air_ticks: 38, jump_forward_distance: 500, super_jump_height: 1050, super_jump_air_ticks: 54, double_jump_height: 420, double_jump_air_ticks: 32,
    airdash_min_height: 180, airdash_min_ticks_after_jump: 6, airdash_forward_distance: 520, airdash_forward_ticks: 13, airdash_back_distance: 400, airdash_back_ticks: 12,
  });
  assert.deepEqual(FILE.groups.map((g) => g.title), ['DISTANCE AND CAMERA', 'JUMPS', 'AIR DASH']);
  const g = createGame(W);
  near(gap(g), U(900), 2, 'round start distance');
  near(W.battle.halfWidthUnits * 2, U(4000), 2, 'stage width');
});

test('walking apart stops exactly at max_separation, and the zoom never goes below camera_zoom_min', () => {
  const g = at(-U(350), U(350));
  const rest = zoomOf(g).z;
  near(960 / rest, (1920 / 0.8486) * K, 0.01, 'at rest');
  let least = rest, last = rest, step1 = 0;
  for (let i = 0; i < 300; i++) {
    step(g, [script('4')[0], script('6')[0]], W);
    const z = zoomOf(g).z;
    if (gap(g) <= U(1300)) near(z, rest, 1e-9, 'no zoom before camera_zoom_out_start');
    step1 = Math.max(step1, last - z); least = Math.min(least, z); last = z;
  }
  assert.equal(gap(g), px(2650 * K));
  near(960 / least, (1920 / 0.65) * K, 0.5, 'the widest');
  assert.ok(least >= rest * (0.65 / 0.8486) - 1e-9);
  assert.ok(step1 < 0.04, 'no snap');
  // Both on screen with room to spare.
  const c = zoomOf(g);
  for (const p of g.players) assert.ok(960 / c.z / 2 - Math.abs(p.x / 100 - c.x) >= 99 * K, 'about 100 px outside each');
});

test('knockback at max separation does not pass it: it is absorbed, like a wall', () => {
  for (const s of ['4 5 4 5*30 4 5 4 5*30', '7 5*60', '2 8 7*70']) {
    const g = at(-U(1325), U(1325));
    for (const r of script(s)) { step(g, [r, 0], W); assert.ok(gap(g) <= W.battle.maxGapUnits + 1, s); }
  }
  // The same push (200 px, away) with the limit off and on: it moves them, then it does not.
  for (const [max, moves] of [[0, true], [W.battle.maxGapUnits, false]]) {
    const w = loadWorld(plain(), plain());
    w.battle.maxGapUnits = max;
    const g = at(-U(1325), U(1325), w), p = g.players[1], x = p.x, near0 = g.players[0].x;
    startSlide(p, px(200), 8);
    for (let i = 0; i < 20; i++) step(g, [0, 0], w);
    assert.equal(p.x > x + px(50), moves);
    if (!moves) { assert.ok(gap(g) <= max + 1); assert.equal(g.players[0].x, near0, 'and nobody is dragged along'); }
  }
});

test('normal, super and double jumps: peak height, time in the air and distance', () => {
  const n = jump('9 5*70');
  near(n.top, U(560), px(0.5), 'jump_height');
  assert.equal(n.air, 38);
  near(n.dist, U(500), px(0.5), 'jump_forward_distance');
  near(jump('7 5*70').dist, -U(500), px(0.5), 'a back jump, the same');
  const s = jump('2 8 5*90');
  near(s.top, U(1050), px(0.5), 'super_jump_height');
  assert.equal(s.air, 54);
  // Double jump at the very top of a normal jump: its height from there, and its time to the ground.
  const g = at(-U(700), U(700)), p = g.players[0];
  for (const r of script('8 5*3')) step(g, [r, 0], W);
  let y = -1;
  while (p.y > y) { y = p.y; step(g, [0, 0], W); }
  const from = p.y;
  let ticks = 0, top = 0;
  step(g, [script('8')[0], 0], W); ticks++;
  assert.equal(p.state, 'airJump');
  while (p.y > 0) { top = Math.max(top, p.y); step(g, [0, 0], W); ticks++; }
  near(top - from, U(420), px(0.5), 'double_jump_height');
  near(ticks, 32, 1, 'double_jump_air_ticks');
});

test('the sum behind it holds over the menu\'s whole range', () => {
  for (const [h, t, from] of [[100, 12, 0], [1500, 90, 0], [560, 38, 0], [2500, 120, 0], [50, 12, 100], [1500, 90, 1500], [100, 90, 0]]) {
    const r = solveJump(px(h * K), t, px(from * K)), f = flight(r.up, r.g256, px(from * K));
    assert.equal(f.ticks, t, `${h} in ${t}`);
    near(f.top - px(from * K), px(h * K), px(1), `${h} in ${t}`);
  }
});

test('an air dash is refused under airdash_min_height and before airdash_min_ticks_after_jump, and allowed once both are met', () => {
  // The dash is asked for on every frame (66 with a fresh 6 each other frame): the first that works is the answer.
  const first = (over) => {
    const m = compileMovement(FILE, over, CAMERA), c = plain({}, m), w = loadWorld(c, c);
    const g = at(-U(700), U(700), w), p = g.players[0];
    let air = 0;
    for (const r of script(`8 5*3 ${'6 5 '.repeat(30)}`)) {
      const y = p.y;
      step(g, [r, 0], w);
      if (p.state === 'airdashF') return { air, y };
      if (p.y > 0) air++;
    }
    return null;
  };
  const both = first({});
  assert.ok(both.air >= 6 && both.y >= U(180) - 1, 'both hold');
  const high = first({ airdash_min_height: 400, airdash_min_ticks_after_jump: 0 });
  assert.ok(high.y >= U(400) - 1 && high.air > both.air, 'height alone holds it back');
  const late = first({ airdash_min_height: 0, airdash_min_ticks_after_jump: 14 });
  assert.ok(late.air >= 14 && late.air <= 16, 'time alone holds it back');
  assert.ok(first({ airdash_min_height: 0, airdash_min_ticks_after_jump: 0 }).air < both.air);
  assert.equal(first({ airdash_min_height: 1000 }), null, 'never high enough: never');
});

test('forward and back air dashes cover their distance in their time, flat, then he falls', () => {
  for (const [keys, state, dist, ticks] of [['6 5 6', 'airdashF', 520, 13], ['4 5 4', 'airdashB', -400, 12]]) {
    const g = at(-U(300), U(700)), p = g.players[0];
    for (const r of script('8 5*14')) step(g, [r, 0], W);
    const seq = script(keys);
    let x0 = 0;
    for (const r of seq) { x0 = p.x; step(g, [r, 0], W); }
    assert.equal(p.state, state);
    const y = p.y;
    let n = 1;
    while (true) { const x = p.x; step(g, [0, 0], W); if (p.state !== state) { near(x - x0, U(dist), 20, state); break; } assert.equal(p.y, y, 'no height gained or lost'); n++; }
    assert.equal(n, ticks);
    step(g, [0, 0], W); step(g, [0, 0], W);
    assert.ok(p.y < y, 'then he falls');
  }
});

test('neither character leaves the screen during a super jump, near or far, and the ground stays in view', () => {
  for (const [a, b] of [[-350, 350], [-1325, 1325], [900, 1900]]) for (const dir of ['8', '9', '7']) {
    const g = at(U(a), U(b));
    for (const r of script(`2 ${dir} 5*70`)) {
      step(g, [r, 0], W);
      const c = zoomOf(g), view = W.battle.view;
      assert.ok(c.z >= view.min - 1e-9 && c.z <= view.rest + 1e-9);
      for (const p of g.players) {
        const sx = 480 + (p.x / 100 - c.x) * c.z, sy = view.ground - (p.y / 100 - c.y) * c.z;
        assert.ok(sx >= 0 && sx <= 960, `sideways ${sx}`);
        assert.ok(sy <= 540 && sy - 155 * c.z >= -0.5, `feet at ${sy}, and the whole drawing`);
      }
      assert.ok(960 / c.z / 2 + Math.abs(c.x) <= W.battle.stage.halfWidth + 0.01, 'never past the stage edge');
    }
  }
});

test('a normal jump stays wholly on screen, and the camera only rises above camera_pan_up_start', () => {
  const g = at(-U(350), U(350)), view = W.battle.view;
  for (const r of script('8 5*45')) {
    step(g, [r, 0], W);
    const c = zoomOf(g), y = g.players[0].y / 100;
    assert.ok(view.ground - (y + 155 - c.y) * c.z >= -0.5, 'the whole jumping drawing');
    assert.equal(c.y, 0, 'no rise under 600');
  }
  const high = cameraTarget(view, { x: 0, y: 600 * K + 50 }, { x: 50, y: 0 }, 543);
  assert.ok(high.y > 0 && view.ground + high.y * high.z <= 540, 'above it, up, with the ground just in view');
});

test('a longer air dash keeps its own drawings up, never the ones after them', () => {
  const show = (id, state) => loadChar(`data/characters/${id}/${id}.toska.json`).states[state].frames.map((f) => f.sprite.index);
  // Neta's air dash is drawn since Dec 26 (it borrowed the jump tuck before): wind-up and dive drawings 1-11 only, the brake (12 on) never inside the dash.
  assert.ok(show('neta', 'airdashF').every((i) => i <= 10), 'Neta: wind-up and dive, never the brake');
  assert.ok(show('neta', 'airdashB').every((i) => i <= 11), 'Neta: wind-up and glide, never the return');
  assert.equal(show('avner', 'airdashF').at(-1), 2);
  assert.equal(show('avner', 'airdashB').at(-1), 3, 'the fifth drawing is for the way out');
});

test('a character\'s own number wins, old or new, and leaves everyone else alone', () => {
  const own = plain({ movement: { jump_height: 700 } }), w = loadWorld(own, plain());
  near(jump('8 5*70', w).top, U(700), px(0.5), 'stats.movement');
  near(jump('8 5*70').top, U(560), px(0.5), 'the shared one');
  const old = plain({ jumpUp: 15.2, gravity: 0.72 });
  assert.equal(old.stats.arcs.jump, 0, 'its own gravity');
  assert.equal(old.stats.jumpUp, 1520);
});

test('hitstun keeps its gravity: only his own jumps use the new arcs', () => {
  const g = at(-U(300), U(300)), p = g.players[0];
  for (const r of script('8 5*10')) step(g, [r, 0], W);
  assert.equal(p.arc, 'jump');
  assert.equal(W.chars[0].stats.gravity, 90);
  p.state = 'hitAir'; p.stun = 20; p.arc = '';
  const vy = p.vy;
  step(g, [0, 0], W);
  assert.equal(vy - p.vy, 90);
});

test('the tuning menu\'s data: steps, limits, only differences kept, and who has their own', () => {
  const s = GROUPS[1].settings.find((x) => x.key === 'jump_height');
  assert.equal(stepped(s, 560, 1), 570);
  assert.equal(stepped(s, s.max, 1), s.max);
  const z = GROUPS[0].settings.find((x) => x.key === 'camera_zoom_min');
  assert.equal(stepped(z, stepped(z, 0.8, 1), 1), 0.9);
  assert.deepEqual(cleanTuning({ jump_height: 600, prejump_ticks: 4, nonsense: 3, stage_width: 'x' }), { jump_height: 600 });
  const wt = loadJSON('data/characters/warteun/warteun.toska.json');
  assert.ok(hasOwn(wt, 'jump_height') && hasOwn(wt, 'airdash_forward_distance') && !hasOwn(wt, 'airdash_min_height'));
  assert.ok(!hasOwn(loadJSON('data/characters/avner/avner.toska.json'), 'jump_height'));
});
