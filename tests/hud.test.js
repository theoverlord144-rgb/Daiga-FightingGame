// The HUD package (Jay, Dec 31; data/ui/hud/): its layout file and pieces are whole, and the Absolve flame plays the
// brief's segments.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { flameLevel, flameStep } from '../src/render/hud-flame.js';

const DIR = 'data/ui/hud/';
const J = (f) => JSON.parse(fs.readFileSync(DIR + f, 'utf8'));
const L = J('hud_layout.json'), FLAME = J('absolve_flame/absolve_flame.json'), LANTERN = J('vigil_lantern/vigil_lantern.json');

test('every piece and every animation drawing the layout names is in the package', () => {
  for (const p of Object.values(L.pieces)) assert.ok(fs.existsSync(DIR + p.file), p.file);
  for (const S of [...Object.values(FLAME.segments), ...Object.values(LANTERN.segments)]) {
    for (let i = 1; i <= S.frames; i++) assert.ok(fs.existsSync(`${DIR}${S.path}/${String(i).padStart(2, '0')}.png`), `${S.path} ${i}`);
  }
  assert.equal(L.pieces.rite_cell_lit.p1_slots.length, 5, 'room for five Rite cells');
  assert.equal(L.pieces.rite_cell_lit.p2_slots.length, 5);
});

test('the Absolve flame: full while ready, the burst once when used, a surge at each level gained, the flare when it is back', () => {
  const SEG = FLAME.segments;
  assert.deepEqual([0, 0.19, 0.2, 0.45, 0.6, 0.99, 1].map(flameLevel), [1, 1, 2, 3, 4, 4, 5]);
  let st = flameStep(SEG, null, 5, 100);
  assert.equal(st.seg, 'full_loop');
  st = flameStep(SEG, st, 5, 100 + 24 * 5 + 5); // the loop comes round
  assert.deepEqual([st.seg, st.cell], ['full_loop', 1]);
  st = flameStep(SEG, st, 1, 300); // used
  assert.deepEqual([st.seg, st.cell], ['burst', 0]);
  st = flameStep(SEG, st, 1, 300 + 11 * 5); // the burst is over: the smallest flame
  assert.equal(st.seg, 'level1_loop');
  st = flameStep(SEG, st, 2, 400);
  assert.equal(st.seg, 'surge_1_to_2');
  st = flameStep(SEG, st, 2, 400 + 10 * 5);
  assert.equal(st.seg, 'level2_loop');
  st = flameStep(SEG, st, 5, 500); // a new round: back at once
  assert.equal(st.seg, 'surge_4_to_5_flare');
  st = flameStep(SEG, st, 5, 500 + 15 * 5);
  assert.equal(st.seg, 'full_loop');
  st = flameStep(SEG, st, 5, 10); // the clock went back (a reset, a loaded state): starts over, no burst
  assert.deepEqual([st.seg, st.cell], ['full_loop', 0]);
});
