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
  for (const id of ['avner']) { // Largos joins this check when he is built out (Jay, Dec 7: still under construction)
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
// Dec 24: that one sheet is now his Daiga_BlockFX disc, which plays once at the contact point with the brief's timing.)
test('block effect: one layer (his disc alone, drawn as light), played once with the brief\'s timing at the contact point', () => {
  const B = FX.blockFx;
  assert.equal(B.on, true);
  assert.equal(B.holdInHitstop, false, 'it plays through hitstop (owner, Nov 25)');
  assert.deepEqual(Object.keys(B.sets), ['block'], 'one set');
  const S = B.sets.block;
  assert.deepEqual(Object.keys(S).sort(), ['in', 'loop', 'out', 'sprite'], 'one sprite: no body, no separate light layer');
  assert.equal(S.sprite.image, 'block-disc.png');
  assert.ok(S.sprite.additive, 'drawn as light (it is light on black)');
  const brief = JSON.parse(fs.readFileSync('data/UniversalEffects/Daiga_BlockFX/block_fx.json', 'utf8')).effects.block;
  assert.equal(S.sprite.count, 18);
  assert.deepEqual([...S.in, ...S.loop, ...S.out], brief.cells.map((c) => c.hold_ticks), 'the brief\'s holds, 22 frames');
  assert.equal(B.at, 'contact');
  assert.ok(S.sprite.bodyH > 0, 'its size reference');
  assert.equal(S.loop.length, 0, 'no drawing is held: it plays straight through');
  assert.equal(S.in.length + S.loop.length + S.out.length, S.sprite.count, 'every drawing is used once');
  for (const k of ['light', 'medium', 'heavy']) assert.equal(B.strengths[k].set, 'block', `${k} blocks use the one sheet`);
  assert.ok(B.strengths.light.size < B.strengths.medium.size && B.strengths.medium.size < B.strengths.heavy.size, 'stronger blocks draw it bigger');
  assert.deepEqual(B.strengthOf.buttons, { L: 'light', M: 'medium' }, 'only L and M normals are light blocks; heavies, specials and supers are heavy');
  for (const st of ['stand', 'crouch', 'air']) assert.equal(B.guard[st].length, 2, `a guard point for ${st}`);
  assert.ok(B.guard.crouch[1] < B.guard.stand[1], 'lower when crouching');
  assert.equal(B.repel, undefined, 'the Repel version went with Repel (Dec 4)');
  assert.ok(fs.existsSync(`data/effects/${S.sprite.image}`), S.sprite.image);
  assert.deepEqual(fs.readdirSync('data/effects').filter((f) => f.startsWith('block-')).sort(), ['block-disc.png'], 'no old shield or glow strips');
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

// Jay, Dec 24 (Daiga_HitFX): the light and medium bursts, whole cells on black at the brief's timing, turned a little per hit.
test('hit sparks: the light and medium bursts keep the brief\'s cells and timing', () => {
  const brief = JSON.parse(fs.readFileSync('data/UniversalEffects/Daiga_HitFX/hit_fx.json', 'utf8')).effects;
  for (const [k, key, total] of [['lightTest', 'hit_light', 15], ['mediumTest', 'hit_medium', 18]]) {
    const s = FX.sparks[k];
    assert.deepEqual(s.holds, brief[key].cells.map((c) => c.hold_ticks));
    assert.equal(s.holds.reduce((a, b) => a + b, 0), total);
    assert.equal(s.sprite.count, s.holds.length);
    assert.ok(s.spin, 'its own turn per hit');
    assert.ok(fs.existsSync(`data/effects/${s.sprite.image}`), s.sprite.image);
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
