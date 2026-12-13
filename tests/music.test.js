// Which song plays where (src/ui/music-plan.js, data/system/music.json). The player itself needs a browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadJSON } from './helpers.js';
import { songFor, battleSongs } from '../src/ui/music-plan.js';

const cfg = loadJSON('data/system/music.json');

test('every song in the list has its file, and every screen and battle entry names a real song', () => {
  const ids = cfg.songs.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const s of cfg.songs) assert.ok(fs.existsSync(new URL(`../data/sound/${s.file}`, import.meta.url)), s.file);
  for (const [screen, id] of Object.entries(cfg.screens)) assert.ok(ids.includes(id), `${screen}: ${id}`);
  for (const id of cfg.battle) assert.ok(ids.includes(id), id);
  assert.ok(battleSongs(cfg).length >= 1);
});

test('title, character select and stage select play their song; the box editor is silent', () => {
  for (const screen of ['title', 'select', 'stage']) assert.equal(songFor(cfg, screen), cfg.screens[screen]);
  assert.equal(songFor(cfg, 'editor'), null);
});

test('mission mode plays its own song (Jay, Dec 11), whatever was picked for the last fight; it is not offered for fights', () => {
  assert.equal(songFor(cfg, 'mission', {}, 'midnight-riffs'), 'mission-mode');
  assert.ok(cfg.songs.some((s) => s.id === 'mission-mode' && s.file === 'MissionMode_Song.mp3'));
  assert.ok(!cfg.battle.includes('mission-mode'));
});

test('a fight plays the picked song, else the last one picked, else the first battle song', () => {
  const two = { songs: [{ id: 'a' }, { id: 'b' }, { id: 'c' }], screens: { title: 'a' }, battle: ['b', 'c'] };
  assert.equal(songFor(two, 'versus', { song: 'c' }), 'c');
  assert.equal(songFor(two, 'training', {}, 'c'), 'c');
  assert.equal(songFor(two, 'versus', {}), 'b');
  assert.equal(songFor(two, 'versus', { song: 'gone' }, 'alsoGone'), 'b');
  assert.deepEqual(battleSongs(two).map((s) => s.id), ['b', 'c']);
});

test('every menu sound in the list has its file', () => {
  for (const [name, file] of Object.entries(cfg.sounds)) assert.ok(fs.existsSync(new URL(`../data/sound/${file}`, import.meta.url)), `${name}: ${file}`);
  for (const name of ['scroll', 'confirm', 'back', 'titleConfirm']) assert.ok(cfg.sounds[name], name);
});

test('menu sounds: a move ticks only in a direction that moves something, back beats confirm, the title prompt has its own', async () => {
  const { menuSound } = await import('../src/ui/music-plan.js');
  const none = {};
  assert.equal(menuSound(false, [{ confirm: true }, none]), null); // not in a menu (a fight)
  assert.equal(menuSound('ud', [none, none]), null);
  assert.equal(menuSound('ud', [{ down: true }, none]), 'scroll');
  assert.equal(menuSound('ud', [{ left: true }, none]), null);
  assert.equal(menuSound('udlr', [none, { right: true }]), 'scroll');
  assert.equal(menuSound(true, [{ left: true }, none]), 'scroll');
  assert.equal(menuSound('ud', [{ confirm: true, down: true }, none]), 'confirm');
  assert.equal(menuSound('ud', [{ back: true, start: true, escape: true }, none]), 'back'); // Esc
  assert.equal(menuSound('ud', [{ confirm: true, start: true }, none]), 'confirm'); // Enter
  assert.equal(menuSound('title', [{ confirm: true }, none]), 'titleConfirm');
  assert.equal(menuSound('title', [{ back: true }, none]), null);
  assert.equal(menuSound('title', [{ down: true }, none]), null);
});

test('volume settings: music and sound, 0 to 100% in tenths, saved like the others', async () => {
  const { SETTING_OPTIONS, defaultSettings, settingText } = await import('../src/ui/settings.js');
  for (const k of ['musicVolume', 'soundVolume']) {
    assert.equal(SETTING_OPTIONS[k].length, 11);
    assert.ok(SETTING_OPTIONS[k].includes(defaultSettings()[k]), k);
  }
  assert.equal(settingText('musicVolume', 0), 'Off');
  assert.equal(settingText('soundVolume', 0.8), '80%');
});
