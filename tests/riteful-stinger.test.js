// Riteful stinger (Jay, Dec 17): drawing only. The timing math and the data it needs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { stingerFrame } from '../src/render/riteful-stinger.js';

const S = JSON.parse(readFileSync('data/system/riteful-stinger.json', 'utf8'));
const SEL = JSON.parse(readFileSync('data/ui/select.json', 'utf8'));

test('the stinger is on screen only for its length', () => {
  assert.equal(stingerFrame(S, 0), null);
  assert.equal(stingerFrame(S, S.length + 1), null);
  assert.ok(stingerFrame(S, 1));
  assert.ok(stingerFrame(S, S.length));
  assert.equal(stingerFrame({ ...S, on: false }, 5), null);
});

test('it slides in, holds in place with a flash as it lands, then slides out', () => {
  let prev = 0;
  for (let f = 1; f <= S.in; f++) { const s = stingerFrame(S, f).show; assert.ok(s > prev); prev = s; }
  assert.equal(stingerFrame(S, S.in).show, 1);
  assert.ok(stingerFrame(S, S.in + 1).flash > 0);
  assert.equal(stingerFrame(S, S.in + S.flash + 1).flash, 0);
  for (let f = S.in; f <= S.length - S.out; f++) assert.equal(stingerFrame(S, f).show, 1);
  prev = 1;
  for (let f = S.length - S.out + 1; f <= S.length; f++) { const s = stingerFrame(S, f).show; assert.ok(s < prev); prev = s; }
  assert.ok(stingerFrame(S, S.length).show < 0.01);
});

test('every playable slot has a portrait and a face to centre on', () => {
  for (const s of SEL.slots) {
    assert.ok(existsSync('data/ui/' + s.portrait), s.id);
    assert.equal(s.focus?.length, 2, s.id);
  }
});
