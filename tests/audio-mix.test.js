// The audio mix (Jay's brief, Dec 13): the pure rules in src/ui/mix-plan.js, the fight's sounds in src/ui/sound-plan.js,
// the voice rules in src/ui/voice-plan.js, and data/system/mix.json itself. The Web Audio player (src/ui/music.js)
// needs a browser; everything it decides is decided here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createGame, step } from '../src/core/game.js';
import { px } from '../src/core/fixed.js';
import { sliderDb, dbToGain, duckDepth, duckDone, makeDuck, createPool, createTakes, vary, panFor, priorityOf } from '../src/ui/mix-plan.js';
import { createFightListener } from '../src/ui/sound-plan.js';
import { createVoiceWatch } from '../src/ui/voice-plan.js';
import { loadWorld, script } from './helpers.js';

const MIX = JSON.parse(fs.readFileSync('data/system/mix.json', 'utf8'));
const MUSIC = JSON.parse(fs.readFileSync('data/system/music.json', 'utf8'));
const TIERS = JSON.parse(fs.readFileSync('data/system/effects.json', 'utf8')).hit;
const AVNER = 'data/characters/avner/avner.toska.json', DUMMY = 'tests/fixtures/dummy/dummy.toska.json';
const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e;

// ---- The data ----

test('mix.json: the brief\'s nine groups at its levels, under three sliders; every table and priority names a real group', () => {
  const want = { sfx_hit: 0, sfx_move: -9, sfx_fx: -4, sfx_ui: -6, vo_fight: -3.5, vo_moment: -1, vo_announcer: 0, music_fight: -11, music_menu: -5 };
  assert.deepEqual(Object.fromEntries(Object.entries(MIX.groups).map(([k, g]) => [k, g.db])), want);
  for (const g of Object.values(MIX.groups)) assert.ok(['effects', 'voice', 'music'].includes(g.slider));
  for (const k of ['sfx_hit', 'sfx_move', 'vo_fight']) assert.equal(MIX.groups[k].send, 0, `${k}: room send at zero`);
  for (const t of Object.values(MIX.tables)) assert.ok(MIX.groups[t.group], t.group);
  assert.deepEqual(MIX.priority, ['vo_announcer', 'vo_moment', 'sfx_hit', 'vo_fight', 'sfx_fx', 'sfx_move', 'sfx_ui']);
  for (const table of Object.keys(MIX.tables)) assert.ok(MUSIC[table] !== undefined, `music.json has a ${table} table`);
  for (const g of MIX.musicGroup.fightScreens) assert.equal(typeof g, 'string');
});

test('every song has loop points in samples or null (= the whole file) and a sane trim; voice trims name real files; character select plays its own track', () => {
  for (const s of MUSIC.songs) {
    assert.ok(fs.existsSync(`data/sound/${s.file}`), s.file);
    for (const k of ['loopStart', 'loopEnd']) assert.ok(s[k] === null || Number.isInteger(s[k]), `${s.id} ${k}`);
    assert.ok(s.trim === undefined || (Number.isFinite(s.trim) && Math.abs(s.trim) <= 12), `${s.id} trim`);
  }
  const V = JSON.parse(fs.readFileSync(AVNER, 'utf8')).art.voice;
  for (const [file, db] of Object.entries(V.trims ?? {})) {
    assert.ok(fs.existsSync(`data/characters/avner/${file}`), file);
    assert.ok(Number.isFinite(db) && Math.abs(db) <= 12, `${file} trim`);
  }
  assert.equal(MUSIC.screens.select, 'character-select');
});

// ---- Sliders and ducks ----

test('sliders run on a loudness curve: 100 = 0 dB, 50 ≈ -10 dB, 25 ≈ -20 dB, 0 = silent', () => {
  assert.equal(sliderDb(100), 0);
  assert.ok(near(sliderDb(50), -10));
  assert.ok(near(sliderDb(25), -20));
  assert.equal(sliderDb(0), -Infinity);
  assert.equal(dbToGain(-Infinity), 0);
  assert.ok(near(dbToGain(-20), 0.1));
});

test('ducks: fade down, hold, recover; two at once never add up, the deeper wins', () => {
  const sup = makeDuck('super', MIX.ducks.super, 0); // 5 dB, 0.05 down, 0.6 held, 0.5 back
  assert.ok(near(duckDepth([sup], 0.025).music, 2.5));
  assert.equal(duckDepth([sup], 0.3).music, 5);
  assert.ok(near(duckDepth([sup], 0.65 + 0.25).music, 2.5));
  assert.ok(duckDone(sup, 1.2));
  const ko = makeDuck('finalBlow', MIX.ducks.finalBlow, 0.1);
  const both = duckDepth([sup, ko], 0.3);
  assert.equal(both.music, 8); // not 13
  assert.equal(both.sfx_move, 6);
  assert.equal(both.vo_fight, 6);
  assert.equal(duckDepth([sup], 0.3).sfx_move, undefined, 'a super never dips the effects');
});

test('held ducks (announcer, moment, pause) stay down until released, then recover', () => {
  const p = makeDuck('pause', MIX.ducks.pause, 0);
  assert.equal(duckDepth([p], 30).music, 10);
  assert.ok(!duckDone(p, 30));
  p.released = 30;
  assert.ok(near(duckDepth([p], 30.15).music, 5));
  assert.ok(duckDone(p, 30.31));
});

// ---- Stacking ----

const hit = (pool, key, frame, now, extra = {}) => pool.request({ key, group: 'sfx_hit', kind: 'hit', frame, now, dur: 0.5, ...extra });

test('a 20-hit combo of light hits: never more than three copies at once, the oldest cut', () => {
  const pool = createPool(MIX);
  let most = 0, cuts = 0;
  for (let i = 0; i < 20; i++) {
    const r = hit(pool, 'hits.light', i * 6, i * 0.1);
    assert.ok(r.play, `hit ${i} plays`);
    cuts += r.cut.length;
    most = Math.max(most, pool.live.filter((s) => s.key === 'hits.light').length);
  }
  assert.equal(most, 3);
  assert.ok(cuts > 0);
});

test('the same sound on the same frame plays once, 2 dB louder; within 2 frames of itself it does not restart', () => {
  const pool = createPool(MIX);
  assert.ok(hit(pool, 'hits.heavy', 100, 0).play);
  assert.deepEqual(hit(pool, 'hits.heavy', 100, 0), { merge: 1, boost: 2 });
  assert.equal(hit(pool, 'hits.heavy', 100, 0).play, false); // a third on the same frame: still one sound
  assert.equal(hit(pool, 'hits.heavy', 101, 0.016).play, false);
  assert.equal(hit(pool, 'hits.heavy', 102, 0.033).play, false);
  assert.ok(hit(pool, 'hits.heavy', 103, 0.05).play);
  assert.ok(hit(pool, 'hits.light', 101, 0.016).play, 'another sound is not held back');
});

test('blocks: two at once; whiffs: two of each; all hits: eight, the quietest cut', () => {
  const pool = createPool(MIX);
  pool.request({ key: 'blocks.strike', group: 'sfx_hit', kind: 'block', frame: 1, now: 0, dur: 1 });
  pool.request({ key: 'blocks.blade', group: 'sfx_hit', kind: 'block', frame: 5, now: 0.1, dur: 1 });
  const b3 = pool.request({ key: 'blocks.strike', group: 'sfx_hit', kind: 'block', frame: 9, now: 0.2, dur: 1 });
  assert.deepEqual(b3.cut, [1]);
  const w = createPool(MIX);
  for (let i = 0; i < 3; i++) w.request({ key: 'whiffs.light', group: 'sfx_move', kind: 'whiff', frame: i * 5, now: i * 0.1, dur: 1 });
  assert.equal(w.live.length, 2);
  const g = createPool(MIX);
  for (let i = 0; i < 8; i++) hit(g, `hits.k${i}`, 1, 0, { db: -i });
  const r = hit(g, 'hits.new', 1, 0, { db: -3 });
  assert.ok(r.play);
  assert.equal(r.cut.length, 1);
  assert.equal(g.live.length, 8);
  assert.ok(!g.live.some((s) => s.key === 'hits.k7'), 'the quietest went');
  assert.equal(hit(g, 'hits.quiet', 1, 0, { db: -30 }).play, false, 'quieter than all eight: not started');
});

test('24 sounds at most: the lowest priority goes first, a new sound lower than everything is not started', () => {
  const pool = createPool(MIX);
  for (let i = 0; i < 24; i++) pool.request({ key: `moves.m${i}`, group: i < 4 ? 'sfx_move' : 'vo_fight', now: 0, dur: 5 });
  assert.equal(pool.request({ key: 'sounds.scroll', group: 'sfx_ui', now: 0, dur: 1 }).play, false);
  const r = pool.request({ key: 'announcer.ko', group: 'vo_announcer', now: 0, dur: 1 });
  assert.ok(r.play);
  assert.equal(r.cut.length, 1);
  assert.ok(!pool.live.some((s) => s.key === 'moves.m0'), 'the oldest of the lowest group (sfx_move) was cut');
  assert.ok(priorityOf(MIX, 'vo_announcer') < priorityOf(MIX, 'sfx_ui'));
});

// ---- Variation and panning ----

test('variation: hits and movement within ±4% pitch and ±1 dB; voices, UI and fx untouched; 50 hits never all alike', () => {
  const seen = new Set();
  for (let i = 0; i < 50; i++) {
    const v = vary(MIX, 'sfx_hit', { kind: 'hit' });
    assert.ok(v.rate >= 0.96 && v.rate <= 1.04 && Math.abs(v.db) <= 1);
    seen.add(v.rate.toFixed(4));
  }
  assert.ok(seen.size > 40);
  for (const g of ['vo_fight', 'vo_moment', 'vo_announcer', 'sfx_ui', 'sfx_fx']) assert.deepEqual(vary(MIX, g), { rate: 1, db: 0 });
});

test('combo rise: +0.5% a hit, capped at +6%, only with the setting on', () => {
  const flat = () => 0.5; // no random part
  assert.ok(near(vary(MIX, 'sfx_hit', { kind: 'hit', hits: 5, random: flat }).rate, 1.02));
  assert.ok(near(vary(MIX, 'sfx_hit', { kind: 'hit', hits: 40, random: flat }).rate, 1.06));
  assert.equal(vary(MIX, 'sfx_hit', { kind: 'hit', hits: 40, random: flat, rise: false }).rate, 1);
  assert.equal(vary(MIX, 'sfx_move', { kind: 'whiff', hits: 40, random: flat }).rate, 1, 'only hits rise');
});

test('takes: picked at random, never the same one twice in a row', () => {
  const takes = createTakes();
  let before = -1;
  const count = [0, 0, 0];
  for (let i = 0; i < 300; i++) { const t = takes.pick('hits.light', 3); assert.notEqual(t, before); before = t; count[t]++; }
  assert.ok(count.every((n) => n > 50), count.join());
  assert.equal(takes.pick('hits.heavy', 1), 0);
});

test('panning: left edge 35% left, right edge 35% right, centre in the middle, never past', () => {
  assert.ok(near(panFor(0, 960, 0.35), -0.35));
  assert.ok(near(panFor(960, 960, 0.35), 0.35));
  assert.equal(panFor(480, 960, 0.35), 0);
  assert.equal(panFor(5000, 960, 0.35), 0.35);
  assert.equal(panFor(undefined, 960, 0.35), 0);
});

// ---- A fight's sounds ----

/** Every sound the listener asks for while the keys play: [frame, key]. */
function heard(world, keys, { gap = 60, p2 = 0, game = createGame(world) } = {}) {
  game.players[0].x = -px(gap / 2); game.players[1].x = px(gap / 2);
  const L = createFightListener(MIX, TIERS), out = [], ducks = [];
  script(keys).forEach((r, i) => {
    step(game, [r, p2], world);
    const h = L.update(game, world);
    for (const s of h.sounds) out.push([i, s.key, s]);
    ducks.push(...h.ducks);
  });
  return { out, ducks };
}

test('one attack: its whiff on the first active frame, then the strength hit in its material on contact', () => {
  const W = loadWorld(AVNER, DUMMY);
  const { out } = heard(W, '5*3 2+L 5*30');
  const keys = out.map((s) => s[1]);
  assert.deepEqual(keys, ['whiffs.light', 'hits.light']);
  assert.ok(out[0][0] <= out[1][0], 'the whiff comes first (or on the hit frame)');
  const far = heard(loadWorld(AVNER, DUMMY), '5*3 2+L 5*30', { gap: 600 }).out.map((s) => s[1]);
  assert.deepEqual(far, ['whiffs.light'], 'a miss still whiffs, once');
  assert.deepEqual(heard(loadWorld(AVNER, DUMMY), '5*3 5+L 5*30').out.map((s) => s[1]), ['whiffs.light', 'hits.lightSlash'], 'a blade move');
});

test('on block: the block sound of the move\'s material, no hit and no layer; the move\'s own sound data wins', () => {
  const W = loadWorld(AVNER, DUMMY);
  W.chars[0].states['2L'].move.sound = { whiff: 'swish', material: 'blade', strength: 'heavy', layer: 'shimmer' };
  const onHit = heard(W, '5*3 2+L 5*30').out;
  assert.deepEqual(onHit.map((s) => s[1]), ['whiffs.swish', 'hits.heavySlash', 'fx.shimmer']);
  assert.ok(onHit[0][2].named && onHit[2][2].named, 'a name the move asked for is marked, so a missing file is logged');
  const W2 = loadWorld(AVNER, DUMMY);
  W2.chars[0].states['2L'].move.sound = { material: 'blade', layer: 'shimmer' };
  const blocked = heard(W2, '5*3 2+L 5*30', { p2: 2 | 8 }).out.map((s) => s[1]); // P2 holds down-back
  assert.deepEqual(blocked, ['whiffs.light', 'blocks.blade']);
});

test('a counter hit is one size up with the counter sting on top', () => {
  const W = loadWorld(AVNER, DUMMY);
  const g = createGame(W);
  g.players[1].forceCounter = 1;
  const keys = heard(W, '5*3 2+L 5*30', { game: g }).out.map((s) => s[1]);
  assert.deepEqual(keys, ['whiffs.light', 'hits.medium', 'hits.counter']);
});

test('a dash and a jump ask for their movement sounds; a super flash and a cashout dip the music', () => {
  const W = loadWorld(AVNER, DUMMY);
  const keys = heard(W, '5*3 6 5 6 5*30 8 5*60', { gap: 400 }).out.map((s) => s[1]);
  assert.ok(keys.includes('moves.dash'));
  assert.ok(keys.includes('moves.jump'));
  assert.ok(keys.includes('moves.land'));
  const g = createGame(W), L = createFightListener(MIX, TIERS);
  L.update(g, W);
  g.cues = [{ type: 'superflash', p: 0, x: 0, y: 0 }];
  assert.deepEqual(L.update(g, W).ducks, ['super']);
  g.cues = [{ type: 'cashout', p: 0, x: 0, y: 0 }];
  assert.deepEqual(L.update(g, W).ducks, ['super']);
});

test('the announcer calls the round and the fight; the final blow dips the music and calls KO', () => {
  const W = loadWorld(AVNER, DUMMY, { match: JSON.parse(fs.readFileSync('data/system/match.json', 'utf8')) });
  const g = createGame(W), L = createFightListener(MIX, TIERS);
  assert.deepEqual(L.update(g, W).sounds.map((s) => s.key), ['announcer.round1']);
  let fight = [];
  for (let i = 0; i < 200 && !fight.length; i++) { step(g, [0, 0], W); fight = L.update(g, W).sounds.map((s) => s.key); }
  assert.deepEqual(fight, ['announcer.fight']);
  g.match.phase = 'ko';
  const ko = L.update(g, W);
  assert.deepEqual(ko.sounds.map((s) => s.key), ['announcer.ko', 'hits.finalBlow']);
  assert.deepEqual(ko.ducks, ['finalBlow']);
  assert.equal(L.update(g, W).ducks.length, 0, 'once');
});

// ---- Voices ----

function voiced(world, keys, { random, gap = 60, game = createGame(world) } = {}) {
  game.players[0].x = -px(gap / 2); game.players[1].x = px(gap / 2);
  const v = createVoiceWatch({ random, voice: MIX.voice, tiers: TIERS }), out = [];
  script(keys).forEach((r) => { step(game, [r, 0], world); out.push(...v.update(game, world)); });
  return out;
}

test('chance to speak: a light attack 25%, a heavy every time', () => {
  const W = loadWorld(AVNER, DUMMY);
  W.chars[0].art = { ...W.chars[0].art, voice: { ...W.chars[0].art.voice, light: 'VoiceLines/HeavyHit.mp3' } };
  assert.equal(voiced(W, '5*3 2+L 5*30', { gap: 600, random: () => 0.3 }).length, 0);
  assert.equal(voiced(W, '5*3 2+L 5*30', { gap: 600, random: () => 0.2 }).length, 1);
  const heavy = voiced(W, '5*3 5+H 5*60', { gap: 600, random: () => 0.99 });
  assert.deepEqual(heavy.map((l) => [l.kind, l.group]), [['heavy', 'vo_fight']]);
});

test('hurt and block lines by chance; never the same line twice running from a list', () => {
  const W = loadWorld(AVNER, DUMMY);
  W.chars[1].art = { ...(W.chars[1].art ?? {}), voice: { hurtLight: ['a.mp3', 'b.mp3'], hurtHeavy: 'big.mp3', block: 'guard.mp3' } };
  assert.deepEqual(voiced(W, '5*3 2+L 5*30', { random: () => 0.39 }).map((l) => [l.p, l.kind]), [[1, 'hurtLight']]);
  assert.equal(voiced(W, '5*3 2+L 5*30', { random: () => 0.41 }).length, 0);
  const files = voiced(W, '5*3 2+L 5*20 2+L 5*20 2+L 5*30', { random: () => 0 }).map((l) => l.file);
  assert.ok(files.length >= 2);
  for (let i = 1; i < files.length; i++) assert.notEqual(files[i], files[i - 1]);
});

test('moments: the intro and the match\'s win and lose lines play in vo_moment', () => {
  const W = loadWorld(AVNER, DUMMY, { match: JSON.parse(fs.readFileSync('data/system/match.json', 'utf8')) });
  W.chars[0].art = { ...W.chars[0].art, voice: { ...W.chars[0].art.voice, win: 'VoiceLines/Intro.mp3' } };
  const g = createGame(W), v = createVoiceWatch({ voice: MIX.voice, tiers: TIERS });
  const intro = v.update(g, W);
  assert.deepEqual(intro.map((l) => [l.kind, l.group]), [['intro', 'vo_moment']]);
  g.match.phase = 'end'; g.match.winner = 0;
  assert.deepEqual(v.update(g, W).map((l) => [l.p, l.kind, l.group]), [[0, 'win', 'vo_moment']]);
  assert.equal(v.update(g, W).length, 0);
});
