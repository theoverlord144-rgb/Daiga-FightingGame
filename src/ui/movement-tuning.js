// The movement and camera baseline as tuned in the TRAINING menu: only the settings that differ from
// data/system/movement.json, kept in this browser. Used by the game's own screens (training, versus, missions); never by
// netplay (both sides must run the same numbers), and a replay carries the ones it was recorded with.
import MOVEMENT from '../../data/system/movement.json' with { type: 'json' };

const KEY = 'toska.movement.v1';
export const GROUPS = MOVEMENT.groups;
const SETTINGS = new Map(GROUPS.flatMap((g) => g.settings.map((s) => [s.key, s])));

/** A character's own settings (its file's `tuning`, src/core/tuning.js) are kept and replayed with these. */
export function addTuning(tuning) { for (const s of tuning?.settings ?? []) SETTINGS.set(s.key, s); }

/** Only known settings, inside their limits, that differ from the file. */
export function cleanTuning(over) {
  const out = {};
  for (const [k, s] of SETTINGS) {
    const v = over?.[k];
    if (typeof v === 'number' && Number.isFinite(v) && v !== s.value) out[k] = Math.max(s.min, Math.min(s.max, v));
  }
  return out;
}

export function loadMovementTuning() {
  try { return cleanTuning(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { return {}; }
}
export function saveMovementTuning(over) {
  try { localStorage.setItem(KEY, JSON.stringify(cleanTuning(over))); } catch { /* no storage: this visit only */ }
}

/** One step up or down from the value now (rounded, so 0.05 steps stay clean). */
export function stepped(s, now, dir) {
  const v = Math.round((now + s.step * dir) * 1000) / 1000;
  return Math.max(s.min, Math.min(s.max, v));
}

export const shown = (s, v) => (s.unit === 'x' ? `${v.toFixed(2)}x` : `${v} ${s.unit}`);

// Which of a character's own numbers win over a setting (they keep the character as it was tuned).
const OWN_STATS = {
  prejump_ticks: ['prejump'], jump_height: ['jumpUp'], jump_air_ticks: ['jumpUp'], jump_forward_distance: ['jumpForward'],
  super_jump_height: ['superJumpUp'], super_jump_air_ticks: ['superJumpUp'], double_jump_height: ['airJumpUp'], double_jump_air_ticks: ['airJumpUp'],
  airdash_forward_distance: ['airdashSpeed'], airdash_forward_ticks: ['airdashFrames'], airdash_back_distance: ['airdashBackSpeed'], airdash_back_ticks: ['airdashBackFrames'],
};
const OWN_STATES = { airdash_forward_distance: 'airdashF', airdash_forward_ticks: 'airdashF', airdash_back_distance: 'airdashB', airdash_back_ticks: 'airdashB' };

/** Does this character file bring its own number for the setting? */
export function hasOwn(file, key) {
  const st = file?.character?.stats ?? {};
  if (st.movement?.[key] !== undefined || (OWN_STATS[key] ?? []).some((k) => st[k] !== undefined)) return true;
  const state = file?.states?.[OWN_STATES[key]];
  return !!state && (state.duration !== undefined || (state.timeline ?? []).some((e) => e.vel || e.warp));
}
