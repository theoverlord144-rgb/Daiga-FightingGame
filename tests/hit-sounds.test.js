// Hit sounds (Jay, Dec 13): src/ui/hit-sound-plan.js picks one per hit cue, sized like the hit sparks; a slash move plays
// the Slash version; counters one size up; blocks silent. Files named in data/system/music.json `hits`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createGame, step } from '../src/core/game.js';
import { px } from '../src/core/fixed.js';
import { hitSounds } from '../src/ui/hit-sound-plan.js';
import { loadWorld, script } from './helpers.js';

const W = loadWorld('data/characters/avner/avner.toska.json', 'tests/fixtures/dummy/dummy.toska.json');
const TIERS = JSON.parse(fs.readFileSync('data/system/effects.json', 'utf8')).hit;
const MUSIC = JSON.parse(fs.readFileSync('data/system/music.json', 'utf8'));
const cue = (type, move, extra = {}) => ({ type, p: 0, move, ...extra });

test('every hit sound named in music.json exists with a trim in dB, one for each size, its slash and the counter', () => {
  const names = [...TIERS.flatMap((t) => [t.name, t.name + 'Slash']), 'counter'];
  for (const n of names) {
    const list = [].concat(MUSIC.hits[n] ?? []);
    assert.ok(list.length, n);
    for (const { file, trim } of list) {
      assert.ok(file && fs.existsSync(`data/sound/${file}`), `${n}: ${file}`);
      assert.ok(Number.isFinite(trim) && trim >= -24 && trim <= 6, `${n} trim ${trim}`); // a trim evens a file out; past these it needs a re-export
    }
  }
  assert.equal(MUSIC.hits.light.length, 3); // Jay, Dec 13: three of each, one at random
  assert.equal(MUSIC.hits.medium.length, 3);
});

test('sized by base damage, slash moves play the slash version', () => {
  assert.deepEqual(hitSounds([cue('hit', '2L')], W, TIERS), ['light']); // 350
  assert.deepEqual(hitSounds([cue('hit', '2M')], W, TIERS), ['medium']); // 550
  assert.deepEqual(hitSounds([cue('hit', '2H')], W, TIERS), ['heavy']); // 800
  assert.deepEqual(hitSounds([cue('hit', '5L')], W, TIERS), ['lightSlash']); // 400, slash
  assert.deepEqual(hitSounds([cue('hit', '5S')], W, TIERS), ['mediumSlash']); // 700, slash
  assert.deepEqual(hitSounds([cue('hit', '5H')], W, TIERS), ['heavySlash']); // 800, slash
  assert.deepEqual(hitSounds([cue('hit', '2L', { fx: 'slash' })], W, TIERS), ['lightSlash']); // a hit's own hitFx
});

test('counters one size up, capped at heavy, plus the counter sting; blocks and other cues silent', () => {
  assert.deepEqual(hitSounds([cue('counter', '2L')], W, TIERS), ['medium', 'counter']);
  assert.deepEqual(hitSounds([cue('witness', '5L')], W, TIERS), ['mediumSlash', 'counter']);
  assert.deepEqual(hitSounds([cue('counter', '2H')], W, TIERS), ['heavy', 'counter']);
  assert.deepEqual(hitSounds([cue('block', '2H'), cue('clash', '2H'), cue('fx', '2H')], W, TIERS), []);
});

test('a real 2L hit in a game calls for one light sound, on the hit frame only', () => {
  const g = createGame(W);
  g.players[0].x = -px(30); g.players[1].x = px(30);
  const heard = [];
  script('2+L 2*30').forEach((r) => { step(g, [r, 0], W); heard.push(...hitSounds(g.cues, W, TIERS)); });
  assert.deepEqual(heard, ['light']);
});
