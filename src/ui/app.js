// The game around the engine: one current screen at a time (title, select, versus, training, settings).
// Every screen gets the menu input each step and draws itself; `app.go(name, params)` switches screens.
import { createTitleScreen } from './screens/title.js';
import { createSelectScreen } from './screens/select.js';
import { createStageSelectScreen } from './screens/stage-select.js';
import { createSidesScreen } from './screens/sides.js';
import { createFightScreen } from './screens/fight.js';
import { createTrainingScreen } from './screens/training-screen.js';
import { createMissionScreen } from './screens/mission-screen.js';
import { createSettingsScreen } from './screens/settings-screen.js';
import { createBoxEditorScreen } from './screens/box-editor.js';
import { createMenuInput } from './menu-input.js';
import { loadSettings } from './settings.js';
import { createMusic } from './music.js';
import { menuSound } from './music-plan.js';
import { createVoiceWatch } from './voice-plan.js';
import { createFightListener } from './sound-plan.js';
import { panFor } from './mix-plan.js';
import effects from '../../data/system/effects.json';
import mix from '../../data/system/mix.json';

const SCREENS = {
  title: createTitleScreen,
  sides: createSidesScreen,
  select: createSelectScreen,
  stage: createStageSelectScreen,
  versus: createFightScreen,
  training: createTrainingScreen,
  mission: createMissionScreen,
  trial: (app, params) => createMissionScreen(app, { ...params, trials: true }), // combo trials: the same screen, the character's trials as its lessons
  settings: createSettingsScreen,
  editor: createBoxEditorScreen,
};

/**
 * shared: { ctx, ui, W, H, devices, chars, stage (the default), stages (every stage, for stage select), battle, matchBase, makeWorld(a, b, match), renderer, opts, time,
 * drawHistories(game) }.
 */
export function createApp(shared, start = ['title', {}]) {
  const app = {
    ...shared,
    settings: loadSettings(),
    panel: null,
    music: createMusic(),
    song: null, // the battle song last picked on stage select
    voices: createVoiceWatch({ voice: mix.voice, tiers: effects.hit }), // which character voice lines a fight calls for
    listener: createFightListener(mix, effects.hit), // which sound effects a fight calls for
    screen: null,
    screenName: '',
    menu: createMenuInput(shared.devices),
    // The cast for character select: the game's characters first, engine test characters last.
    cast: Object.values(shared.chars)
      .map((def) => ({ id: def.id, def, test: def.name.includes('engine test') }))
      .sort((a, b) => a.test - b.test || a.def.name.localeCompare(b.def.name)),
    /** Match rules from data/system/match.json with the player's settings on top. */
    matchRules() {
      return { ...shared.matchBase, roundsToWin: app.settings.roundsToWin, timerSeconds: app.settings.timerSeconds };
    },
    go(name, params = {}) {
      if (app.panel) { app.panel.close(); app.panel = null; }
      app.screen?.close?.(); // a screen that listens to the mouse lets go of it here
      app.screen = SCREENS[name](app, params);
      app.screenName = name;
      if (params.song) app.song = params.song;
      app.music.forScreen(name, params, app.song);
      app.time.paused = false;
      app.menu.sync();
    },
    /** The TRAINING menu changed a movement setting: every character and every later world runs on the new numbers. */
    retune(over) {
      shared.setMovement(over);
      for (const c of app.cast) c.def = app.chars[c.id] = shared.chars[c.id];
    },
    /** The TRAINING menu switched the combo test rules: every character and every later world runs with or without them. */
    retest(on) {
      shared.setComboTest(on);
      for (const c of app.cast) c.def = app.chars[c.id] = shared.chars[c.id];
    },    /** After a fight step: play the voice lines it calls for (each side on its own channel), its sounds and its music ducks. */
    speak(game, world) {
      // Pan by where the source is on screen (the renderer's camera); nothing to pan by = centre.
      const pan = (x, y) => (x === undefined || !shared.renderer?.toScreen ? 0 : panFor(shared.renderer.toScreen(x, y ?? 0)[0], shared.W, mix.pan.max));
      for (const l of app.voices.update(game, world, app.music.speakingRank)) {
        if (l.stop) { app.music.hush(l.p); continue; }
        const p = game.players[l.p];
        app.music.voice(l.id, l.file, l.p, { group: l.group, kind: l.kind, pan: pan(p.x, p.y), trim: world.chars[l.p].art?.voice?.trims?.[l.file.split('#')[0]] ?? 0, rank: l.rank });
      }
      const heard = app.listener.update(game, world);
      for (const s of heard.sounds) app.music.sound(s.key, { frame: s.frame, hits: s.hits, named: s.named, pan: pan(s.x, s.y) });
      for (const d of heard.ducks) app.music.duck(d);
    },
    step() {
      const menu = app.menu.read();
      const kind = app.panel ? false : app.screen.menuSounds ?? false; // asked before the step: a confirm may change the screen
      app.screen.step(menu);
      const sound = menuSound(kind, menu);
      if (sound) app.music.sound(`sounds.${sound}`);
      app.music.tick({ paused: !!app.screen.paused }); // a paused fight dips the music
    },
    draw() {
      app.screen.draw();
    },
    onKey(e) {
      app.screen.onKey?.(e);
    },
  };
  app.music.setVolumes(app.settings);
  app.go(...start);
  return app;
}
