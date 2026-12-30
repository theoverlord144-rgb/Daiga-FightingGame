// Mission mode: the basic mechanics, one lesson at a time, against the training dummy. Each lesson sets the dummy up
// (training.js settings) and a card says what to do; src/ui/missions.js counts the goals. A cleared lesson shows
// CLEAR, then the next one starts. Lessons are data: data/system/missions.json. Never touches the rules.
import { step } from '../../core/game.js';
import { createTraining, defaultSettings } from '../training/training.js';
import { createMission, lessonSettings, MISSIONS } from '../missions.js';
import { createCommandPage } from './command-page.js';
import { drawMenu, shade, title, hint, FONT, DISPLAY, INK, DIM, GOLD, UI } from './common.js';

const PAUSE = ['RESUME', 'RETRY LESSON', 'SKIP LESSON', 'COMMAND LIST', 'CHARACTER SELECT', 'MAIN MENU'];
const FINISHED = ['PLAY AGAIN', 'CHARACTER SELECT', 'MAIN MENU'];
const LESSONS = MISSIONS.lessons;

/** Splits text into lines no wider than w (canvas measure). */
function wrap(ctx, text, w) {
  const lines = [];
  let line = '';
  for (const word of String(text).split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > w) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

export function createMissionScreen(app, { picks, stage = app.stage, lesson = 0 }) {
  const { ctx, W, H } = app;
  const world = app.makeWorld(app.chars[picks[0].id], app.chars[picks[1].id], null, picks.map((p) => p.awk ?? -1));
  const palettes = picks.map((p) => p.pal);
  let index = Math.min(lesson, LESSONS.length - 1);
  let training = null;
  let mission = null;
  let game = null;
  let clear = -1; // frames since the lesson was cleared (-1 = not yet)
  let finished = false;
  let paused = false;
  let sel = 0;
  let cmd = null;

  function start(i) {
    index = i;
    training = createTraining(world, lessonSettings(defaultSettings(), LESSONS[i]));
    mission = createMission(world, LESSONS[i]);
    game = training.newGame();
    clear = -1;
    finished = false;
  }
  app.opts.boxes = false;
  app.opts.meter = false;
  app.time.speedIndex = 0;
  start(index);

  const next = () => { if (index + 1 < LESSONS.length) start(index + 1); else { finished = true; sel = 0; } };

  function choose(item) {
    if (item === 'RESUME') paused = false;
    else if (item === 'RETRY LESSON') { start(index); paused = false; }
    else if (item === 'SKIP LESSON') { next(); paused = false; }
    else if (item === 'PLAY AGAIN') start(0);
    else if (item === 'COMMAND LIST') cmd = createCommandPage(app, picks, 0);
    else if (item === 'CHARACTER SELECT') app.go('select', { mode: 'mission', last: picks, stageId: stage.id });
    else app.go('title', { index: 3 });
  }

  function drawCard() {
    const L = LESSONS[index];
    const w = 540;
    const x = (W - w) / 2;
    const y = 92;
    ctx.save();
    ctx.font = `14px ${FONT}`;
    const lines = wrap(ctx, L.text, w - 32);
    const h = 58 + lines.length * 18 + 22 + mission.goals.length * 20;
    ctx.fillStyle = 'rgba(14,10,23,0.78)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = UI.coral;
    ctx.fillRect(x, y, 4, h);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = DIM;
    ctx.font = `12px ${FONT}`;
    ctx.fillText(`MISSION ${index + 1} / ${LESSONS.length}`, x + 16, y + 20);
    ctx.fillStyle = UI.white;
    ctx.font = `22px ${DISPLAY}`;
    ctx.fillText(L.name.toUpperCase(), x + 16, y + 46);
    ctx.font = `14px ${FONT}`;
    ctx.fillStyle = INK;
    lines.forEach((ln, i) => ctx.fillText(ln, x + 16, y + 68 + i * 18));
    let ty = y + 68 + lines.length * 18 + 4;
    ctx.fillStyle = GOLD;
    ctx.fillText(L.keys, x + 16, ty);
    ty += 22;
    for (const g of mission.goals) {
      const ok = g.have >= g.need;
      ctx.fillStyle = ok ? UI.lavender : INK;
      ctx.fillText(`${ok ? '✔' : '○'}  ${g.label}`, x + 16, ty);
      ctx.textAlign = 'right';
      ctx.fillText(g.type === 'frames' ? `${Math.floor((100 * g.have) / g.need)}%` : `${g.have} / ${g.need}`, x + w - 16, ty);
      ctx.textAlign = 'left';
      ty += 20;
    }
    ctx.restore();
  }

  function drawBanner(text, sub) {
    ctx.save();
    ctx.fillStyle = 'rgba(14,10,23,0.6)';
    ctx.fillRect(0, H / 2 - 50, W, 100);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = UI.white;
    ctx.font = `56px ${DISPLAY}`;
    ctx.fillText(text, W / 2, H / 2 - 6);
    if (sub) { ctx.font = `14px ${FONT}`; ctx.fillStyle = DIM; ctx.fillText(sub, W / 2, H / 2 + 34); }
    ctx.restore();
  }

  return {
    pausable: true,
    get paused() { return paused; },
    get menuSounds() { return cmd ? 'udlr' : (paused || finished) && 'ud'; },
    get game() { return game; },
    get help() { return cmd ? '' : 'Enter pause (retry, skip, command list)'; },
    step(menu) {
      if (cmd) { if (cmd.step(menu)) cmd = null; return; }
      const list = finished ? FINISHED : paused ? PAUSE : null;
      if (list) {
        for (const m of menu) {
          if (m.up) sel = (sel + list.length - 1) % list.length;
          if (m.down) sel = (sel + 1) % list.length;
          if (m.confirm) { choose(list[sel]); return; }
          if (paused && (m.back || (m.start && !m.escape))) { paused = false; return; }
        }
        return;
      }
      if (menu.some((m) => m.start)) { paused = true; sel = 0; return; }
      const dev = [app.devices.read(0), 0];
      step(game, training.inputs(game, dev), world);
      app.renderer.notice(game, world);
      app.speak?.(game, world); // character voices
      training.afterStep(game);
      if (clear < 0) { mission.update(game); if (mission.done) clear = 0; } else if (++clear >= MISSIONS.clearFrames) next();
    },
    draw() {
      app.renderer.draw(game, world, { ...app.opts, stage, palettes, marks: true });
      if (cmd) { cmd.draw(); return; }
      if (finished) {
        shade(ctx, W, H);
        title(ctx, 'ALL MISSIONS CLEAR', W / 2, 190, 44);
        drawMenu(ctx, FINISHED, sel, W / 2, 256);
        hint(ctx, W, H, 'Up/down and L (J) or Enter');
        return;
      }
      drawCard();
      if (clear >= 0) drawBanner('CLEAR', index + 1 < LESSONS.length ? `Next: ${LESSONS[index + 1].name}` : '');
      if (paused) {
        shade(ctx, W, H);
        title(ctx, 'MISSIONS', W / 2, 170, 44);
        drawMenu(ctx, PAUSE, sel, W / 2, 236);
        hint(ctx, W, H, 'Up/down and L (J) or Enter');
      }
    },
  };
}
