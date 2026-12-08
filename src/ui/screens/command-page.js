// The command list page, opened from the pause menu of a match or training. Drawing and menu input only: the list
// itself comes from ../command-list.js, the demonstration from ../command-demo.js. Up / down picks a move (the list
// scrolls with it) and the panel on the right shows it being done, every version in turn; left / right switches
// between the two fighters. Inputs are drawn as icons: arrows for directions (as if facing right), coloured buttons.
import { commandList } from '../command-list.js';
import { createDemo } from '../command-demo.js';
import { CHAR_SOURCES } from '../boot.js';
import { createFightRenderer } from '../../render/fight-renderer.js';
import { shade, hintBar, FONT, DISPLAY, UI } from './common.js';

const ROW = 22; // px per line
const TOP = 112;
const SHOWN = 16; // lines on screen at once
const LEFT = 40;
const LIST_R = 520; // right edge of the list
const INPUT_X = LEFT + 236; // where the input icons start
const PANEL = { x: 548, y: 92, w: 372, h: 300 }; // the demonstration
const K = PANEL.h / 540; // the fight is drawn at this size inside the panel

export const BUTTON_COLOURS = { L: '#7fb3ff', M: '#ffd36b', H: '#ee8581', S: '#c69cff', R: '#7fe0b0' };
// Numpad direction → arrow angle (radians, screen y down), as if facing right.
const ANGLE = { 6: 0, 3: Math.PI / 4, 2: Math.PI / 2, 1: (3 * Math.PI) / 4, 4: Math.PI, 7: (-3 * Math.PI) / 4, 8: -Math.PI / 2, 9: -Math.PI / 4 };

/** One direction icon centred at (x, y): a ring with an arrow; a held direction (a charge) has a coral ring. */
function drawDir(ctx, x, y, d, hold, r) {
  ctx.save();
  ctx.fillStyle = UI.violet;
  ctx.strokeStyle = hold ? UI.coral : UI.haze;
  ctx.lineWidth = hold ? 2 : 1.5;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.translate(x, y);
  ctx.rotate(ANGLE[d] ?? 0);
  ctx.fillStyle = UI.white;
  const s = r / 9;
  ctx.beginPath();
  ctx.moveTo(6.5 * s, 0);
  ctx.lineTo(0.5 * s, -5 * s);
  ctx.lineTo(0.5 * s, -2 * s);
  ctx.lineTo(-6 * s, -2 * s);
  ctx.lineTo(-6 * s, 2 * s);
  ctx.lineTo(0.5 * s, 2 * s);
  ctx.lineTo(0.5 * s, 5 * s);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** One button icon centred at (x, y): a coloured disc with its letter. */
function drawButton(ctx, x, y, b, r) {
  ctx.save();
  ctx.fillStyle = BUTTON_COLOURS[b] ?? UI.mist;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = UI.abyss;
  ctx.font = `800 ${Math.round(r * 1.15)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(b, x, y + 0.5);
  ctx.restore();
}

function drawText(ctx, x, y, text, size, colour) {
  ctx.save();
  ctx.font = `700 ${size}px ${FONT}`;
  ctx.fillStyle = colour;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
  const w = ctx.measureText(text).width;
  ctx.restore();
  return w;
}

/** A row's input as icons from (x, y = the middle line); r = icon radius. Returns the width drawn. */
export function drawInput(ctx, x, y, row, r = 8) {
  const x0 = x, gap = r * 2 + 3;
  if (row.air) {
    // done in the air: an AIR label, then the rest
    x += drawText(ctx, x, y, 'AIR', r * 1.2, UI.lavender) + 5;
  }
  for (const { d, hold } of row.dirs) { drawDir(ctx, x + r, y, d, hold, r); x += gap; }
  if (row.dirs.length) x += 3;
  row.buttons.forEach((set, i) => {
    if (i) x += drawText(ctx, x + 2, y, '/', r * 1.3, UI.mist) + 6;
    set.split('+').forEach((b, j) => {
      if (j) x += drawText(ctx, x, y, '+', r * 1.3, UI.mist) + 2;
      drawButton(ctx, x + r, y, b, r);
      x += gap;
    });
  });
  return x - x0;
}

/** `picks` = the two fighters' ids; `side` = whose list opens first. `step(menu)` returns true when the page closes. */
export function createCommandPage(app, picks, side = 0) {
  const { ctx, W, H } = app;
  const renderer = createFightRenderer(ctx, W, H); // its own: the paused fight's camera and effects stay as they were
  const world = [0, 1].map((i) => app.makeWorld(app.chars[picks[i].id], app.chars[picks[1 - i].id], null));
  const pages = picks.map((p) => {
    const def = app.chars[p.id];
    const lines = [];
    for (const g of commandList(CHAR_SOURCES[p.id]?.file, def)) {
      if (lines.length) lines.push(null); // a gap between groups
      lines.push({ head: g.title.toUpperCase() });
      for (const r of g.rows) lines.push(r);
    }
    return { id: p.id, def, name: String(def.name ?? p.id).toUpperCase(), lines };
  });
  const rows = (pg) => pg.lines.map((l, i) => (l && !l.head ? i : -1)).filter((i) => i >= 0);
  let at = rows(pages[side])[0] ?? 0; // the picked line
  let top = 0;
  let demo = null;
  const max = () => Math.max(0, pages[side].lines.length - SHOWN);

  function pick(line) {
    at = line;
    if (at < top + 1) top = Math.max(0, at - 1); // keep its group heading in view near the top
    if (at > top + SHOWN - 1) top = Math.min(max(), at - SHOWN + 1);
    const pg = pages[side], row = pg.lines[at];
    demo = row ? createDemo({ world: world[side], def: pg.def, moves: row.moves, buttons: row.buttons, file: CHAR_SOURCES[pg.id]?.file }) : null;
  }
  pick(at);

  function drawDemo() {
    const P = PANEL;
    ctx.save();
    ctx.fillStyle = UI.abyss;
    ctx.fillRect(P.x, P.y, P.w, P.h);
    ctx.beginPath();
    ctx.rect(P.x, P.y, P.w, P.h);
    ctx.clip();
    if (demo) {
      ctx.translate(P.x + (P.w - W * K) / 2, P.y);
      ctx.scale(K, K);
      renderer.draw(demo.game, demo.world, { hud: false, zoom: false, labels: false, boxes: false, combo: false });
    }
    ctx.restore();
    ctx.strokeStyle = UI.haze;
    ctx.lineWidth = 2;
    ctx.strokeRect(P.x + 1, P.y + 1, P.w - 2, P.h - 2);
    const row = pages[side].lines[at];
    if (!row) return;
    // Under the panel: the move, its input big, and which version is playing.
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `400 22px ${DISPLAY}`;
    ctx.fillStyle = UI.white;
    ctx.fillText(row.name.toUpperCase(), P.x, P.y + P.h + 34);
    drawInput(ctx, P.x, P.y + P.h + 60, row, 11);
    ctx.textBaseline = 'alphabetic';
    if (row.tag) {
      ctx.textAlign = 'right';
      ctx.font = `600 13px ${FONT}`;
      ctx.fillStyle = UI.coral;
      ctx.fillText(row.tag, P.x + P.w, P.y + P.h + 34);
    }
    if (demo?.label) {
      ctx.textAlign = 'right';
      ctx.font = `600 13px ${FONT}`;
      ctx.fillStyle = UI.mist;
      ctx.fillText(`showing: ${demo.label}`, P.x + P.w, P.y + P.h + 64);
    }
  }

  return {
    step(menu) {
      for (const m of menu) {
        if (m.back || m.start) return true;
        if (m.left || m.right) { side = 1 - side; top = 0; pick(rows(pages[side])[0] ?? 0); }
        const list = rows(pages[side]), k = list.indexOf(at);
        if (m.up && k > 0) pick(list[k - 1]);
        if (m.down && k < list.length - 1) pick(list[k + 1]);
      }
      if (demo) { demo.step(); renderer.notice(demo.game, demo.world); }
      return false;
    },
    draw() {
      const page = pages[side];
      shade(ctx, W, H, 0.86);
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
      ctx.font = `400 30px ${DISPLAY}`;
      ctx.fillStyle = UI.white;
      ctx.fillText('COMMAND LIST', LEFT, 62);
      ctx.textAlign = 'right';
      ctx.font = `400 22px ${DISPLAY}`;
      ctx.fillStyle = UI.coral;
      ctx.fillText(`◀  P${side + 1}  ${page.name}  ▶`, PANEL.x + PANEL.w, 62);
      ctx.fillStyle = UI.haze;
      ctx.fillRect(LEFT, 76, PANEL.x + PANEL.w - LEFT, 2);

      for (let i = 0; i < SHOWN; i++) {
        const line = page.lines[top + i];
        if (!line) continue;
        const y = TOP + i * ROW;
        if (line.head) {
          ctx.textAlign = 'left';
          ctx.textBaseline = 'alphabetic';
          ctx.font = `400 15px ${DISPLAY}`;
          ctx.fillStyle = UI.lavender;
          ctx.fillText(line.head, LEFT, y);
          continue;
        }
        const picked = top + i === at;
        if (picked) {
          ctx.fillStyle = UI.haze;
          ctx.fillRect(LEFT + 4, y - 15, LIST_R - LEFT - 4, ROW - 2);
          ctx.fillStyle = UI.coral;
          ctx.fillRect(LEFT + 4, y - 15, 3, ROW - 2);
        }
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.font = `600 14px ${FONT}`;
        ctx.fillStyle = picked ? UI.white : UI.mist;
        ctx.fillText(line.name, LEFT + 14, y);
        drawInput(ctx, INPUT_X, y - 5, line, 8);
        if (line.tag) {
          ctx.textAlign = 'right';
          ctx.textBaseline = 'alphabetic';
          ctx.font = `600 12px ${FONT}`;
          ctx.fillStyle = UI.coral;
          ctx.fillText(line.tag, LIST_R - 6, y);
        }
      }
      // Where the window sits in the whole list.
      if (max() > 0) {
        const trackH = SHOWN * ROW;
        const barH = Math.max(20, Math.round((trackH * SHOWN) / page.lines.length));
        ctx.fillStyle = UI.haze;
        ctx.fillRect(LIST_R + 8, TOP - 14, 3, trackH);
        ctx.fillStyle = UI.mist;
        ctx.fillRect(LIST_R + 8, TOP - 14 + Math.round(((trackH - barH) * top) / max()), 3, barH);
      }
      drawDemo();
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.font = `500 12px ${FONT}`;
      ctx.fillStyle = UI.mist;
      ctx.fillText('Arrows are directions as if facing right: turn them round when you face left.   AIR = done in the air.', LEFT, H - 54);
      hintBar(ctx, W, H, { label: 'COMMANDS', text: page.name, keys: [['↑↓', 'Pick a move'], ['←→', 'Other fighter'], ['M', 'Back']] });
    },
  };
}
