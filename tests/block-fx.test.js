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
test('block effect: a set each for light, medium and heavy blocks, the brief\'s cells and timing, at the contact point, in front', () => {
  const B = FX.blockFx;
  assert.equal(B.on, true);
  assert.equal(B.holdInHitstop, false, 'it starts on the first frame of the block freeze and plays through it');
  assert.deepEqual(Object.keys(B.sets), ['light', 'medium', 'heavy']);
  for (const k of ['light', 'medium', 'heavy']) {
    const S = B.sets[k], brief = JSON.parse(fs.readFileSync(`data/UniversalEffects/Block_FX/block_${k}/block_${k}.json`, 'utf8'));
    assert.deepEqual(Object.keys(S).sort(), ['in', 'loop', 'out', 'sprite'], 'one sprite');
    assert.equal(S.sprite.image, `block-${k}.png`);
    assert.ok(fs.existsSync(`data/effects/${S.sprite.image}`), S.sprite.image);
    assert.ok(S.sprite.additive, 'drawn as light');
    assert.equal(S.sprite.count, brief.cells.length);
    assert.ok(S.sprite.columns * S.sprite.rows >= S.sprite.count, 'the sheet holds every drawing');
    assert.deepEqual([...S.in, ...S.loop, ...S.out], brief.cells.map((c) => c.hold_ticks), 'the brief\'s holds');
    assert.equal([...S.in, ...S.out].reduce((a, b) => a + b, 0), brief.total_ticks);
    assert.equal(S.loop.length, 0, 'no drawing is held: it plays straight through');
    // Stored at twice game size (scale 0.5): a 700 px character is 190 game px.
    assert.equal(S.sprite.frameW, Math.round((brief.cell_size[0] * 380) / 700));
    assert.equal(S.sprite.originX, Math.round((brief.anchor_in_cell[0] * 380) / 700), 'centred on the shield disc');
    assert.equal(S.sprite.originY, Math.round((brief.anchor_in_cell[1] * 380) / 700));
    assert.deepEqual([B.strengths[k].set, B.strengths[k].size], [k, 1], `${k} blocks play their own set at the brief's size`);
  }
  assert.equal((B.charHeight * B.height) / B.sets.light.sprite.bodyH, 0.5, 'size 1 draws the sheets at half = game size');
  // Jay, Jan 1 (feel study): the sets keep the brief's holds but play at twice the speed, so a block disc is gone in 15 to 18 frames.
  assert.equal(B.speed, 2);
  for (const k of ['light', 'medium', 'heavy']) { const n = [...B.sets[k].in, ...B.sets[k].out].reduce((x, y) => x + y, 0) / B.speed; assert.ok(n >= 14 && n <= 18, k + ' lasts ' + n + ' frames'); }
  assert.equal(B.at, 'contact');
  assert.equal(B.faces, -1, 'drawn struck from the left: turned to face the attacker');
  assert.equal(B.front, true, 'in front of both fighters');
  assert.ok(B.strengths.heavy.punch && !B.strengths.light.punch && !B.strengths.medium.punch, 'only a heavy block pushes the camera in');
  assert.equal(JSON.parse(fs.readFileSync('data/system/camera.json', 'utf8')).punch.block, 0.06);
  assert.deepEqual(B.strengthOf.buttons, { L: 'light', M: 'medium' }, 'only L and M normals are light / medium blocks; heavies, specials and supers are heavy');
  for (const st of ['stand', 'crouch', 'air']) assert.equal(B.guard[st].length, 2, `a guard point for ${st}`);
  assert.ok(B.guard.crouch[1] < B.guard.stand[1], 'lower when crouching');
  assert.equal(B.repel, undefined, 'the Repel version went with Repel (Dec 4)');
  assert.deepEqual(fs.readdirSync('data/effects').filter((f) => f.startsWith('block-')).sort(), ['block-heavy.png', 'block-light.png', 'block-medium.png'], 'no old disc, shield or glow strips');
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
