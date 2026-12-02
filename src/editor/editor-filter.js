// What the editor lists for a character (pure; drawing tools only, the game never reads it).
// A character file may carry `editor: { sheets: ["*-new.png", "idle-test.png"] }`: the box editor's list, the
// CANCELS grid and the FX page then show only the states, projectiles and effects drawn from sheets whose file name
// matches one of those patterns (`*` = any run of characters). Without it, everything is shown. Hidden entries stay
// in the game untouched: this only decides what the editor offers.

/** A test for a sheet path ("sheets/5M-new.png"): true when the editor should show what is drawn from it. */
export function sheetFilter(raw) {
  const pats = raw?.editor?.sheets;
  if (!Array.isArray(pats) || !pats.length) return () => true;
  const res = pats.map((p) => new RegExp(`^${String(p).replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`));
  return (image) => typeof image === 'string' && res.some((r) => r.test(image.replace(/^.*\//, '')));
}

/** A compiled state is shown when any of its frames draws from a shown sheet. */
export function stateShown(def, name, keep) {
  const st = def.states[name];
  return !!st && st.frames.some((f) => f.sprite && keep(def.sheets[f.sprite.sheet]?.image));
}

/** `list` filtered by `shown`, or the whole list when nothing would be left (never an empty editor). */
export function keepSome(list, shown) {
  const out = list.filter(shown);
  return out.length ? out : list;
}
