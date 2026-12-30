// A character's own tuning settings (character file, top-level `tuning`): named numbers the TRAINING menu can change.
// Pure. The file already holds every value; a setting only says where its number goes.
//   tuning: { title, settings: [{ key, label, value, min, max, step, unit, help, writes: [{ at, times, plus }] }] }
// Each write puts plus + times x value at the path `at` (inside the character file). A step of the path is a key, or an
// object picking the list entry with those fields: ["moves", { "id": "x" }, "timeline", { "spawn.name": "y" }, "at"].

const field = (o, path) => path.split('.').reduce((v, k) => v?.[k], o);

export function place(file, at) {
  let o = file;
  for (const s of at.slice(0, -1)) o = typeof s === 'object' ? o?.find?.((e) => Object.entries(s).every(([k, v]) => field(e, k) === v)) : o?.[s];
  if (!o || typeof o !== 'object') throw new Error(`tuning: nothing at ${JSON.stringify(at)}`);
  return [o, at[at.length - 1]];
}

/** The file with the tuned values in `over` ({ key: value }) written in; the file itself when none is for it. */
export function applyTuning(file, over) {
  const list = (file.tuning?.settings ?? []).filter((s) => typeof over?.[s.key] === 'number' && Number.isFinite(over[s.key]));
  if (!list.length) return file;
  const out = JSON.parse(JSON.stringify(file));
  for (const s of list) {
    const v = Math.max(s.min, Math.min(s.max, over[s.key]));
    for (const w of s.writes) {
      const [o, k] = place(out, w.at);
      o[k] = Math.round(((w.plus ?? 0) + (w.times ?? 1) * v) * 100) / 100;
    }
  }
  return out;
}
