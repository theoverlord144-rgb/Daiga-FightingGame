// The command list page, opened from the pause menu of a match or training. Drawing and menu input only: the list
// itself comes from ../command-list.js. Left / right switches between the two fighters, up / down scrolls.
import { commandList } from '../command-list.js';
import { CHAR_SOURCES } from '../boot.js';
import { shade, hintBar, FONT, DISPLAY, UI } from './common.js';

const ROW = 22; // px per line
const TOP = 112;
const SHOWN = 16; // lines on screen at once
const LEFT = 190;
const RIGHT = 770;

/** `picks` = the two fighters' ids; `side` = whose list opens first. `step(menu)` returns true when the page closes. */
export function createCommandPage(app, picks, side = 0) {
  const { ctx, W, H } = app;
  const pages = picks.map((p) => {
    const def = app.chars[p.id];
    const lines = [];
    for (const g of commandList(CHAR_SOURCES[p.id]?.file, def)) {
      if (lines.length) lines.push(null); // a gap between groups
      lines.push({ head: g.title.toUpperCase() });
      for (const r of g.rows) lines.push(r);
    }
    return { name: String(def.name ?? p.id).toUpperCase(), lines };
  });
  let top = 0;
  const max = () => Math.max(0, pages[side].lines.length - SHOWN);

  return {
    step(menu) {
      for (const m of menu) {
        if (m.back || m.start) return true;
        if (m.left || m.right) { side = 1 - side; top = 0; }
        if (m.up) top = Math.max(0, top - 1);
        if (m.down) top = Math.min(max(), top + 1);
      }
      return false;
    },
    draw() {
      const page = pages[side];
      shade(ctx, W, H, 0.82);
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
      ctx.font = `400 30px ${DISPLAY}`;
      ctx.fillStyle = UI.white;
      ctx.fillText('COMMAND LIST', LEFT, 62);
      ctx.textAlign = 'right';
      ctx.font = `400 22px ${DISPLAY}`;
      ctx.fillStyle = UI.coral;
      ctx.fillText(`◀  P${side + 1}  ${page.name}  ▶`, RIGHT, 62);
      ctx.fillStyle = UI.haze;
      ctx.fillRect(LEFT, 76, RIGHT - LEFT, 2);

      for (let i = 0; i < SHOWN; i++) {
        const line = page.lines[top + i];
        if (!line) continue;
        const y = TOP + i * ROW;
        if (line.head) {
          ctx.textAlign = 'left';
          ctx.font = `400 15px ${DISPLAY}`;
          ctx.fillStyle = UI.lavender;
          ctx.fillText(line.head, LEFT, y);
          continue;
        }
        ctx.textAlign = 'left';
        ctx.font = `600 14px ${FONT}`;
        ctx.fillStyle = UI.white;
        ctx.fillText(line.name, LEFT + 14, y);
        ctx.font = `700 14px ${FONT}`;
        ctx.fillStyle = UI.periwinkle;
        ctx.fillText(line.input, LEFT + 300, y);
        if (line.tag) {
          ctx.textAlign = 'right';
          ctx.font = `600 12px ${FONT}`;
          ctx.fillStyle = UI.coral;
          ctx.fillText(line.tag, RIGHT, y);
        }
      }
      // Where the window sits in the whole list.
      if (max() > 0) {
        const trackH = SHOWN * ROW;
        const barH = Math.max(20, Math.round((trackH * SHOWN) / page.lines.length));
        ctx.fillStyle = UI.haze;
        ctx.fillRect(RIGHT + 14, TOP - 14, 3, trackH);
        ctx.fillStyle = UI.mist;
        ctx.fillRect(RIGHT + 14, TOP - 14 + Math.round(((trackH - barH) * top) / max()), 3, barH);
      }
      ctx.textAlign = 'left';
      ctx.font = `500 12px ${FONT}`;
      ctx.fillStyle = UI.mist;
      ctx.fillText('Numbers are directions facing right: 2 down, 4 back, 6 forward, 236 = down, down-forward, forward.   j. = in the air', LEFT, H - 54);
      hintBar(ctx, W, H, { label: 'COMMANDS', text: page.name, keys: [['↑↓', 'Scroll'], ['←→', 'Other fighter'], ['M', 'Back']] });
    },
  };
}
