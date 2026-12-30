// The Rite Cancel effect's timing against Jay's brief (Dec 4): which cell of the ring and the threads shows on each of
// the 27 frames, when the word slides in (a screen banner) and switches off, the end dot, the flash, the tint, the growth and the
// fan-out. Drawing only (src/render/rite-cancel.js, data/system/effects.json "riteCancel").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { riteFrame, fanCopies, wordPlace } from '../src/render/rite-cancel.js';
import { loadJSON } from './helpers.js';

const R = loadJSON('data/system/effects.json').riteCancel;
const F = (f) => riteFrame(R, f);
const close = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg}: ${a} vs ${b}`);

test('the cells: threads 1-8 over frames 1-21, the ring 1-6 over frames 12-27 (the brief\'s pseudo-code sequences)', () => {
  const THREAD_SEQ = [0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 4, 5, 5, 6, 6, 7, 7];
  const RING_SEQ = [0, 0, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5];
  for (let f = 1; f <= 27; f++) {
    assert.equal(F(f).threads?.cell ?? -1, f <= 21 ? THREAD_SEQ[f - 1] : -1, `threads, frame ${f}`);
    assert.equal(F(f).ring?.cell ?? -1, f >= 12 ? RING_SEQ[f - 12] : -1, `ring, frame ${f}`);
  }
  assert.equal(F(28), null, '27 frames in all');
  assert.equal(F(0), null);
});

test('growth and fan-out: the ring x1 to x2 and fan 0.10 to 0.35 over frames 12-27; the threads x1 until 12, then to x2 and fan 0.25 by 21', () => {
  close(F(12).ring.scale, 0.75, 'ring start'); close(F(27).ring.scale, 1.5, 'ring end');
  close(F(12).ring.fan.at(-1).k, 1.10, 'ring fan start'); close(F(27).ring.fan.at(-1).k, 1.35, 'ring fan end');
  for (const f of [1, 6, 12]) { close(F(f).threads.scale, 0.85, `threads ${f}`); close(F(f).threads.fan.at(-1).k, 1, `no fan ${f}`); }
  close(F(21).threads.scale, 1.7, 'threads end'); close(F(21).threads.fan.at(-1).k, 1.25, 'threads fan end');
  const c = fanCopies(0.3, R.fanWeights);
  assert.equal(c.length, 6);
  close(c.reduce((a, b) => a + b.w, 0), 1, 'weights normalised: the burst never washes out');
  assert.ok(c[0].w > c[5].w);
});

test('the word: slides in on 3-6 (overshoots, settles), holds, squashes to a bright line on 17-20, shrinks to a dot on 21-23, gone after', () => {
  for (const f of [1, 2]) assert.equal(F(f).word, null);
  const s = (f) => F(f).word.sx;
  const h = (f) => F(f).word.sy;
  const at = [3, 4, 5, 6, 7, 16].map((f) => F(f).word.at);
  assert.ok(at[0] < at[1] && at[1] < 1 && at[2] > 1, `slides in and overshoots: ${at}`);
  for (const a of at.slice(3)) close(a, 1, 'landed');
  for (let f = 3; f <= 16; f++) { close(s(f), 1, `f${f}`); close(h(f), 1, `f${f}`); assert.equal(F(f).word.bright, 1); }
  close(h(20), 0.02, '2% line'); close(s(20), 1.08, '108% wide'); close(F(20).word.bright, 1.8, 'x1.8');
  assert.ok(h(17) < 1 && h(17) > h(18), 'squashing over 17-20');
  close(s(23), 0.01, 'a dot'); close(F(23).word.bright, 1.8, 'still x1.8');
  for (const f of [24, 25, 26, 27]) assert.equal(F(f).word, null);
});

test('the word is a banner pinned to the screen (Jay, Dec 4): it comes in on a diagonal from the canceller\'s edge and lands on his half, P2 mirrored in place, never in letters', () => {
  const W = 960, H = 540;
  for (const p of [0, 1]) {
    const from = wordPlace(R.word, 0, p, W, H), land = wordPlace(R.word, 1, p, W, H);
    const half = (R.word.width * W) / 2;
    assert.ok(p === 0 ? from.x + half < 0 : from.x - half > W, `P${p + 1} starts off its own edge`);
    assert.ok(p === 0 ? land.x < W / 2 : land.x > W / 2, `P${p + 1} lands on its own half`);
    assert.ok(land.y > from.y && land.y < H / 2, 'comes down at a slant, lands in the top half');
    assert.ok(Math.abs(land.angle) > 0, 'slanted');
  }
  close(wordPlace(R.word, 1, 0, W, H).x, W - wordPlace(R.word, 1, 1, W, H).x, 'P2 is the mirror of P1');
  close(wordPlace(R.word, 1, 0, W, H).angle, -wordPlace(R.word, 1, 1, W, H).angle, 'opposite slant');
});

test('flash on 1-2, the end dot on 24-25, the tint from 10% down to 0 by 24', () => {
  assert.deepEqual([F(1).flash, F(2).flash, F(3).flash], [{ radius: 60, bright: 1.4 }, { radius: 80, bright: 0.9 }, null]);
  assert.deepEqual([F(23).dot, F(24).dot, F(25).dot, F(26).dot], [null, { core: 14, glow: 40 }, { core: 8, glow: 25 }, null]);
  close(F(1).tint, 0.1 * (1 - 1 / 24), 'tint f1'); close(F(24).tint, 0, 'tint gone'); assert.equal(F(25).tint, 0);
});

test('the sheets it names are cut, and a Rite Cancel no longer plays the old wave', () => {
  for (const n of Object.values(R.colours[R.colour]).filter((v) => v.endsWith('.png'))) assert.ok(existsSync(`data/effects/${n}`), n);
  assert.equal(loadJSON('data/system/effects.json').slots.cues.ritecancel, undefined);
});

test('a whiff Rite Cancel is green (Jay, Dec 5): its set names the same three sheets as purple, all cut, the same size', async () => {
  const { decodePng } = await import('../scripts/png.mjs');
  const { readFileSync } = await import('node:fs');
  assert.equal(R.whiffColour, 'green');
  const purple = R.colours.purple, green = R.colours[R.whiffColour];
  assert.deepEqual(Object.keys(green).sort(), Object.keys(purple).sort());
  for (const k of ['threads', 'ring', 'word']) {
    assert.ok(existsSync(`data/effects/${green[k]}`), green[k]);
    const a = decodePng(readFileSync(`data/effects/${purple[k]}`)), b = decodePng(readFileSync(`data/effects/${green[k]}`));
    assert.deepEqual([b.width, b.height], [a.width, a.height], `${k}: laid out like purple, so the same cells and sizes work`);
  }
});

test('the burst (Jay, Dec 26): one strip of 20 cells over 35 frames replaces ring, threads and flash for purple; green keeps the old layers', async () => {
  const { existsSync, readFileSync } = await import('node:fs');
  const FXJ = JSON.parse(readFileSync(new URL('../data/system/effects.json', import.meta.url), 'utf8')).riteCancel, B = FXJ.burst;
  const src = JSON.parse(readFileSync(new URL('../data/UniversalEffects/Rite_Cancel_FX/rite_cancel/rite_cancel.json', import.meta.url), 'utf8'));
  assert.deepEqual(B.holds, src.cells.map((c) => c.hold_ticks));
  assert.equal(B.holds.reduce((a, b) => a + b, 0), src.total_ticks);
  assert.equal(B.sprite.count, 20);
  assert.equal(B.sprite.additive, true);
  assert.deepEqual(B.for, ['purple']);
  assert.ok(existsSync(new URL('../data/effects/' + B.sheet, import.meta.url)));
  assert.ok(FXJ.colours.green.ring && FXJ.colours.green.threads);
});
