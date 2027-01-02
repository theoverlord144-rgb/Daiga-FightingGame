// Character select. Each side moves a cursor over the cast, picks a colour, and confirms.
// Versus: each player picks their own. Versus CPU and Training: Player 1 picks both (their own, then the opponent).
// Look (owner, Dec 4-5 2026): the key art behind, each side's fighter (full-body art) over a brush-slash shape (P1 left,
// P2 right and mirrored), VS between them, the roster as slanted portrait tiles along the bottom. Who is shown and
// in what order comes from data/ui/select.json; without it (plain Node) the whole cast is shown. Drawing only.
import { drawPortrait, hintBar, FONT, DISPLAY, UI } from './common.js';
import { uiData, uiFont, uiPicture } from './ui-art.js';
import { createAwakeningDemo } from '../awakening-demo.js';

const MODE_NAMES = { versus: 'VERSUS', cpu: 'VERSUS CPU', training: 'TRAINING', mission: 'MISSIONS', trial: 'TRIALS' };
const SIDE = [
  { color: UI.coral, glow: 'rgba(238,133,129,0.9)', tint: 'rgba(238,133,129,' },
  { color: UI.periwinkle, glow: 'rgba(167,180,244,0.9)', tint: 'rgba(167,180,244,' },
];
const LAYOUT = uiData('select.json');
// The bold display font on this screen (owner, Dec 5): Brunson Rough, from data/ui/fonts/; Anton / Impact until it loads.
const BOLD = `'Brunson Rough', ${DISPLAY}`;
const VS_W = 300; // game px wide for the VS art (select.json `vs`)
const DEV = !!import.meta.env?.DEV;

// Layout, in game pixels (960 x 540).
const PANEL = { top: 50, bottom: 372, right: 462, slant: 60 }; // P1's panel; P2's is the mirror image
// The fighter's full-body art: height, nudge right, and how far its feet sit below the frame's bottom line.
const FIGHTER_H = 330;
const FIGHTER_X = 0;
const FIGHTER_DROP = 6;
// The brush-slash shape behind each fighter: width and nudge, in game px.
const SHAPE = { image: 'select-fighter-shape.png', w: 520, x: 0, y: 20 };
// The name bar: its width in game px, and where the name and the small line sit (fractions of the picture).
// The name bar, in game px: size and slant; where the name and the small line sit (fractions of its width / height);
// artH = the height of a hand-lettered name.
const NAME_BAR = { w: 360, h: 40, lift: 14, name: [0.06, 0.5], sub: [0.08, 1.5], artH: 56 }; // lift: how far the name sits above the frame's bottom edge
const TILE = { y: 436, w: 104, h: 62, gap: 10, slant: 14 };
const SLIDE_IN = 12; // frames for a new fighter to slide onto the panel
const FLASH = 14; // frames of the confirm flash
// The Awakening card (Jay, Dec 30): a square window showing the Awakening being used, its explanation under it;
// left / right turns to the next card like a page. y = its top; win = the square's side; flip = frames a page turn takes;
// zoom = the size the fight is drawn at inside the square; floor = px of floor shown under the fighters' feet line.
const CARD = { w: 240, y: 50, head: 36, win: 224, text: 62, foot: 22, edge: 20, flip: 10, zoom: 0.6, peek: 14 }; // zoom: unless the Awakening's demo.view gives its own

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const outCubic = (v) => 1 - (1 - v) ** 3;

/**
 * The fighters to show, in order: select.json's slots (then, on the dev server, the rest of the cast except `hidden`).
 * A slot whose character file doesn't exist yet is shown locked ("coming soon"): it can be looked at, not picked.
 */
function buildRoster(cast) {
  if (!LAYOUT) return cast.map((c) => ({ ...c, name: displayName(c.def) }));
  const listed = LAYOUT.slots.map((slot) => {
    const c = cast.find((e) => e.id === slot.id);
    return { ...(c ?? { id: slot.id, def: null, test: false }), locked: !c, name: slot.name, portrait: slot.portrait, focus: slot.focus, nameArt: slot.nameArt, fighter: slot.fighter, fighterScale: slot.fighterScale ?? 1 };
  });
  const hidden = LAYOUT.hidden ?? [];
  const rest = DEV
    ? cast.filter((c) => !listed.some((l) => l.id === c.id) && !hidden.includes(c.id)).map((c) => ({ ...c, name: displayName(c.def) }))
    : [];
  return listed.some((l) => !l.locked) ? [...listed, ...rest] : cast.map((c) => ({ ...c, name: displayName(c.def) }));
}
const paletteCount = (c) => c.def?.palettes.colors.length ?? 1;
const displayName = (def) => def.name.replace(' (engine test)', '').toUpperCase();

function para(ctx, x, y, w, h, s) {
  ctx.beginPath();
  ctx.moveTo(x + s, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w - s, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
}

function leanText(ctx, text, x, y, { font, color, align = 'left', shadow = null }) {
  ctx.save();
  ctx.translate(x, y);
  ctx.transform(1, 0, -0.18, 1, 0, 0);
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (shadow) { ctx.shadowColor = shadow; ctx.shadowBlur = 10; }
  ctx.fillStyle = color;
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

export function createSelectScreen(app, { mode = 'versus', last = null, stageId = null } = {}) {
  const { ctx, W, H } = app;
  uiFont('Brunson Rough', 'brunson-rough.ttf');
  const cast = buildRoster(app.cast); // [{ id, def, test, name, portrait?, focus? }]
  let t = 0;
  const sides = [0, 1].map((i) => {
    const prev = last?.[i];
    const cursor = prev ? Math.max(0, cast.findIndex((c) => c.id === prev.id)) : 0;
    return { cursor, pal: prev ? prev.pal : i, done: false, movedAt: 0, doneAt: -99, pick: false, awk: -1, flipAt: -99, flipFrom: 0, flipDir: 1, demo: null, rend: null }; // pick: choosing an Awakening; awk: the one chosen // movedAt 0: both slide in as the screen opens
  });
  let wait = -1; // frames after both picked, before moving on
  const oneController = mode !== 'versus';

  function controllerFor(side, menu) {
    if (!oneController) return menu[side];
    // Player 1 picks side 0 first, then side 1 (Player 2's controller can still pick its own side).
    if (side === 0) return sides[0].done ? null : menu[0];
    return sides[0].done ? mergeMenus(menu[0], menu[1]) : menu[1];
  }

  // AWAKENING (Jay, Dec 30): a fighter with Awakenings asks for one right after being picked; the last pick per
  // character is remembered (localStorage toska.awakening.v1).
  const AWK_KEY = 'toska.awakening.v1';
  const awkSaved = () => { try { return JSON.parse(localStorage.getItem(AWK_KEY)) || {}; } catch { return {}; } };
  const awkList = (s) => cast[s.cursor].def?.awakenings ?? [];
  /** The demonstration of side i's highlighted Awakening (none in plain Node, where there is nothing to draw on). */
  function showAwakening(i) {
    const s = sides[i], def = cast[s.cursor].def;
    s.demo = null;
    if (!ctx || !app.makeWorld || !app.fightRenderer || !def?.awakenings?.[s.awk]) return;
    s.rend ??= app.fightRenderer(); // its own: effects and camera of one card never touch the other's
    s.demo = createAwakeningDemo({ world: app.makeWorld(def, def, null, [s.awk, -1]), def, k: s.awk });
  }
  function turnAwakening(i, dir) {
    const s = sides[i], n = awkList(s).length;
    if (n < 2) return;
    s.flipFrom = s.awk; s.flipDir = dir; s.flipAt = t;
    s.awk = (s.awk + n + dir) % n;
    showAwakening(i);
  }
  function confirm(i) {
    const s = sides[i];
    const other = sides[1 - i];
    if (cast[s.cursor].locked) return; // coming soon: can't be picked
    const def = cast[s.cursor].def;
    if (awkList(s).length && !s.pick) {
      if (other.done && cast[other.cursor].id === cast[s.cursor].id && other.pal === s.pal) s.pal = (s.pal + 1) % def.palettes.colors.length; // same fighter, same colours
      s.pick = true;
      const was = awkSaved()[cast[s.cursor].id];
      s.awk = was >= 0 && was < awkList(s).length ? was : 0;
      s.flipAt = -99;
      showAwakening(i);
    } else if (s.pick) {
      s.pick = false; s.demo = null;
      try { localStorage.setItem(AWK_KEY, JSON.stringify({ ...awkSaved(), [cast[s.cursor].id]: s.awk })); } catch { /* no storage */ }
      s.done = true; s.doneAt = t;
      return;
    } else s.awk = -1;
    if (s.pick) { // the voice line plays as the fighter is picked; READY waits for the Awakening
      let l0 = def.art?.voice?.select;
      if (Array.isArray(l0)) l0 = l0[Math.floor(Math.random() * l0.length)];
      if (l0) app.music?.voice?.(def.id, l0, i, { group: 'vo_moment', kind: 'select', trim: def.art.voice.trims?.[l0] ?? 0 });
      return;
    }
    // Same fighter, same colours: move this one to the next colour so the two can be told apart.
    if (other.done && cast[other.cursor].id === cast[s.cursor].id && other.pal === s.pal) s.pal = (s.pal + 1) % def.palettes.colors.length;
    s.done = true;
    s.doneAt = t;
    let line = def.art?.voice?.select; // the character's voice on being picked (a list: one at random)
    if (Array.isArray(line)) line = line[Math.floor(Math.random() * line.length)];
    if (line) app.music?.voice?.(def.id, line, i, { group: 'vo_moment', kind: 'select', trim: def.art.voice.trims?.[line] ?? 0 });
  }

  // AWAKENING: while one is being chosen, its card over the fighter's side (the demonstration, the name, what it
  // changes; the other cards peek out behind); once chosen, just its name.
  function wrapText(text, x, y, w, lh, max) {
    let line = '', n = 0;
    for (const wd of String(text).split(' ')) {
      if (line && ctx.measureText(line + wd).width > w) { ctx.fillText(line.trim(), x, y + n * lh); line = ''; if (++n >= max) return; }
      line += wd + ' ';
    }
    ctx.fillText(line.trim(), x, y + n * lh);
  }
  /** One card's face. live = draw the running demonstration in its window (else the window is dark). */
  function awakeningCard(i, k, x, colour, live) {
    const s = sides[i], list = awkList(s), A = list[k], C = CARD;
    const h = C.head + C.win + C.text + C.foot, wx = x + (C.w - C.win) / 2, wy = C.y + C.head;
    ctx.fillStyle = 'rgba(14,10,23,0.94)';
    ctx.fillRect(x, C.y, C.w, h);
    // The window.
    ctx.save();
    ctx.fillStyle = UI.abyss;
    ctx.fillRect(wx, wy, C.win, C.win);
    ctx.beginPath(); ctx.rect(wx, wy, C.win, C.win); ctx.clip();
    if (live && s.demo && s.rend) {
      const pal = s.pal, foe = (s.pal + 1) % paletteCount(cast[s.cursor]);
      const view = A.demo?.view ?? {}, z = view.zoom ?? C.zoom; // view.x: game px the window looks to the right of the middle
      ctx.translate(wx + C.win / 2 - (W / 2 + (view.x ?? 0)) * z, wy + C.win - H * z + C.peek);
      ctx.scale(z, z);
      s.rend.draw(s.demo.game, s.demo.world, { hud: false, zoom: false, labels: false, boxes: false, combo: false, stinger: false, palettes: [pal, foe] });
    }
    ctx.restore();
    ctx.strokeStyle = colour; ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, C.y + 1, C.w - 2, h - 2);
    ctx.lineWidth = 1; ctx.globalAlpha *= 0.6;
    ctx.strokeRect(wx + 0.5, wy + 0.5, C.win - 1, C.win - 1);
    ctx.globalAlpha /= 0.6;
    // Name, with the page arrows.
    leanText(ctx, A.name.toUpperCase(), x + C.w / 2, C.y + C.head / 2 + 1, { font: `21px ${BOLD}`, color: colour, align: 'center' });
    if (list.length > 1) {
      ctx.font = `700 13px ${FONT}`; ctx.fillStyle = UI.mist; ctx.textBaseline = 'middle';
      ctx.textAlign = 'left'; ctx.fillText('◀', x + 10, C.y + C.head / 2 + 1);
      ctx.textAlign = 'right'; ctx.fillText('▶', x + C.w - 10, C.y + C.head / 2 + 1);
    }
    // What it changes.
    ctx.font = `500 11px ${FONT}`; ctx.fillStyle = UI.white; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    wrapText(A.text ?? '', wx, wy + C.win + 8, C.win, 14, 4);
    // Which card of how many.
    const dy = C.y + h - C.foot / 2 - 1;
    list.forEach((_, d) => {
      ctx.fillStyle = d === k ? colour : 'rgba(246,242,255,0.28)';
      ctx.beginPath(); ctx.arc(x + C.w / 2 + (d - (list.length - 1) / 2) * 14, dy, d === k ? 4 : 3, 0, Math.PI * 2); ctx.fill();
    });
  }
  function awakeningPanel(i) {
    const s = sides[i], list = awkList(s), left = i === 0, C = CARD;
    if (!list.length || (!s.pick && !s.done)) return;
    const colour = cast[s.cursor].def.art?.awakening?.colour ?? UI.white;
    const x = left ? C.edge : W - C.edge - C.w;
    ctx.save();
    ctx.textBaseline = 'middle';
    if (!s.pick) {
      leanText(ctx, '◆ ' + list[s.awk]?.name.toUpperCase(), left ? x + 6 : x + C.w - 6, 66, { font: `16px ${BOLD}`, color: colour, align: left ? 'left' : 'right', shadow: 'rgba(14,10,23,0.95)' });
      ctx.restore();
      return;
    }
    const h = C.head + C.win + C.text + C.foot;
    // The other pages, peeking out behind on both sides.
    if (list.length > 1) for (const dx of [-C.peek, C.peek]) {
      ctx.fillStyle = 'rgba(14,10,23,0.8)';
      ctx.fillRect(x + dx, C.y + 12, C.w, h - 24);
      ctx.globalAlpha = 0.4; ctx.strokeStyle = colour; ctx.lineWidth = 1.5;
      ctx.strokeRect(x + dx + 0.5, C.y + 12.5, C.w - 1, h - 25);
      ctx.globalAlpha = 1;
    }
    // The page turn: the old card closes toward its spine, the new one opens from the other edge.
    const f = clamp01((t - s.flipAt) / C.flip);
    const old = f < 0.5, sx = Math.max(0.02, old ? 1 - f * 2 : outCubic(f * 2 - 1));
    const spine = (s.flipDir > 0) === old ? x : x + C.w;
    ctx.translate(spine, 0); ctx.scale(sx, 1); ctx.translate(-spine, 0);
    awakeningCard(i, old ? s.flipFrom : s.awk, x, colour, !old);
    if (f < 1) { ctx.fillStyle = `rgba(246,242,255,${0.22 * (1 - Math.abs(f * 2 - 1))})`; ctx.fillRect(x, C.y, C.w, h); } // the page catching the light
    ctx.restore();
  }

  const who = (i) => (oneController && i === 1 ? (mode === 'cpu' ? 'CPU' : 'DUMMY') : `P${i + 1}`);

  // ---------------- drawing ----------------
  function background() {
    ctx.fillStyle = UI.abyss;
    ctx.fillRect(0, 0, W, H);
    const own = LAYOUT?.background; // select.json's own background (the neon ring, owner Dec 5); else the title key art
    const bg = uiPicture(own ?? uiData('title.json')?.background);
    if (bg) {
      // The background, a little closer and drifting slowly, pushed back under violet.
      const z = 1.08;
      const bw = (bg.naturalWidth / bg.naturalHeight) * H * z;
      const x = -(bw - W) / 2 + Math.sin(t / 360) * 18;
      ctx.drawImage(bg, x, -(H * z - H) / 2, bw, H * z);
    }
    ctx.fillStyle = own ? 'rgba(14,10,23,0.45)' : 'rgba(14,10,23,0.62)'; // the ring painting is darker already
    ctx.fillRect(0, 0, W, H);
    // Thin energy streaks drifting across, leaning with everything else.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 7; k++) {
      const speed = 1.2 + (k % 3) * 0.7;
      const x = ((k * 173 + t * speed) % (W + 300)) - 150;
      const y = 40 + ((k * 97) % 420);
      const len = 80 + (k % 4) * 40;
      const g = ctx.createLinearGradient(x - len, 0, x, 0);
      g.addColorStop(0, 'rgba(238,133,129,0)');
      g.addColorStop(1, k % 2 ? 'rgba(167,180,244,0.22)' : 'rgba(238,133,129,0.22)');
      ctx.fillStyle = g;
      ctx.fillRect(x - len, y, len, 1.5);
    }
    ctx.restore();
  }

  /**
   * One side's fighter, drawn in P1's space (P2 is mirrored by the caller): the owner's brush-slash shape
   * (data/ui/select-fighter-shape.png) sweeps in behind, and the chosen fighter's full-body art stands over it.
   */
  function panel(i) {
    const s = sides[i];
    const c = cast[s.cursor];
    const { top, bottom, right } = PANEL;
    const p = outCubic(clamp01((t - s.movedAt) / SLIDE_IN));
    const ps = outCubic(clamp01((t - s.movedAt + 3) / SLIDE_IN)); // the shape leads the fighter by a few frames
    const flash = Math.max(0, 1 - (t - s.doneAt) / FLASH);

    // The shape: swings in from the outside edge, then drifts a little.
    const shape = uiPicture(SHAPE.image);
    if (shape) {
      const sw = SHAPE.w * (s.done ? 1.04 : 1);
      const sh = (shape.naturalHeight / shape.naturalWidth) * sw;
      const sx = right / 2 - sw / 2 + SHAPE.x + (1 - ps) * -200 + Math.sin(t / 70 + i) * 4;
      const sy = (top + bottom) / 2 - sh / 2 + SHAPE.y + Math.cos(t / 90 + i) * 3;
      ctx.save();
      ctx.globalAlpha = ps * (c.locked ? 0.5 : 1);
      ctx.drawImage(shape, sx, sy, sw, sh);
      if (flash > 0) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = flash * 0.7;
        ctx.drawImage(shape, sx, sy, sw, sh);
      }
      ctx.restore();
    }

    // The fighter: slides in after the shape, breathes while it waits, flashes when picked.
    const art = uiPicture(c.fighter) ?? uiPicture(c.portrait);
    const breathe = 1 + 0.01 * Math.sin(t / 50 + i * 2);
    const slide = (1 - p) * -120;
    ctx.save();
    ctx.globalAlpha = p;
    if (c.locked) ctx.filter = 'brightness(0.45) saturate(0.6)';
    if (art) {
      const fh = FIGHTER_H * (c.fighterScale ?? 1) * breathe; // a slot's fighterScale sizes its art (grows up from the feet)
      const fw = (art.naturalWidth / art.naturalHeight) * fh;
      const x = right / 2 - fw / 2 + slide + FIGHTER_X;
      const y = bottom + FIGHTER_DROP - fh;
      ctx.drawImage(art, x, y, fw, fh);
      if (flash > 0) {
        ctx.filter = 'none';
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = flash * 0.85;
        ctx.drawImage(art, x, y, fw, fh);
      }
    } else if (c.def) {
      drawPortrait(ctx, c.def, s.pal, right / 2 + slide, bottom - 10, 1.6, 1);
    }
    ctx.restore();
  }

  /** The name plate under a panel, with who is picking, the colour, and READY once picked. */
  function namePlate(i) {
    const s = sides[i];
    const c = cast[s.cursor];
    const p = outCubic(clamp01((t - s.movedAt) / SLIDE_IN));
    const left = i === 0;
    // No box (owner, Dec 5): the name sits right on the bottom of the fighter's frame, the small who / colour line
    // just under the frame. Both slide in from the outside edge with the fighter.
    const pw = NAME_BAR.w;
    const ph = NAME_BAR.h;
    const y = PANEL.bottom - ph / 2 - NAME_BAR.lift;
    const x = left ? 6 + (1 - p) * -30 : W - 6 - pw + (1 - p) * 30;
    const align = left ? 'left' : 'right';
    const nx = left ? x + pw * NAME_BAR.name[0] : x + pw * (1 - NAME_BAR.name[0]);
    ctx.save();
    ctx.globalAlpha = p;
    const lettering = uiPicture(c.nameArt);
    if (lettering) {
      // The owner's hand-lettered name (never mirrored): sized by height, spikes allowed past the bar.
      const lh = NAME_BAR.artH;
      const lw = (lettering.naturalWidth / lettering.naturalHeight) * lh;
      const lx = left ? nx - lw * 0.06 : nx - lw * 0.94;
      ctx.drawImage(lettering, lx, y + ph * NAME_BAR.name[1] - lh / 2, lw, lh);
    } else {
      leanText(ctx, c.name, nx, y + ph * NAME_BAR.name[1], { font: `34px ${BOLD}`, color: UI.white, align, shadow: 'rgba(14,10,23,0.95)' });
    }
    const colour = c.def?.palettes.colors[s.pal]?.name ?? '';
    const sub = c.locked ? `${who(i)}  ·  coming soon` : `${who(i)}  ·  ${s.done ? colour : `▲▼ ${colour}`}`;
    const sx = left ? x + pw * NAME_BAR.sub[0] : x + pw * (1 - NAME_BAR.sub[0]);
    ctx.font = `600 10px ${FONT}`;
    ctx.letterSpacing = '2px';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(14,10,23,0.9)';
    ctx.shadowBlur = 4;
    ctx.fillStyle = SIDE[i].color;
    ctx.fillText(sub.toUpperCase(), sx, y + ph * NAME_BAR.sub[1]);
    ctx.restore();

    if (c.locked) {
      const rw = 150, rh = 28;
      const cx = left ? x + pw - rw / 2 - 18 : x + rw / 2 + 18;
      ctx.save();
      ctx.fillStyle = 'rgba(14,10,23,0.9)';
      para(ctx, cx - rw / 2, PANEL.bottom - 74, rw, rh, 10);
      ctx.fill();
      ctx.strokeStyle = UI.haze;
      ctx.stroke();
      leanText(ctx, 'COMING SOON', cx, PANEL.bottom - 59, { font: `17px ${BOLD}`, color: UI.mist, align: 'center' });
      ctx.restore();
    }
    if (s.done) {
      // READY stamps on with a punch.
      const k = clamp01((t - s.doneAt) / 8);
      const scale = 1.5 - 0.5 * outCubic(k);
      const rw = 116, rh = 30;
      const cx = left ? x + pw - rw / 2 - 18 : x + rw / 2 + 18;
      const cy = PANEL.bottom - 58;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);
      ctx.globalAlpha = k;
      ctx.shadowColor = SIDE[i].glow;
      ctx.shadowBlur = 14;
      ctx.fillStyle = UI.white;
      para(ctx, -rw / 2, -rh / 2, rw, rh, 10);
      ctx.fill();
      ctx.shadowBlur = 0;
      leanText(ctx, 'READY', 0, 1, { font: `20px ${BOLD}`, color: UI.violet, align: 'center' });
      ctx.restore();
    }
  }

  function versus() {
    const pulse = 1 + 0.04 * Math.sin(t / 25);
    const art = uiPicture(LAYOUT?.vs); // the owner's VS lettering (Dec 5; data/ui/select-vs.png), else the font
    ctx.save();
    ctx.translate(W / 2, 214);
    ctx.scale(pulse, pulse);
    if (art) {
      const w = VS_W, h = (art.naturalHeight / art.naturalWidth) * w;
      ctx.drawImage(art, -w / 2, -h / 2, w, h);
      ctx.restore();
      return;
    }
    ctx.transform(1, 0, -0.2, 1, 0, 0);
    ctx.font = `128px ${BOLD}`; // owner, Dec 5: much larger (was 64)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Owner, Dec 5: white with a black stroke (was the coral → periwinkle gradient).
    ctx.lineJoin = 'round';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#000';
    ctx.shadowColor = 'rgba(185,172,244,0.8)';
    ctx.shadowBlur = 28;
    ctx.strokeText('VS', 0, 0);
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = UI.white;
    ctx.fillText('VS', 0, 0);
    ctx.restore();
  }

  function roster() {
    const n = cast.length;
    const step = TILE.w + TILE.gap;
    const x0 = W / 2 - (n * step - TILE.gap) / 2;
    cast.forEach((c, k) => {
      const on = sides.map((s) => s.cursor === k);
      const lift = on[0] || on[1] ? -4 : 0;
      const x = x0 + k * step;
      const y = TILE.y + lift;
      ctx.save();
      para(ctx, x, y, TILE.w, TILE.h, TILE.slant);
      const g = ctx.createLinearGradient(0, y, 0, y + TILE.h);
      g.addColorStop(0, '#2e2445');
      g.addColorStop(1, UI.abyss);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.save();
      ctx.clip();
      const img = uiPicture(c.portrait);
      if (img) {
        // Crop around the face, at the tile's shape.
        const sw = 380, sh = sw * (TILE.h / TILE.w);
        const [fx, fy] = c.focus ?? [img.naturalWidth / 2, img.naturalHeight / 2];
        const sx = Math.max(0, Math.min(img.naturalWidth - sw, fx - sw / 2));
        const sy = Math.max(0, Math.min(img.naturalHeight - sh, fy - sh / 2));
        ctx.drawImage(img, sx, sy, sw, sh, x, y, TILE.w, TILE.h);
      } else if (c.def) {
        drawPortrait(ctx, c.def, 0, x + TILE.w / 2, y + TILE.h + 30, 0.45, 1);
      }
      if (c.locked) {
        ctx.fillStyle = 'rgba(14,10,23,0.5)';
        ctx.fillRect(x, y, TILE.w, TILE.h);
        ctx.font = `600 8px ${FONT}`;
        ctx.letterSpacing = '1px';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'top';
        ctx.fillStyle = UI.mist;
        ctx.fillText('SOON', x + TILE.w - 8, y + 5);
        ctx.letterSpacing = '0px';
      }
      if (!on[0] && !on[1]) {
        ctx.fillStyle = 'rgba(14,10,23,0.45)';
        ctx.fillRect(x, y, TILE.w, TILE.h);
      }
      const ng = ctx.createLinearGradient(0, y + TILE.h - 22, 0, y + TILE.h);
      ng.addColorStop(0, 'rgba(14,10,23,0)');
      ng.addColorStop(1, 'rgba(14,10,23,0.9)');
      ctx.fillStyle = ng;
      ctx.fillRect(x, y + TILE.h - 22, TILE.w, 22);
      ctx.restore();
      leanText(ctx, c.name, x + 10, y + TILE.h - 9, { font: `12px ${BOLD}`, color: on[0] || on[1] ? UI.white : UI.mist });
      // Cursors: P1 coral, P2 periwinkle (inset when both are on the same tile).
      ctx.lineJoin = 'round';
      if (!on[0] && !on[1]) {
        ctx.strokeStyle = 'rgba(58,47,85,0.9)';
        ctx.lineWidth = 1;
        para(ctx, x, y, TILE.w, TILE.h, TILE.slant);
        ctx.stroke();
      }
      [0, 1].forEach((i) => {
        if (!on[i]) return;
        const s = sides[i];
        const inset = on[0] && on[1] && i === 1 ? 3 : 0;
        ctx.save();
        ctx.strokeStyle = SIDE[i].color;
        ctx.shadowColor = SIDE[i].glow;
        ctx.shadowBlur = s.done ? 14 : 6 + 3 * Math.sin(t / 12);
        ctx.lineWidth = s.done ? 3 : 2;
        para(ctx, x + inset, y + inset, TILE.w - inset * 2, TILE.h - inset * 2, TILE.slant);
        ctx.stroke();
        // The tab above the tile: P1 on the left, P2 on the right.
        const label = who(i);
        ctx.font = `600 10px ${FONT}`;
        const lw = ctx.measureText(label).width + 14;
        const tx = i === 0 ? x + TILE.slant - 2 : x + TILE.w - lw + 2;
        ctx.shadowBlur = 0;
        ctx.fillStyle = SIDE[i].color;
        para(ctx, tx, y - 14, lw, 13, 4);
        ctx.fill();
        ctx.fillStyle = UI.violet;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, tx + lw / 2, y - 7);
        ctx.restore();
      });
      ctx.restore();
    });
  }

  return {
    help: '',
    get menuSounds() { return wait < 0 && 'udlr'; },
    step(menu) {
      t++;
      if (wait >= 0) {
        if (++wait >= 30) {
          const picks = sides.map((s) => ({ id: cast[s.cursor].id, pal: s.pal, ...(s.awk >= 0 ? { awk: s.awk } : {}) })); // awk: only for a fighter with Awakenings
          if (mode === 'mission' || mode === 'trial') app.go(mode, { picks }); // missions and trials use the default stage
          else app.go('stage', { mode, picks, stageId }); // then the stage (stage-select.js)
        }
        return;
      }
      // Back: undo the last pick, or leave.
      for (const i of [1, 0]) {
        const m = oneController ? menu[0] : menu[i];
        if (!m.back) continue;
        if (oneController) {
          if (sides[1].done) sides[1].done = false;
          else if (sides[1].pick) sides[1].pick = false;
          else if (sides[0].done) sides[0].done = false;
          else if (sides[0].pick) sides[0].pick = false;
          else { app.go('title', { index: { versus: 0, cpu: 1, training: 2, mission: 3, trial: 4 }[mode] }); return; }
          menu[0].back = false;
        } else if (sides[i].done) sides[i].done = false;
        else if (sides[i].pick) { sides[i].pick = false; sides[i].demo = null; }
        else { app.go('sides', {}); return; }
      }
      for (const i of [0, 1]) {
        const s = sides[i];
        const m = controllerFor(i, menu);
        if (!m || s.done) continue;
        if (s.pick) { // AWAKENING: up / down chooses, confirm takes it
          if (m.left || m.up) turnAwakening(i, -1);
          if (m.right || m.down) turnAwakening(i, 1);
          if (m.confirm || m.buttons.H || m.buttons.S || (m.start && !m.escape)) { confirm(i); if (oneController) break; }
          continue;
        }
        const pals = paletteCount(cast[s.cursor]);
        if (m.left) s.cursor = (s.cursor + cast.length - 1) % cast.length;
        if (m.right) s.cursor = (s.cursor + 1) % cast.length;
        if (m.left || m.right) { s.pal %= paletteCount(cast[s.cursor]); s.movedAt = t; }
        if (m.up) s.pal = (s.pal + pals - 1) % pals;
        if (m.down) s.pal = (s.pal + 1) % pals;
        if (m.confirm || m.buttons.H || m.buttons.S || (m.start && !m.escape)) { confirm(i); if (oneController) break; }
      }
      if (sides[0].done && sides[1].done) wait = 0;
      for (const s of sides) if (s.pick && s.demo) { s.demo.step(); s.rend.notice(s.demo.game, s.demo.world); } // the cards' demonstrations
    },
    draw() {
      background();
      panel(0);
      ctx.save();
      ctx.translate(W, 0);
      ctx.scale(-1, 1);
      panel(1);
      ctx.restore();
      versus();
      namePlate(0);
      namePlate(1);
      awakeningPanel(0);
      awakeningPanel(1);
      // Header.
      const hg = ctx.createLinearGradient(0, 0, 0, 46);
      hg.addColorStop(0, 'rgba(14,10,23,0.85)');
      hg.addColorStop(1, 'rgba(14,10,23,0)');
      ctx.fillStyle = hg;
      ctx.fillRect(0, 0, W, 46);
      leanText(ctx, 'CHOOSE YOUR FIGHTER', 28, 24, { font: `22px ${BOLD}`, color: UI.white });
      roster();
      const whose = oneController
        ? sides[0].done ? (mode === 'cpu' ? "Now pick the CPU's fighter." : 'Now pick the training dummy.') : 'Pick your fighter.'
        : 'Each player picks a fighter.';
      hintBar(ctx, W, H, {
        label: MODE_NAMES[mode],
        text: whose,
        keys: sides.some((s) => s.pick) ? [['←→', 'Turn the card'], ['J', 'Choose'], ['K', 'Back']] : [['←→', 'Fighter'], ['↑↓', 'Colour'], ['J', 'Confirm'], ['K', 'Back']],
      });
      // Both picked: a last flash before the stage select.
      if (wait >= 0) {
        ctx.fillStyle = `rgba(246,242,255,${0.25 * clamp01(wait / 30)})`;
        ctx.fillRect(0, 0, W, H);
      }
    },
  };
}

function mergeMenus(a, b) {
  const out = { ...a, buttons: { ...a.buttons } };
  for (const k of ['up', 'down', 'left', 'right', 'confirm', 'back', 'start']) out[k] = a[k] || b[k];
  for (const k of Object.keys(b.buttons)) out.buttons[k] = a.buttons[k] || b.buttons[k];
  return out;
}
