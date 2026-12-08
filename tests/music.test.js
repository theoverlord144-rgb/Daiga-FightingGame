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

test('a fight plays the picked song, else the last one picked, else the first battle song', () => {
  const two = { songs: [{ id: 'a' }, { id: 'b' }, { id: 'c' }], screens: { title: 'a' }, battle: ['b', 'c'] };
  assert.equal(songFor(two, 'versus', { song: 'c' }), 'c');
  assert.equal(songFor(two, 'training', {}, 'c'), 'c');
  assert.equal(songFor(two, 'versus', {}), 'b');
  assert.equal(songFor(two, 'versus', { song: 'gone' }, 'alsoGone'), 'b');
  assert.deepEqual(battleSongs(two).map((s) => s.id), ['b', 'c']);
});
