// Game settings (the Settings screen), saved in the browser. They feed the match rules, the CPU and the sound mix.
import { setEffectsOpacity } from '../render/fx-opacity.js'; // FXOPACITY

const KEY = 'toska.settings.v1';
// The audio mix brief (Jay, Dec 13): four sliders, 0 to 100 in fives, on a loudness curve (src/ui/mix-plan.js
// sliderDb: 50 is about half as loud). The announcer follows Voice.
const VOLUME = Array.from({ length: 21 }, (_, i) => i * 5);
export const VOLUME_KEYS = ['masterVolume', 'musicVolume', 'effectsVolume', 'voiceVolume'];

export const SETTING_OPTIONS = {
  roundsToWin: [1, 2, 3, 5],
  timerSeconds: [30, 60, 99, 0], // 0 = no timer
  cpuLevel: ['easy', 'normal', 'hard', 'expert', 'master'],
  showPerformance: [false, true],
  effectsOpacity: [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1], // FXOPACITY
  masterVolume: VOLUME,
  musicVolume: VOLUME,
  effectsVolume: VOLUME,
  voiceVolume: VOLUME,
  comboRise: [true, false], // hit pitch climbs through a combo
};

export const SETTING_LABELS = {
  roundsToWin: 'Rounds to win',
  timerSeconds: 'Round timer',
  cpuLevel: 'CPU level',
  showPerformance: 'Show performance',
  effectsOpacity: 'Effects opacity', // FXOPACITY
  masterVolume: 'Master volume',
  musicVolume: 'Music volume',
  effectsVolume: 'Effects volume',
  voiceVolume: 'Voice volume',
  comboRise: 'Combo pitch rise',
};

export function defaultSettings() {
  return { roundsToWin: 2, timerSeconds: 99, cpuLevel: 'normal', showPerformance: false, masterVolume: 100, musicVolume: 80, effectsVolume: 100, voiceVolume: 100, comboRise: true };
}

export function settingText(key, v) {
  if (key === 'effectsOpacity') return `${Math.round(v * 100)}%`; // FXOPACITY
  if (VOLUME_KEYS.includes(key)) return v === 0 ? 'Off' : String(v);
  if (key === 'timerSeconds') return v === 0 ? 'No timer' : `${v} seconds`;
  if (key === 'showPerformance' || key === 'comboRise') return v ? 'On' : 'Off';
  if (key === 'cpuLevel') return v[0].toUpperCase() + v.slice(1);
  return String(v);
}

/** Saves from before the mix (Music and one Sound setting, 0 to 1 in tenths) read as the new sliders. */
export function upgradeSaved(saved) {
  if (!saved || saved.masterVolume !== undefined) return saved;
  const out = { ...saved };
  if (typeof saved.musicVolume === 'number' && saved.musicVolume <= 1) out.musicVolume = Math.round(saved.musicVolume * 100);
  if (typeof saved.soundVolume === 'number') out.effectsVolume = out.voiceVolume = Math.round(saved.soundVolume * 100);
  delete out.soundVolume;
  return out;
}

export function loadSettings() {
  const s = defaultSettings();
  s.effectsOpacity = 1; // FXOPACITY
  try {
    const saved = upgradeSaved(JSON.parse(localStorage.getItem(KEY)));
    if (saved) for (const k of Object.keys(s)) if (SETTING_OPTIONS[k].includes(saved[k])) s[k] = saved[k];
  } catch { /* storage blocked or bad data: defaults */ }
  setEffectsOpacity(s.effectsOpacity ?? 1); // FXOPACITY
  return s;
}

export function saveSettings(s) {
  setEffectsOpacity(s.effectsOpacity ?? 1); // FXOPACITY
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage blocked: lasts this visit */ }
}
