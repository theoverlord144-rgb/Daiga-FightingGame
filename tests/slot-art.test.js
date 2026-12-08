// The art of the universal systems: every sheet the data names is really there, drawings fill their moves, and the
// effect rules only name effects that exist. (Drawing data: the game never reads it, so nothing here is a rule.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { loadChar, loadJSON } from './helpers.js';

const FILES = { avner: 'data/characters/avner/avner.toska.json', largos: 'data/characters/largos/largos.toska.json' };
const here = (p) => new URL(`../${p}`, import.meta.url);

/** Every "image" a parsed JSON value names, anywhere inside it. */
function images(value, out = []) {
  if (Array.isArray(value)) for (const v of value) images(v, out);
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) (k === 'image' && typeof v === 'string' ? out.push(v) : images(v, out));
  return out;
}

test('every sheet a character file names exists in its folder', () => {
  for (const [id, file] of Object.entries(FILES)) {
    const named = [...new Set(images(loadJSON(file)))];
    assert.ok(named.length > 20, `${id} names its sheets`);
    for (const image of named) assert.ok(existsSync(here(file.replace(/[^/]+$/, '') + image)), `${id}: ${image} is missing`);
  }
});

test('every universal effect sheet exists, and every effect rule names a sheet that is there', () => {
  const fx = loadJSON('data/system/effects.json');
  for (const image of new Set(images(fx))) assert.ok(existsSync(here(`data/effects/${image}`)), `data/effects/${image} is missing`);
  const S = fx.slots;
  const rules = [...Object.values(S.cues).flat(), ...Object.values(S.while)];
  assert.ok(rules.length >= 10);
  for (const r of rules) assert.ok(S.sheets[r.play], `slot rule plays "${r.play}", which is not a sheet`);
  assert.ok(S.sheets[S.flash.lines], 'the super flash lines');
  for (const r of [...Object.values(fx.motion.enter), ...Object.values(fx.motion.leave)]) {
    for (const name of [r.play, r.trail, ...(r.byDrift || [])].filter(Boolean)) assert.ok(fx.motion.sheets[name], `movement rule plays "${name}"`);
  }
  // The effects the owner drew are in (not placeholders); only this one still waits for art (the Witness flash is
  // the universal Witness hit effect now; the Riteful flash was the EX flash, and the Perfect Link flash went with
  // Perfect Link, Dec 4).
  const waiting = Object.entries(S.sheets).filter(([, s]) => s.sprite.image.includes('placeholder')).map(([k]) => k).sort();
  assert.deepEqual(waiting, ['riteful_flash']);
});

