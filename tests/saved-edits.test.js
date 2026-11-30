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
