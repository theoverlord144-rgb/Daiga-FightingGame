// The block effect and the see-through effects (owner, Nov 25): drawing only. These check the numbers the owner gave,
// that every effect has an opacity, and the player's setting.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadChar } from './helpers.js';
import { SETTING_OPTIONS, loadSettings, saveSettings, settingText } from '../src/ui/settings.js';
import { FXO } from '../src/render/fx-opacity.js';

const FX = JSON.parse(fs.readFileSync('data/system/effects.json', 'utf8'));
const unit = (v, what) => assert.ok(typeof v === 'number' && v >= 0 && v <= 1, `${what}: ${v}`);

test('see-through effects: the opacity of each kind of effect is as the owner gave it', () => {
  const O = FX.opacity;
  assert.equal(O.on, true);
  assert.equal(O.classes.hitSpark, 1, 'hit sparks at full strength (Jay, Dec 4; was 0.85)');
  assert.equal(O.classes.block, 0.75);
  assert.equal(O.classes.burst, 0.8);
  assert.equal(O.classes.trail, 0.6);
  assert.equal(O.classes.dust, 0.7);
  assert.equal(O.classes.zone, 0.55);
  assert.equal(O.classes.aura, 0.55);
  assert.equal(O.flashFirst, 1, 'the first drawing of a hit spark is the flash, at full strength');
  assert.equal(O.coverShare, 0.5, 'an effect over more than half of a fighter');
  assert.equal(O.coverDrop, 0.15, 'drops a further 0.15');
});

test('see-through effects: every universal effect sheet has its own opacity', () => {
  for (const [group, sheets] of [['sparks', FX.sparks], ['slots', FX.slots.sheets], ['motion', FX.motion.sheets]]) {
    for (const [name, s] of Object.entries(sheets)) unit(s.opacity, `${group} ${name}`);
  }
  for (const s of Object.values(FX.sparks)) assert.equal(s.opacity, 1, 'every hit spark at 100% (Jay, Dec 4; was 0.85)');
  for (const name of ['dashDustF', 'dashDustB', 'landF', 'landN', 'landB']) assert.equal(FX.motion.sheets[name].opacity, 0.7, name);
  const trail = FX.motion.sheets.airDashTrail;
  assert.ok(Math.abs(trail.alpha * trail.opacity - 0.6) < 0.01, 'the air dash trail comes to 0.6 with the alpha it already had');
});

test('see-through effects: every effect and projectile of each character has an opacity, and no name is stale', () => {
  for (const id of ['avner', 'malik']) {
    const c = loadChar(`data/characters/${id}/${id}.toska.json`);
    const list = c.art.opacity;
    assert.ok(list, id);
    for (const name of [...Object.keys(c.effects), ...Object.keys(c.projectiles)]) unit(list[name], `${id} ${name}`);
    for (const name of Object.keys(list)) assert.ok(name.startsWith('mark:') ? c.mechanic.vars[name.slice(5)] : c.effects[name] || c.projectiles[name], `${id}: ${name} exists`);
    for (const [name, p] of Object.entries(c.projectiles)) if (p.zone) assert.equal(list[name], 0.55, `${id} ${name} is a zone`);
  }
  const a = loadChar('data/characters/_archive/avner_lantern/avner.toska.json').art.opacity; // the halo and moon column belong to the archived lantern kit
  for (const halo of ['haloBurstL', 'haloBurstM', 'haloBurstH', 'fullMoon', 'moonColumn']) assert.equal(a[halo], 0.8, halo);
});

// (Jay, Dec 4, replacing the Nov 27 two-layer shield and glow: "dont layer the block effect just use the one i added".
// One sheet, Game_Block_Effect.png, for every character and every strength. The holds are mine.)
test('block effect: one layer (his sheet alone, drawn as light), drawing 3 held for the blockstun', () => {
  const B = FX.blockFx;
  assert.equal(B.on, true);
  assert.equal(B.holdInHitstop, false, 'it plays through hitstop (owner, Nov 25)');
  assert.deepEqual(Object.keys(B.sets), ['block'], 'one set');
  const S = B.sets.block;
  assert.deepEqual(Object.keys(S).sort(), ['in', 'loop', 'out', 'sprite'], 'one sprite: no body, no separate light layer');
  assert.equal(S.sprite.image, 'block-glow.png');
  assert.ok(S.sprite.additive, 'drawn as light (it is light on black)');
  assert.equal(S.sprite.count, 6);
  assert.ok(S.sprite.bodyH > 0, 'its size reference');
  assert.equal(S.in.length, 2, 'drawings 1 and 2 play in');
  assert.equal(S.loop.length, 1, 'drawing 3 is the one held');
  assert.equal(S.in.length + S.loop.length + S.out.length, S.sprite.count, 'every drawing is used once');
  for (const k of ['light', 'medium', 'heavy']) assert.equal(B.strengths[k].set, 'block', `${k} blocks use the one sheet`);
  assert.ok(B.strengths.light.size < B.strengths.medium.size && B.strengths.medium.size < B.strengths.heavy.size, 'stronger blocks draw it bigger');
  assert.deepEqual(B.strengthOf.buttons, { L: 'light', M: 'medium' }, 'only L and M normals are light blocks; heavies, specials and supers are heavy');
  for (const st of ['stand', 'crouch', 'air']) assert.equal(B.guard[st].length, 2, `a guard point for ${st}`);
  assert.ok(B.guard.crouch[1] < B.guard.stand[1], 'lower when crouching');
  const R = B.repel;
  assert.equal(R.set, 'block');
  assert.equal(R.size, 1.3);
  assert.equal(R.outSpeed, 2, 'a Repel breaks apart twice as fast');
  assert.equal(R.drift, 6);
  assert.ok(fs.existsSync(`data/effects/${S.sprite.image}`), S.sprite.image);
  assert.deepEqual(fs.readdirSync('data/effects').filter((f) => f.startsWith('block-')).sort(), ['block-glow.png'], 'no old shield or glow strips');
});

// (Jay, Dec 4: redrawn hit effects. Light and medium share one sheet, cut at two sizes; heavy has its own.)
test('hit sparks: light and medium from the shared sheet, heavy from its own, every drawing timed', () => {
  const S = FX.sparks;
  assert.equal(S.light.sprite.count, 6);
  assert.equal(S.medium.sprite.count, 6);
  assert.equal(S.heavy.sprite.count, 8);
  assert.ok(S.light.sprite.frameW < S.medium.sprite.frameW && S.medium.sprite.frameW < S.heavy.sprite.frameW, 'light < medium < heavy');
  for (const k of ['light', 'medium', 'heavy']) {
    assert.equal(S[k].holds.length, S[k].sprite.count, `${k}: a hold per drawing`);
    assert.ok(fs.existsSync(`data/effects/${S[k].sprite.image}`), S[k].sprite.image);
  }
});

test('effects opacity setting: 100% by default, and the chosen value reaches the drawing', () => {
  assert.equal(loadSettings().effectsOpacity, 1);
  assert.equal(FXO.global, 1);
  assert.ok(SETTING_OPTIONS.effectsOpacity.includes(1) && SETTING_OPTIONS.effectsOpacity.every((v) => v > 0 && v <= 1));
  assert.equal(settingText('effectsOpacity', 0.7), '70%');
  saveSettings({ ...loadSettings(), effectsOpacity: 0.5 });
  assert.equal(FXO.global, 0.5);
  saveSettings(loadSettings());
  assert.equal(FXO.global, 1);
});

// (Jay, Dec 1: "when you super jump a faint echo follows you until you land, like at 20% opacity". Drawing only:
// fight-renderer.js echoTrack / echoDraw, film with `node scripts/shots.mjs <folder> sj-echo`.)
test('super jump echo: on, 20% opacity, 6 frames behind', () => {
  assert.deepEqual([FX.superJumpEcho.on, FX.superJumpEcho.alpha, FX.superJumpEcho.lag], [true, 0.2, 6]);
});
