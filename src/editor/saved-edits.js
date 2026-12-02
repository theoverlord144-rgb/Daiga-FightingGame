// The web version keeps the box editor's saves in the browser as a list of edits (`editJSON` ops) and lays them over
// the shipped character file on every load (boot.js). Two rules keep a newer build from being hidden under old saves:
//  - a save remembers what it replaced (`was`, the JSON text of the value at its path, or NONE when the path did not
//    exist); when the shipped file no longer has that value there, the build changed it since, so the build wins and
//    the save is dropped;
//  - saves made before `was` existed carry no such record: the character file's `editsSuperseded: [move ids]` lists
//    moves rebuilt since, and those old saves to them are dropped;
//  - a character file's `editsReset: n` (a number raised by hand when its moves are rebuilt again) drops every save to
//    a move in `editsSuperseded` that was made under a lower number (saves remember the number as `reset`).
// An edit that no longer fits the file at all is dropped too. Pure: no DOM, no storage.
export const NONE = '\u0000none';

function at(obj, path) {
  let v = obj;
  for (const k of path) { if (v === null || typeof v !== 'object' || !(k in v)) return undefined; v = v[k]; }
  return v;
}
const text = (v) => (v === undefined ? NONE : JSON.stringify(v));

/** Stamp ops with what they replace in `before` (the file as it was when they were made). */
export function stampEdits(before, ops) {
  const reset = before?.editsReset ?? 0;
  return ops.map((op) => ({ ...op, was: text(at(before, op.path)), reset }));
}

/** Lay saved ops over the shipped text. Returns { text, kept, dropped }. */
export function applySavedEdits(shipped, ops, editJSON) {
  let t = shipped, obj = JSON.parse(shipped);
  const superseded = new Set(obj.editsSuperseded ?? []);
  const reset = obj.editsReset ?? 0;
  const kept = [];
  let dropped = 0;
  for (const op of ops) {
    try {
      const rebuilt = op.path?.[0] === 'moves' && superseded.has(obj.moves?.[op.path[1]]?.id);
      if (rebuilt && (op.reset ?? 0) < reset) { dropped++; continue; }
      if (op.was === undefined) {
        if (op.path?.[0] === 'moves' && superseded.has(obj.moves?.[op.path[1]]?.id)) { dropped++; continue; }
      } else if (text(at(obj, op.path)) !== op.was) { dropped++; continue; }
      const next = editJSON(t, [{ op: op.op, path: op.path, value: op.value }]);
      obj = JSON.parse(next); t = next; kept.push(op);
    } catch { dropped++; }
  }
  return { text: t, kept, dropped };
}
