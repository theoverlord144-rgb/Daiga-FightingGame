// Buffered movement (Jay, Dec 31: "it's not doing what I pressed"): a dash double tap waits input.json `dirBuffer`
// frames for the fighter to be free, a button press `pressBuffer` frames, the newest press wins among plain normals,
// and the shared dash stop can be left by a jump or another dash.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step } from '../src/core/game.js';
import { loadWorld, loadJSON, script } from './helpers.js';

const RAW = (s) => script(s)[0];
/** P1 plays 5L, then `taps` (one input a frame) ending `early` frames before 5L's last frame; returns his states per frame. */
function afterJab(world, taps, early, more = 40) {
  const g = createGame(world);
  const D = world.chars[0].states['5L'].duration;
  const list = script(taps);
  const from = D - early - list.length;
  const out = [];
  for (let f = 0; f < D + more; f++) {
    const raw = f === 0 ? RAW('5+L') : f >= from && f < from + list.length ? list[f - from] : 0;
    step(g, [raw, 0], world);
    out.push(g.players[0].state);
  }
  return { out, D };
}
const starts = (out, state) => out.filter((s, i) => s === state && out[i - 1] !== state).length;

test('the buffers are in the input data: 8 frames for a button, 8 for a dash double tap', () => {
  const I = loadJSON('data/system/input.json');
  assert.equal(I.pressBuffer, 8);
  assert.equal(I.dirBuffer, 8);
});

test('a dash tapped during a move\'s recovery comes out on the first free frame, once', () => {
  const world = loadWorld();
  for (const [taps, state] of [['6 5 6', 'dashF'], ['4 5 4', 'backdash']]) {
    const { out, D } = afterJab(world, taps, 4);
    assert.ok(!out.slice(0, D - 1).includes(state), 'not before the jab is over');
    assert.ok(out.slice(D - 1, D + 2).includes(state), `${state} as soon as he is free: ${out.slice(D - 2, D + 3).join(' ')}`);
    assert.equal(starts(out, state), 1, 'one double tap, one dash');
  }
});

test('a dash tapped too long before he is free is forgotten; with no buffer so is any early one', () => {
  const world = loadWorld();
  assert.equal(starts(afterJab(world, '6 5 6', world.input.dirBuffer + 1).out, 'dashF'), 0, 'older than the buffer');
  const exact = { ...world, input: { ...world.input, dirBuffer: 1 } };
  assert.equal(starts(afterJab(exact, '6 5 6', 4).out, 'dashF'), 0, 'the old rule: only on the very frame');
});

test('the dash stop can be left by a jump or by another dash', () => {
  const world = loadWorld();
  const stop = world.chars[0].states.dashStop;
  const into = new Set(stop.cancels.flatMap((c) => [...c.into]));
  for (const tag of ['#normal', '#special', '#super', '#jump', '#dash']) assert.ok(into.has(tag), tag);
  // Played: dash, then up held as the dash stop begins.
  const g = createGame(world);
  const seen = [];
  const dash = world.chars[0].states.dashF.duration;
  const inputs = [...script('6 5 6'), ...script(`5*${dash - 1}`), ...script('8*6')];
  for (const raw of inputs) { step(g, [raw, 0], world); seen.push(g.players[0].state); }
  assert.ok(seen.includes('dashStop') || seen.includes('jumpSquat'), seen.join(' '));
  const at = seen.indexOf('jumpSquat');
  assert.ok(at >= 0 && at <= 3 + dash + 1, `jumps without waiting for the stop to end: ${seen.join(' ')}`);
});

test('the newest press wins among plain normals: a stale L does not beat the M pressed now', () => {
  const world = loadWorld();
  const g = createGame(world);
  const D = world.chars[0].states['5L'].duration;
  // 5L whiffs; L again 3 frames before it ends (buffered), M on the first free frame.
  let first = null;
  for (let f = 0; f < D + 3 && !first; f++) {
    const raw = f === 0 ? RAW('5+L') : f === D - 3 ? RAW('5+L') : f === D ? RAW('5+M') : 0;
    step(g, [raw, 0], world);
    if (f >= D && g.players[0].frame === 0 && world.chars[0].states[g.players[0].state].move) first = g.players[0].state;
  }
  assert.equal(first, '5M');
});
