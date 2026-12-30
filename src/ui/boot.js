// Shared browser setup: the canvas, scaling to the window, the data bundle.
import inputRules from '../../data/system/input.json';
import battle from '../../data/system/battle.json';
import combo from '../../data/system/combo.json';
import defaults from '../../data/system/fighter-defaults.json';
import common from '../../data/system/common-states.json';
import systems from '../../data/system/systems.json';
import burst from '../../data/system/burst.json';
import match from '../../data/system/match.json';
import movementFile from '../../data/system/movement.json';
import camera from '../../data/system/camera.json';
import comboTest from '../../data/system/combo-test.json';
import awakening from '../../data/system/awakening.json';
import { withComboTest, comboTestChar } from '../core/combo-test.js';
import { compileCharacter } from '../core/character.js';
import { applySavedEdits } from '../editor/saved-edits.js';
import { applyTuning } from '../core/tuning.js';
import { addTuning } from './movement-tuning.js';
import { createWorld } from '../core/game.js';
import { compileMovement } from '../core/movement.js';
import { compileDevotion } from '../core/devotion.js';

/** The Devotion rules in game units (data/system/systems.json "devotion"). */
const meter = compileDevotion(systems.devotion);

import { editJSON } from '../../scripts/json-edit.mjs';
const STAGE_FILES = import.meta.glob('../../data/stages/*.json', { eager: true, import: 'default' });
const CHAR_FILES = import.meta.glob('../../data/characters/*/*.toska.json', { eager: true, import: 'default' });
// The same files as text, so the box editor can hand back an edited copy laid out like the original (web version).
const CHAR_TEXTS = import.meta.glob('../../data/characters/*/*.toska.json', { eager: true, query: '?raw', import: 'default' });

export const W = 960;
export const H = 540;

export function setupCanvas() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const fit = () => {
    const s = Math.min(innerWidth / W, innerHeight / H);
    // Drawn at the real screen resolution (data/system/camera.json "render"): every drawing call still works in the
    // game's own 960x540 px; the canvas just holds k real pixels for each of them, so nothing is stretched afterwards.
    const k = camera.render.native ? Math.max(1, Math.min(camera.render.maxScale, s * (globalThis.devicePixelRatio || 1))) : 1;
    canvas.width = Math.round(W * k);
    canvas.height = Math.round(H * k);
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    canvas.style.width = `${Math.floor(W * s)}px`;
    canvas.style.height = `${Math.floor(H * s)}px`;
    canvas.style.marginTop = `${Math.floor((innerHeight - H * s) / 2)}px`;
  };
  addEventListener('resize', fit);
  fit();
  return { canvas, ctx, ui: document.getElementById('ui') };
}

export const SYSTEM = { defaults, common, meter, burst, systems, movement: compileMovement(movementFile, null, camera) };
export const INPUT_RULES = inputRules;
export const BATTLE = { ...battle, stage: SYSTEM.movement.stage };
let tuning = {};
/** The tuned movement settings in force ({ key: value }, empty = the file's). */
export const movementNow = () => tuning;
/** Use these tuned settings from now on: characters compiled and worlds made after this call run on them. */
export function setMovement(over) {
  tuning = { ...(over ?? {}) };
  SYSTEM.movement = compileMovement(movementFile, tuning, camera);
  BATTLE.stage = SYSTEM.movement.stage;
}
export const COMBO = combo;

// The combo test rules (data/system/combo-test.json): laid over combo / battle / systems and the character files while
// on. Like the tuned movement: the game's own screens only, never netplay or the sync test; a replay says if it had them.
const TEST_KEY = 'toska.combotest.v1';
let testOn = false;
let RULES = { combo, battle, systems };
export const comboTestNow = () => testOn;
/** What this browser last chose (TRAINING menu, TEST RULES), or the file's `on`. */
export function loadComboTest() {
  try { const v = localStorage.getItem(TEST_KEY); return v === null ? !!comboTest.on : v === 'on'; } catch { return !!comboTest.on; }
}
/** Switch the test rules: characters compiled and worlds made after this call run with or without them. */
export function setComboTest(on, keep = false) {
  testOn = !!on;
  RULES = testOn ? withComboTest(comboTest, { combo, battle, systems }) : { combo, battle, systems };
  SYSTEM.systems = RULES.systems;
  if (keep) try { localStorage.setItem(TEST_KEY, testOn ? 'on' : 'off'); } catch { /* no storage: this visit only */ }
}
export const MATCH = match;
/** Every stage under data/stages, by id. */
export const STAGES = Object.fromEntries(Object.values(STAGE_FILES).map((s) => [s.id, s]));

// Web version: the box editor's saves are kept in this browser as the list of edits made (`toska.edits.v1.<id>`) and laid
// over the shipped file on every load, so they stick through reloads and survive a newer build of the game. An edit
// that no longer fits the newer file is dropped. The dev server writes real files instead and never reads these.
export const EDITS_KEY = (id) => `toska.edits.v1.${id}`;
function savedEdits(id) {
  if (import.meta.env.DEV) return [];
  try { const v = JSON.parse(localStorage.getItem(EDITS_KEY(id)) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}
function withEdits(id, text, file) {
  const ops = savedEdits(id);
  if (!ops.length) return { file, text };
  // An edit is dropped when it no longer fits, or when the build has changed what it replaced (saved-edits.js).
  const r = applySavedEdits(text, ops, editJSON);
  return { file: JSON.parse(r.text), text: r.text, edits: r.kept.length };
}

/** Every character file as written (the raw Toska JSON, with this browser's saved box edits) and where it lives, by id: the box editor edits these. */
export const CHAR_SOURCES = Object.fromEntries(Object.entries(CHAR_FILES).map(([key, file]) => {
  const id = file.character.id;
  return [id, { ...withEdits(id, CHAR_TEXTS[key], file), path: key.slice(key.indexOf('data/')) }];
}));

for (const s of Object.values(CHAR_SOURCES)) addTuning(s.file.tuning);

/** Every character file found under data/characters, compiled, by id. */
export function loadCharacters() {
  const out = {};
  for (const file of Object.values(CHAR_SOURCES).map((s) => s.file)) {
    const def = compileCharacter(applyTuning(testOn ? comboTestChar(comboTest, file) : file, tuning), SYSTEM);
    out[def.id] = def;
  }
  return out;
}

/** match: the match rules (rounds, timer), or null for free play (training). */
export function makeWorld(a, b, matchRules = null, awk = null) { // awk: [P1's, P2's] picked Awakening (an index into the character's list; null / -1 = none)
  return createWorld({ awakening, awk, input: inputRules, battle: RULES.battle, movement: SYSTEM.movement, combo: RULES.combo, meter, burst, match: matchRules, systems: RULES.systems, chars: [a, b] });
}
