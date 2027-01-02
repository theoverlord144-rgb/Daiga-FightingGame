// Training mode as a screen: the dummy, the frame meter and attack data, recording slots, reversals, resources,
// save states, the TRAINING menu (F2, or from the pause menu) and the time controls (F9 pause, F10 frame, ` slow).
// Hotkeys are data: data/system/training.json "hotkeys".
import { step } from '../../core/game.js';
import { RAW } from '../../core/input.js';
import { createTraining, TRAINING, packSlot, unpackSlot } from '../training/training.js';
import { createFrameMeter } from '../training/frame-meter.js';
import { drawTrainingOverlay } from '../training/overlay.js';
import { createSystemsReadout } from '../training/systems-readout.js';
import { openPolishPanel } from '../training/polish-panel.js';
import { shownName } from '../command-list.js';
import { CHAR_SOURCES } from '../boot.js';
import { createCommandPage } from './command-page.js';
import { createTrainingMenu, loadTrainingSettings } from './training-menu.js';
import { drawMenu, shade, title, hint } from './common.js';

const PAUSE = ['RESUME', 'TRAINING SETTINGS', 'COMMAND LIST', 'CHARACTER SELECT', 'MAIN MENU'];
const SLOTS_KEY = 'toska.training.slots.v1';
const SPEEDS = ['1x', '1/2x', '1/4x'];

/** Move id → the name players read (the file's name without its bracketed notes). */
function namer(id) {
  const file = CHAR_SOURCES[id]?.file;
  const names = new Map((file?.moves ?? []).map((m) => [m.id, shownName(m.name ?? m.id)]));
  for (const [k, pr] of Object.entries(file?.projectiles ?? {})) if (pr.moveName && !names.has(k)) names.set(k, pr.moveName); // a projectile's hit shows its move's name
  return (move) => names.get(move) ?? names.get(String(move).replace(/_(rf|ex)$/, '')) ?? String(move);
}

function loadSlots(training, id) {
  try {
    const all = JSON.parse(localStorage.getItem(SLOTS_KEY) || '{}');
    (all[id] ?? []).forEach((s, i) => { if (training.slots[i]) { training.slots[i].inputs = unpackSlot(s.runs); training.slots[i].on = s.on !== false; } });
  } catch { /* no storage */ }
}
function saveSlots(training, id) {
  try {
    const all = JSON.parse(localStorage.getItem(SLOTS_KEY) || '{}');
    all[id] = training.slots.map((s) => ({ runs: packSlot(s.inputs), on: s.on }));
    localStorage.setItem(SLOTS_KEY, JSON.stringify(all));
  } catch { /* no storage */ }
}

export function createTrainingScreen(app, { picks, stage = app.stage }) {
  const { ctx, W, H } = app;
  const world = app.makeWorld(app.chars[picks[0].id], app.chars[picks[1].id], null, picks.map((p) => p.awk ?? -1));
  const files = picks.map((p) => CHAR_SOURCES[p.id]?.file ?? null);
  const training = createTraining(world, loadTrainingSettings(), { files, cpuLevel: app.settings.cpuLevel });
  loadSlots(training, picks[1].id);
  const meter = createFrameMeter();
  const readout = createSystemsReadout();
  const names = picks.map((p) => namer(p.id));
  const palettes = picks.map((p) => p.pal);
  const S = training.settings;
  const HK = TRAINING.hotkeys;
  let game = training.newGame();
  let paused = false;
  let sel = 0;
  let cmd = null; // the command list page, while it is open over the pause menu
  let menuPage = null; // the TRAINING menu
  let polish = null; // the polish panel (P): look-only switches, never blocks the game
  let toast = null;

  // The DISPLAY page and the F-keys share these switches: the settings say what they were last set to.
  const applyView = () => {
    app.opts.boxes = S.boxes === 'on';
    app.opts.meter = S.frames === 'on';
    app.opts.history = S.history === 'on';
    app.time.speedIndex = Math.max(0, SPEEDS.indexOf(S.speed));
  };
  const readView = () => {
    S.boxes = app.opts.boxes ? 'on' : 'off';
    S.frames = app.opts.meter ? 'on' : 'off';
    S.history = app.opts.history ? 'on' : 'off';
    S.speed = SPEEDS[app.time.speedIndex] ?? '1x';
  };
  applyView();
  const say = (text) => { toast = { text, left: 70 }; };
  const reset = (where) => { game = training.newGame(where); meter.reset(); readout.reset(); };
  const openMenu = () => {
    readView();
    // A movement setting changed: the fight on screen carries on with the new numbers.
    const onMovement = (over) => {
      app.retune(over);
      Object.assign(world, app.makeWorld(app.chars[picks[0].id], app.chars[picks[1].id], null, picks.map((p) => p.awk ?? -1)));
    };
    menuPage = createTrainingMenu({ app, training, world, files, onMovement, onChange: (k) => { applyView(); if (k === 'slots') saveSlots(training, picks[1].id); } });
    paused = true;
  };

  return {
    pausable: true,
    get paused() { return paused; },
    get menuSounds() { return cmd || menuPage ? 'udlr' : paused && 'ud'; },
    get game() { return game; }, // for the debugging hook (window.toska)
    get help() { return cmd || menuPage ? '' : this.helpText; }, // the menus have their own bottom bar
    helpText: 'F2 training menu · R reset (+←→ corner, +↓ swap) · F6 record · F7 play · [ save state · ] load · F3 boxes · F5 inputs · F8 frames · F9 pause · F10 frame · Enter menu',
    step(menu) {
      if (paused && cmd) { if (cmd.step(menu)) cmd = null; return; }
      if (paused && menuPage) { if (menuPage.step(menu)) { menuPage = null; paused = false; } return; }
      if (paused) {
        for (const m of menu) {
          if (m.up) sel = (sel + PAUSE.length - 1) % PAUSE.length;
          if (m.down) sel = (sel + 1) % PAUSE.length;
          if (m.confirm) {
            const item = PAUSE[sel];
            if (item === 'RESUME') paused = false;
            else if (item === 'TRAINING SETTINGS') openMenu();
            else if (item === 'COMMAND LIST') cmd = createCommandPage(app, picks, 0);
            else if (item === 'CHARACTER SELECT') app.go('select', { mode: 'training', last: picks, stageId: stage.id });
            else app.go('title', { index: 2 });
            return;
          }
          if (m.back || (m.start && !m.escape)) { paused = false; return; }
        }
        return;
      }
      if (toast) toast.left--;
      // Enter or pad Start opens the pause menu.
      if (!app.panel && menu.some((m) => m.start)) { paused = true; sel = 0; return; }
      if (app.time.paused && !app.time.consumeStep()) return;
      const dev = app.panel ? [0, 0] : [app.devices.read(0), app.devices.read(1)];
      const was = training.mode;
      step(game, training.inputs(game, dev), world);
      if (was !== 'record' && training.mode === 'record') say(`RECORDING SLOT ${training.playing + 1}`);
      app.renderer.notice(game, world);
      app.speak?.(game, world); // character voices
      training.afterStep(game);
      meter.update(game, world);
      readout.update(game, world);
    },
    draw() {
      app.renderer.draw(game, world, { ...app.opts, stage, palettes, marks: true });
      if (!menuPage && !cmd) {
        drawTrainingOverlay(ctx, W, H, { meter, training, readout, game, names, frames: !!app.opts.meter, attackData: S.attackData === 'on', toast });
        app.drawHistories(game);
      }
      if (paused && cmd) cmd.draw();
      else if (paused && menuPage) menuPage.draw();
      else if (paused) {
        shade(ctx, W, H);
        title(ctx, 'TRAINING', W / 2, 190, 44);
        drawMenu(ctx, PAUSE, sel, W / 2, 256);
        hint(ctx, W, H, 'Up/down and L (J) or Enter');
      }
    },
    onKey(e) {
      if (e.code === HK.menu) {
        e.preventDefault();
        if (menuPage) { menuPage = null; paused = false; } else if (!cmd) openMenu();
        return;
      }
      if (app.panel || paused) return;
      if (e.code === 'KeyP' && !e.repeat) { if (polish) polish.close(); else polish = openPolishPanel(app.ui, () => { polish = null; }); }
      if (e.code === 'F4') { e.preventDefault(); app.opts.labels = !app.opts.labels; }
      if (e.code === 'F8') { e.preventDefault(); app.opts.meter = !app.opts.meter; }
      if (e.code === HK.record) {
        e.preventDefault();
        if (training.mode === 'record' || training.mode === 'countdown') {
          const n = training.recording.length;
          training.stopRecording();
          saveSlots(training, picks[1].id);
          say(n ? `SLOT ${training.playing + 1} SAVED · ${(n / 60).toFixed(1)} s` : 'RECORDING STOPPED');
        } else { training.stopPlayback(); training.startRecording(); }
      }
      if (e.code === HK.playback) {
        e.preventDefault();
        if (training.mode === 'playback') training.stopPlayback();
        else if (training.mode === 'dummy' && !training.startPlayback()) say('NOTHING RECORDED YET · F6 RECORDS');
      }
      if (e.code === HK.saveState && !e.repeat) { training.saveState(game); say(`STATE ${training.stateSlot + 1} SAVED`); }
      if (e.code === HK.loadState && !e.repeat) {
        const g = training.loadState();
        if (g) { game = g; meter.reset(); readout.reset(); say(`STATE ${training.stateSlot + 1} LOADED`); } else say(`STATE ${training.stateSlot + 1} IS EMPTY · [ SAVES`);
      }
      if (e.code === HK.stateSlot && !e.repeat) { training.nextStateSlot(); say(`SAVE SLOT ${training.stateSlot + 1}${training.states[training.stateSlot] ? '' : ' (empty)'}`); }
      if (e.code === HK.reset && !e.repeat) {
        // R alone: the reset position; with the stick held: a corner, or the other side.
        const held = app.devices.read(0);
        if (held & RAW.LEFT) reset('left');
        else if (held & RAW.RIGHT) reset('right');
        else if (held & RAW.DOWN) { reset('swap'); say('SIDES SWAPPED'); } else reset('start');
      }
    },
  };
}
