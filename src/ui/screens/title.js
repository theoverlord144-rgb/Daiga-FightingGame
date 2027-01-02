// Title screen. The first time the game starts it plays the opening: the key art fades in, the DAIGA logo slashes
// onto it, the tagline wipes in, then "press any button". A press brings in the main menu (slash bars, bottom-left
// under the logo). Coming back from another screen goes straight to the menu. The art is the owner's layers,
// described by data/ui/title.json. Drawing only; timings are in game frames (60 a second).
import { drawMenu, hintBar, title, FONT, DIM, UI } from './common.js';
import { uiData, uiPicture } from './ui-art.js';

const ITEMS = [
  { label: 'VERSUS', go: ['sides', {}], text: 'Fight a friend on this machine.' },
  { label: 'VERSUS CPU', go: ['select', { mode: 'cpu' }], text: 'Fight the computer.' },
  { label: 'TRAINING', go: ['select', { mode: 'training' }], text: 'Practice combos with frame data, input display and dummy settings.' },
  { label: 'MISSIONS', go: ['select', { mode: 'mission' }], text: 'Learn the basics, one lesson at a time.' },
  { label: 'TRIALS', go: ['select', { mode: 'trial' }], text: 'Combo trials for each fighter, easiest first.' },
  { label: 'SETTINGS', go: ['settings', {}], text: 'Rounds, round timer, CPU level and button controls.' },
];
// The box editor saves into the character files through the dev server (npm run dev); in the web version its
// SAVE downloads the edited file instead.
ITEMS.push({ label: 'BOX EDITOR', go: ['editor', {}], text: 'Edit hitboxes, hit settings, cancels and effects.' });

// The opening's timeline, in frames from the start.
const T = {
  bgIn: 40, // the art fades in from black
  zoom: 150, // and settles from a slight push-in
  logo: 30, // the logo starts its slash
  logoLen: 16,
  tagline: 56,
  taglineLen: 22,
  press: 90, // "press any button" appears; the opening counts as done
};
const MENU_X = 48;
const MENU_Y = 290;

const LAYOUT = uiData('title.json');
const picture = uiPicture;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const outCubic = (v) => 1 - (1 - v) ** 3;
const outBack = (v) => 1 + 2.2 * (v - 1) ** 3 + 1.2 * (v - 1) ** 2;

let openingPlayed = false; // the opening plays once per run of the game

export function createTitleScreen(app, { index } = {}) {
  const { ctx, W, H } = app;
  const firstRun = index === undefined && !openingPlayed;
  openingPlayed = true;
  let phase = firstRun ? 'opening' : 'menu'; // opening → press → menu
  let t = firstRun ? 0 : T.press + T.zoom; // frames since the opening began
  let menuT = 0; // frames since the menu appeared
  let sel = index ?? 0;
  app.devices.setSeats(null); // back at the title: every device steers the menus again

  return {
    help: '',
    get menuSounds() { return phase === 'menu' ? 'ud' : phase === 'press' ? 'title' : false; },
    step(menu) {
      t++;
      menuT++;
      for (const m of menu) {
        const any = m.confirm || m.start || m.back;
        if (phase === 'opening') {
          if (any) { t = Math.max(t, T.press); phase = 'press'; } // skip to the end of the opening
          continue;
        }
        if (phase === 'press') {
          if (m.confirm || m.start) { phase = 'menu'; menuT = 0; }
          continue;
        }
        if (m.up) sel = (sel + ITEMS.length - 1) % ITEMS.length;
        if (m.down) sel = (sel + 1) % ITEMS.length;
        if (m.back && !m.confirm) { phase = 'press'; continue; }
        if (m.confirm || (m.start && !m.escape)) { app.go(...ITEMS[sel].go); return; }
      }
      if (phase === 'opening' && t >= T.press) phase = 'press';
    },
    draw() {
      const k = LAYOUT ? H / LAYOUT.source.h : 1;
      const bg = picture(LAYOUT?.background);
      const logo = picture(LAYOUT?.logo?.image);
      const tag = picture(LAYOUT?.tagline?.image);
      const landed = t - (T.logo + T.logoLen); // frames since the logo hit
      const shake = landed >= 0 && landed < 12 ? (1 - landed / 12) * 4 : 0;

      ctx.fillStyle = UI.abyss;
      ctx.fillRect(0, 0, W, H);
      ctx.save();
      if (shake) ctx.translate(Math.sin(t * 2.3) * shake, Math.cos(t * 3.1) * shake * 0.6);

      // Background: fade in, settle from a 6% push-in towards the middle of the screen.
      if (bg) {
        const z = 1 + 0.06 * (1 - outCubic(clamp01(t / T.zoom)));
        ctx.globalAlpha = clamp01(t / T.bgIn);
        ctx.drawImage(bg, (W / 2) * (1 - z), (H / 2) * (1 - z), LAYOUT.source.w * k * z, H * z);
        ctx.globalAlpha = 1;
      } else {
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#1d1430');
        g.addColorStop(1, UI.abyss);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }

      // Darken the bottom (for the prompt and hint bar) and, once the menu is up, the left (for the bars).
      let g = ctx.createLinearGradient(0, H - 150, 0, H);
      g.addColorStop(0, 'rgba(14,10,23,0)');
      g.addColorStop(1, 'rgba(14,10,23,0.85)');
      ctx.fillStyle = g;
      ctx.fillRect(0, H - 150, W, 150);
      const menuIn = phase === 'menu' ? outCubic(clamp01(menuT / 14)) : 0;
      if (menuIn > 0) {
        ctx.globalAlpha = menuIn;
        g = ctx.createLinearGradient(0, 0, W, 0);
        g.addColorStop(0, 'rgba(14,10,23,0.8)');
        g.addColorStop(0.3, 'rgba(14,10,23,0.45)');
        g.addColorStop(0.52, 'rgba(14,10,23,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = 1;
      }

      // Logo: slashes in from the left, revealed along a slanted edge, then a white hit flash and a slow glow.
      if (logo) {
        const L = LAYOUT.logo;
        const x = L.x * k, y = L.y * k, w = L.w * k, h = L.h * k;
        const p = clamp01((t - T.logo) / T.logoLen);
        if (p > 0) {
          const slide = (1 - outBack(p)) * -140;
          const edge = x - 60 + (w + 160) * outCubic(p); // the wipe's leading edge
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(x - 200, y - 20);
          ctx.lineTo(edge + 70, y - 20);
          ctx.lineTo(edge - 70, y + h + 20);
          ctx.lineTo(x - 200, y + h + 20);
          ctx.clip();
          ctx.translate(x + slide + w / 2, y + h / 2);
          ctx.transform(1, 0, -0.35 * (1 - p), 1, 0, 0);
          ctx.globalAlpha = clamp01(p * 3);
          ctx.drawImage(logo, -w / 2, -h / 2, w, h);
          ctx.restore();
          const flash = landed >= 0 ? Math.max(0, 0.9 - landed / 16) : 0;
          const glow = landed >= 0 ? 0.08 + 0.06 * Math.sin(t / 45) : 0;
          if (flash + glow > 0) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = Math.min(1, flash + glow);
            ctx.drawImage(logo, x, y, w, h);
            ctx.restore();
          }
        }
      } else if (t >= T.logo) {
        title(ctx, 'DAIGA', 200, 130, 96, UI.coral);
      }

      // Tagline: wipes in left to right with a small slide.
      if (tag) {
        const L = LAYOUT.tagline;
        const p = outCubic(clamp01((t - T.tagline) / T.taglineLen));
        if (p > 0) {
          const x = L.x * k, y = L.y * k, w = L.w * k, h = L.h * k;
          ctx.save();
          ctx.beginPath();
          ctx.rect(x - 10, y - 10, (w + 20) * p, h + 20);
          ctx.clip();
          ctx.globalAlpha = p;
          ctx.drawImage(tag, x - 20 * (1 - p), y, w, h);
          ctx.restore();
        }
      } else if (t >= T.tagline) {
        ctx.font = `600 16px ${FONT}`;
        ctx.fillStyle = DIM;
        ctx.textAlign = 'center';
        ctx.fillText('THE FIGHTING GAME', 200, 162);
      }
      // A quick coral flash over the whole screen when the logo lands.
      if (landed >= 0 && landed < 10) {
        ctx.fillStyle = `rgba(238,133,129,${0.22 * (1 - landed / 10)})`;
        ctx.fillRect(0, 0, W, H);
      }
      ctx.restore();

      if (phase === 'press') {
        const since = t - T.press;
        ctx.save();
        ctx.globalAlpha = clamp01(since / 20) * (0.55 + 0.45 * Math.cos(since / 22));
        ctx.font = `600 14px ${FONT}`;
        ctx.letterSpacing = '5px';
        ctx.textAlign = 'center';
        ctx.fillStyle = UI.white;
        ctx.shadowColor = 'rgba(238,133,129,0.8)';
        ctx.shadowBlur = 10;
        ctx.fillText('PRESS ANY BUTTON', W / 2, H - 56);
        ctx.restore();
      }

      if (phase === 'menu') {
        drawMenu(ctx, ITEMS, sel, MENU_X, MENU_Y, { width: 220, gap: 31, align: 'left', enter: menuT });
        ctx.save();
        ctx.translate(0, (1 - menuIn) * 34);
        hintBar(ctx, W, H, {
          label: ITEMS[sel].label,
          text: ITEMS[sel].text,
          keys: [['J', 'Select'], ['K', 'Back'], ['F1', 'Controls']],
        });
        ctx.restore();
      }
    },
  };
}
