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

const SCREENS = {
  title: createTitleScreen,
  sides: createSidesScreen,
  select: createSelectScreen,
  stage: createStageSelectScreen,
  versus: createFightScreen,
  training: createTrainingScreen,
  mission: createMissionScreen,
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
    voices: createVoiceWatch(), // which character voice lines a fight calls for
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
    /** After a fight step: play the voice lines it calls for (each side on its own channel). */
    speak(game, world) {
      for (const l of app.voices.update(game, world)) app.music.voice(l.id, l.file, l.p);
    },
    step() {
      const menu = app.menu.read();
      const kind = app.panel ? false : app.screen.menuSounds ?? false; // asked before the step: a confirm may change the screen
      app.screen.step(menu);
      const sound = menuSound(kind, menu);
      if (sound) app.music.sound(sound);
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
