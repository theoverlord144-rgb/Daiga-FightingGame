// The sound player (rebuilt on Web Audio for Jay's audio mix brief, Dec 13). Plays what the pure plans decide:
// songs (music-plan.js), menu sounds, a fight's sounds (sound-plan.js), voices (voice-plan.js), with every mix rule
// from mix-plan.js and the numbers in data/system/mix.json. Sound never touches the game's rules.
//
// The graph: each play → its own gain (trim, variation) → pan → its group (level) → the group's duck → the player's
// slider (Music / Effects / Voice) → Master → a peak limiter → the speakers. Music passes a low-pass filter (opened
// wide except under the pause duck) before its slider. sfx_hit, sfx_move and vo_fight also feed a room send at zero,
// so a stage can add room sound later.
import cfg from '../../data/system/music.json';
import mix from '../../data/system/mix.json';
import { songFor, battleSongs } from './music-plan.js';
import { dbToGain, sliderDb, tableOf, duckDepth, duckDone, makeDuck, vary, createTakes, createPool } from './mix-plan.js';

const URLS = import.meta.glob('../../data/sound/**/*.{mp3,wav,ogg}', { eager: true, query: '?url', import: 'default' });
const urlOf = (file) => Object.entries(URLS).find(([k]) => k.endsWith(`/${file}`))?.[1] ?? null;
// Character voices (src/ui/voice-plan.js): any sound file under a character's VoiceLines (or Voices) folder, by '<id>/<path>'.
const VOICES = import.meta.glob('../../data/characters/*/{VoiceLines,Voices}/*.{mp3,wav,ogg}', { eager: true, query: '?url', import: 'default' });
const voiceUrl = (id, file) => VOICES[`../../data/characters/${id}/${file}`] ?? null;

const isMusic = (group) => group.startsWith('music_');
const OPEN = 20000; // the music filter's frequency when nothing is ducking it

/** The player's settings as slider gains: { master, music, effects, voice } (0 to 1 gain factors). */
export function sliderGains(s, perHalving = mix.sliders.dbPerHalving) {
  const g = (v) => dbToGain(sliderDb(v ?? 100, perHalving));
  return { master: g(s.masterVolume), music: g(s.musicVolume), effects: g(s.effectsVolume), voice: g(s.voiceVolume) };
}

export function createMusic({ random = Math.random } = {}) {
  const AC = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  let current = null;
  const stub = {
    config: cfg, mix, battle: battleSongs(cfg),
    get current() { return current; }, get playing() { return false; },
    play(id) { current = id; }, sound() {}, voice() {}, speakingRank() { return 0; }, hush() {}, duck() { return null; }, tick() {}, setVolumes() {}, test() {},
    limiterStats() { return { frames: 0, busy: 0 }; }, debug() { return { context: 'none' }; },
    forScreen(screen, params, lastPicked) { current = songFor(cfg, screen, params, lastPicked); },
  };
  if (!AC || typeof fetch === 'undefined') return stub;

  const ctx = new AC();
  const resume = () => { if (ctx.state !== 'running') ctx.resume().catch(() => {}); };
  addEventListener('keydown', resume);
  addEventListener('pointerdown', resume);

  const warned = new Set();
  const warnOnce = (msg) => { if (!warned.has(msg)) { warned.add(msg); console.warn(`[sound] ${msg}`); } };
  const ramp = (param, v, time = 0.015) => param.setTargetAtTime(v, ctx.currentTime, time);

  // ---- The graph ----
  const L = mix.limiter;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = L.threshold; limiter.knee.value = L.knee; limiter.ratio.value = L.ratio;
  limiter.attack.value = L.attack; limiter.release.value = L.release;
  limiter.connect(ctx.destination);
  const master = ctx.createGain(); master.connect(limiter);
  const sliders = {};
  for (const k of ['music', 'effects', 'voice']) { sliders[k] = ctx.createGain(); sliders[k].connect(master); }
  const room = ctx.createGain(); room.connect(master); // the room send's return: a stage's reverb goes in here later
  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass'; lowpass.frequency.value = OPEN; lowpass.connect(sliders.music);
  const groups = {};
  for (const [name, G] of Object.entries(mix.groups)) {
    const input = ctx.createGain(); input.gain.value = dbToGain(G.db);
    const duck = ctx.createGain();
    input.connect(duck);
    duck.connect(isMusic(name) ? lowpass : sliders[G.slider]);
    let send = null;
    if (G.send !== undefined) { send = ctx.createGain(); send.gain.value = dbToGain(G.send === 0 ? -Infinity : G.send); duck.connect(send); send.connect(room); }
    groups[name] = { input, duck, send };
  }

  // ---- Buffers ----
  const buffers = new Map(); // url → Promise<AudioBuffer | null>
  const decoded = new Map(); // url → AudioBuffer (once ready)
  const load = (url) => {
    if (!buffers.has(url)) {
      buffers.set(url, fetch(url).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b))
        .then((buf) => { decoded.set(url, buf); return buf; })
        .catch(() => { warnOnce(`could not load ${url}`); return null; }));
    }
    return buffers.get(url);
  };
  const forget = (url) => { buffers.delete(url); decoded.delete(url); };

  // The library: every table mix.json knows, its entries from music.json, each a list of takes.
  const lib = {};
  for (const table of Object.keys(mix.tables)) {
    for (const [name, entry] of Object.entries(cfg[table] ?? {})) {
      if (name === 'notes') continue;
      lib[`${table}.${name}`] = [].concat(entry).filter((x) => x && typeof x === 'object').map((x) => {
        const url = urlOf(x.file);
        if (url) load(url);
        return { file: x.file, trim: x.trim ?? 0, url };
      });
    }
  }
  for (const url of Object.values(VOICES)) load(url);

  // ---- What is playing ----
  const pool = createPool(mix);
  const takes = createTakes(random);
  const plays = new Map(); // pool id → { src, gain, duck }
  let ducks = [];
  let comboRise = true;

  const stopPlay = (id, fade) => {
    const p = plays.get(id);
    if (!p) return;
    const t = ctx.currentTime;
    p.gain.gain.cancelScheduledValues(t);
    p.gain.gain.setValueAtTime(p.gain.gain.value, t);
    p.gain.gain.linearRampToValueAtTime(0, t + fade);
    try { p.src.stop(t + fade + 0.005); } catch { /* already stopped */ }
    plays.delete(id);
    pool.end(id);
    if (p.duck) p.duck.released = t;
  };

  /** Start one buffer in a group: { buf, group, db, rate, pan, duckName } → pool id (or null). */
  const start = (r, { buf, group, db, rate = 1, pan = 0, duckName = null, from = 0, len = null }) => {
    for (const id of r.cut ?? []) stopPlay(id, mix.limits.cutFade);
    if (r.merge) {
      const p = plays.get(r.merge);
      if (p) ramp(p.gain.gain, p.gain.gain.value * dbToGain(r.boost), 0.002);
      return null;
    }
    if (!r.play) return null;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const gain = ctx.createGain();
    gain.gain.value = dbToGain(db);
    src.connect(gain);
    let out = gain;
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; gain.connect(p); out = p; }
    out.connect(groups[group].input);
    const duck = duckName ? music.duck(duckName) : null;
    src.onended = () => {
      if (plays.get(r.id)?.src === src) { plays.delete(r.id); pool.end(r.id); }
      if (duck && duck.released === null) duck.released = ctx.currentTime;
    };
    if (len === null) src.start(); else src.start(0, from, len);
    plays.set(r.id, { src, gain, duck });
    return r.id;
  };

  // ---- Music ----
  let song = null; // { id, src, gain, outs: { music_menu, music_fight }, url }
  let songGroup = 'music_menu';
  let songTicket = 0;
  const routeSong = (s, group, time) => {
    for (const [g, node] of Object.entries(s.outs)) ramp(node.gain, g === group ? 1 : 0, time);
  };

  // ---- Voices ----
  const speaking = [null, null]; // per side: { id, group, start, rank }
  let limiterFrames = 0, limiterBusy = 0;
  let pauseDuck = null;

  const music = {
    config: cfg,
    mix,
    /** The songs offered on stage select: [{ id, name }]. */
    battle: battleSongs(cfg),
    get current() { return current; },
    get playing() { return !!song && ctx.state === 'running'; },
    /** Play a song by id (null = silence), in a music group. The song already playing just carries on (moved to the group). */
    play(id, group = songGroup) {
      songGroup = group;
      if (id === current) { if (song) routeSong(song, group, mix.music.fade / 3); return; }
      current = id;
      const ticket = ++songTicket;
      const fade = mix.music.fade;
      let after = ctx.currentTime;
      if (song) {
        const old = song, t = ctx.currentTime;
        old.gain.gain.cancelScheduledValues(t);
        old.gain.gain.setValueAtTime(old.gain.gain.value, t);
        old.gain.gain.linearRampToValueAtTime(0, t + fade);
        try { old.src.stop(t + fade + 0.01); } catch { /* not started yet */ }
        old.src.onended = () => forget(old.url);
        song = null;
        after = t + fade;
      }
      const entry = cfg.songs.find((s) => s.id === id);
      const url = entry && urlOf(entry.file);
      if (!entry) return;
      if (!url) { warnOnce(`song file missing: ${entry.file}`); return; }
      load(url).then((buf) => {
        if (!buf || ticket !== songTicket) return;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const rate = buf.sampleRate;
        if (entry.loopStart !== null && entry.loopStart !== undefined) src.loopStart = entry.loopStart / rate;
        src.loopEnd = entry.loopEnd !== null && entry.loopEnd !== undefined ? entry.loopEnd / rate : buf.duration;
        const gain = ctx.createGain();
        gain.gain.value = dbToGain(entry.trim ?? 0); // a song's own trim (music.json)
        src.connect(gain);
        const outs = {};
        for (const g of Object.keys(mix.groups).filter(isMusic)) {
          outs[g] = ctx.createGain();
          outs[g].gain.value = g === songGroup ? 1 : 0;
          gain.connect(outs[g]);
          outs[g].connect(groups[g].input);
        }
        src.start(Math.max(ctx.currentTime, after));
        song = { id, src, gain, outs, url };
      });
    },
    /**
     * A library sound by '<table>.<name>' (tables in mix.json, entries in music.json). Options: frame (game frame, for
     * the same-frame merge and retrigger gap), pan (-1 to 1), hits (the combo's hit count, for the combo rise),
     * named (the move's data asked for it by name: log it once if it is missing). A name with no entry is silence.
     */
    sound(key, o = {}) {
      const t = tableOf(mix, key);
      const entry = lib[key];
      if (!t || !entry || !entry.length) { if (o.named) warnOnce(`no sound named "${key}"`); return; }
      const e = entry[takes.pick(key, entry.length)];
      if (!e.url) { warnOnce(`sound file missing: ${e.file} (${key})`); return; }
      const buf = decoded.get(e.url);
      if (!buf) return; // still loading: skipped rather than played late
      const v = vary(mix, t.group, { random, hits: o.hits ?? 0, rise: comboRise, kind: t.kind });
      const db = e.trim + v.db;
      const r = pool.request({ key, group: t.group, kind: t.kind ?? null, frame: o.frame, now: ctx.currentTime, dur: buf.duration / v.rate, db });
      start(r, { buf, group: t.group, db, rate: v.rate, pan: o.pan ?? 0, duckName: t.group === 'vo_announcer' ? 'announcer' : null });
    },
    /** A character's voice line (file inside data/characters/<id>/) on one of two channels (one per side). o: { group, kind, pan, trim (dB),
     *  rank (voice-plan.js) }. '#t=1.2,1.8' after the file's name plays only those seconds of it. */
    voice(id, file, channel = 0, o = {}) {
      const [path, part] = file.split('#t=');
      const url = voiceUrl(id, path);
      if (!url) { warnOnce(`voice line missing: ${id}/${file}`); return; }
      const group = o.group ?? 'vo_fight';
      const now = ctx.currentTime;
      const was = speaking[channel];
      if (was && plays.has(was.id) && String(o.kind).startsWith('hurt') && was.group === 'vo_moment' && now - was.start < mix.voice.momentGuard) return;
      const go = (buf) => {
        if (!buf) return;
        const w = speaking[channel];
        if (w) stopPlay(w.id, mix.limits.voiceFade);
        const db = o.trim ?? 0;
        const [from, to] = part ? part.split(',').map(Number) : [0, buf.duration];
        const len = part ? Math.min(to, buf.duration) - from : null;
        const r = pool.request({ key: `voice:${url}`, group, now: ctx.currentTime, dur: len ?? buf.duration, db });
        const pid = start(r, { buf, group, db, pan: o.pan ?? 0, duckName: group === 'vo_moment' ? 'moment' : null, from, len });
        speaking[channel] = pid ? { id: pid, group, start: ctx.currentTime, rank: o.rank ?? 0 } : null;
      };
      const buf = decoded.get(url);
      if (buf) go(buf);
      else load(url).then((b) => { if (ctx.currentTime - now < 0.25) go(b); }); // not ready: only if it comes quickly
    },
    /** The rank (voice-plan.js) of the line a side is saying now; 0 = none, or one without a rank. */
    speakingRank(channel) {
      const s = speaking[channel];
      return s && plays.has(s.id) ? s.rank : 0;
    },
    /** Silence a side's line. */
    hush(channel) {
      if (speaking[channel]) stopPlay(speaking[channel].id, mix.limits.voiceFade);
      speaking[channel] = null;
    },
    /** Start a music duck by its mix.json name; returns it (a held duck ends when its `released` is set). */
    duck(name) {
      const entry = mix.ducks[name];
      if (!entry) return null;
      const d = makeDuck(name, entry, ctx.currentTime);
      ducks.push(d);
      return d;
    },
    /** Once per game step: the pause duck, every duck's level and the limiter's readout. */
    tick({ paused = false } = {}) {
      const now = ctx.currentTime;
      if (paused && !pauseDuck) pauseDuck = music.duck('pause');
      if (!paused && pauseDuck) { pauseDuck.released = now; pauseDuck = null; }
      const depth = duckDepth(ducks, now);
      ducks = ducks.filter((d) => !duckDone(d, now));
      for (const [name, g] of Object.entries(groups)) {
        const dip = isMusic(name) ? depth.music ?? 0 : depth[name] ?? 0;
        ramp(g.duck.gain, dbToGain(-dip), 0.01);
      }
      const P = mix.ducks.pause;
      const pd = ducks.find((d) => d.name === 'pause');
      const share = pd && P.depth.music ? (duckDepth([pd], now).music ?? 0) / P.depth.music : 0;
      ramp(lowpass.frequency, OPEN * (P.lowpass / OPEN) ** share, 0.01);
      limiterFrames++;
      if (limiter.reduction < -L.busyDb) limiterBusy++;
      if (limiterFrames % 600 === 0 && limiterBusy / limiterFrames > 0.25) warnOnce(`the limiter is working ${Math.round(limiterBusy / limiterFrames * 100)}% of the time: the mix levels are too hot`);
    },
    /** How often the limiter has been catching peaks: { frames, busy }. */
    limiterStats() { return { frames: limiterFrames, busy: limiterBusy }; },
    /** For the console (toska.app.music.debug()): what is playing and dipping right now. */
    debug() {
      return { context: ctx.state, song: song?.id ?? null, songGroup, playing: pool.live.map((s) => `${s.group} ${s.key}`), ducks: ducks.map((d) => d.name), warned: [...warned] };
    },
    /** The player's settings: masterVolume, musicVolume, effectsVolume, voiceVolume (0 to 100), comboRise. */
    setVolumes(s = {}) {
      const g = sliderGains(s);
      ramp(master.gain, g.master);
      for (const k of ['music', 'effects', 'voice']) ramp(sliders[k].gain, g[k]);
      comboRise = s.comboRise !== false;
    },
    /** The settings screen's test sound for a slider ('effects' or 'voice'). */
    test(kind) {
      resume();
      if (kind === 'effects') music.sound(mix.test.effects);
      if (kind === 'voice') music.voice(mix.test.voice.char, mix.test.voice.file, 0, { group: 'vo_fight' });
    },
    /** The song for a screen the game is going to (fight screens play in music_fight, the rest in music_menu). */
    forScreen(screen, params, lastPicked) {
      const G = mix.musicGroup;
      music.play(songFor(cfg, screen, params, lastPicked), G.fightScreens.includes(screen) ? G.fight : G.menu);
    },
  };
  return music;
}
