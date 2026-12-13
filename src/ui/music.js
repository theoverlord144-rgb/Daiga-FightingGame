// The music player: one looping song at a time. Asking for the song that is already playing changes nothing, so a
// song carries on across screens that share it; and the menu sounds (short, any number at once). Sound never touches
// the game's rules. Volumes are the player's settings (0 to 1).
import cfg from '../../data/system/music.json';
import { songFor, battleSongs } from './music-plan.js';

const URLS = import.meta.glob('../../data/sound/*.{mp3,wav,ogg}', { eager: true, query: '?url', import: 'default' });
const urlOf = (file) => Object.entries(URLS).find(([k]) => k.endsWith(`/${file}`))?.[1] ?? null;
// Character voices (src/ui/voice-plan.js): any sound file under a character's folder, by '<id>/<path>'.
const VOICES = import.meta.glob('../../data/characters/*/VoiceLines/*.{mp3,wav,ogg}', { eager: true, query: '?url', import: 'default' });
const voiceUrl = (id, file) => VOICES[`../../data/characters/${id}/${file}`] ?? null;

export function createMusic() {
  let audio = null;
  let current = null; // song id
  let waiting = false; // the browser refused to start sound before the first key or click
  let musicVolume = 0.6;
  let soundVolume = 0.8;
  const sounds = {}; // name → a loaded Audio, copied for each play
  const voices = {}; // url → a loaded Audio, copied for each line
  const speaking = [null, null]; // the line each side is saying: a new one cuts it off
  if (typeof Audio !== 'undefined') {
    for (const [name, file] of Object.entries(cfg.sounds ?? {})) {
      const url = urlOf(file);
      if (!url) continue;
      sounds[name] = new Audio(url);
      sounds[name].preload = 'auto';
    }
  }

  const start = () => {
    if (!audio) return;
    audio.play().then(() => { waiting = false; }).catch(() => {
      if (waiting) return;
      waiting = true;
      const retry = () => {
        removeEventListener('keydown', retry);
        removeEventListener('pointerdown', retry);
        waiting = false;
        start();
      };
      addEventListener('keydown', retry);
      addEventListener('pointerdown', retry);
    });
  };

  const music = {
    config: cfg,
    /** The songs offered on stage select: [{ id, name }]. */
    battle: battleSongs(cfg),
    get current() { return current; },
    get playing() { return !!audio && !audio.paused; },
    /** Play a song by id from its start (null = silence). The song already playing just carries on. */
    play(id) {
      if (id === current) { if (audio?.paused) start(); return; }
      if (audio) { audio.pause(); audio = null; }
      current = id;
      const song = cfg.songs.find((s) => s.id === id);
      const url = song && urlOf(song.file);
      if (!url || typeof Audio === 'undefined') return;
      audio = new Audio(url);
      audio.loop = true;
      audio.volume = musicVolume;
      start();
    },
    /** A menu sound by name (data/system/music.json `sounds`); an unknown name or a refused play is silence. */
    sound(name) {
      const base = sounds[name];
      if (!base || soundVolume <= 0) return;
      const one = base.cloneNode();
      one.volume = soundVolume;
      one.play().catch(() => {});
    },
    /** A character's voice line (art.voice; file inside data/characters/<id>/), on one of two channels (one per side). */
    voice(id, file, channel = 0) {
      const url = voiceUrl(id, file);
      if (!url || soundVolume <= 0 || typeof Audio === 'undefined') return;
      if (!voices[url]) { voices[url] = new Audio(url); voices[url].preload = 'auto'; }
      speaking[channel]?.pause();
      const one = voices[url].cloneNode();
      one.volume = soundVolume;
      speaking[channel] = one;
      one.play().catch(() => {});
    },
    /** The player's volume settings. */
    setVolumes({ musicVolume: m = musicVolume, soundVolume: s = soundVolume } = {}) {
      musicVolume = m;
      soundVolume = s;
      if (audio) audio.volume = musicVolume;
    },
    /** The song for a screen the game is going to. */
    forScreen(screen, params, lastPicked) { music.play(songFor(cfg, screen, params, lastPicked)); },
  };
  return music;
}
