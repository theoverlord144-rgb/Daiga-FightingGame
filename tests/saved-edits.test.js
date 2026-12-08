// Web version: the box editor's browser saves are laid over the shipped character file on every load. A newer build
// must win over a save to something it changed (owner, Nov 30: his old timing saves hid the redrawn Largos normals).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { editJSON } from '../scripts/json-edit.mjs';
import { applySavedEdits, stampEdits } from '../src/editor/saved-edits.js';

const v1 = JSON.stringify({ moves: [{ id: '5H', startup: 13, holds: [1, 2] }, { id: '5L', startup: 5 }] }, null, 2);

test('a stamped save sticks while the build keeps the value it replaced', () => {
  const ops = stampEdits(JSON.parse(v1), [{ op: 'set', path: ['moves', 0, 'startup'], value: 10 }]);
  const r = applySavedEdits(v1, ops, editJSON);
  assert.equal(JSON.parse(r.text).moves[0].startup, 10);
  assert.equal(r.kept.length, 1);
});

test('a stamped save is dropped once a newer build changed what it replaced', () => {
  const ops = stampEdits(JSON.parse(v1), [{ op: 'set', path: ['moves', 0, 'startup'], value: 10 }]);
  const v2 = v1.replace('"startup": 13', '"startup": 15');
  const r = applySavedEdits(v2, ops, editJSON);
  assert.equal(JSON.parse(r.text).moves[0].startup, 15, 'the build wins');
  assert.equal(r.dropped, 1);
});

test('old saves (no record) to a move listed in editsSuperseded are dropped; others still apply', () => {
  const v2 = JSON.stringify({ editsSuperseded: ['5H'], ...JSON.parse(v1) }, null, 2);
  const old = [{ op: 'set', path: ['moves', 0, 'holds'], value: [3, 0] }, { op: 'set', path: ['moves', 1, 'startup'], value: 4 }];
  const r = applySavedEdits(v2, old, editJSON);
  const f = JSON.parse(r.text);
  assert.deepEqual(f.moves[0].holds, [1, 2], 'the rebuilt move keeps the build');
  assert.equal(f.moves[1].startup, 4, 'a save to another move still applies');
});

test('raising editsReset drops stamped saves to the rebuilt moves made under a lower number (owner, Dec 2)', () => {
  const v2 = JSON.stringify({ editsSuperseded: ['5H'], ...JSON.parse(v1) }, null, 2);
  const ops = stampEdits(JSON.parse(v2), [{ op: 'set', path: ['moves', 0, 'holds'], value: [3, 0] }, { op: 'set', path: ['moves', 1, 'startup'], value: 4 }]);
  const kept = applySavedEdits(v2, ops, editJSON);
  assert.deepEqual(JSON.parse(kept.text).moves[0].holds, [3, 0], 'before the reset the save sticks');
  const v3 = JSON.stringify({ editsReset: 1, ...JSON.parse(v2) }, null, 2);
  const f = JSON.parse(applySavedEdits(v3, ops, editJSON).text);
  assert.deepEqual(f.moves[0].holds, [1, 2], 'the reset drops it');
  assert.equal(f.moves[1].startup, 4, 'a move not rebuilt keeps its save');
  const fresh = stampEdits(JSON.parse(v3), [{ op: 'set', path: ['moves', 0, 'holds'], value: [2, 1] }]);
  assert.deepEqual(JSON.parse(applySavedEdits(v3, fresh, editJSON).text).moves[0].holds, [2, 1], 'a save made after the reset sticks');
});
