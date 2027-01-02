// Mission mode: the basic mechanics, one lesson at a time, against the training dummy. Each lesson sets the dummy up
// (training.js settings) and a card says what to do; src/ui/missions.js counts the goals. A cleared lesson shows
// CLEAR, then the next one starts. Lessons are data: data/system/missions.json. Never touches the rules.
import { step } from '../../core/game.js';
import { createTraining, defaultSettings } from '../training/training.js';
import { createMission, lessonSettings, MISSIONS } from '../missions.js';
import { createTrial, trialSettings, trialsFor, TRIALS } from '../trials.js';
import { px } from '../../core/fixed.js';
import { createCommandPage } from './command-page.js';
import { drawMenu, shade, title, hint, FONT, DISPLAY, INK, DIM, GOLD, UI } from './common.js';

const FINISHED = ['PLAY AGAIN', 'CHARACTER SELECT', 'MAIN MENU'];
const NONE = ['CHARACTER SELECT', 'MAIN MENU'];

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

// trials: true = combo trials (Jay, Dec 31): the lessons are the picked character's trials (data/system/trials.json,
// checked by src/ui/trials.js), the card lists the combo's steps, and a dropped combo puts both fighters back.
export function createMissionScreen(app, { picks, stage = app.stage, lesson = 0, trials = false }) {
  const { ctx, W, H } = app;
  const LESSONS = trials ? trialsFor(picks[0].id) : MISSIONS.lessons;
  const WORD = trials ? 'TRIAL' : 'LESSON';
  const PAUSE = ['RESUME', `RETRY ${WORD}`, `SKIP ${WORD}`, 'COMMAND LIST', 'CHARACTER SELECT', 'MAIN MENU'];
  const CLEAR_FRAMES = trials ? TRIALS.clearFrames : MISSIONS.clearFrames;
  let again = -1; // trials: frames until the fighters are put back after a dropped combo (-1 = not waiting)
  const world = app.makeWorld(app.chars[picks[0].id], app.chars[picks[1].id], null, picks.map((p) => p.awk ?? -1));
  const palettes = picks.map((p) => p.pal);
  let index = Math.max(0, Math.min(lesson, LESSONS.length - 1));
  let training = null;
  let mission = null;
  let game = null;
  let clear = -1; // frames since the lesson was cleared (-1 = not yet)
  let finished = false;
  let paused = false;
  let sel = 0;
  let cmd = null;

  /** The fighters at their starting places (a trial's own distance apart, when it gives one). */
  function place() {
    game = training.newGame();
    const gap = trials ? LESSONS[index]?.gap : null;
    if (gap != null) { game.players[0].x = -px(gap / 2); game.players[1].x = px(gap / 2); }
    again = -1;
  }
  function start(i) {
    index = i;
    const L = LESSONS[i] ?? { goals: [], steps: [] }; // (a character with no trials yet: an idle dummy behind the notice)
    training = createTraining(world, trials ? trialSettings(defaultSettings(), L) : lessonSettings(defaultSettings(), L));
    mission = trials ? createTrial(world, L) : createMission(world, L);
    place();
    clear = -1;
    finished = !LESSONS.length;
  }
  app.opts.boxes = false;
  app.opts.meter = false;
  app.time.speedIndex = 0;
  start(index);

  const next = () => { if (index + 1 < LESSONS.length) start(index + 1); else { finished = true; sel = 0; } };

  function choose(item) {
    if (item === 'RESUME') paused = false;
    else if (item.startsWith('RETRY')) { start(index); paused = false; }
    else if (item.startsWith('SKIP')) { next(); paused = false; }
    else if (item === 'PLAY AGAIN') start(0);
    else if (item === 'COMMAND LIST') cmd = createCommandPage(app, picks, 0);
    else if (item === 'CHARACTER SELECT') app.go('select', { mode: trials ? 'trial' : 'mission', last: picks, stageId: stage.id });
    else app.go('title', { index: trials ? 4 : 3 });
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

  /** Trials: the combo's steps down the right side, the one to do next marked, with the tip under them. */
  function drawSteps() {
    const L = LESSONS[index];
    const w = 232, x = W - w - 14, y = 96; // on the right: your combo counter is on the left
    ctx.save();
    ctx.font = `12px ${FONT}`;
    const tip = wrap(ctx, L.text, w - 28);
    const h = 58 + mission.steps.length * 19 + 10 + tip.length * 15 + 12;
    ctx.fillStyle = 'rgba(14,10,23,0.8)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = UI.coral;
    ctx.fillRect(x, y, 4, h);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = DIM;
    ctx.fillText(`TRIAL ${index + 1} / ${LESSONS.length}`, x + 14, y + 19);
    ctx.fillStyle = UI.white;
    ctx.font = `19px ${DISPLAY}`;
    ctx.fillText(L.name.toUpperCase(), x + 14, y + 43);
    let ty = y + 66;
    mission.steps.forEach((s, i) => {
      const now = i === mission.at && clear < 0;
      if (now) { ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(x + 4, ty - 14, w - 4, 19); }
      ctx.font = `${now ? 'bold ' : ''}14px ${FONT}`;
      ctx.fillStyle = s.done ? UI.lavender : now ? UI.white : s.note ? DIM : INK;
      ctx.fillText(`${s.done ? '✔' : now ? '▶' : '·'}  ${s.show}`, x + 14, ty);
      if (s.name) { ctx.font = `12px ${FONT}`; ctx.fillStyle = s.done ? UI.lavender : GOLD; ctx.textAlign = 'right'; ctx.fillText(s.name, x + w - 12, ty); ctx.textAlign = 'left'; }
      ty += 19;
    });
    ty += 8;
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = DIM;
    tip.forEach((ln, i) => ctx.fillText(ln, x + 14, ty + i * 15));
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
    get trial() { return trials ? mission : null; }, // (for tools and tests)
    step(menu) {
      if (cmd) { if (cmd.step(menu)) cmd = null; return; }
      const list = finished ? (LESSONS.length ? FINISHED : NONE) : paused ? PAUSE : null;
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
      if (clear < 0) {
        mission.update(game);
        if (mission.done) clear = 0;
        else if (trials) {
          // A dropped combo: both fighters go back to where the trial starts, a moment later.
          if (mission.failed) again = TRIALS.resetFrames;
          else if (again > 0 && mission.at > 0) again = -1; // (already trying again)
          else if (again > 0 && --again === 0) place();
        }
      } else if (++clear >= CLEAR_FRAMES) next();
    },
    draw() {
      app.renderer.draw(game, world, { ...app.opts, labels: false, stage, palettes, marks: true }); // (no state names over the fighters here)
      if (cmd) { cmd.draw(); return; }
      if (finished) {
        shade(ctx, W, H);
        title(ctx, !LESSONS.length ? 'NO TRIALS YET' : trials ? 'ALL TRIALS CLEAR' : 'ALL MISSIONS CLEAR', W / 2, 190, 44);
        drawMenu(ctx, LESSONS.length ? FINISHED : NONE, sel, W / 2, 256);
        hint(ctx, W, H, 'Up/down and L (J) or Enter');
        return;
      }
      if (trials) drawSteps(); else drawCard();
      if (clear >= 0) drawBanner('CLEAR', index + 1 < LESSONS.length ? `Next: ${LESSONS[index + 1].name}` : '');
      if (paused) {
        shade(ctx, W, H);
        title(ctx, trials ? 'TRIALS' : 'MISSIONS', W / 2, 170, 44);
        drawMenu(ctx, PAUSE, sel, W / 2, 236);
        hint(ctx, W, H, 'Up/down and L (J) or Enter');
      }
    },
  };
}
