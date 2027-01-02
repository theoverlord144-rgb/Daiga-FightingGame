// Draws a fight: stage floor, fighters (sprites when they exist, a placeholder figure until then), and the
// optional box view. Reads the game state and the character definitions; never changes anything.

import { UNIT } from '../core/fixed.js';
import { frameOf } from '../core/character.js';
import { puppetPose } from '../core/puppet.js'; // PUPPET
import { relDirAt } from '../core/input.js';
import { createHud } from './hud.js';
import { createStageRenderer, setStageMemory } from './stage-renderer.js';
import { paletteSheet, paletteWork, placeholderColors } from './palette.js';
import FX from '../../data/system/effects.json';
import { POLISH } from './polish.js';
import { overSheet } from './over-sheet.js';
import { FXO } from './fx-opacity.js'; // FXOPACITY
import { markLive, markFrame } from './mark-live.js'; // MARK
import { lobRise, lobAges } from '../core/lob.js'; // LOB (a pure path function, read here to draw the trail)
import { moonSpot, moonBox } from '../core/moon.js'; // MOON (pure: where a Rite puts it, its box)
import CAMERA from '../../data/system/camera.json';
import { cameraTarget, cameraX, cameraY } from '../core/movement.js';
import TRAINING_DATA from '../../data/system/training.json';
const TRAINING_BOXES = TRAINING_DATA.boxes; // the box view's colours (drawing only)
import { riteFrame, wordPlace, cellAt } from './rite-cancel.js'; // RITECANCEL
import { braceHolds, drawingAt, guardDrawing, leaveDrawing, stunDrawing, recoverDrawing, cycleDrawing } from './block-art.js'; // BLOCKART, HITART
import { createStinger } from './riteful-stinger.js'; // RITEFUL STINGER
import STINGER from '../../data/system/riteful-stinger.json'; // RITEFUL STINGER
import { createCutin } from './cutin.js'; // CUTIN
import AWAKENING from '../../data/system/awakening.json'; // AWAKENING
import { createBrushText } from './brush-font.js'; // BRUSHFONT
import BRUSH from '../../data/ui/fonts/daiga/font.json'; // BRUSHFONT

// Game-ready sheets only (data/characters/<id>/sheets/): raw art dropped elsewhere in a character's folder is not
// shipped with the game.
// Beside them, the cleaned copies (sheets-clean/, written by scripts/sprite-clean.mjs): drawn instead of the original
// when the "clean sprites" polish switch is on. Each folder's manifest.json holds the cleaned sheets' sprite blocks.
const SPRITE_URLS = {
  ...import.meta.glob('../../data/characters/*/sheets/*.{png,webp}', { eager: true, query: '?url', import: 'default' }),
  ...import.meta.glob('../../data/characters/*/sheets-clean/*.png', { eager: true, query: '?url', import: 'default' }),
};
const byChar = (files, re) => Object.fromEntries(Object.entries(files).map(([k, v]) => [re.exec(k)[1], v]));
const CLEAN = byChar(import.meta.glob('../../data/characters/*/sheets-clean/manifest.json', { eager: true, import: 'default' }), /characters\/([^/]+)\/sheets-clean/);
// Roles and snap timing per move (data/snap/<id>.json, written by scripts/snap-timing.mjs). Drawing only.
const SNAP = byChar(import.meta.glob('../../data/snap/*.json', { eager: true, import: 'default' }), /snap\/([^/]+)\.json$/);
// Universal effects (hit sparks, block flash): data/effects/, described by data/system/effects.json.
const FX_URLS = import.meta.glob('../../data/effects/*.{png,webp}', { eager: true, query: '?url', import: 'default' });
const images = new Map();
// Start loading every sheet up front, so an effect or a move shows the first time it's used (not the second).
if (typeof Image !== 'undefined') {
  for (const [key, url] of [...Object.entries(SPRITE_URLS), ...Object.entries(FX_URLS)]) {
    const img = new Image();
    img.src = url;
    images.set(key, img);
  }
}

const spriteKeys = new Map(); // "<charId>|<path>" -> its key in the URL tables (looked up once: this runs for every drawing, every frame)
function spriteImage(charId, path) {
  // charId null: a universal effect sheet.
  const name = `${charId}|${path}`;
  let key = spriteKeys.get(name);
  if (key === undefined) {
    const urls = charId === null ? FX_URLS : SPRITE_URLS;
    key = Object.keys(urls).find((k) => k.endsWith(charId === null ? `/effects/${path}` : `/characters/${charId}/${path}`)) ?? null;
    spriteKeys.set(name, key);
  }
  if (!key) return null;
  const urls = charId === null ? FX_URLS : SPRITE_URLS;
  let img = images.get(key);
  if (!img) {
    img = new Image();
    img.src = urls[key];
    images.set(key, img);
  }
  return img.complete && img.naturalWidth ? img : null;
}

// WARM BEGIN (Jay's optimisation pass, Dec 31; drawing only). The first time a sheet is drawn the browser has to
// unpack it, and Player 2's colour has to be made from it: both stalled a frame in the middle of a fight (20 to 200
// ms each, measured). So when a fight's two fighters are first drawn, every sheet their files name is unpacked off to
// the side, one after another, P1's and P2's in turn, in file order (stance and movement first), and the colour copy
// made between frames; then the universal effects. A sheet needed before its turn is still made on the spot, as before.
// Unpacking alone is not kept: the browser lets an unpacked sheet go again (they are 5 to 50 MB each) and unpacks it
// anew, in the middle of a fight, the next time one of its drawings is needed: 10 to 60 ms each time (measured). So
// every DRAWING of a warmed sheet is kept as its own small ready-to-draw copy (`cells`), bodies first, up to
// camera.json render.sheetMemoryMB in all (past that a sheet is drawn as before). `cellOf` gives the copy to draw
// from. They are let go when a fight with other fighters or colours begins.
// (A machine that says it has 4 GB or less gets half the room.)
const SMALL = typeof navigator !== 'undefined' && navigator.deviceMemory && navigator.deviceMemory <= 4 ? 0.5 : 1;
setStageMemory((CAMERA.render?.stageMemoryMB ?? 350) * SMALL);
const cells = new Map(); // picture -> Map(cell place -> ready copy)
const CELL_ROOM = (CAMERA.render?.sheetMemoryMB ?? 700) * 1e6 * SMALL;
let cellBytes = 0;
// A ready copy is trimmed to the drawing itself (a third to a half of every cell is empty space, and memory is what
// limits how much can be kept ready): { b: the copy, dx, dy: where it sits inside its cell, w, h }; EMPTY = nothing drawn there.
const EMPTY = { b: null, dx: 0, dy: 0, w: 0, h: 0 };
// cellOf's answer (one object, reused: this runs for every drawing, every frame): draw `src` from (x, y), w x h,
// at (dx, dy) inside the cell; src null = an empty cell; `hit` = a ready copy was found.
const HELD = { src: null, x: 0, y: 0, w: 0, h: 0, dx: 0, dy: 0, hit: false };
function cellOf(img, sx, sy, fw, fh) {
  const b = cells.get(img)?.get(sy * 65536 + sx);
  if (b) { HELD.src = b.b; HELD.x = 0; HELD.y = 0; HELD.w = b.w; HELD.h = b.h; HELD.dx = b.dx; HELD.dy = b.dy; HELD.hit = true; }
  else { HELD.src = img; HELD.x = sx; HELD.y = sy; HELD.w = fw; HELD.h = fh; HELD.dx = 0; HELD.dy = 0; HELD.hit = false; }
  return HELD;
}
function dropCells(keep) {
  for (const [img, m] of cells) {
    if (keep?.has(img)) continue;
    for (const b of m.values()) { cellBytes -= b.w * b.h * 4; b.b?.close(); }
    cells.delete(img);
  }
}
/** Every drawing of a sheet as its own ready copy. `alive`: says whether this warm-up is still the current one. */
// Player 2's colour: its drawings are recoloured one at a time as they are cut (a whole sheet at once took up to
// 200 ms), and kept under a token standing for "this sheet in that colour".
const palTokens = new WeakMap(); // sheet picture -> Map(colour number -> token)
function tokenOf(img, pal) {
  let m = palTokens.get(img);
  if (!m) { m = new Map(); palTokens.set(img, m); }
  let t = m.get(pal);
  if (!t) { t = { pal }; m.set(pal, t); }
  return t;
}
// The work itself (fetching the file, unpacking it, trimming and recolouring each drawing) is done by helpers on
// other threads (warm-worker.js), so the game's own thread only receives the finished copies.
const helpers = [];
let asked = 0;
const answers = new Map(); // question number -> what to do with the answer
function helper(i) {
  if (helpers[i] !== undefined) return helpers[i];
  let w = null;
  try {
    w = new Worker(new URL('./warm-worker.js', import.meta.url), { type: 'module' });
    w.onmessage = (e) => { const done = answers.get(e.data.id); answers.delete(e.data.id); done?.(e.data); };
    w.onerror = () => { helpers[i] = null; for (const [id, done] of answers) if (done.by === i) { answers.delete(id); done({ cells: null }); } };
  } catch { w = null; }
  helpers[i] = w;
  return w;
}
/**
 * Every drawing of a sheet as its own ready copy, kept under `key` (the picture itself, or a colour's token, with
 * `colour` = { palettes, index, image } for a recoloured one). `alive`: whether this warm-up is still the current one.
 */
async function holdSheet(img, sheet, alive, who, key = img, colour = null) {
  const w = typeof Worker === 'function' ? helper(who) : null;
  if (!w || !img.src || cells.has(key) || cellBytes >= CELL_ROOM) return;
  const id = ++asked;
  const got = await new Promise((r) => { r.by = who; answers.set(id, r); w.postMessage({ id, url: img.src, sheet: { columns: sheet.columns, rows: sheet.rows, count: sheet.count, frameW: sheet.frameW, frameH: sheet.frameH }, room: CELL_ROOM - cellBytes, colour }); });
  if (!got.cells) return;
  if (!alive() || cells.has(key) || cellBytes + got.bytes > CELL_ROOM) { for (const c of got.cells) c[1]?.close(); return; }
  const m = new Map();
  for (const [place, bmp, dx, dy, cw, ch] of got.cells) m.set(place, bmp ? { b: bmp, dx, dy, w: cw, h: ch } : EMPTY);
  cells.set(key, m);
  cellBytes += got.bytes;
}
const fxSheets = (() => { // every sheet effects.json describes (the universal effects in use): { image, sheet }
  const out = new Map();
  const walk = (v) => {
    if (!v || typeof v !== 'object') return;
    if (typeof v.image === 'string' && /\.(png|webp)$/.test(v.image) && (v.columns || v.frameW) && !out.has(v.image)) out.set(v.image, v);
    for (const k in v) walk(v[k]);
  };
  walk(FX);
  return [...out].map(([image, sheet]) => ({ image, sheet }));
})();
const sheetNames = new WeakMap(); // compiled character -> every sheet path its file names
function sheetPaths(def) {
  let list = sheetNames.get(def);
  if (list) return list;
  const out = new Map(), seen = new Set(); // path -> its sheet block (columns, cell size)
  const walk = (v) => {
    if (!v || typeof v !== 'object' || seen.has(v)) return;
    seen.add(v);
    if (Array.isArray(v)) { if (typeof v[0] === 'object') for (const x of v) walk(x); return; }
    if (typeof v.image === 'string' && /\.(png|webp)$/.test(v.image) && !out.has(v.image)) out.set(v.image, v);
    for (const k in v) if (k !== 'frames' && k !== 'onEnter') walk(v[k]); // (the per-frame tables hold no pictures)
  };
  walk(def.sheets); // the body first, and the drawings its art rules play (exits, blocks, hit reactions)
  walk(def.art);
  const body = out.size;
  walk(def);
  list = [...out].map(([image, sheet]) => ({ image, sheet }));
  list.body = body;
  sheetNames.set(def, list);
  return list;
}
const rawSheet = (charId, path) => { spriteImage(charId, path); const k = spriteKeys.get(`${charId}|${path}`); return k ? images.get(k) : null; };
let warmKey = '', warmJobs = [], warmBusy = 0, warmRound = 0;
const warmMissed = new Map(); // sheets drawn without ready copies, and how often (tools: renderer.warmMissed())
const WARMERS = 2, warmOn = []; // helpers at work at once, each on its own thread
/** A sheet that had to be drawn before its turn goes to the front of the queue (the fight is using it now). */
let lastBump = null;
function warmSooner(def, image) {
  if (!warmJobs.length || lastBump === image) return;
  lastBump = image;
  for (let i = 1; i < warmJobs.length; i++) if (warmJobs[i].image === image && warmJobs[i].def === def) { warmJobs.unshift(warmJobs.splice(i, 1)[0]); return; }
}
function warmFor(world, palettes) {
  if (typeof Image === 'undefined') return;
  const pals = world.chars.map((_, i) => (palettes ? palettes[i] : i));
  const key = world.chars.map((d, i) => `${d.id}:${pals[i]}`).join('|');
  if (key === warmKey) return;
  warmKey = key;
  const round = ++warmRound, alive = () => round === warmRound;
  // The last fight's copies go, except the universal effects' (the same every fight).
  dropCells(new Set(fxSheets.map((n) => rawSheet(null, n.image)).filter(Boolean)));
  const lists = world.chars.map((def) => sheetPaths(def));
  warmJobs = [];
  const turns = (from, to) => { // P1's and P2's in turn
    for (let i = 0; i < Math.max(...lists.map((l) => l.length)); i++) {
      lists.forEach((l, c) => { if (i >= from(l) && i < to(l)) warmJobs.push({ def: world.chars[c], image: l[i].image, sheet: l[i].sheet, pal: pals[c], alive }); });
    }
  };
  turns(() => 0, (l) => l.body); // their bodies,
  for (const n of fxSheets) warmJobs.push({ fx: n.image, sheet: n.sheet, alive }); // the universal effects,
  turns((l) => l.body, (l) => l.length); // then their own effects and projectiles
  for (let i = 0; warmBusy < WARMERS && i < WARMERS; i++) if (!warmOn[i]) warmRun(i);
}
async function warmRun(who) {
  warmBusy++; warmOn[who] = true;
  while (warmJobs.length) {
    const j = warmJobs.shift();
    try {
      if (j.fx) { const im = rawSheet(null, j.fx); if (im) await holdSheet(im, j.sheet, j.alive, who); continue; }
      const set = j.pal ? j.def.palettes.colors[j.pal % j.def.palettes.colors.length] : null;
      const img = (set?.sheetSuffix && rawSheet(j.def.id, j.image.replace(/(\.\w+)$/, set.sheetSuffix + '$1'))) || rawSheet(j.def.id, j.image);
      if (!img) continue;
      // Player 2's colour made from a sheet is what gets drawn: its drawings are recoloured as they are cut.
      const work = paletteWork(j.def.palettes, j.pal, j.image);
      await holdSheet(img, j.sheet, j.alive, who, work ? tokenOf(img, j.pal % j.def.palettes.colors.length) : img, work ? { palettes: j.def.palettes, index: j.pal, image: j.image } : null);
    } catch { /* a picture that will not load: nothing to get ready */ }
  }
  warmBusy--; warmOn[who] = false;
}
// WARM END

const SPARK = {
  hit: { color: '#ffd36b', size: 26, life: 14, text: '' },
  counter: { color: '#ff5a3c', size: 34, life: 22, text: 'COUNTER' },
  block: { color: '#8ac2ff', size: 20, life: 12, text: '' },
  clash: { color: '#ffffff', size: 30, life: 16, text: 'CLASH' },
  armor: { color: '#c9a2ff', size: 26, life: 14, text: 'ARMOR' },
  throw: { color: '#e0d050', size: 22, life: 14, text: 'THROW' },
  tech: { color: '#e0d050', size: 26, life: 18, text: 'TECH' },
  wallbounce: { color: '#ff9a3c', size: 40, life: 18, text: 'WALL BOUNCE' },
  groundbounce: { color: '#ff9a3c', size: 40, life: 18, text: 'GROUND BOUNCE' },
  burst: { color: '#7fe0ff', size: 70, life: 26, text: 'ABSOLVE' },
  superflash: { color: '#ffffff', size: 80, life: 22, text: '' },
};

export function createFightRenderer(ctx, W, H) {
  const GROUND = Math.round(H * CAMERA.groundLine);
  // x, y: where the view looks, in px. z: how much the fight is enlarged (data/system/camera.json), about the ground line.
  const cam = { x: 0, y: 0, z: 0 };
  const effects = []; // visual only: spawned from the game's cues, never fed back into the game
  const fxOnHit = []; // named effects with `onHit` waiting for their move to hit: { e, p, state, born } (dropped when the move ends)
  let lastFrame = -1;
  let front = 1; // which fighter is drawn in front (presentation only; P2 until someone attacks)
  const brush = createBrushText(ctx, BRUSH); // BRUSHFONT: Jay's brush lettering (the combo counter)
  const comboShow = [null, null]; // per victim: { combo, hold } - keeps the finished combo on screen a moment
  const hud = createHud(ctx, W, { brush }); // Jay's HUD package (data/ui/hud/)
  let stageR = null; // { id, r }: the stage renderer, made when a stage is first drawn

  // Where a game position is drawn BEFORE the zoom (everything in the fight is drawn inside the zoom).
  const toScreen = (x, y) => [W / 2 + (x / UNIT - cam.x), GROUND - y / UNIT + cam.y];
  /** Where a game position ends up on the screen, zoom included (for anything drawn outside the fight itself). */
  const onScreen = (x, y) => { const [sx, sy] = toScreen(x, y), z = cam.z || 1; return [W / 2 + (sx - W / 2) * z, GROUND + (sy - GROUND) * z]; };

  /** A character-space box [x, y, w, h] (units) to a screen rect, flipped by facing. */
  function boxRect(p, b) {
    const [bx, by, bw, bh] = b;
    const left = p.facing > 0 ? p.x + bx : p.x - bx - bw;
    const [sx, sy] = toScreen(left, p.y + by + bh);
    return [sx, sy, bw / UNIT, bh / UNIT];
  }

  function drawStage(world, opts) {
    if (opts.stage) {
      if (!stageR || stageR.id !== opts.stage.id || stageR.half !== world.battle.stage.halfWidth) {
        stageR = { id: opts.stage.id, half: world.battle.stage.halfWidth, r: createStageRenderer(opts.stage, W, H, GROUND, world.battle.stage.halfWidth) };
      }
      stageR.r.draw(ctx, cam, Math.max(0, collected));
      if (opts.marks) drawMarks(world);
      return;
    }
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#1b1726');
    g.addColorStop(1, '#0d0b12');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    const gy = GROUND + cam.y;
    ctx.fillStyle = '#231e2e';
    ctx.fillRect(0, gy, W, H - gy);
    ctx.strokeStyle = '#3a3347';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(W, gy);
    ctx.stroke();
    drawMarks(world);
  }

  /** Floor marks every 100 px and the walls, so movement reads clearly (training). */
  function drawMarks(world) {
    const gy = GROUND + cam.y;
    // Floor marks every 100 px, so movement reads clearly.
    ctx.fillStyle = '#2f2839';
    const half = world.battle.stage.halfWidth;
    for (let x = -half; x <= half; x += 100) {
      const [sx] = toScreen(x * UNIT, 0);
      ctx.fillRect(sx - 1, gy + 2, 2, 10);
    }
    // Walls.
    ctx.fillStyle = '#3a3347';
    for (const s of [-1, 1]) {
      const [sx] = toScreen(s * half * UNIT, 0);
      ctx.fillRect(sx - (s < 0 ? 6 : 0), 0, 6, gy);
    }
  }

  /**
   * Marks the opponent carries (a mechanic var with a `mark` colour, e.g. Avner's brand): a ring of light at the
   * waist and a glow, pulsing, fading out over the last second.
   */
  // MARK BEGIN (drawing only): a mark with a sheet and intro / loop / fade holds floats above the marked fighter's
  // head, upright, sized by their height; it shatters when it is spent early. Tracked once per game frame.
  const markT = {}; // "<marked fighter>:<var>" → { since, prev, flash, top, shatter }
  function markTrack(game, world) {
    for (const p of game.players) {
      const opp = game.players[1 - p.id], oppDef = world.chars[opp.id];
      for (const [k, v] of Object.entries(oppDef.mechanic?.vars || {})) {
        const m = v.mark;
        if (!m || !m.loop) continue;
        const T = (markT[`${p.id}:${k}`] ??= { since: 0, prev: 0, flash: 0, top: null, shatter: null });
        const n = opp.vars[k] | 0;
        // The top of their body now (lying down it is low), eased so the mark glides instead of jumping.
        const fr = frameOf(world.chars[p.id], p.state, p.frame);
        let top = 0;
        for (const b of fr.hurt?.length ? fr.hurt : fr.push ? [fr.push] : []) top = Math.max(top, b[1] + b[3]);
        if (!top) top = standTop(world.chars[p.id]);
        T.top = T.top === null || n <= 0 && !T.shatter ? top : T.top + (top - T.top) * 0.3;
        if (n > 0) { T.since = T.prev > 0 ? T.since + 1 : 0; T.shatter = null; }
        else if (T.prev > (m.fade ?? []).reduce((a, b) => a + b, 0) + 1 && m.shatter) T.shatter = { age: 0 }; // spent, not run out
        if (T.flash > 0) T.flash--;
        if (m.flash && n > 0 && game.cues.some((c) => c.type === 'sound' && c.name === m.flash.sound && c.p === opp.id)) T.flash = m.flash.frames;
        if (T.shatter) {
          const S = m.shatter, total = S.holds.reduce((a, b) => a + b, 0);
          const ringAt = S.ring ? S.holds.slice(0, S.ring.frame - 1).reduce((a, b) => a + b, 0) : -1;
          if (T.shatter.age === ringAt) { const [mx, my] = markAt(p, world.chars[p.id], m, T); shockStart(S.ring.set, mx, my, -1, S.ring.scale ?? 1); } // SHOCKWAVE
          if (++T.shatter.age > total) T.shatter = null;
        }
        T.prev = n;
      }
    }
  }
  /** Where a mark's centre is (game units) and how big it is drawn for this fighter. */
  const standTop = (d) => { const b = d.stats.standHurt?.[0]; return b ? b[1] + b[3] : 180 * UNIT; }; // units
  const markSize = (pDef, m) => (m.perHeight ? standTop(pDef) / UNIT / m.perHeight : 1);
  function markAt(p, pDef, m, T) { return [p.x, p.y + (T.top ?? 0) + (m.above ?? 0) * UNIT * markSize(pDef, m)]; }
  function drawMark(p, pDef, opp, oppDef, k, m) {
    const T = markT[`${p.id}:${k}`];
    if (!T) return;
    const n = opp.vars[k] | 0, size = markSize(pDef, m);
    const [ux, uy] = markAt(p, pDef, m, T);
    const [x, y] = toScreen(ux, uy);
    const sized = (s) => (size === 1 ? s : { ...s, scale: (s.scale ?? 1) * size });
    if (n > 0) {
      const live = markLive(opp, oppDef, k);
      const index = markFrame(m, T.since, n, live);
      fxOp = opOf(m, oppDef, `mark:${k}`, 'mark'); // FXOPACITY
      drawSheetFrame(oppDef, sized(m.sprite), index, x, y, 1, 0); // never mirrored, never turned
      const extra = T.flash > 0 ? (m.flash.gain ?? 1.5) - 1 : live ? (m.live.gain ?? 1) - 1 : 0;
      if (extra > 0) { // brighter: the same drawing once more, as light
        ctx.save();
        ctx.globalAlpha = Math.min(1, extra);
        ctx.globalCompositeOperation = 'lighter';
        drawSheetFrame(oppDef, sized(m.sprite), index, x, y, 1, 0);
        ctx.restore();
      }
    } else if (T.shatter) {
      const S = m.shatter;
      fxOp = opOf(m, oppDef, `mark:${k}`, 'mark'); // FXOPACITY
      drawSheetFrame(oppDef, sized(S.sprite), (S.first ?? 0) + heldFrame(S.holds, Math.max(0, T.shatter.age - 1), false)[0], x, y, 1, 0); // first: its drawings start there in the sheet
    }
  }
  // MARK END

  // RELIC BEGIN (drawing only): a character's set object (Avner's lantern, src/core/relic.js) drawn from its state.
  // art.relic: { sprite (6 drawings: front, 3/4, side, 3/4, dark, struck; origin = the ring), spin (frames a drawing
  // while it flies), sway / swayFrames (degrees and period while it hangs), swing (degrees at the top of a pendulum
  // swing), tilt / bob (degrees and px while it slides), light: [1, 2, 3 flames], lightAt (px from the ring to the
  // glass), snuff, relight }. Light goes behind it; the flame snuffing or relighting plays on it, or on the lantern in
  // his hand when it is there (art.lantern.at).
  const relicFx = []; // { p, sheet, age }
  const handAt = {}; // the in-hand lantern's screen point this frame, per fighter
  function relicTrack(game, world) {
    for (let i = relicFx.length - 1; i >= 0; i--) if (++relicFx[i].age >= sumOf(relicFx[i].sheet.holds)) relicFx.splice(i, 1);
    for (const c of game.cues) {
      const def = world.chars[c.p], A = def?.art?.relic;
      if (!A) continue;
      if (c.type === 'relicFlame') relicFx.push({ p: c.p, sheet: c.why === 'relight' ? A.relight : A.snuff, age: 0 });
      if (c.type === 'relicFx' && def.effects[c.name]) {
        const e = def.effects[c.name];
        effects.push({ sheet: { ...e, follow: false, behind: false }, def, x: c.x, y: c.y, facing: c.facing, age: 0, life: lifeOf(e) });
      }
    }
    for (const p of game.players) {
      const def = world.chars[p.id], r = p.relic;
      if (!def.art?.relic || !r || r.mode !== 'slide') continue;
      const a = def.relic.actions[r.act];
      // The slide's sparks and dust (the 3H Lantern Drag's) play behind it as it skims.
      for (const [k, name] of (a?.trail ?? []).entries()) {
        const e = def.effects[name];
        if (e && r.t >= 0 && r.t % (4 + 2 * k) === 0) effects.push({ sheet: { ...e, follow: false, behind: false }, def, x: r.x - r.facing * 20 * UNIT, y: 0, facing: r.facing, age: 0, life: lifeOf(e) });
      }
    }
  }
  /** The lantern's drawing and angle (radians, screen clockwise) from its state. */
  function relicPose(r, def, frame) {
    const A = def.art.relic, deg = (d) => (d * Math.PI) / 180;
    if (r.dark) return [4, 0, 0];
    if (r.struck > 0) return [5, 0, 0];
    if (r.mode === 'fly' || r.mode === 'return') return [Math.floor(frame / A.spin) % 4, 0, 0];
    if (r.mode === 'slide') return [0, deg(A.tilt) * r.facing, Math.sin(frame * 0.6) * A.bob];
    if (r.mode === 'pendulum') {
      const P = def.relic.actions[r.act], h0 = P.hitAt[0], half = P.half;
      const ease = Math.min(1, Math.max(0, r.t) / h0);
      return [0, deg(A.swing) * Math.sin((Math.PI * (r.t - h0)) / half) * ease * r.facing, 0];
    }
    return [0, deg(A.sway) * Math.sin((frame * Math.PI * 2) / A.swayFrames), 0];
  }
  function drawRelic(p, def, frame) {
    const r = p.relic, A = def.art?.relic;
    if (!A || !r || r.mode === 'hand') return;
    const [index, ang, bob] = relicPose(r, def, frame);
    const [sx, sy0] = toScreen(r.x, r.y);
    const sy = sy0 - bob;
    const glass = [sx - Math.sin(ang) * -A.lightAt, sy + Math.cos(ang) * -A.lightAt]; // the glass, swung with it
    const n = p.vars[def.relic.vars.flames] | 0;
    const Te = r.mode === 'pendulum' && !r.dark ? def.effects[A.trail] : null; // art.relic.trail: the named effect of the swing
    if (Te) { // the swing's trail (owner, Nov 27): one pass of it per pass of the swing, behind
      const P = def.relic.actions[r.act], k = P.hitAt.findIndex((h) => Math.abs(r.t - h) < P.half / 2);
      if (k >= 0) {
        // Spread over the pass with its bottom drawing (the middle one, 3 of 6) centred on the hit.
        const T = Te.sprite, mid = Math.floor((T.count - 1) / 2), i = Math.max(0, Math.min(T.count - 1, mid + Math.floor(((r.t - P.hitAt[k]) * T.count) / P.half + 0.5)));
        // The art sweeps left to right; the swing reverses every pass (relicPose: its angle goes as sin, so the bottom moves the other way each pass).
        const dir = (k % 2 === 0 ? -1 : 1) * r.facing;
        fxOp = opOf(Te, def, A.trail, 'trail'); // FXOPACITY
        drawSheetFrame(def, T, i, sx, sy, dir, 0);
      }
    }
    if (!r.dark && n > 0) { // behind the lantern (owner, Nov 27): the glow shows around it and the crescent on its glass stays clear
      const L = A.light[Math.min(n, A.light.length) - 1];
      fxOp = opOf(L, def, null, 'aura'); // FXOPACITY
      drawSheetFrame(def, L, Math.floor(frame / 6) % L.count, glass[0], glass[1], 1, 0);
    }
    drawSheetFrame(def, A.sprite, index, sx, sy, r.facing, ang);
    for (const e of relicFx) if (e.p === p.id) drawSheetFrame(def, e.sheet, heldFrame(e.sheet.holds, e.age, false)[0], glass[0], glass[1], 1, 0);
  }
  /** The lantern in his hand: behind = its light, drawn before his sprite so it glows around the lantern painted in his
   *  sheet (owner, Nov 27); otherwise a flame snuffing or relighting there, on top. */
  function drawRelicHand(p, def, shown, frame, behind) {
    const r = p.relic, A = def.art?.relic;
    if (behind) handAt[p.id] = null;
    if (!A || !r || r.mode !== 'hand') return;
    const at = lanternAt(p, def, shown);
    if (!at) return;
    handAt[p.id] = at;
    const n = p.vars[def.relic.vars.flames] | 0;
    if (behind) {
      if (n <= 0) return;
      const L = A.light[Math.min(n, A.light.length) - 1];
      fxOp = opOf(L, def, null, 'aura'); // FXOPACITY
      drawSheetFrame(def, L, Math.floor(frame / 6) % L.count, at[0], at[1], 1, 0);
      return;
    }
    for (const e of relicFx) if (e.p === p.id) drawSheetFrame(def, e.sheet, heldFrame(e.sheet.holds, e.age, false)[0], at[0], at[1], 1, 0);
  }
  // RELIC END
  // PUPPET (drawing only): a character's helper (Largos's imp, src/core/puppet.js) at its body centre. art.puppet:
  // { idle (loops on the game clock), post (its dash to and from a post), <action>: the drawings of each order }.
  // It flickers while its hit flash shows.
  function drawPuppet(p, def, frame) {
    const pose = puppetPose(p, def);
    if (!pose) return;
    const q = p.puppet, S = pose.sheet;
    let index = pose.index;
    if (index === null) { const holds = S.holds ?? [6], tot = sumOf(holds); index = heldFrame(holds, frame % tot, false)[0]; }
    if (q.struck > 0 && q.struck % 2 === 1) return;
    const [sx, sy] = toScreen(q.x, q.y);
    drawSheetFrame(def, S, index, sx, sy, q.facing, 0);
  }

  // MOON BEGIN (drawing only): the Moon (src/core/moon.js) drawn from its state, and the Rite's circle before it.
  // art.moon: { diameter (the Moon's width in its sheets, px), core (the light's second pass, 0-1), form / crescent /
  // fill / full / shatter: { A, B, C (sprites; C optional), holds, loop }, fade: { B, drawings, holds } }. Every effect
  // is layered on one anchor (owner's brief, section 7): B (light, additive), A (body, normal), B again additive at
  // `core` strength so the core shines, then C (glints, additive). Its size: the character's moonScale (times an
  // effect's own `scale`, for sheets drawn smaller). Moon Trace + Waxing (Jay, Nov 29): trace (a heavy's smear tracing
  // the Moon before it appears), half (the Half Moon loop), pulse (on every wax and every phase change; the loop
  // swaps to the new phase on its drawing `swap`, the flash): all one light layer (B).
  const moonFx = []; // { p, kind: 'shatter' | 'fade' | 'trace' | 'pulse', def, x, y, facing, age, to }
  const moonShown = [0, 0]; // per player: the phase whose loop is drawn (1 Crescent, 2 Half, 3 Full): it lags the
  // game's phase until the pulse's flash
  const riteAt = new Map(); // def → { state: { at, key } }: the frame each Rite draws its Moon
  const moonLife = (A, kind) => sumOf(kind === 'fade' ? A.fade.holds : A[kind].holds);
  /** The frames of a pulse before its swap drawing. */
  const swapAt = (A) => sumOf(A.pulse.holds.slice(0, A.pulse.swap ?? 3));
  function moonTrack(game, world) {
    for (let i = moonFx.length - 1; i >= 0; i--) {
      const e = moonFx[i], A = e.def.art.moon;
      ++e.age;
      if (e.kind === 'pulse' && e.to && e.age === swapAt(A)) moonShown[e.p] = Math.max(moonShown[e.p], e.to);
      if (e.age >= moonLife(A, e.kind)) moonFx.splice(i, 1);
    }
    for (const c of game.cues) {
      const def = world.chars[c.p];
      if (!def?.art?.moon) continue;
      const A = def.art.moon;
      // A Moon knocked forward (214M) shatters where it ends: on hit, on block, at the edge.
      if (c.type === 'projectileEnd' && def.projectiles[c.name]?.layered?.moon) {
        moonFx.push({ p: c.p, kind: 'shatter', def, x: c.x, y: c.y, facing: c.facing, age: 0 });
        continue;
      }
      if (c.type === 'moonSpawn') { moonShown[c.p] = 1; continue; }
      if (c.type === 'moonTrace' && A.trace) { moonFx.push({ p: c.p, kind: 'trace', def, x: c.x, y: c.y, facing: c.facing, age: 0 }); continue; }
      // A pulse on every wax; a phase change on the timer gets one too (a change by wax already has its wax's pulse).
      const pulse = (to) => { if (A.pulse) moonFx.push({ p: c.p, kind: 'pulse', def, x: c.x, y: c.y, facing: game.players[c.p].moon?.facing ?? 1, age: 0, to }); else moonShown[c.p] = Math.max(moonShown[c.p], to); };
      if (c.type === 'moonWax') { pulse(c.changed ? c.phase : 0); continue; }
      if ((c.type === 'moonHalf' || c.type === 'moonFull') && c.by === 'time') { pulse(c.type === 'moonFull' ? 3 : 2); continue; }
      if (c.type !== 'moonShatter' && c.type !== 'moonFade') continue;
      moonShown[c.p] = 0;
      for (let i = moonFx.length - 1; i >= 0; i--) if (moonFx[i].p === c.p && moonFx[i].kind === 'pulse') moonFx.splice(i, 1);
      if (c.quiet) continue; // its own effect (the burst, the flying Moon, Moonstep) plays instead
      moonFx.push({ p: c.p, kind: c.type === 'moonFade' ? 'fade' : 'shatter', def, x: c.x, y: c.y, facing: game.players[c.p].moon?.facing ?? 1, age: 0 });
    }
  }
  /** The Moon's size on screen: its sheets are drawn so the Moon is moonScale px across. */
  // (no placed Moon, as Avner since Dec 1: art.moon.size = the px his Moon-drawn effects, j.236's crescents, are sized by)
  const moonK = (def) => (def.moon ? def.moon.size / UNIT : def.art.moon.size) / def.art.moon.diameter;
  /** One drawing of a layered Moon effect at screen x, y (back to front: B, A, B at `core`, C). */
  function drawMoonLayers(def, E, index, x, y, facing, k) {
    const core = def.art.moon.core ?? 0.5;
    k *= E.scale ?? 1;
    const pass = (s, add, a) => {
      if (!s) return;
      ctx.save();
      ctx.globalAlpha *= a;
      drawSheetFrame(def, { ...s, scale: k, additive: add }, index, x, y, facing, 0);
      ctx.restore();
    };
    pass(E.B, true, 1);
    pass(E.A, false, 1);
    pass(E.B, true, core);
    pass(E.C, true, 1);
  }
  /** The frame each of a character's Rites draws its Moon ({ at, key }), read once from the states' timelines. */
  function riteFrames(def) {
    let m = riteAt.get(def);
    if (m) return m;
    m = {};
    for (const [name, st] of Object.entries(def.states)) st.onEnter.forEach((shots, f) => { for (const s of shots) if (s.type === 'moon') m[name] = { at: f, key: s.value }; });
    riteAt.set(def, m);
    return m;
  }
  /** Moonstep (art.moon.step.states): the frame each such state warps on, read once from its timeline. */
  const stepAt = new Map();
  function stepFrame(def, state) {
    let m = stepAt.get(def);
    if (!m) {
      m = {};
      for (const name of def.art?.moon?.step?.states ?? []) def.states[name]?.onEnter.forEach((shots, f) => { for (const s of shots) if (s.type === 'warp') m[name] = f; });
      stepAt.set(def, m);
    }
    return m[state] ?? null;
  }
  /**
   * Moonstep (brief section 7): VANISH plays forward where he stands, 1 frame a drawing, ending as he warps; REAPPEAR
   * plays it reversed where he comes out. His body is hidden from the vanish's drawing 3 until the reversed play's
   * drawing 6. Returns whether his body is hidden now; with draw, draws the effect.
   */
  function moonStep(p, def, draw) {
    const S = def.art?.moon?.step, w = S ? stepFrame(def, p.state) : null;
    if (w === null) return false;
    const n = S.A.count, t = p.frame - (w - n);
    if (draw && t >= 0 && t < 2 * n) {
      const [x, y] = toScreen(p.x, p.y);
      drawMoonLayers(def, S, t < n ? t : 2 * n - 1 - t, x, y, p.facing, S.scale ?? 1);
    }
    return t >= 2 && t < n + 5;
  }
  /** A projectile drawn as a layered Moon effect (projectile `layered`): the beam, the burst, the flying Moon, a crescent. */
  function drawLayeredProjectile(pr, d, def) {
    const L = d.layered, A = def.art.moon, k = moonK(def) * (L.scale ?? 1);
    const [x, y] = toScreen(pr.x, pr.y);
    if (L.moon) { // the Moon itself, flying: its trail behind, then its loop
      const T = A.trail;
      if (L.trail && T) drawMoonLayers(def, T, Math.floor(pr.age / 3) % T.A.count, x, y, pr.facing, k);
      const E = A[L.moon];
      drawMoonLayers(def, E, heldFrame(E.holds, pr.age, true)[0], x, y, pr.facing, k);
      return;
    }
    const E = A[L.effect];
    if (!E) return;
    const i = L.every ? Math.floor(pr.age / L.every) % E.A.count : heldFrame(L.holds ?? E.holds, pr.age, !!L.loop)[0];
    drawMoonLayers(def, E, i, x, y, pr.facing, k);
    if (L.glints && A.full?.C) drawMoonLayers(def, { C: A.full.C }, Math.floor(pr.age / 6) % A.full.C.count, x, y, pr.facing, k * (L.glints === true ? 1 : L.glints));
  }
  function drawMoon(p, def, world, game) {
    const A = def.art?.moon;
    if (!A || !def.moon || !p.moon) return;
    const k = moonK(def);
    const M = def.moon, m = p.moon;
    // The Rite tracing its circle: Form plays where the Moon will appear, its last drawing just before it does.
    const R = riteFrames(def)[p.state];
    const T = sumOf(A.form.holds);
    if (R && p.frame >= R.at - T && p.frame < R.at) {
      const [x, y] = toScreen(...moonSpot(p, M, world, R.key, game.players[1 - p.id]));
      drawMoonLayers(def, A.form, heldFrame(A.form.holds, p.frame - (R.at - T), false)[0], x, y, p.facing, k);
    }
    for (const e of moonFx) {
      if (e.p !== p.id || e.kind === 'pulse') continue;
      const [x, y] = toScreen(e.x, e.y);
      if (e.kind === 'fade') drawMoonLayers(def, { B: A.fade.B }, A.fade.drawings[heldFrame(A.fade.holds, e.age, false)[0]] - 1, x, y, e.facing, k);
      else drawMoonLayers(def, A[e.kind], heldFrame(A[e.kind].holds, e.age, false)[0], x, y, e.facing, k);
    }
    if (!m.on) return;
    const [x, y] = toScreen(m.x, m.y);
    const age = Math.max(0, m.age);
    // The loop of the phase shown (it changes on a pulse's flash); a Half Moon with no art of its own shows the Crescent.
    const shown = moonShown[p.id] || m.ph || 1;
    const loop = shown === 3 ? A.full : shown === 2 ? (A.half ?? A.crescent) : A.crescent;
    drawMoonLayers(def, loop, heldFrame(loop.holds, age, true)[0], x, y, m.facing, k);
    for (const e of moonFx) if (e.p === p.id && e.kind === 'pulse') drawMoonLayers(def, A.pulse, heldFrame(A.pulse.holds, e.age, false)[0], x, y, m.facing, k);
  }
  /** Hitbox view: the Moon's box, its phase and the frames it has left; or the cooldown while there is none. */
  function drawMoonDebug(p, def) {
    const M = def.moon, m = p.moon;
    if (!M || !m) return;
    ctx.font = '12px ui-monospace, monospace';
    ctx.textAlign = 'center';
    if (m.on) {
      const b = moonBox(m, M);
      const [x0, y0] = toScreen(b[0], b[3]), [x1, y1] = toScreen(b[2], b[1]);
      const full = m.ph === 3;
      ctx.strokeStyle = full ? '#ffe08a' : m.ph === 2 ? '#c9b8ff' : '#9fb4ff';
      ctx.lineWidth = 1;
      ctx.strokeRect(x0 + 0.5, y0 + 0.5, x1 - x0 - 1, y1 - y0 - 1);
      ctx.fillStyle = ctx.strokeStyle;
      const next = m.ph === 1 ? `half in ${Math.max(0, M.halfAt - m.age)}` : `full in ${Math.max(0, M.fullAt - m.age)}`;
      const name = full ? 'FULL' : `${m.ph === 2 ? 'HALF' : 'CRESCENT'} (${next})`;
      ctx.fillText(`${name} · wax ${m.wax} · ${m.left} left${m.dmg ? ` · hit ${m.dmg}` : ''}`, (x0 + x1) / 2, y0 - 6);
    } else if (m.cool > 0) {
      const [x, y] = toScreen(p.x, p.y + 21000);
      ctx.fillStyle = '#ff9a6b';
      ctx.fillText(`Moon cooldown ${m.cool}`, x, y);
    }
  }
  // MOON END
  function drawOpponentMarks(p, opp, oppDef, frame, pDef) {
    for (const [k, v] of Object.entries(oppDef.mechanic?.vars || {})) {
      const n = opp.vars[k];
      if (v.mark?.loop) { drawMark(p, pDef, opp, oppDef, k, v.mark); continue; } // MARK
      if (!v.mark || !(n > 0)) continue;
      const m = typeof v.mark === 'string' ? { color: v.mark } : v.mark;
      const [x, y] = toScreen(p.x, p.y + (m.at ?? 90) * UNIT);
      const fade = Math.min(1, n / 60);
      if (m.sprite) {
        ctx.save();
        ctx.globalAlpha = fade;
        fxOp = opOf(m, oppDef, `mark:${k}`, 'mark'); // FXOPACITY
        drawSheetFrame(oppDef, m.sprite, Math.floor(frame / (m.hold ?? 5)) % m.sprite.count, x, y, 1);
        ctx.restore();
        continue;
      }
      const pulse = 0.75 + 0.25 * Math.sin(frame * 0.25);
      ctx.save();
      ctx.globalAlpha = fade * pulse;
      const glow = ctx.createRadialGradient(x, y, 4, x, y, 70);
      glow.addColorStop(0, `${m.color}aa`);
      glow.addColorStop(1, `${m.color}00`);
      ctx.fillStyle = glow;
      ctx.fillRect(x - 70, y - 70, 140, 140);
      ctx.strokeStyle = m.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(x, y, 40, 11, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  /**
   * A sheet coloured by a sprite's `tint` ("#rrggbb": an EX effect in gold): the whole sheet multiplied by the colour,
   * made once and kept. Without a real canvas (the picture tools) the sheet is drawn as it is.
   */
  const tints = new Map();
  function tinted(img, colour) {
    if (!img || !colour || !canTint) return img;
    const key = `${img.src}|${colour}`;
    let c = tints.get(key);
    if (!c) {
      c = document.createElement('canvas');
      c.width = img.naturalWidth; c.height = img.naturalHeight;
      c.naturalWidth = c.width; c.naturalHeight = c.height;
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0);
      g.globalCompositeOperation = 'multiply';
      g.fillStyle = colour;
      g.fillRect(0, 0, c.width, c.height);
      g.globalCompositeOperation = 'destination-in'; // keep the sheet's own shape
      g.drawImage(img, 0, 0);
      tints.set(key, c);
    }
    return c;
  }

  /** One frame of a sheet (effects, marks, chain pieces: no palette), centred on its origin at screen x, y. */
  function drawSheetFrame(def, sheet, index, x, y, facing, angle = (facing * (sheet.angle ?? 0) * Math.PI) / 180) { // sheet.angle: its own rotation, in degrees
    const op = fxOp; fxOp = null; // FXOPACITY
    if (sheet.offset) { x += facing * sheet.offset[0]; y -= sheet.offset[1]; } // sheet.offset: [forward, up] px, the drawing moved off its place (the editor's FX page)
    const img = tinted(spriteImage(def ? def.id : null, sheet.image), sheet.tint);
    if (!img) return false;
    const cols = sheet.columns ?? 1;
    const fw = sheet.frameW ?? img.naturalWidth / cols;
    const fh = sheet.frameH ?? img.naturalHeight / (sheet.rows ?? 1);
    const k = sheet.scale ?? 1;
    ctx.save();
    ctx.translate(x, y);
    if (angle) ctx.rotate(angle);
    ctx.scale(facing * k, k);
    if (op !== null) ctx.globalAlpha *= opFor(op, sheet, x, y, facing, k, fw, fh); // FXOPACITY
    if (sheet.opacity !== undefined) ctx.globalAlpha *= sheet.opacity; // the sheet's own (a burst projectile's sheet, which no effect rule touches)
    if (sheet.additive) ctx.globalCompositeOperation = 'lighter';
    else if (sheet.blend) ctx.globalCompositeOperation = sheet.blend; // e.g. 'screen' (Riteful Waning's smoke: light on black that reads as a cloud)
    const cell = cellOf(img, (index % cols) * fw, Math.floor(index / cols) * fh, fw, fh); // WARM
    if (cell.src) ctx.drawImage(cell.src, cell.x, cell.y, cell.w, cell.h, cell.dx - (sheet.originX ?? fw / 2), cell.dy - (sheet.originY ?? fh / 2), cell.w, cell.h);
    ctx.restore();
    return true;
  }

  // SCRIPTED BEGIN (drawing only; Jay's Moon Cycle brief, Dec 11). A character's art.scripted: { <state>: { body,
  // layers, frames } } draws that state from a per-frame list (scripts/moon-cycle-prep.mjs writes it): frames[f] =
  // [layer, cell, forward, up, behind] per effect cell (its top-left, game px from the fighter's position; mirrored with
  // facing), body[f] = [forward, up] the body drawing is moved off his position that frame.
  function scriptedOf(p, def) {
    const S = def.art?.scripted?.[p.state];
    return S ? { S, f: Math.min(p.frame, S.frames.length - 1) } : null;
  }
  function scriptedFx(p, def, behind) {
    const s = scriptedOf(p, def);
    if (!s) return;
    for (const [layer, cell, fx, fy, back] of s.S.frames[s.f]) {
      if (!!back !== behind || !s.S.layers[layer]) continue;
      const [x, y] = toScreen(p.x + p.facing * fx * UNIT, p.y + fy * UNIT);
      drawSheetFrame(def, s.S.layers[layer], cell, x, y, p.facing, 0);
    }
  }
  function scriptedBody(p, def) {
    const s = scriptedOf(p, def), b = s?.S.body?.[s.f];
    return b ? [p.facing * b[0], -b[1]] : [0, 0];
  }
  // SCRIPTED END

  /**
   * A move's chain (drawing only): from the hand to the tip of its hitbox while the hitbox is out, then reeling back
   * in over `retract` frames. Once the move has hit, it runs to the opponent instead, and stays attached while
   * they're being pulled in.
   */
  function drawChain(p, def, opp) {
    const st = def.states[p.state];
    const ch = st?.move?.chain;
    if (!ch) return;
    let last = -1, first = -1, tip = null;
    st.frames.forEach((f, i) => {
      if (!f.hit.length) return;
      if (first < 0) first = i;
      last = i;
      for (const b of f.hit) tip = !tip || b[0] + b[2] > tip[0] ? [b[0] + b[2], b[1] + b[3] / 2] : tip;
    });
    if (first < 0 || p.frame < first) return;
    const hit = p.contact === 1; // CONTACT.HIT
    const pulling = hit && opp.slideLeft > 0;
    const after = p.frame - last;
    const retract = ch.retract ?? 6;
    if (after > retract && !pulling) return;
    // The hand moves between drawings: `hands` maps a sprite frame index to its hand point; `hand` is the fallback.
    const hand = ch.hands?.[st.frames[Math.min(p.frame, st.frames.length - 1)]?.sprite?.index] ?? ch.hand;
    const [hx, hy] = toScreen(p.x + p.facing * (hand?.[0] ?? 40) * UNIT, p.y + (hand?.[1] ?? 100) * UNIT);
    let [ex, ey] = hit ? toScreen(opp.x, opp.y + 9000) : toScreen(p.x + p.facing * tip[0], p.y + tip[1]);
    if (!hit && after > 0) {
      const t = Math.max(0, 1 - after / retract);
      ex = hx + (ex - hx) * t;
      ey = hy + (ey - hy) * t;
    }
    const dx = ex - hx, dy = ey - hy;
    const len = Math.hypot(dx, dy);
    if (len < 4) return;
    const ang = Math.atan2(dy, dx);
    const seg = ch.segment;
    const step = (seg.frameW ?? 100) * (seg.scale ?? 1); // one tile's length on screen
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.rect(0, -40, Math.max(0, len - (ch.headLength ?? 20)), 80); // the chain stops where the head starts
    ctx.clip();
    for (let d = step / 2; d - step / 2 < len; d += step) drawSheetFrame(def, seg, 0, d, 0, 1);
    ctx.restore();
    if (ch.head) {
      const hk = (ch.head.frameW ?? 100) * (ch.head.scale ?? 1) / 2;
      // The head points along the chain, its far end at the tip (mirrored when the chain runs leftward).
      const back = dx < 0;
      drawSheetFrame(def, ch.head, 0, ex - Math.cos(ang) * hk, ey - Math.sin(ang) * hk, 1, back ? ang + Math.PI : ang);
    }
  }

  function drawPlaceholder(p, def, fr, col) {
    // On the floor (knockdown, KO): no hurtbox, and the figure lies down, head away from the opponent's side.
    if (p.y === 0 && (p.state === 'knockdown' || p.state === 'knockdownSoft' || p.state === 'slide' || (!fr.hurt.length && p.state === 'koDown'))) {
      const [fx, fy] = toScreen(p.x, 0);
      const len = 150;
      const back = -p.facing; // falls backwards
      ctx.fillStyle = col.body;
      ctx.fillRect(back > 0 ? fx - len * 0.35 : fx - len * 0.65 + 34, fy - 34, len - 34, 34);
      ctx.beginPath();
      ctx.arc(fx + back * len * 0.5, fy - 17, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col.dark;
      ctx.fillRect(fx + back * len * 0.5 - 3, fy - 25, 6, 6);
      return;
    }
    const hurt = fr.hurt[0] || [-3000, 0, 6000, 16000];
    const [sx, sy, sw, sh] = boxRect(p, hurt);
    const headR = Math.min(16, sw * 0.3);
    const cx = sx + sw / 2;
    // Body and head.
    ctx.fillStyle = col.body;
    ctx.fillRect(sx + sw * 0.18, sy + headR * 2, sw * 0.64, sh - headR * 2);
    ctx.beginPath();
    ctx.arc(cx, sy + headR, headR, 0, Math.PI * 2);
    ctx.fill();
    // Facing marker (eye side).
    ctx.fillStyle = col.dark;
    ctx.fillRect(cx + p.facing * headR * 0.4 - 3, sy + headR - 3, 6, 6);
    // Attacking limb: from the shoulder (or hip) to the hitbox.
    for (const hb of fr.hit) {
      const [hx, hy, hw, hh] = boxRect(p, hb);
      const tx = hx + hw / 2;
      const ty = hy + hh / 2;
      const fromY = ty > sy + sh * 0.6 ? sy + sh * 0.7 : sy + headR * 2.6;
      ctx.strokeStyle = col.limb;
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx, fromY);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.fillStyle = col.limb;
      ctx.fillRect(hx, hy, hw, hh);
    }
    // Startup: a small wind-up dot so moves read before they hit.
    const st = def.states[p.state];
    if (st.move && !fr.hit.length && p.frame < st.move.startup - 1) {
      ctx.fillStyle = col.limb;
      ctx.beginPath();
      ctx.arc(cx - p.facing * sw * 0.45, sy + headR * 3, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // ---------- Look-only polish (data/system/polish.json, switches in polish.js). None of it is ever read by the
  // game: it is worked out from the state the renderer is shown, once per game frame, and only changes the picture.
  const mkFx = () => ({ land: 99, takeoff: 99, push: 99, pushDir: 0, over: 99, overPx: 0, overStretch: 1, overDir: [1, 0], flash: 0, flashHeavy: false, lean: 0, wasAir: false, state: null, idx: -1, role: null, sn: null, ribbon: null, still: 0 });
  const pfx = [mkFx(), mkFx()]; // per fighter: ages (game frames) of the squash, push and overshoot; the role being shown
  let impactLeft = 0; // game frames of impact frame left
  let stretch = [1, 1]; // the squash / stretch of the fighter being drawn (from the feet)
  /** 1 for `hold` frames, then easing to 0 over `ease` frames. */
  const env = (t, hold, ease) => (t < hold ? 1 : t < hold + ease ? 1 - (t - hold + 1) / (ease + 1) : 0);
  const scratch = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  const sctx = scratch?.getContext?.('2d');
  const canTint = !!(sctx && sctx.clearRect); // flat-colour copies of a drawing need a real canvas
  let shadowImg = null;
  if (canTint) {
    shadowImg = document.createElement('canvas');
    shadowImg.width = shadowImg.height = 64;
    const g = shadowImg.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, '#000000ff'); gr.addColorStop(0.55, '#000000b0'); gr.addColorStop(1, '#00000000');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
  }
  /** A move's snap entry, only while the character file still has the holds it was made from. */
  function snapOf(def, state, fr) {
    const sn = SNAP[def.id]?.moves?.[state];
    const sp = fr.sprite;
    if (!sn || !sp || sp.block) return null;
    const holds = def.sheets[sp.sheet]?.holds;
    // More drawings than holds: the move's timeline picks its drawings (Avner's j.S), so snap timing stays out (Dec 4).
    if (holds && (def.sheets[sp.sheet].count ?? holds.length) > holds.length) return null;
    return holds && holds.length === sn.snap.length && sn.roles.length === holds.length && holds.every((h, i) => h === sn.holds[i]) && sn.snap.reduce((a, b) => a + b, 0) === holds.reduce((a, b) => a + b, 0) ? sn : null;
  }
  /** The drawing under the timing in use (snap or original holds) and its role: { fr, sn, idx, role, next, last }. */
  function timed(p, def, fr) {
    const sn = snapOf(def, p.state, fr);
    if (!sn) return { fr, sn: null, idx: fr.sprite?.index ?? -1, role: null };
    const holds = POLISH.snap.on ? sn.snap : sn.holds;
    let i = 0, t = Math.min(p.frame, holds.reduce((a, b) => a + b, 0) - 1);
    while (t >= holds[i]) t -= holds[i++];
    return { fr: i !== fr.sprite.index ? { ...fr, sprite: { ...fr.sprite, index: i } } : fr, sn, idx: i, role: sn.roles[i], next: sn.roles[i + 1], last: t === holds[i] - 1 };
  }
  /** A hit cue: the victim's flash and push, and the impact frame on big hits. */
  function polishHit(c, game, world) {
    if (c.throw) return;
    const src = world.chars[c.p];
    const mv = src?.states[c.move]?.move ?? src?.projectiles[c.move]?.move;
    const heavy = (mv?.damage ?? 0) >= (FX.hit.find((h) => h.name === 'medium')?.below ?? 800);
    const v = pfx[1 - c.p], a = game.players[c.p], d = game.players[1 - c.p];
    v.flash = POLISH.hitFlash.frames; v.flashHeavy = heavy;
    if (heavy) { v.push = 0; v.pushDir = Math.sign(d.x - a.x) || a.facing; }
    const I = POLISH.impactFrame;
    const big = SNAP[src?.id]?.moves?.[c.move]?.impact ?? ((I.heavies && heavy) || (I.launchers && mv?.launchType === 'hard') || (I.supers && mv?.kind === 'super') || (I.vowFull && c.move === 'vow_strike_full'));
    if (big || (I.counterHits && c.type !== 'hit')) impactLeft = I.frames;
  }
  /** Once per game frame per fighter: landings and takeoffs, the end of an impact drawing (overshoot), the lean. */
  function polishTrack(p, def) {
    const T = pfx[p.id];
    T.land++; T.takeoff++; T.push++; T.over++;
    const air = p.y > 0;
    if (T.wasAir && !air && !p.stun && p.state !== 'knockdown' && p.state !== 'knockdownSoft') T.land = 0;
    if (!T.wasAir && air && p.vy > 0 && !p.stun) T.takeoff = 0;
    T.wasAir = air;
    const base = frameOf(def, p.state, p.frame);
    const now = timed(p, def, base);
    if (T.role === 'impact' && T.sn && (T.state !== p.state ? !def.states[p.state]?.move : now.idx !== T.idx)) {
      const O = POLISH.overshoot, size = O[T.sn.strength] ?? O.medium;
      T.over = 0; T.overPx = T.sn.overshoot?.px ?? size.px; T.overStretch = size.stretch; T.overDir = T.sn.overshoot?.dir ?? [1, 0];
    }
    T.lean = now.role === 'anticipation' && now.next === 'smear' && now.last ? 1 : 0;
    T.state = p.state; T.idx = now.idx; T.role = now.role; T.sn = now.sn;
    // Ribbons (off by default): chains of points hanging from the anchors marked on the drawing being shown, each
    // point sprung toward one segment's length from the one before it, with drag and gravity.
    const R = POLISH.ribbons, sp = now.fr.sprite, image = sp && (sp.block ?? def.sheets[sp.sheet])?.image;
    const A = R.on && image ? SNAP[def.id]?.ribbons?.anchors?.[image]?.[sp.index] : null;
    if (!A) { T.ribbon = null; return; }
    if (POLISH.hitFreeze.on && p.hitstop > 0 && !p.stun && T.ribbon) return; // the attacker's cloth holds still too
    if (!T.ribbon || T.ribbon.length !== A.length) T.ribbon = A.map(() => null);
    A.forEach(([fx, fy], n) => {
      const ax = p.x / UNIT + p.facing * fx, ay = p.y / UNIT + fy;
      const pts = T.ribbon[n] ?? (T.ribbon[n] = Array.from({ length: R.segments }, (_, i) => ({ x: ax - p.facing * (i + 1) * R.length * 0.3, y: ay - (i + 1) * R.length, vx: 0, vy: 0 })));
      pts.ax = ax; pts.ay = ay;
      let px = ax, py = ay;
      for (const q of pts) {
        const dx = q.x - px, dy = q.y - py, d = Math.hypot(dx, dy) || 1;
        q.vx = (q.vx + (px + (dx / d) * R.length - q.x) * R.stiffness) * R.drag;
        q.vy = (q.vy + (py + (dy / d) * R.length - q.y) * R.stiffness - R.gravity) * R.drag;
        q.x += q.vx; q.y = Math.max(2, q.y + q.vy);
        px = q.x; py = q.y;
      }
    });
  }
  function drawRibbons(def, T) {
    if (!POLISH.ribbons.on || !T.ribbon) return;
    const R = POLISH.ribbons;
    ctx.save();
    ctx.strokeStyle = SNAP[def.id]?.ribbons?.color ?? '#e8dcc6';
    ctx.lineCap = 'round';
    for (const pts of T.ribbon) {
      if (!pts) continue;
      let [x0, y0] = toScreen(pts.ax * UNIT, pts.ay * UNIT);
      pts.forEach((q, i) => {
        const [x1, y1] = toScreen(q.x * UNIT, q.y * UNIT);
        ctx.lineWidth = Math.max(1, R.width * (1 - (0.7 * i) / pts.length));
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        x0 = x1; y0 = y1;
      });
    }
    ctx.restore();
  }
  /** Where the fighter's drawing is nudged this frame, in screen px; also sets `stretch`. The core's position never moves. */
  function polishOffset(p, T) {
    let dx = 0, dy = 0, sx = 1, sy = 1;
    const S = POLISH.squash;
    if (S.on) {
      let a = env(T.land, S.land.frames, S.land.ease);
      sy *= 1 + (S.land.tall - 1) * a; sx *= 1 + (S.land.wide - 1) * a;
      a = env(T.takeoff, S.takeoff.frames, S.takeoff.ease);
      sy *= 1 + (S.takeoff.tall - 1) * a; sx *= 1 + (S.takeoff.wide - 1) * a;
      a = env(T.push, S.heavyHit.frames, S.heavyHit.ease);
      dx += T.pushDir * S.heavyHit.px * a; sx *= 1 + (S.heavyHit.wide - 1) * a;
    }
    const O = POLISH.overshoot, a = O.on ? env(T.over, O.hold, O.ease) : 0;
    if (a > 0) {
      dx += p.facing * T.overDir[0] * T.overPx * a; dy -= T.overDir[1] * T.overPx * a;
      if (Math.abs(T.overDir[0]) >= Math.abs(T.overDir[1])) sx *= 1 + (T.overStretch - 1) * a; else sy *= 1 + (T.overStretch - 1) * a;
    }
    if (POLISH.anticipationLean.on && T.lean) dx -= p.facing * POLISH.anticipationLean.px;
    const K = POLISH.hitstopShake;
    if (K.on && p.hitstop > 0 && p.stun > 0 && !p.state.startsWith('block')) dx += (collected % 2 ? 1 : -1) * (T.flashHeavy ? K.heavyPx : K.px);
    stretch = [sx, sy];
    return [dx, dy];
  }
  /** The sheet a frame is drawn from: the cleaned copy when the switch is on and it is there, else the original. */
  function sheetOf(def, fr) {
    const s = fr.sprite;
    if (!s) return null;
    let sheet = s.block ?? def.sheets[s.sheet]; // block: a sheet given outright (the art rules below)
    if (!sheet) return null;
    let raw = null;
    const c = POLISH.cleanSprites.on && CLEAN[def.id]?.[sheet.image];
    if (c && !c.skipFrames?.includes(s.index)) { raw = spriteImage(def.id, c.image); if (raw) sheet = c; }
    raw = raw ?? spriteImage(def.id, sheet.image);
    return raw ? { sheet, raw, index: s.index } : null;
  }
  /** The thin rim of light on the side facing the stage's light: the drawing minus itself moved away from the light. */
  const rims = new Map();
  /** What a player's drawing is taken from: `raw` = the sheet picture (a painted colour's own sheet when it has one), `tok` = that colour's ready copies when they are held. */
  const SRC = { raw: null, tok: null };
  function sourceOf(def, sheet, base, pal) {
    const n = def.palettes.colors.length, set = pal ? def.palettes.colors[pal % n] : null;
    // A colour with its own painted sheets (palettes.colors[i].sheetSuffix: Augustus's crimson): the same cells in <sheet><suffix>.png.
    const raw = (set?.sheetSuffix && spriteImage(def.id, sheet.image.replace(/(\.\w+)$/, set.sheetSuffix + '$1'))) || base;
    const tok = pal ? palTokens.get(raw)?.get(pal % n) : null;
    SRC.raw = raw; SRC.tok = tok && cells.has(tok) ? tok : null;
    return SRC;
  }
  function drawRim(p, def, fr, light, pal = 0) {
    const r = canTint && sheetOf(def, fr);
    if (!r) return;
    const { sheet } = r, from = sourceOf(def, sheet, r.raw, pal), raw = from.raw, tok = from.tok; // (only its shape is used)
    const fw = sheet.frameW ?? raw.naturalWidth / sheet.columns, fh = sheet.frameH ?? raw.naturalHeight / sheet.rows;
    const k = sheet.scale ?? 1;
    const side = (light.side === 'left' ? -1 : 1) * p.facing; // in the drawing's own space
    const key = `${def.id}|${sheet.image}|${r.index}|${side}`;
    let c = rims.get(key);
    if (!c) {
      const sx = (r.index % sheet.columns) * fw, sy = Math.floor(r.index / sheet.columns) * fh, w = POLISH.rimLight.px / k;
      c = document.createElement('canvas');
      c.width = fw; c.height = fh;
      const x = c.getContext('2d');
      let cell = tok ? cellOf(tok, sx, sy, fw, fh) : null;
      if (!cell || !cell.hit) cell = cellOf(raw, sx, sy, fw, fh);
      const cs = cell.src, cx = cell.x, cy = cell.y, cw = cell.w, ch = cell.h, ex = cell.dx, ey = cell.dy; // WARM
      if (cs) x.drawImage(cs, cx, cy, cw, ch, ex, ey, cw, ch);
      x.globalCompositeOperation = 'destination-out';
      if (cs) x.drawImage(cs, cx, cy, cw, ch, ex - side * w, ey + w * 0.6, cw, ch);
      x.globalCompositeOperation = 'source-in';
      x.fillStyle = light.color;
      x.fillRect(0, 0, fw, fh);
      if (rims.size >= 96) rims.delete(rims.keys().next().value);
      rims.set(key, c);
    }
    const [px, py] = toScreen(p.x, p.y);
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(p.facing * k * stretch[0], k * stretch[1]);
    ctx.globalAlpha *= POLISH.rimLight.alpha;
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(c, 0, 0, fw, fh, -(sheet.originX ?? fw / 2), -(sheet.originY ?? fh), fw, fh);
    ctx.restore();
  }

  // A drawing as one flat shape of a colour (cast shadow, afterimages, hit flash, the room's grade). These are drawn
  // every frame, so each is made once and kept (the 160 used most lately): making one anew per frame, on one shared
  // canvas resized each time, was the biggest single cost in a fight and stalled frames by 10 to 40 ms (measured).
  const flats = new Map(); // picture -> Map("x,y,colour" -> canvas)
  const flatOrder = new Map(); // canvas -> [picture, key], oldest first
  function flatShape(img, sx, sy, fw, fh, tint) {
    let per = flats.get(img);
    if (!per) { per = new Map(); flats.set(img, per); }
    const key = `${sx},${sy},${tint}`;
    let c = per.get(key);
    if (c) { const at = flatOrder.get(c); flatOrder.delete(c); flatOrder.set(c, at); return c; }
    if (flatOrder.size >= 160) { // the one drawn longest ago is reused (its canvas too, when the size fits)
      const [old, [oimg, okey]] = flatOrder.entries().next().value;
      flatOrder.delete(old);
      flats.get(oimg)?.delete(okey);
      if (old.width === fw && old.height === fh) c = old;
    }
    c ??= document.createElement('canvas');
    if (c.width !== fw || c.height !== fh) { c.width = fw; c.height = fh; }
    const x = c.getContext('2d');
    const cell = cellOf(img, sx, sy, fw, fh); // WARM
    x.clearRect(0, 0, fw, fh);
    x.globalCompositeOperation = 'source-over';
    if (cell.src) x.drawImage(cell.src, cell.x, cell.y, cell.w, cell.h, cell.dx, cell.dy, cell.w, cell.h);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = tint;
    x.fillRect(0, 0, fw, fh);
    per.set(key, c);
    flatOrder.set(c, [img, key]);
    return c;
  }
  /** tint: a colour = the drawing as one flat shape of that colour (impact frame, hit flash). */
  function drawSprite(p, def, fr, pal, tint = null) {
    const s = fr.sprite;
    const found = sheetOf(def, fr);
    if (!found) return false;
    const { sheet } = found;
    const from = sourceOf(def, sheet, found.raw, pal), raw = from.raw;
    let img = from.tok; // this colour's ready copies, when they are held
    const fw = sheet.frameW ?? raw.naturalWidth / sheet.columns;
    const fh = sheet.frameH ?? raw.naturalHeight / sheet.rows;
    const ox = sheet.originX ?? fw / 2;
    const oy = sheet.originY ?? fh;
    const k = sheet.scale ?? 1; // sheets stored larger than game size (sharper on big screens) are drawn at this scale
    const col = s.index % sheet.columns;
    const row = Math.floor(s.index / sheet.columns);
    const [sx, sy] = toScreen(p.x, p.y);
    // Not held (not warmed yet, or no room): the whole sheet in this colour, made on the spot as before.
    if (!img || !cellOf(img, col * fw, row * fh, fw, fh).hit) { img = paletteSheet(raw, def.palettes, pal, sheet.image); if (!cells.has(img)) { warmSooner(def, sheet.image); warmMissed.set(`${def.id}/${sheet.image}`, (warmMissed.get(`${def.id}/${sheet.image}`) ?? 0) + 1); } }
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(p.facing * k * stretch[0], k * stretch[1]);
    if (tint && canTint) ctx.drawImage(flatShape(img, col * fw, row * fh, fw, fh, tint), 0, 0, fw, fh, -ox, -oy, fw, fh);
    else { const cell = cellOf(img, col * fw, row * fh, fw, fh); if (cell.src) ctx.drawImage(cell.src, cell.x, cell.y, cell.w, cell.h, cell.dx - ox, cell.dy - oy, cell.w, cell.h); } // img: the sheet in this palette; WARM: its ready copy
    ctx.restore();
    return true;
  }

  /**
   * A character's own drawing rules (`art` in its file; drawing only):
   *  - exit: leaving one state for another, a few drawings play first (the end of a landing, a dash stop, standing
   *    up after setting the lantern down);
   *  - byVy: air drawings picked by vertical speed;
   *  - guard: the guard drawing while holding back from an attack that is coming.
   */
  // BLOCKART BEGIN (drawing only; Jay, Dec 26). A character's art.block = { range, stand / crouch / air: { enter, loop,
  // hit: { sprite, holds }, hit.brace } }: going into the guard (holding back while an attack is coming, within range px),
  // the held guard loop, the clip a blocked hit plays from its start (fitted to the blockstun by braceHolds, standing
  // still during the hit pause), and the enter clip backwards on letting go. Tracked once per game frame.
  const blockArt = [null, null]; // { mode: 'guard' | 'hit' | 'leave', stance, t, holds, reached }
  const blockStun = [0, 0];
  const BLOCK_STANCE = { blockStand: 'stand', blockCrouch: 'crouch', blockAir: 'air' };
  function blockTrack(game, world) {
    for (const p of game.players) {
      const def = world.chars[p.id], B = def.art?.block, st = def.states[p.state];
      let s = blockArt[p.id];
      const was = blockStun[p.id];
      blockStun[p.id] = BLOCK_STANCE[p.state] ? p.stun : 0;
      if (!B) { blockArt[p.id] = null; continue; }
      const hitSet = B[BLOCK_STANCE[p.state]];
      if (hitSet) { // in blockstun: a new block (the stun went up, or the state is new) restarts the clip
        if (!s || s.mode !== 'hit' || p.stun > was) s = { mode: 'hit', stance: BLOCK_STANCE[p.state], t: 0, holds: braceHolds(hitSet.hit.holds, hitSet.hit.brace, Math.max(1, p.stun)) };
        else if (!p.hitstop) s.t++;
        blockArt[p.id] = s;
        continue;
      }
      const o = game.players[1 - p.id], dir = relDirAt(p.input, 0, p.facing);
      const coming = !!world.chars[o.id].states[o.state].move?.active || game.projectiles.some((pr) => pr.owner === o.id && !world.chars[o.id].projectiles[pr.kind].noHit);
      const set = st.free ? B[st.stance] : null;
      const guarding = !!set && coming && (dir === 4 || dir === 1 || dir === 7) && Math.abs(o.x - p.x) <= (B.range ?? 450) * UNIT;
      if (guarding) {
        const n = set.enter.holds.reduce((a, b) => a + b, 0);
        if (s?.mode === 'guard' && s.stance === st.stance) s.t++;
        else s = { mode: 'guard', stance: st.stance, t: s?.mode === 'hit' ? n : s?.mode === 'leave' ? Math.max(0, s.reached - s.t) : 0 }; // out of a blocked hit: straight to the loop
      } else if (set && s && s.stance === st.stance) {
        const n = set.enter.holds.reduce((a, b) => a + b, 0);
        if (s.mode === 'leave') s.t++;
        else s = { mode: 'leave', stance: s.stance, t: 0, reached: s.mode === 'hit' ? n : Math.min(n, s.t + 1) };
        if (!leaveDrawing(set, s.reached, s.t)) s = null;
      } else s = null;
      blockArt[p.id] = s;
    }
  }
  /** The block drawing a fighter shows now ({ block, index } for the sprite), or null. */
  function blockShown(p, def) {
    const s = blockArt[p.id], set = s && def.art?.block?.[s.stance];
    if (!set) return null;
    if (s.mode === 'hit') return BLOCK_STANCE[p.state] ? { block: set.hit.sprite, index: drawingAt(s.holds, s.t, false) } : null;
    if (!def.states[p.state].free || def.states[p.state].stance !== s.stance) return null;
    const d = s.mode === 'guard' ? guardDrawing(set, s.t) : leaveDrawing(set, s.reached, s.t);
    return d ? { block: set[d.part].sprite, index: d.index } : null;
  }
  // BLOCKART END

  // HITART BEGIN (drawing only; Jay, Dec 26). A character's art.hit = { split, stand: { high, low }, crouch: { high } },
  // each clip { sprite, holds, hold, recover }: a hit plays the clip from its start and holds on drawing `hold` while
  // the stun lasts (standing still in the hit pause), then the drawings from `recover` on finish over idle / walks /
  // crouch; a new hit restarts it. Standing, a hit whose contact point is lower than `split` px above the feet plays
  // `low`, any other `high`.
  // art.hit.air = { states, rise, fall } (each { sprite, holds, loopFrom }): in those states the rise clip while he is going
  // up and the fall clip from the top of the arc, each once and then cycling from loopFrom; a new hit restarts it.
  // art.hit.spin = { states, start, loop }: the start clip once, then the loop. art.hit.backflip and art.hit.airSpin (Jan 1)
  // are the same shape, for the two newer hit states; a character without them shows its tumble / spin drawings there.
  const airArt = [null, null]; // { kind: 'rise' | 'fall' | 'spin', t }
  const WHIRLS = ['spin', 'backflip', 'airSpin'];
  function airTrack(p, H, struck) {
    const whirl = WHIRLS.find((k) => H[k]?.states.includes(p.state))
      ?? (p.state === 'hitAirSpin' && H.spin ? 'spin' : null); // (no air spin drawings: the spin's)
    const kind = whirl ?? (H.air?.states.includes(p.state) || (p.state === 'hitBackflip' && H.air) ? (p.vy > 0 ? 'rise' : 'fall') : null);
    const a = airArt[p.id];
    if (!kind) airArt[p.id] = null;
    else if (a && a.kind === kind && !struck) { if (!p.hitstop) a.t++; }
    else airArt[p.id] = { kind, t: 0 };
  }
  const hitArt = [null, null]; // { clip, state, t, mode: 'stun' | 'recover' }
  const hitStun = [0, 0];
  const HIT_STANCE = { hitStand: 'stand', hitCrouch: 'crouch' };
  function hitTrack(game, world) {
    for (const p of game.players) {
      const def = world.chars[p.id], H = def.art?.hit, set = H?.[HIT_STANCE[p.state]];
      let s = hitArt[p.id];
      const was = hitStun[p.id];
      hitStun[p.id] = set ? p.stun : 0;
      if (!H) { hitArt[p.id] = null; airArt[p.id] = null; continue; }
      const c = game.cues.find((q) => (q.type === 'hit' || q.type === 'counter') && q.p !== p.id);
      airTrack(p, H, !!c);
      if (set) {
        if (!s || s.mode !== 'stun' || s.state !== p.state || p.stun > was || c) {
          const low = set.low && c && (c.y - p.y) / UNIT < (H.split ?? 0);
          s = { clip: low ? set.low : set.high, state: p.state, t: 0, mode: 'stun' };
        } else if (!p.hitstop) s.t++;
      } else if (s && def.states[p.state].free && def.states[p.state].stance === HIT_STANCE[s.state]) {
        if (s.mode === 'recover') s.t++; else s = { ...s, mode: 'recover', t: 0 };
        if (recoverDrawing(s.clip, s.t) === null) s = null;
      } else s = null;
      hitArt[p.id] = s;
    }
  }
  function hitShown(p, def) {
    const s = hitArt[p.id], a = airArt[p.id], H = def.art?.hit;
    if (a && H) {
      if (WHIRLS.includes(a.kind)) { const S = H[a.kind], n = S.start.holds.reduce((x, y) => x + y, 0); return a.t < n ? { block: S.start.sprite, index: drawingAt(S.start.holds, a.t, false) } : { block: S.loop.sprite, index: drawingAt(S.loop.holds, a.t - n, true) }; }
      const clip = H.air[a.kind];
      return { block: clip.sprite, index: cycleDrawing(clip.holds, clip.loopFrom, a.t) };
    }
    if (!s || !def.art?.hit) return null;
    if (s.mode === 'stun') return p.state === s.state ? { block: s.clip.sprite, index: stunDrawing(s.clip, s.t) } : null;
    if (!def.states[p.state].free) return null;
    const i = recoverDrawing(s.clip, s.t);
    return i === null ? null : { block: s.clip.sprite, index: i };
  }
  // HITART END

  const exitArt = [null, null]; // drawing only: { rule, t } the exit drawings a fighter is showing
  function ruleFrame(p, def, fr, game, world) {
    const art = def.art;
    if (!art) return fr;
    const ex = exitArt[p.id];
    if (ex) return { ...fr, sprite: { block: ex.rule.sprite, index: ex.rule.frames[heldFrame(ex.rule.holds, ex.t, false)[0]] } };
    // art.throws: { <throw move>: { throwHold: { sprite, holds }, throwFinish: { sprite, holds } } }: the shared throw
    // states drawn with that throw's own drawings (which throw it was is kept on the fighter being thrown).
    const own = art.throws && game && (p.state === 'throwHold' || p.state === 'throwFinish') ? (art.throws[game.players[1 - p.id].throwMove] ?? art.throws[def.states[game.players[1 - p.id].throwMove]?.move?.awakenOf])?.[p.state] : null;
    if (own) {
      const t = lastMove[p.id]?.state === p.state ? lastMove[p.id].since : 0;
      return { ...fr, sprite: { block: own.sprite, index: heldFrame(own.holds, t, false)[0] } };
    }
    const bl = blockShown(p, def) ?? hitShown(p, def); // BLOCKART, HITART
    if (bl) return { ...fr, sprite: bl };
    const st = def.states[p.state];
    if (art.guard && st.free && game && world) {
      const o = game.players[1 - p.id];
      const dir = relDirAt(p.input, 0, p.facing);
      const coming = !!world.chars[o.id].states[o.state].move?.active || game.projectiles.some((pr) => pr.owner === o.id && !world.chars[o.id].projectiles[pr.kind].noHit);
      const g = art.guard[st.stance];
      if (g && coming && (dir === 4 || dir === 1 || dir === 7) && Math.abs(o.x - p.x) <= art.guard.range * UNIT) return { ...fr, sprite: { block: g.sprite, index: g.index } };
    }
    if (art.byVy && fr.sprite && art.byVy.states.includes(p.state)) {
      const vy = p.vy / UNIT;
      const row = art.byVy.pick.find((r) => r.above === undefined || vy > r.above);
      return { ...fr, sprite: { ...fr.sprite, index: row.index } };
    }
    return fr;
  }

  /** Avner's lantern: its moon shows his Devotion (one drawing per full bar), and an effect can be pinned to it. */
  function lanternAt(p, def, shown) {
    const L = def.art?.lantern;
    const s = shown.sprite;
    const sheet = s && (s.block ?? def.sheets[s.sheet]);
    const at = L && sheet && L.at[sheet.image]?.[s.index];
    return at ? toScreen(p.x + p.facing * at[0] * UNIT, p.y + at[1] * UNIT) : null;
  }
  function drawLantern(p, def, shown) {
    const at = lanternAt(p, def, shown);
    if (!at) return;
    const L = def.art.lantern;
    if (L.sprite) { // the moon phase by Devotion bars (a placeholder disc; Avner's was removed Nov 27, his flames are on the HUD)
      const bars = Math.min(L.sprite.count - 1, Math.floor((p.meter * (def.stats?.meterBars ?? 4)) / Math.max(1, def.meterMax)));
      drawSheetFrame(def, L.sprite, bars, at[0], at[1], p.facing);
    }
    // A move's pinned effect (the lantern flaring as the moon is called): from one drawing of the move on.
    const st = def.states[p.state];
    const pin = st.move?.pinFx, e = pin && def.effects[pin.effect];
    if (!e) return;
    const from = st.frames.findIndex((f) => f.sprite && f.sprite.index >= pin.fromSprite);
    const t = p.frame - from;
    const total = e.holds.reduce((a, b) => a + b, 0);
    if (from < 0 || t < 0 || t >= total) return;
    drawSheetFrame(def, e.sprite, heldFrame(e.holds, t, false)[0], at[0], at[1], p.facing);
  }

  /** Effects a state carries in step with its own drawings (a stance's aura behind, its light trail in front). */
  function drawLayers(p, def, fr, behind) {
    const layers = def.states[p.state]?.layers;
    if (!layers || !fr.sprite) return;
    for (const l of layers) {
      if (!!l.behind !== behind) continue;
      const e = def.effects[l.effect];
      if (!e) continue;
      const at = e.at ?? [0, 0];
      const [x, y] = toScreen(p.x + p.facing * at[0] * UNIT, p.y + at[1] * UNIT);
      // One pass of the effect per pass of the state, whatever the number of drawings on either side.
      const st = def.states[p.state];
      const at2 = Math.min(st.duration - 1, p.frame);
      fxOp = opOf(e, def, l.effect, 'trail'); // FXOPACITY
      drawSheetFrame(def, e.sprite, Math.floor((at2 * e.sprite.count) / st.duration) % e.sprite.count, x, y, p.facing);
    }
  }

  /**
   * Auras (a mechanic var with `aura`, e.g. an install): named effects looping on the fighter while the var is above
   * 0, each drawing held the effect's `hold` frames, fading out over the last second. An effect may `bob` up and
   * down ({ px, period }) and be see-through (`alpha`).
   */
  const auraAt = {}; // drawing only: where a swapping aura is drawn now, on its way to its place
  function drawAuras(p, def, frame, behind) {
    for (const [k, v] of Object.entries(def.mechanic?.vars || {})) {
      const n = p.vars?.[k];
      if (!v.aura || !(n > 0)) continue;
      for (const l of v.aura) {
        if (!!l.behind !== behind) continue;
        // swap: { <state>: effect }: in that state the aura is another effect (the guardian's attack), played in
        // step with the state by its `holds`. It glides between the two places so nothing jumps.
        const swap = def.effects[l.swap?.[p.state]];
        const e = swap ?? def.effects[l.effect];
        if (!e) continue;
        const at = e.at ?? [0, 0];
        const bob = e.bob ? Math.sin((frame * Math.PI * 2) / e.bob.period) * e.bob.px : 0;
        const key = `${p.id}:${l.effect}`;
        const was = l.swap ? auraAt[key] ?? at : at;
        const now = l.swap ? [was[0] + (at[0] - was[0]) * 0.4, was[1] + (at[1] - was[1]) * 0.4] : at;
        if (l.swap) auraAt[key] = now;
        const [x, y] = toScreen(p.x + p.facing * now[0] * UNIT, p.y + (now[1] + bob) * UNIT);
        ctx.save();
        ctx.globalAlpha *= Math.min(1, n / 60) * (e.alpha ?? 1);
        fxOp = opOf(e, def, swap ? l.swap[p.state] : l.effect, 'aura'); // FXOPACITY
        drawSheetFrame(def, e.sprite, swap ? heldFrame(e.holds, p.frame, false)[0] : Math.floor(frame / (e.hold ?? 4)) % e.sprite.count, x, y, p.facing);
        ctx.restore();
      }
    }
  }

  /** The frame to draw: a mechanic var with `art` swaps a state's drawings for another state's while it is above 0. */
  function artFrame(p, def, fr) {
    // An absorbed hit shows the vow_absorb drawing for a moment, if the character has one.
    if (p.state === 'vow_hold' && absorbUntil[p.id] > collected && def.sheets.vow_absorb) {
      const st = def.states.vow_absorb;
      return { ...fr, sprite: st.frames[Math.min(st.frames.length - 1, Math.max(0, collected - absorbUntil[p.id] + absorbLen[p.id]))].sprite };
    }
    for (const [k, v] of Object.entries(def.mechanic?.vars || {})) {
      const alt = v.art?.[p.state];
      const st = alt && p.vars?.[k] > 0 && def.states[alt];
      if (st) {
        // a looping state (idle, crouch) loops from its loopFrom; a reaction (a hit, a block, a knockdown) plays
        // once and holds its last drawing however long the reaction lasts
        const n = st.frames.length, f = p.frame;
        const i = f < n ? f : st.loop ? st.loopFrom + ((f - st.loopFrom) % Math.max(1, n - st.loopFrom)) : n - 1;
        return { ...fr, sprite: st.frames[i].sprite };
      }
    }
    return fr;
  }

  /** A sheet frame for an animation given as hold lengths, at age t: [index into the holds, finished?]. */
  // MOONRISE BEGIN (Jay's Dec 1 22R brief): a projectile's riseArt, drawn by its age (negative while it waits).
  //   warning: cell 1 for `every`, cells 2-7 looped at `every` while it waits, cell 8 for `every` as the moon comes up;
  //   moon: cells 1-4 at `rise` each, cell 5 for `hold`, then cells 6-8 looped at `loop` while it lifts `lift` px over
  //   `liftFrames`; eruption: from the rise, `every` a cell; break: after the lift, `every` a cell, centred on the
  //   lifted moon (`centre` px above the ground at rest). Every layer's sprite carries its own scale.
  function drawRise(pr, d, def) {
    const A = d.riseArt, a = pr.age;
    const layer = (L, index, lift) => {
      if (!L || index < 0) return;
      const [x, y] = toScreen(pr.x, pr.y + lift * UNIT);
      ctx.save();
      if (L.sprite.additive) ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha *= L.opacity ?? 1;
      drawSheetFrame(def, L.sprite, index, x, y, pr.facing);
      ctx.restore();
    };
    const W = A.warning, M = A.moon, E = A.eruption, B = A.break;
    if (W) {
      const e = W.every ?? 2, w = a + (pr.wait | 0);
      layer(W, a < 0 ? (w < e ? 0 : 1 + (Math.floor((w - e) / e) % 6)) : a < e ? 7 : -1, 0);
    }
    if (a < 0) return;
    if (E) { const e = E.every ?? 2; layer(E, a < 8 * e ? Math.floor(a / e) : -1, 0); }
    const up = 4 * M.rise + M.hold, t = a - up;
    if (a < 4 * M.rise) layer(M, Math.floor(a / M.rise), 0);
    else if (t < 0) layer(M, 4, 0);
    else if (t < M.liftFrames) layer(M, 5 + (Math.floor(t / M.loop) % 3), (M.lift * t) / M.liftFrames);
    else if (B) { const b = t - M.liftFrames, e = B.every ?? 3; layer(B, b < 8 * e ? Math.floor(b / e) : -1, B.centre + M.lift); }
  }
  // MOONRISE END

  function heldFrame(holds, t, loop) {
    const total = holds.reduce((a, b) => a + b, 0);
    if (t >= total) { if (!loop) return [holds.length - 1, true]; t %= total; }
    let i = 0;
    while (t >= holds[i]) t -= holds[i++];
    return [i, false];
  }

  /** A named effect from an `fx` cue: where it was played, or on its fighter if it follows them. */
  // THROWART BEGIN (drawing only). A throw's own art, in the thrower's file: art.throws.<move>.victim = { pose (a state of
  // the thrown fighter whose first drawing they show), path: [[frame, forward px, up px, turn degrees]] } = where the
  // thrown fighter is drawn, from the thrower's feet, by frames since the grab (straight lines between the entries; the
  // game keeps them on the floor at the throw's distance), and art.throws.<move>.fx = [{ play: <effect name>, at }] =
  // effects started that many frames after the grab.
  const throwArt = (q, world) => { const d = world.chars[q.throwBy], T = d?.art?.throws; return T?.[q.throwMove] ?? T?.[d.states[q.throwMove]?.move?.awakenOf] ?? null; }; // AWAKENING: an awakened throw is drawn as the throw it came from
  const throwSeen = [null, null]; // per thrown fighter: the effects already started for this throw
  function throwTrack(game, world) {
    for (const q of game.players) {
      const A = q.state === 'thrown' && q.throwBy >= 0 ? throwArt(q, world) : null;
      if (!A?.fx) { throwSeen[q.id] = null; continue; }
      const t = q.throwHeld - q.stun, a = game.players[q.throwBy], adef = world.chars[a.id];
      if (!throwSeen[q.id] || t === 0) throwSeen[q.id] = new Set();
      A.fx.forEach((f, i) => {
        const named = adef.effects?.[f.play];
        if (!named || t < f.at || throwSeen[q.id].has(i)) return;
        throwSeen[q.id].add(i);
        const at = named.at ?? [0, 0];
        effects.push({ sheet: named, def: adef, x: a.x + a.facing * at[0] * UNIT, y: a.y + at[1] * UNIT, facing: a.facing, age: t - f.at, life: named.life ?? lifeOf(named), owner: named.follow || named.behind ? a.id : undefined, off: at, by: a.id, state: a.state });
      });
    }
  }
  /** Where a thrown fighter is drawn: { dx, dy (screen px from their own place), rot, pose }, or null. */
  function throwLift(q, game, world) {
    if (!world || q.state !== 'thrown' || q.throwBy < 0) return null;
    const V = throwArt(q, world)?.victim, a = game.players[q.throwBy];
    if (!V?.path?.length) return null;
    const t = q.throwHeld - q.stun, P = V.path;
    let i = 0;
    while (i < P.length - 1 && t >= P[i + 1][0]) i++;
    const A = P[i], B = P[Math.min(P.length - 1, i + 1)], k = B[0] > A[0] ? Math.max(0, Math.min(1, (t - A[0]) / (B[0] - A[0]))) : 0;
    const fwd = A[1] + (B[1] - A[1]) * k, up = A[2] + (B[2] - A[2]) * k, rot = (A[3] ?? 0) + ((B[3] ?? 0) - (A[3] ?? 0)) * k;
    const [wx, wy] = toScreen(a.x + a.facing * fwd * UNIT, a.y + up * UNIT), [px0, py0] = toScreen(q.x, q.y);
    return { dx: wx - px0, dy: wy - py0, rot, pose: V.pose ?? null };
  }
  // THROWART END

  // ROD BEGIN (drawing only; Jay's Augustus brief, Dec 28). A projectile sprite's `paletted: true` draws the sheet of its
  // owner's colour (palettes.colors[i].sheetSuffix, like his body); `rise: n` brings it up out of the ground over its
  // first n frames and sinks it over its last n; `noFlip` never mirrors it. The part of the picture under its origin
  // (the peg) is never drawn. A named effect's `sink: n` draws its sprite the same way, going down over n frames.
  // A sprite's `grounded` (Jay, Dec 28: "give the rods a shadow and maybe some shading so they dont look out of
  // place"): `oval` [half width, half height, alpha] = a soft contact shadow at its foot; `cast`: true = its own
  // shape laid on the floor like the fighters' cast shadow (same numbers, same switch); `shade` { bottom, height,
  // side, rim } = painted into the picture once: darker toward the floor (over `height` of its length), darker on the
  // side away from the stage's light, a thin light edge on the side facing it. Needs a real canvas.
  let rodPal = null, rodStage = null;
  const rodShades = new WeakMap();
  function rodShaded(img, sheet, side) {
    const G = sheet.grounded?.shade;
    if (!G || !canTint || typeof document === 'undefined') return img;
    let by = rodShades.get(img);
    if (!by) rodShades.set(img, (by = {}));
    if (by[side]) return by[side];
    const w = sheet.frameW, h = sheet.frameH, oy = sheet.originY ?? h;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-atop'; // only on the picture's own shape
    const down = g.createLinearGradient(0, oy - oy * (G.height ?? 0.5), 0, oy);
    down.addColorStop(0, 'rgba(8,6,20,0)');
    down.addColorStop(1, `rgba(8,6,20,${G.bottom ?? 0.4})`);
    g.fillStyle = down;
    g.fillRect(0, 0, w, h);
    const lit = side === 'right' ? 1 : -1; // which edge of the picture faces the light (no light: from the left)
    const across = g.createLinearGradient(lit > 0 ? w : 0, 0, lit > 0 ? 0 : w, 0);
    across.addColorStop(0, `rgba(255,244,220,${G.rim ?? 0.2})`);
    across.addColorStop(0.3, 'rgba(255,244,220,0)');
    across.addColorStop(0.55, 'rgba(8,6,20,0)');
    across.addColorStop(1, `rgba(8,6,20,${G.side ?? 0.3})`);
    g.fillStyle = across;
    g.fillRect(0, 0, w, h);
    by[side] = c;
    return c;
  }
  /** The picture's own shape in one flat colour (an overheating rod's flash). Needs a real canvas. */
  const rodFlats = new WeakMap();
  function rodFlat(img, colour) {
    if (!img || !canTint || typeof document === 'undefined') return null;
    let by = rodFlats.get(img);
    if (!by) rodFlats.set(img, by = new Map());
    let c = by.get(colour);
    if (!c) {
      c = document.createElement('canvas');
      c.width = img.naturalWidth || img.width; c.height = img.naturalHeight || img.height;
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = colour;
      g.fillRect(0, 0, c.width, c.height);
      by.set(colour, c);
    }
    return c;
  }
  function rodShadows(img, sheet, x, y, h, k, facing, share) {
    const G = sheet.grounded;
    if (!G) return;
    const ox = sheet.originX ?? sheet.frameW / 2;
    if (G.oval) {
      const [rw, rh, al = 0.45] = G.oval;
      ctx.save();
      ctx.globalAlpha *= al * share;
      if (shadowImg) ctx.drawImage(shadowImg, x - rw, y + 1 - rh, rw * 2, rh * 2);
      else { ctx.fillStyle = '#000000'; ctx.beginPath(); ctx.ellipse(x, y + 1, rw, rh, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }
    if (G.cast && POLISH.castShadow?.on && canTint) {
      const C = { ...POLISH.castShadow, ...rodStage?.shadow };
      const side = rodStage?.light?.side, lean = side === 'left' ? 1 : side === 'right' ? -1 : 0;
      scratch.width = sheet.frameW; scratch.height = h;
      sctx.drawImage(img, 0, 0, sheet.frameW, h, 0, 0, sheet.frameW, h);
      sctx.globalCompositeOperation = 'source-in';
      sctx.fillStyle = C.color ?? '#000000';
      sctx.fillRect(0, 0, sheet.frameW, h);
      sctx.globalCompositeOperation = 'source-over';
      ctx.save();
      ctx.globalAlpha *= C.alpha ?? 0.4;
      ctx.translate(x, y);
      ctx.transform(1, 0, -lean * (C.slant ?? 0.9) * (C.flat ?? 0.22), C.flat ?? 0.22, 0, 0);
      ctx.scale(facing * k, k);
      ctx.drawImage(scratch, 0, 0, sheet.frameW, h, -ox, -h, sheet.frameW, h);
      ctx.restore();
    }
  }
  function drawRod(def, sheet, pid, wx, wy, share, facing) {
    const pal = rodPal ? rodPal[pid] : pid, set = pal && def.palettes ? def.palettes.colors[pal % def.palettes.colors.length] : null;
    const img = (sheet.paletted && set?.sheetSuffix && spriteImage(def.id, sheet.image.replace(/(\.\w+)$/, set.sheetSuffix + '$1'))) || spriteImage(def.id, sheet.image);
    const h = Math.round((sheet.originY ?? 0) * Math.max(0, Math.min(1, share)));
    if (!img || h <= 0) return;
    const [x, y] = toScreen(wx, wy), k = sheet.scale ?? 1;
    if (wy === 0) rodShadows(img, sheet, x, y, h, k, facing, Math.max(0, Math.min(1, share)));
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing * k, k);
    ctx.drawImage(rodShaded(img, sheet, rodStage?.light?.side ?? 'left'), 0, 0, sheet.frameW, h, -(sheet.originX ?? sheet.frameW / 2), -h, sheet.frameW, h);
    ctx.restore();
  }
  // ROD END

  // TETHER BEGIN (drawing only; Jay's Augustus brief, Dec 28). A character's art.tether = { sprite, holds, sections:
  // { appear, loop, snap } (drawings, from 0), span (sheet px from the sheet's origin to the bolt's other end),
  // rodAt [forward, up] px (the tie point on a set object, from its foot), hand [forward, up] px (on him, when the pull
  // comes from himself), chest px (up the opponent), opacity }. From a `tug` cue a bolt is stretched and turned so its
  // two ends sit on those two points: `appear`, then `loop` while the opponent is still sliding, then `snap`.
  const tethers = [];
  function tetherTrack(game, world) {
    for (const c of game.cues) if (c.type === 'tug' && world.chars[c.p]?.art?.tether) tethers.push({ p: c.p, rod: c.rod ? c.x : null, age: -1, end: -1, state: game.players[c.p].state });
    for (let i = tethers.length - 1; i >= 0; i--) {
      const t = tethers[i], T = world.chars[t.p]?.art?.tether, o = game.players[1 - t.p];
      if (!T) { tethers.splice(i, 1); continue; }
      t.age++;
      const sum = (a, b) => T.holds.slice(a, b + 1).reduce((x, y) => x + y, 0);
      if (t.end < 0 && t.age >= sum(...T.sections.appear) && (o.slideLeft <= 0 || game.players[t.p].state !== t.state)) t.end = t.age;
      if (t.end >= 0 && t.age - t.end >= sum(...T.sections.snap)) tethers.splice(i, 1);
    }
  }
  function drawTethers(game, world) {
    for (const t of tethers) {
      const def = world.chars[t.p], T = def?.art?.tether;
      if (!T || t.age < 0) continue;
      const S = T.sprite, p = game.players[t.p], o = game.players[1 - t.p], img = spriteImage(def.id, S.image);
      if (!img) continue;
      const part = ([a, b]) => T.holds.slice(a, b + 1), ap = part(T.sections.appear), n = ap.reduce((x, y) => x + y, 0);
      const idx = t.end >= 0 ? T.sections.snap[0] + heldFrame(part(T.sections.snap), t.age - t.end, false)[0]
        : t.age < n ? T.sections.appear[0] + heldFrame(ap, t.age, false)[0] : T.sections.loop[0] + heldFrame(part(T.sections.loop), t.age - n, true)[0];
      const [lx, ly] = t.rod !== null ? toScreen(t.rod + (T.rodAt[0] ?? 0) * UNIT, T.rodAt[1] * UNIT) : toScreen(p.x + p.facing * T.hand[0] * UNIT, p.y + T.hand[1] * UNIT);
      const [rx, ry] = toScreen(o.x, o.y + T.chest * UNIT);
      const len = Math.hypot(rx - lx, ry - ly);
      if (len < 1) continue;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(Math.atan2(ry - ly, rx - lx));
      ctx.scale(len / T.span, S.scale ?? 1);
      ctx.globalAlpha *= T.opacity ?? 1;
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(img, idx * S.frameW, 0, S.frameW, S.frameH, -S.originX, -S.originY, S.frameW, S.frameH);
      ctx.restore();
    }
  }
  // TETHER END

  function drawNamed(e, game) {
    if (e.sheet.sink) { drawRod(e.def, e.sheet.sprite, e.by ?? 0, e.x, e.y, 1 - (e.age + 1) / e.sheet.sink, 1); return; } // ROD
    let x = e.x, y = e.y;
    if (e.sheet.follow && e.owner !== undefined) { const o = game.players[e.owner]; x = o.x + e.facing * e.off[0] * UNIT; y = o.y + e.off[1] * UNIT; }
    const [sx, sy] = toScreen(x, y);
    fxOp = opNamed(e); // FXOPACITY
    const idx = e.sheet.holds ? heldFrame(e.sheet.holds, e.age, !!e.sheet.loop)[0] : e.sheet.loop ? Math.floor(e.age / (e.sheet.hold ?? 3)) % e.sheet.sprite.count : Math.min(e.sheet.sprite.count - 1, Math.floor(e.age / (e.sheet.hold ?? 3)));
    // shrink: { from, to, over, pow } (Jay's Dec 1 charge ring): drawn at its sprite's size x r / from, where
    // r = from - (from - to) * p^pow and p runs 0 to 1 over `over` frames (slow at first, snapping in at the end);
    // it fades in over its first 4 frames, then brightens from 75% as it tightens.
    const S = e.sheet.shrink;
    if (!S) {
      if (e.angle !== undefined) drawSheetFrame(e.def, e.sheet.sprite, idx, sx, sy, e.facing ?? 1, e.angle); else drawSheetFrame(e.def, e.sheet.sprite, idx, sx, sy, e.facing ?? 1);
      const over = overSheet(e.sheet); // a second sheet on top, in step with the first
      if (over) { fxOp = opNamed(e); drawSheetFrame(e.def, over, idx, sx, sy, e.facing ?? 1); }
      return;
    }
    const p = Math.min(1, e.age / Math.max(1, S.over)), r = S.from - (S.from - S.to) * Math.pow(p, S.pow ?? 1.6);
    ctx.save();
    ctx.globalAlpha *= Math.min(1, (e.age + 1) / 4) * Math.min(1, 0.75 + 0.5 * p);
    drawSheetFrame(e.def, { ...e.sheet.sprite, scale: (e.sheet.sprite.scale ?? 1) * (r / S.from) }, idx, sx, sy, e.facing ?? 1);
    ctx.restore();
  }

  /**
   * A burst projectile (War'Teun's vacuum), drawn by the phase the game says it is in. All of it is painted
   * pictures with normal blending. `burstArt` in its data: `start` holds then `fuseLoop` while it waits, `collapse`
   * drawings spread over the collapse; from the burst on, three layers on one centre, all enlarged by the burst's
   * own size (Resonance, resonating): `smoke` (under; starts `delay` frames in, drifts up `rise` px a frame), `fire`,
   * and the sheet's remaining drawings by the `burst` holds (the ring, on top). `opacity` on fire and smoke is a plain
   * see-through share; the vacuum's own drawings are always solid (none of the effect-opacity rules apply to it).
   */
  function drawBurst(pr, d, def) {
    const A = d.burstArt;
    const sum = (h) => h.reduce((a, b) => a + b, 0);
    const before = A.start.length + A.fuseLoop.length;
    if (pr.age < pr.boom) {
      const index = pr.age >= pr.fuse ? before + Math.min(A.collapse.length - 1, Math.floor(((pr.age - pr.fuse) * A.collapse.length) / (pr.boom - pr.fuse)))
        : pr.age < sum(A.start) ? heldFrame(A.start, pr.age, false)[0] : A.start.length + heldFrame(A.fuseLoop, pr.age - sum(A.start), true)[0];
      const [x, y] = toScreen(pr.x, pr.y);
      drawSheetFrame(def, d.sprite, Math.min(d.sprite.count - 1, index), x, y, pr.facing);
      return;
    }
    const t = pr.age - pr.boom, k = ((pr.size ?? 10000) / 10000) * (A.scale ?? 1); // burstArt.scale: the burst layers' own size
    const sized = (sp) => (k === 1 ? sp : { ...sp, scale: (sp.scale ?? 1) * k });
    const layer = (L, age, lift = 0) => {
      if (!L || age < 0) return;
      const [index, over] = heldFrame(L.holds, age, false);
      if (over) return;
      const [x, y] = toScreen(pr.x, pr.y + lift * UNIT);
      ctx.save();
      ctx.globalAlpha *= L.opacity ?? 1;
      drawSheetFrame(def, sized(L.sprite), index, x, y, pr.facing);
      ctx.restore();
    };
    layer(A.haze, t); // an optional soft smoke behind all of it (painted, not light)
    layer(A.glow, t); // an optional back glow, behind everything else of the burst (its sprite says `additive` to be drawn as light)
    layer(A.smoke, t - (A.smoke?.delay ?? 0), (A.smoke?.rise ?? 0) * Math.max(0, t - (A.smoke?.delay ?? 0)) * k);
    layer(A.fire, t);
    const [ring, done] = heldFrame(A.burst, t, false);
    if (!done) { const [x, y] = toScreen(pr.x, pr.y); drawSheetFrame(def, sized(d.sprite), Math.min(d.sprite.count - 1, before + A.collapse.length + ring), x, y, pr.facing); }
  }

  // ---------- LOB: a lobbed projectile (Khai'ro's bracelet), drawn from its age alone ----------
  // `lobArt` in its data. Each sheet layer names one of the character's effects (`fx`), so its size, colour, place and
  // opacity are that effect's (the editor's FX page) and the strengths share them; the layer adds only its timing.
  //   ring (the projectile itself, turning), trail (code-drawn, the rise only), flash (at the hand), lock (on the ring
  //   while it hangs), marker (on the floor under where it will land, until it lands), slam (around the ring as it
  //   drops, then on the floor), dust (on the floor), streak (flying back to the owner's wrist), shake (px).
  // Order, back to front: marker, dust | fighters | trail, ring, lock, slam, flash, streak.
  const lobEnds = []; // landings still playing out (slam and dust outlast the projectile): { A, def, x, facing, age }
  /** One drawing of a layer's effect. angle: extra rotation in radians, on top of the effect's own. */
  const lobDraw = (def, name, index, x, y, facing, angle = 0) => {
    const E = def.effects?.[name];
    if (!E?.sprite) return;
    const [sx, sy] = toScreen(x, y);
    ctx.save();
    fxOp = opOf(E, def, name, 'burst'); // FXOPACITY
    drawSheetFrame(def, E.sprite, Math.min((E.sprite.count ?? 1) - 1, index), sx, sy, facing, angle + (facing * (E.sprite.angle ?? 0) * Math.PI) / 180);
    ctx.restore();
  };
  /** A layer at `age`: played once through `holds` (its own, or its effect's), or intro then loop with `looped`. */
  const lobLayer = (def, L, age, x, y, facing, looped = false) => {
    if (!L?.fx || age < 0) return;
    if (looped) {
      const intro = L.intro ?? [], n = intro.reduce((a, b) => a + b, 0);
      lobDraw(def, L.fx, age < n ? heldFrame(intro, age, false)[0] : intro.length + heldFrame(L.loop, age - n, true)[0], x, y, facing);
      return;
    }
    const holds = L.holds ?? def.effects?.[L.fx]?.holds;
    if (!holds) return;
    const [index, over] = heldFrame(holds, age, false);
    if (!over) lobDraw(def, L.fx, index, x, y, facing);
  };
  /** behind = the layers under the fighters (marker, dust); otherwise the ones over them. */
  function drawLobs(game, world, behind) {
    for (const e of lobEnds) {
      if (behind) lobLayer(e.def, e.A.dust, e.age, e.x, 0, e.facing);
      else if (e.A.slam) { // the drawing after the falling loop on the impact frame, then the rest
        const first = e.A.slam.loop.length, [k, over] = heldFrame([1, ...e.A.slam.after], e.age, false);
        if (!over) lobDraw(e.def, e.A.slam.fx, first + k, e.x, 0, e.facing);
      }
    }
    for (const pr of game.projectiles) {
      const def = world.chars[pr.owner], d = def.projectiles[pr.kind], A = d?.lobArt, L = d?.lob;
      if (!A || !L) continue;
      const [rise, hang, landed, impactEnd] = lobAges(L);
      if (behind) {
        // The marker: under the landing spot from the throw until it lands (it follows a tracking bracelet).
        if (pr.age < landed) lobLayer(def, A.marker, pr.age, pr.age <= rise ? pr.tx : pr.x, 0, 1, true);
        continue;
      }
      // The trail: the path it has just flown, the rise only; it thins and fades behind the ring and is gone a moment after the apex.
      if (A.trail && pr.age <= rise + A.trail.frames) {
        const n = A.trail.frames;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        for (let k = 0; k < n; k++) {
          const a1 = pr.age - k, a0 = a1 - 1;
          if (a0 < 0 || a1 > rise) continue;
          const [x0, y0] = toScreen(...lobRise(L, pr.x0, pr.y0, pr.tx, a0)), [x1, y1] = toScreen(...lobRise(L, pr.x0, pr.y0, pr.tx, a1));
          const f = 1 - k / n;
          for (const [color, w] of [[A.trail.edge, A.trail.width], [A.trail.core, A.trail.width * 0.45]]) {
            ctx.globalAlpha = 0.85 * f; ctx.strokeStyle = color; ctx.lineWidth = Math.max(0.6, w * f);
            ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
          }
        }
        ctx.restore();
      }
      // The bracelet itself: its turning drawings, leaning along the arc while it rises.
      if (A.ring && pr.age < landed) {
        const rising = pr.age <= rise && pr.age > 0;
        const [px0, py0] = rising ? lobRise(L, pr.x0, pr.y0, pr.tx, pr.age - 1) : [pr.x, pr.y];
        const lean = rising ? Math.atan2(-(pr.y - py0), (pr.x - px0) * pr.facing) * (A.ring.lean ?? 0.35) * pr.facing : 0;
        lobDraw(def, A.ring.fx, heldFrame(A.ring.loop, pr.age, true)[0], pr.x, pr.y, pr.facing, lean);
      }
      if (pr.age > rise && pr.age <= hang) lobLayer(def, A.lock, pr.age - rise - 1, pr.x, pr.y, 1, true);
      if (pr.age > hang && pr.age < landed && A.slam) lobDraw(def, A.slam.fx, heldFrame(A.slam.loop, pr.age - hang - 1, true)[0], pr.x, pr.y - (A.slam.lift ?? 0) * UNIT, 1);
      lobLayer(def, A.flash, pr.age, pr.x0, pr.y0, pr.facing);
      // The streak home: from where it fell to the owner's wrist, aimed along the way.
      if (A.streak && pr.age >= impactEnd && L.back > 0) {
        const o = game.players[pr.owner], w = A.streak.wrist ?? [0, 60];
        const tx = o.x + o.facing * w[0] * UNIT, ty = o.y + w[1] * UNIT, f = Math.min(1, (pr.age - impactEnd + 1) / L.back);
        const [ax, ay] = toScreen(pr.x, 0), [bx, by] = toScreen(tx, ty);
        lobDraw(def, A.streak.fx, 1 + heldFrame(A.streak.loop, pr.age - impactEnd, true)[0], pr.x + (tx - pr.x) * f, ty * f, 1, Math.atan2(by - ay, bx - ax));
      }
    }
  }

  /** Live projectiles (game state) and the ones that just ended (their impact frames, where they vanished). */
  function drawProjectiles(game, world, behind = false) { // behind: the ones drawn under both fighters (projectile field `behind`: Neta's pool)
    if (!behind) drawLobs(game, world, false); // LOB
    for (const pr of game.projectiles) {
      const def = world.chars[pr.owner];
      const d = def.projectiles[pr.kind];
      if (!!d?.behind !== behind) continue;
      if (pr.sleep > 0) continue; // a projectile waiting its turn is not drawn yet
      if (d?.layered && def.art?.moon) { drawLayeredProjectile(pr, d, def); continue; } // MOON
      if (d?.riseArt) { drawRise(pr, d, def); continue; } // MOONRISE
      if (!d?.sprite || pr.age < 0) continue; // (age below 0: a spawn's `wait` has not run out)
      // sprite.line { y, thick, from, to, hold }: a bolt stretched across the gap the projectile spans (pr.span), `y` px up,
      // cycling drawings from..to (Augustus's line between two rods)
      if (d.sprite.line && pr.span > 0) {
        const S = d.sprite, Ln = S.line, limg = spriteImage(def.id, S.image);
        if (limg) {
          const [ax, ay] = toScreen(pr.x, (Ln.y ?? 100) * UNIT), [bx] = toScreen(pr.x + pr.facing * pr.span, 0);
          const n = (Ln.to ?? S.count - 1) - (Ln.from ?? 0) + 1, idx = (Ln.from ?? 0) + Math.floor(pr.age / (Ln.hold ?? 2)) % n;
          ctx.save();
          // line.once: the drawings play once and the last one stays (a bolt that travels: it starts where the projectile
          // is and runs toward the far end, mirrored when that is to the left)
          const li = Ln.once ? (Ln.from ?? 0) + Math.min(n - 1, Math.floor(pr.age / (Ln.hold ?? 2))) : idx;
          ctx.translate(Ln.once ? ax : Math.min(ax, bx), ay);
          ctx.scale((Ln.once ? bx - ax : Math.abs(bx - ax)) / (Ln.span ?? S.frameW), (S.scale ?? 1) * (Ln.thick ?? 1));
          ctx.globalAlpha *= def.art?.opacity?.[pr.kind] ?? 1;
          ctx.globalCompositeOperation = 'lighter';
          ctx.drawImage(limg, (li % S.columns) * S.frameW, Math.floor(li / S.columns) * S.frameH, S.frameW, S.frameH, -(S.originX ?? 0), -(S.originY ?? S.frameH / 2), S.frameW, S.frameH);
          ctx.restore();
        }
        continue;
      }
      if (d.sprite.rise || d.sprite.paletted) { // ROD
        const n = d.sprite.rise | 0;
        drawRod(def, d.sprite, pr.owner, pr.x, pr.y, n ? Math.min(1, (pr.age + 1) / n, (d.lifetime - pr.age) / n) : 1, d.sprite.noFlip ? 1 : pr.facing);
        // sprite.charge { color, dim, bright, pulse }: its shape in that colour as light, growing to `dim` as it charges
        // (pr.chg of its kind's charge.full), pulsing up to `bright` once overclocked; the hot flash below takes over
        if (d.sprite.charge && d.charge && pr.chg > 0 && !(pr.hot > 0)) {
          const Cg = d.sprite.charge, share = Math.min(1, pr.chg / d.charge.full), per = Cg.pulse ?? 30, ph = (pr.age % per) / per;
          const a = share < 1 ? (Cg.dim ?? 0.3) * share : (Cg.dim ?? 0.3) + ((Cg.bright ?? 0.8) - (Cg.dim ?? 0.3)) * (ph < 0.5 ? ph * 2 : 2 - ph * 2);
          const [hx, hy] = toScreen(pr.x, pr.y), hk = d.sprite.scale ?? 1, hw = d.sprite.frameW * hk, hh = (d.sprite.originY ?? d.sprite.frameH) * hk;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = a;
          const cimg = rodFlat(spriteImage(def.id, d.sprite.image), Cg.color ?? '#7fd0ff');
          if (cimg && canTint) ctx.drawImage(cimg, 0, 0, d.sprite.frameW, d.sprite.originY ?? d.sprite.frameH, hx - (d.sprite.originX ?? d.sprite.frameW / 2) * hk, hy - hh, hw, hh);
          else { ctx.fillStyle = Cg.color ?? '#7fd0ff'; ctx.fillRect(hx - hw / 4, hy - hh, hw / 2, hh); }
          ctx.restore();
        }
        // sprite.hot { color, alpha, slow, fast, of }: one counting down to its burst (pr.hot) flashes that colour, slowly, then faster
        if (pr.hot > 0 && d.sprite.hot) {
          const Hh = d.sprite.hot, left = Math.min(1, pr.hot / (Hh.of ?? 180)), per = Math.max(2, Math.round((Hh.fast ?? 6) + ((Hh.slow ?? 40) - (Hh.fast ?? 6)) * left));
          const ph = (pr.age % per) / per, a = (Hh.alpha ?? 0.7) * (ph < 0.5 ? ph * 2 : 2 - ph * 2);
          const [hx, hy] = toScreen(pr.x, pr.y), hk = d.sprite.scale ?? 1, hw = d.sprite.frameW * hk, hh = (d.sprite.originY ?? d.sprite.frameH) * hk;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = a;
          const rimg = rodFlat(spriteImage(def.id, d.sprite.image), Hh.color ?? '#ff3020');
          if (rimg && canTint) ctx.drawImage(rimg, 0, 0, d.sprite.frameW, d.sprite.originY ?? d.sprite.frameH, hx - (d.sprite.originX ?? d.sprite.frameW / 2) * hk, hy - hh, hw, hh);
          else { ctx.fillStyle = Hh.color ?? '#ff3020'; ctx.fillRect(hx - hw / 4, hy - hh, hw / 2, hh); }
          ctx.restore();
        }
        // sprite.loopFx: a named effect looping at its foot while it stands (the rod's crackle), once it has risen
        const lf = d.sprite.loopFx && def.effects?.[d.sprite.loopFx];
        if (lf && pr.y === 0 && pr.age >= n && d.lifetime - pr.age > n) {
          const [lx, ly] = toScreen(pr.x, 0);
          fxOp = opNamed({ sheet: lf, def, age: pr.age });
          drawSheetFrame(def, lf.sprite, heldFrame(lf.holds, pr.age, true)[0], lx, ly, 1);
        }
        // sprite.overFx: a named effect looping at its foot, in front of it, from the moment it is overclocked (pr.chg at
        // its kind's charge.full) until it blows (Jay, Dec 29: the rod's smoke wisps and glow)
        const of = d.sprite.overFx && d.charge && (pr.chg | 0) >= d.charge.full && def.effects?.[d.sprite.overFx];
        if (of && pr.y === 0) {
          const [ox, oy] = toScreen(pr.x, 0);
          fxOp = opNamed({ sheet: of, def, age: pr.age });
          drawSheetFrame(def, of.sprite, heldFrame(of.holds, pr.age, true)[0], ox, oy, 1);
        }
        continue;
      }
      if (d.burst && d.burstArt) { drawBurst(pr, d, def); continue; }
      const rel = d.anim?.release ?? [], loop = d.anim?.loop ?? [1];
      const relLen = rel.reduce((a, b) => a + b, 0);
      // anim.wake: a trap's drawings from the moment it woke (played once, the last one held), after release and loop.
      const wk = d.anim?.wake && pr.woke >= 0 ? d.anim.wake : null;
      // anim.from: the sheet's drawing it starts at; anim.wakeCells: which of the wake drawings each of its holds shows.
      const wakeAt = wk ? heldFrame(wk, pr.age - pr.woke, false)[0] : 0;
      const index = Math.min(d.sprite.count - 1, (d.anim?.from ?? 0) + (wk ? rel.length + loop.length + (d.anim.wakeCells?.[wakeAt] ?? wakeAt)
        : pr.age < relLen ? heldFrame(rel, pr.age, false)[0] : rel.length + heldFrame(loop, pr.age - relLen, true)[0]));
      const [x, y] = toScreen(...rootOf(pr, d));
      // echoes: [{ lag, alpha, tint }] (Jay's Dec 1 Crescent Throw): copies where a curling projectile (arc) was `lag`
      // frames ago, showing the drawing it had then, see-through and tinted, under it.
      if (d.echoes && d.path) for (const o of d.echoes) {
        const a = pr.age - o.lag;
        if (a < 0) continue;
        const q = d.path[Math.min(a, d.path.length - 1)], [ex, ey] = toScreen(pr.x0 + pr.facing * q[0], pr.y0 + q[1]);
        ctx.save();
        ctx.globalAlpha *= o.alpha ?? 0.3;
        drawSheetFrame(def, { ...d.sprite, tint: o.tint }, rel.length + heldFrame(loop, Math.max(0, a - relLen), true)[0], ex, ey, pr.facing, tiltOf(d, pr.facing));
        ctx.restore();
      }
      ctx.save();
      if (d.sprite.additive) ctx.globalCompositeOperation = 'lighter';
      fxOp = opOf(d, def, pr.kind, d.zone ? 'zone' : 'projectile'); // FXOPACITY
      const grown = d.grow && pr.age < d.grow.length ? { ...d.sprite, scale: (d.sprite.scale ?? 1) * d.grow[pr.age] } : d.sprite; // grow: smaller on its first frames
      drawSheetFrame(def, grown, index, x, y, pr.facing, tiltOf(d, pr.facing, pr.age, pr));
      const over = overSheet(d.over && { sprite: grown, over: d.over }); // a second sheet on top, in step with the first (Neta's 214)
      if (over) { fxOp = opOf(d, def, pr.kind, d.zone ? 'zone' : 'projectile'); drawSheetFrame(def, over, index, x, y, pr.facing, tiltOf(d, pr.facing, pr.age, pr)); }
      ctx.restore();
    }
  }

  function drawBoxes(p, fr) {
    // Colours: data/system/training.json "boxes". The hurtbox shows what it is this frame: invincible to strikes
    // (blue), armored (orange), else green; throw-invincible adds a yellow outline round it.
    const B = TRAINING_BOXES;
    const hurt = fr.invStrike ? B.invincible : fr.armor ? B.armor : B.hurt;
    const sets = [
      [fr.push, B.push.color, B.push.fill],
      [fr.hurt, hurt.color, hurt.fill],
      ...(fr.invThrow ? [[fr.hurt, B.throwInvincible.color, B.throwInvincible.fill]] : []),
      [fr.throwHurt, B.throwable.color, B.throwable.fill],
      [fr.throw, B.throw.color, B.throw.fill],
      [fr.hit, B.hit.color, B.hit.fill],
    ];
    for (const [list, color, fill] of sets) {
      for (const b of list) {
        const [x, y, w, h] = boxRect(p, b);
        ctx.globalAlpha = fill;
        ctx.fillStyle = color;
        ctx.fillRect(x, y, w, h);
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      }
    }
    ctx.globalAlpha = 1;
    const [ox, oy] = toScreen(p.x, p.y);
    ctx.fillStyle = '#fff';
    ctx.fillRect(ox - 3, oy - 1, 7, 2);
    ctx.fillRect(ox - 1, oy - 3, 2, 7);
  }

  // Cues live for one game frame: pick them up once per frame. Screens call notice() after every step, because a
  // slow display runs several steps between two draws and the cues of the earlier ones would be lost (effects and
  // sparks that never appear); draw() picks up the frame it sees if nobody did.
  let collected = -1;
  // Impact feel (drawing only): the screen jolt and the brightened fighter. data/system/effects.json "impact".
  const shake = { amp: 0, left: 0 };
  const burstShakes = []; // jolts waiting for their frame of a burst projectile's burst (burstArt.shake)
  // ABSOLVEFX BEGIN (drawing only; data/system/effects.json "absolveFx": Jay's Absolve effect, Jan 1)
  const ABS = FX.absolveFx && FX.absolveFx.on !== false ? FX.absolveFx : null;
  const ABS_END = ABS ? Math.max(...ABS.layers.map((l) => l.at + l.hold * l.sprite.count)) : 0;
  // (loading starts now, so the first Absolve of a fight has its pictures; only in a real browser: the picture tools unpack sheets slowly)
  if (ABS && typeof createImageBitmap === 'function') for (const l of ABS.layers) spriteImage(null, l.sprite.image);
  let absolve = null; // { p, start }: who pressed Absolve and on which game frame
  function absolveTrack(game) {
    if (!ABS) return;
    if (absolve && (game.frame < absolve.start || game.frame - absolve.start >= ABS_END)) absolve = null; // over, or the clock went back
    for (const c of game.cues) if (c.type === 'burst') absolve = { p: c.p, start: game.frame };
  }
  /** How dark the stage and the other fighter are drawn now (0 = as usual). */
  const absolveDark = (game) => (absolve && game.frame - absolve.start < ABS.dim.until ? 1 - ABS.dim.to : 0);
  /** The layers showing now, on the fighter's chest, over both fighters (called inside the zoom). */
  function absolveDraw(game) {
    if (!absolve) return;
    const p = game.players[absolve.p], age = game.frame - absolve.start;
    const [x, y] = toScreen(p.x, p.y + ABS.charHeight * ABS.chest * UNIT);
    for (const l of ABS.layers) {
      const i = Math.floor((age - l.at) / l.hold);
      if (age < l.at || i >= l.sprite.count) continue;
      const S = l.layer === 'screen' ? { ...l.sprite, scale: (ABS.screenHeight * H) / l.sprite.frameH / (cam.z || 1) } : l.sprite;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawSheetFrame(null, S, i, x, y, 1);
      ctx.restore();
    }
  }
  // ABSOLVEFX END
  // PARRYFX BEGIN (drawing only; data/system/effects.json "parryFx": Jay's parry shield and its burst, Jan 1)
  const PFX = FX.parryFx && FX.parryFx.on !== false ? FX.parryFx : null;
  const shields = [null, null]; // per fighter: { start, endAt } in game frames (endAt: when the end drawings began)
  const parried = [null, null]; // per fighter: { start, x, y, facing }: the burst, where the shield stood
  const parryAt = (p) => [p.x + p.facing * PFX.at[0] * UNIT, p.y + PFX.at[1] * UNIT];
  function parryTrack(game, world) {
    if (!PFX) return;
    const P = world.sys?.parry, H = PFX.shield.hold, SP = PFX.shield.parts;
    for (const p of game.players) {
      const i = p.id, inIt = PFX.states.includes(p.state);
      let s = shields[i];
      if (s && (!inIt || game.frame < s.start)) s = null; // hit out of it, caught, or the clock went back
      if (inIt && (!s || p.frame < s.frame)) s = { start: game.frame - p.frame, endAt: -1 }; // a new press
      if (s) {
        s.frame = p.frame;
        const age = game.frame - s.start, startLen = SP.start[1] * H;
        const open = P ? p.frame < (P.startup ?? 0) + (P.window ?? 0) : false;
        if (s.endAt < 0 && age >= startLen && !open) s.endAt = s.start + startLen + Math.ceil((age - startLen) / (SP.loop[1] * H)) * SP.loop[1] * H; // the loop finishes its round
        if (s.endAt >= 0 && game.frame - s.endAt >= SP.end[1] * H) s = { start: s.start, endAt: s.endAt, frame: p.frame, done: true };
      }
      shields[i] = s;
      const b = parried[i];
      if (b && (game.frame < b.start || game.frame - b.start >= PFX.success.sprite.count * PFX.success.hold)) parried[i] = null;
    }
    for (const c of game.cues) if (c.type === 'parry') {
      const p = game.players[c.p], [x, y] = parryAt(p);
      shields[c.p] = null;
      parried[c.p] = { start: game.frame, x, y, facing: p.facing };
    }
  }
  function parryLit(sheet, index, gx, gy, facing) {
    const [x, y] = toScreen(gx, gy);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    drawSheetFrame(null, sheet, index, x, y, facing);
    ctx.restore();
  }
  /** The shield of one fighter (drawn right after their body, so it stands in front of them). */
  function parryShield(game, p) {
    const s = PFX && shields[p.id];
    if (!s || s.done) return;
    const H = PFX.shield.hold, SP = PFX.shield.parts, age = game.frame - s.start, startLen = SP.start[1] * H;
    const index = age < startLen ? SP.start[0] + Math.floor(age / H)
      : s.endAt >= 0 && game.frame >= s.endAt ? SP.end[0] + Math.min(SP.end[1] - 1, Math.floor((game.frame - s.endAt) / H))
        : SP.loop[0] + Math.floor((age - startLen) / H) % SP.loop[1];
    const [gx, gy] = parryAt(p);
    parryLit(PFX.shield.sprite, index, gx, gy, p.facing);
  }
  /** The bursts of caught attacks, over both fighters. */
  function parryBursts(game) {
    if (!PFX) return;
    for (const b of parried) if (b) parryLit(PFX.success.sprite, Math.min(PFX.success.sprite.count - 1, Math.floor((game.frame - b.start) / PFX.success.hold)), b.x, b.y, b.facing);
  }
  // PARRYFX END
  const hitFlash = [0, 0];
  const counterTint = [null, null]; // COUNTERTINT: the colour a counter-hit fighter is drawn in while their hit pause lasts
  const jolt = (amp) => { if (amp > 0 && amp >= (shake.left > 0 ? shake.amp : 0)) { shake.amp = amp; shake.left = FX.impact.shake.frames; } };
  // MOMENTS BEGIN (drawing only): the camera push-in (camera.json punch) and slow motion (effects.json slowMotion) on
  // supers, counters, Witness counters, big hits and the KO. Slow motion is only how fast the screen asks for frames
  // (timeScale(), read by the loop); the game runs the same frames either way.
  const PUNCH = CAMERA.punch ?? null;
  const SLOW = FX.slowMotion ?? null;
  const punch = { k: 0, want: 0, hold: 0, x: 0, y: 0 }; // k = extra zoom now, want = where it heads, x / y = focus (units)
  const slowMo = { left: 0, speed: 1, wait: 0, next: null }; // next = { frames, speed } waiting wait frames (the hit freeze)
  let koSeen = false;
  const crowd = (kind, x) => stageR?.r.react(kind, x === undefined ? undefined : x / UNIT); // x: where it happened (the nearer crowd piece cheers first)
  function punchAt(kind, x, y, hold) {
    const k = PUNCH && PUNCH.on !== false ? PUNCH[kind] ?? 0 : 0;
    if (!(k > 0) || (punch.hold > 0 && k < punch.want)) return;
    Object.assign(punch, { want: k, hold: Math.max(1, hold), x, y });
  }
  /** Slow motion for frames game frames at speed, starting after wait frames (a freeze is still either way). */
  function slowFor(frames, speed, wait = 0) {
    if (!SLOW || SLOW.on === false || !(frames > 0) || !(speed > 0 && speed < 1)) return;
    const busy = slowMo.left > 0 ? slowMo.speed : slowMo.next ? slowMo.next.speed : 1;
    if (speed > busy) return; // a slower one already playing or waiting wins
    slowMo.left = 0; slowMo.speed = 1;
    slowMo.next = { frames, speed };
    slowMo.wait = Math.max(0, wait);
    if (slowMo.wait === 0) startSlow();
  }
  function startSlow() { slowMo.left = slowMo.next.frames; slowMo.speed = slowMo.next.speed; slowMo.next = null; }
  /** Once per game frame (from collect): count down, then start what this frame's cues and the match call for. */
  function momentsTrack(game, world) {
    if (punch.hold > 0 && --punch.hold === 0) punch.want = 0;
    if (slowMo.left > 0 && --slowMo.left === 0) slowMo.speed = 1;
    if (slowMo.next && --slowMo.wait <= 0) startSlow();
    const body = FX.motion.bodyY * UNIT;
    for (const c of game.cues) {
      if (c.type === 'superflash') { punchAt('super', c.x, c.y + body, c.frames); crowd('super', c.x); }
      if (c.type !== 'hit' && c.type !== 'counter' && c.type !== 'witness') continue;
      const hold = game.players[1 - c.p]?.hitstop ?? 0;
      if (c.type === 'witness') { punchAt('witness', c.x, c.y, hold); slowFor(c.slow, SLOW?.witness?.speed, hold); crowd('witness', c.x); continue; }
      if (c.type === 'counter') { punchAt('counter', c.x, c.y, hold); crowd('counter', c.x); continue; }
      const src = world?.chars[c.p];
      const mv = src?.states[c.move]?.move ?? src?.projectiles[c.move]?.move;
      if (!c.fellOut && (mv?.crumple || mv?.launchType === 'hard' || mv?.hitReaction === 'hardKD')) { punchAt('big', c.x, c.y, hold); crowd('big', c.x); }
      // The stage's crowd (a stage file's `crowd.on` says which of these it cheers for).
      if ((mv?.damage ?? 0) >= (FX.hit.find((h) => h.name === 'medium')?.below ?? 800)) crowd('heavy', c.x);
      if (!c.fellOut && mv?.launchType) crowd('launch', c.x);
      if (!c.fellOut && (mv?.knockdown || mv?.hitReaction === 'softKD')) crowd('knockdown', c.x);
    }
    // The KO: push in on the loser through the freeze, then slow motion as they fly.
    const m = game.match;
    if (m?.phase === 'ko' && !koSeen) {
      koSeen = true;
      const loser = game.players[m.ko[1] && !m.ko[0] ? 1 : 0];
      punchAt('ko', loser.x, loser.y + body, loser.hitstop);
      crowd('ko', game.players[1 - game.players.indexOf(loser)].x);
      slowFor(SLOW?.ko?.frames, SLOW?.ko?.speed, loser.hitstop);
    } else if (m?.phase !== 'ko') koSeen = false;
  }
  // MOMENTS END
  // FXOPACITY BEGIN (drawing only; data/system/effects.json "opacity": every effect is drawn a little see-through)
  const OP = FX.opacity ?? { classes: {} };
  let fxOp = null; // the opacity of the next effect drawing (drawSheetFrame takes it once); null = not an effect
  let fxPlain = false; // opts.effectsOpacity: false draws every effect as it was before (for comparison pictures)
  let bodies = []; // each fighter's body on the screen in this drawing [x, y, w, h], to notice an effect covering it
  const fxNames = new WeakMap(); // character → (an effect or projectile entry → its name in the character's file)
  function nameOf(def, entry) {
    if (!def || !entry) return undefined;
    if (!fxNames.has(def)) {
      const m = new Map();
      for (const [k, v] of Object.entries(def.effects ?? {})) m.set(v, k);
      for (const [k, v] of Object.entries(def.projectiles ?? {})) m.set(v, k);
      fxNames.set(def, m);
    }
    return fxNames.get(def).get(entry);
  }
  /** An effect's opacity: its own "opacity", else the character's art.opacity entry for its name, else its class. */
  const opOf = (entry, def, name, cls) => (OP.on === false ? 1 : entry?.opacity ?? def?.art?.opacity?.[name] ?? OP.classes?.[cls] ?? 1);
  /** A hit spark: its first drawing (the flash) is drawn at flashFirst, the rest at its opacity. */
  const opSpark = (entry, index) => (OP.on === false ? 1 : index === 0 && OP.flashFirst ? OP.flashFirst : entry?.opacity ?? OP.classes?.hitSpark ?? 1);
  /** A named effect of a character; one with no name there is a move's own hit effect, which counts as a hit spark. */
  const opNamed = (e) => { const n = nameOf(e.def, e.sheet); return n ? opOf(e.sheet, e.def, n, 'burst') : opSpark(e.sheet, e.sheet.holds ? heldFrame(e.sheet.holds, e.age, false)[0] : Math.floor(e.age / (e.sheet.hold ?? 3))); };
  function bodyRect(p, world) {
    const fr = frameOf(world.chars[p.id], p.state, p.frame);
    const boxes = fr.hurt?.length ? fr.hurt : fr.push ? [fr.push] : [];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const b of boxes) { const [x, y, w, h] = boxRect(p, b); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + w); y1 = Math.max(y1, y + h); }
    return x1 > x0 && y1 > y0 ? [x0, y0, x1 - x0, y1 - y0] : null;
  }
  /** What one effect drawing is multiplied by: its opacity, less while it covers too much of a fighter, times the player's setting. */
  function opFor(op, sheet, x, y, facing, k, fw, fh) {
    if (fxPlain) return 1;
    let a = op;
    const w = fw * k * (OP.coverInset ?? 1), h = fh * k * (OP.coverInset ?? 1);
    if (OP.on !== false && a < 1 && OP.coverDrop && w > 0 && w < W * 0.9) {
      const cx = x + facing * (fw / 2 - (sheet.originX ?? fw / 2)) * k, cy = y + (fh / 2 - (sheet.originY ?? fh / 2)) * k;
      for (const b of bodies) {
        if (!b) continue;
        const ox = Math.min(cx + w / 2, b[0] + b[2]) - Math.max(cx - w / 2, b[0]), oy = Math.min(cy + h / 2, b[1] + b[3]) - Math.max(cy - h / 2, b[1]);
        if (ox > 0 && oy > 0 && ox * oy > (OP.coverShare ?? 0.5) * b[2] * b[3]) { a = Math.max(0, a - OP.coverDrop); break; }
      }
    }
    return a * FXO.global;
  }
  // FXOPACITY END
  // SLASHHIT BEGIN (drawing only; data/system/effects.json "slashHit", Jay's brief Dec 7:
  // data/UniversalEffects/Slash_Hit_Effect_v3/Slash_Hit_Effect_Brief.md). Three layers added as light on the contact
  // point: a sphere behind the fighters that grows as it fades, then a beam turned to the move's cutAngle, then a star.
  // The effect frame j stays 0 through the hit-stop of the fighter who was hit, then counts up.
  function slashHitCue(c, src, game) {
    const S = FX.slashHit, move = src?.states[c.move]?.move ?? src?.projectiles[c.move]?.move;
    const base = move?.damage ?? 0;
    let i = FX.hit.findIndex((h) => h.below === undefined || base < h.below);
    if (i < 0) i = FX.hit.length - 1;
    let size = S.size[FX.hit[i].name] ?? 1;
    if (c.type !== 'hit' || move?.kind === 'special' || move?.kind === 'super') size = Math.max(size, S.size.counter ?? 1);
    if (c.slashSize != null) size = c.slashSize; // the hit's own (slashSize)
    const life = Math.max(...Object.values(S.layers).map((L) => L.holds.reduce((a, b) => a + b, 0)));
    effects.push({ slashHit: true, x: c.x, y: c.y, facing: game.players[c.p].facing, cut: c.cut ?? S.defaultCut ?? 0, size, victim: 1 - c.p, age: 0, life: life - 1 });
  }
  function slashHitDraw(e, behind) {
    const S = FX.slashHit, j = e.age;
    const [x, y] = toScreen(e.x, e.y);
    for (const name of S.order) {
      const L = S.layers[name];
      if (!!L.behind !== behind) continue;
      let k = 0, t = j;
      while (k < L.holds.length && t >= L.holds[k]) t -= L.holds[k++];
      if (k >= L.holds.length) continue; // this layer is done
      const img = spriteImage(null, L.image);
      if (!img) continue;
      const G = L.grow ? 1 + L.grow.by * Math.max(0, (j - L.grow.from) / L.grow.over) ** L.grow.pow : 1;
      const m = S.unit * S.cellScale * e.size * G;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = L.gain * (fxPlain ? 1 : FXO.global ?? 1);
      ctx.translate(x, y);
      ctx.scale(e.facing, 1); // mirrored after turning
      if (L.turns) ctx.rotate((-e.cut * Math.PI) / 180); // screen y points down: a positive angle turns up
      ctx.scale(L.scale[0] * m, L.scale[1] * m);
      ctx.drawImage(img, k * L.frameW, 0, L.frameW, L.frameH, -L.pivot[0], -L.pivot[1], L.frameW, L.frameH);
      ctx.restore();
    }
  }
  // SLASHHIT END

  // BLOCKFX BEGIN (drawing only; data/system/effects.json "blockFx": the block effect, a set per strength, Jay Dec 31)
  const BLK = FX.blockFx;
  const guards = [null, null]; // one per defender
  const btnOf = new WeakMap(); // character → { move: its buttons }
  const sumOf = (a) => a.reduce((p, q) => p + q, 0);
  /** light / medium / heavy, from the move that was blocked. */
  function blockStrength(c, world) {
    const src = world.chars[c.p], st = src?.states[c.move], by = BLK.strengthOf ?? {};
    if (!st) return (src?.projectiles[c.move]?.move?.damage ?? 0) < (by.lightProjectileBelow ?? 0) ? 'light' : by.projectile ?? 'heavy';
    if (st.move?.kind !== 'normal') return 'heavy';
    if (!btnOf.has(src)) { const m = {}; for (const cmd of src.commands) m[cmd.move] ??= cmd.buttons; btnOf.set(src, m); }
    return by.buttons?.[btnOf.get(src)[c.move]] ?? 'heavy';
  }
  /** standing / crouching / air, from the defender's state. */
  const stanceOf = (d) => (d.state === 'blockCrouch' ? 'crouch' : d.state === 'blockAir' || d.y > 0 ? 'air' : 'stand');
  /** A block on defender d: the effect starts over at the guard point, in front of their chest. */
  function guardHit(d, how, at) { // at: the contact point, where it stays (blockFx.at "contact")
    guards[d.id] = { at, set: how.set, size: how.size, facing: d.facing, stance: stanceOf(d), phase: 'in', t: 0 }; // the pose at the block: it stays crouch-high if they keep crouching after
  }
  function blockCue(c, game, world) {
    if (!BLK || BLK.on === false) return false;
    const how = BLK.strengths[blockStrength(c, world)], d = game.players[1 - c.p];
    guardHit(d, how, BLK.at === 'contact' ? [c.x, c.y] : null);
    if (how.punch) punchAt('block', (game.players[0].x + game.players[1].x) / 2, c.y, d.hitstop); // a heavy block: the camera pushes in through the freeze
    return true;
  }
  /** One game frame. Drawing 4 (the loop) holds while the blockstun lasts, at least once; then the rest play. */
  function blockAge(game, world) {
    for (const d of game.players) {
      const g = guards[d.id];
      if (!g) continue;
      const S = BLK.sets[g.set];
      if (d.hitstop > 0 && BLK.holdInHitstop !== false && g.phase === 'in' && g.t === 0) continue;
      const stunned = (d.state.startsWith('block') || world.chars[d.id].states[d.state]?.blocking) && d.stun > 0;
      g.t += BLK.speed ?? 1; // blockFx.speed: 2 = twice as fast as the brief's holds
      if (g.phase === 'in' && g.t >= sumOf(S.in)) { g.phase = S.loop.length ? 'loop' : 'out'; g.t = 0; }
      else if (g.phase === 'loop' && !stunned && g.t >= sumOf(S.loop)) { g.phase = 'out'; g.t = 0; }
      else if (g.phase === 'out' && g.t >= sumOf(S.out)) guards[d.id] = null;
    }
  }
  /** Drawn after both fighters (blockFx.front), or right after the defender: in front of them, behind an attacker drawn after. */
  function blockDraw(p) {
    const g = guards[p.id];
    if (!g) return;
    const S = BLK.sets[g.set], f = g.facing, n = S.in.length;
    let frame;
    if (g.phase === 'in') frame = heldFrame(S.in, g.t, false)[0];
    else if (g.phase === 'loop') frame = n + heldFrame(S.loop, g.t, true)[0];
    else {
      const total = sumOf(S.out);
      frame = n + S.loop.length + heldFrame(S.out, Math.min(g.t, total - 1), false)[0];
    }
    const [front, up] = BLK.guard[g.stance]; // follows the defender: in front of the chest, lower crouching
    const at = g.at ? toScreen(g.at[0], g.at[1]) : toScreen(p.x + f * front * UNIT, p.y + up * UNIT);
    const x = at[0], y = at[1];
    const k = (BLK.charHeight * BLK.height * g.size) / S.sprite.bodyH;
    fxOp = BLK.opacity ?? 1; drawSheetFrame(null, { ...S.sprite, scale: k, additive: true }, frame, x, y, f * (BLK.faces ?? 1), 0); // one layer, drawn as light; faces -1 = the sheet is drawn struck from the left
  }
  // BLOCKFX END
  // SHOCKWAVE BEGIN (drawing only; data/system/effects.json "shockwave"; remove the three marked blocks to take it out)
  // Rings that bend the picture behind them. Each ring: where it is (game units), who froze with it, its age in game
  // frames (negative = not started yet) and its numbers, already multiplied by its set's scale.
  const SW = FX.shockwave;
  const rings = [];
  let pulse = null; // the brief whole-screen brightening of the biggest set
  let warp = null, wctx = null; // a copy of the finished fight picture, to bend
  function shockStart(name, x, y, frozenWith, size = 1) {
    const set = SW?.sets?.[name];
    if (!set || SW.on === false) return;
    const k = (set.scale ?? 1) * size;
    for (const r of set.rings) {
      if (rings.length >= (SW.max ?? 8)) rings.shift();
      rings.push({ x, y, who: frozenWith, age: (r.startAt ?? 0) - (r.delay ?? 0), life: r.life, radius: r.radius * SW.charHeight * k, thick: [r.thick[0] * k, r.thick[1] * k], strength: r.strength * k });
    }
    if (set.pulse) pulse = { age: 0, life: set.pulse.frames, alpha: set.pulse.alpha };
  }
  /** Which set a cue plays, or none: the rules in "when", then the move's own entry in the character's art.shockwave. */
  function shockCue(c, game, world) {
    if (!SW || SW.on === false) return;
    const W1 = SW.when ?? {};
    if (c.type === 'groundbounce' && struck[c.p]?.rule.ring) return; // GROUNDFX: that effect fires its own ring
    if (c.type === 'wallbounce' || c.type === 'groundbounce') { if (W1[c.type]) shockStart(W1[c.type], c.x, c.y + (c.type === 'wallbounce' ? FX.motion.bodyY * UNIT : 0), c.p); return; }
    if (c.type !== 'hit' && c.type !== 'counter' && c.type !== 'witness') return;
    const src = world.chars[c.p], st = src?.states[c.move];
    const mv = st?.move ?? src?.projectiles[c.move]?.move;
    const own = src?.art?.shockwave?.[c.move] ?? null;
    let name = null;
    if (game.players[1 - c.p].health <= 0) name = W1.ko;
    else if (mv?.kind === 'super' && st) {
      // A super's last hit: no later frame of the move hits again.
      const f = game.players[c.p].frame, id = st.frames[Math.min(f, st.frames.length - 1)]?.hitId;
      if (!st.frames.some((fr, i) => i > f && fr.hit.length && fr.hitId !== id)) name = W1.superLast;
    }
    if (!name && own && c.type !== 'hit') name = W1.counter;
    if (!name && !c.fellOut) name = (mv?.crumple ? W1.crumple : mv?.launchType === 'hard' ? W1.launcher : mv?.hitReaction === 'hardKD' ? W1.slam : null) ?? null;
    if (!name) name = own;
    if (name) shockStart(name, c.x, c.y, 1 - c.p);
  }
  /** One game frame: rings stand still while the fighter they hit is frozen in hitstop, then play out. */
  function shockAge(game) {
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      if (!(game.players[r.who]?.hitstop > 0)) r.age++;
      if (r.age > r.life) rings.splice(i, 1);
    }
    if (pulse && ++pulse.age > pulse.life) pulse = null;
  }
  /** After the fight is drawn, before the HUD: bend the picture inside each ring, pushing it outward from the centre. */
  function shockDraw() {
    if (!rings.length && !pulse) return;
    const cv = ctx.canvas, real = cv && typeof cv.width === 'number' && cv.width > 1 && typeof ctx.clip === 'function' && typeof ctx.setTransform === 'function';
    const z = cam.z || 1;
    const k = real ? cv.width / W : 1; // real pixels for each of the game's own
    const bands = SW.bands ?? 10;
    let fill = false; // whether there is a copy of the picture to bend
    if (real && SW.warp !== false && rings.some((r) => r.age >= 0)) {
      if (!warp && typeof document !== 'undefined') { warp = document.createElement('canvas'); wctx = warp.getContext?.('2d') ?? null; }
      if (wctx) {
        if (warp.width !== cv.width || warp.height !== cv.height) { warp.width = cv.width; warp.height = cv.height; }
        // Only the part of the picture the rings cover is copied.
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        for (const r of rings) {
          if (r.age < 0) continue;
          const [lx, ly] = onScreen(r.x, r.y), reach = (r.radius + r.thick[1]) * z;
          x0 = Math.min(x0, lx - reach); y0 = Math.min(y0, ly - reach); x1 = Math.max(x1, lx + reach); y1 = Math.max(y1, ly + reach);
        }
        x0 = Math.max(0, Math.floor(x0 * k)); y0 = Math.max(0, Math.floor(y0 * k)); x1 = Math.min(cv.width, Math.ceil(x1 * k)); y1 = Math.min(cv.height, Math.ceil(y1 * k));
        if (x1 > x0 && y1 > y0) {
          wctx.globalCompositeOperation = 'copy';
          wctx.drawImage(cv, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
          fill = true;
        }
      }
    }
    for (const r of rings) {
      if (r.age < 0) continue;
      const t = Math.min(1, r.age / r.life), out = 1 - (1 - t) ** 3; // grows fast, then settles
      const [lx, ly] = onScreen(r.x, r.y);
      const mid = r.radius * out * z, thick = (r.thick[0] + (r.thick[1] - r.thick[0]) * t) * z, strength = r.strength * (1 - t) * z;
      const r0 = Math.max(0, mid - thick / 2), r1 = mid + thick / 2;
      if (fill && strength > 0.05) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        const cx = lx * k, cy = ly * k;
        for (let b = 0; b < bands; b++) {
          const a0 = (r0 + ((r1 - r0) * b) / bands) * k, a1 = (r0 + ((r1 - r0) * (b + 1)) / bands) * k, am = (a0 + a1) / 2;
          const d = strength * k * Math.sin((Math.PI * (b + 0.5)) / bands) ** 2; // a smooth bump: 0 at both edges
          if (d < 0.25 || am - d < 1) continue;
          const s = am / (am - d); // the picture inside this band is drawn this much larger about the centre
          ctx.save();
          ctx.beginPath();
          ctx.arc(cx, cy, a1, 0, Math.PI * 2);
          ctx.arc(cx, cy, a0, 0, Math.PI * 2, true);
          ctx.clip();
          ctx.drawImage(warp, cx - a1 / s, cy - a1 / s, (2 * a1) / s, (2 * a1) / s, cx - a1, cy - a1, 2 * a1, 2 * a1);
          ctx.restore();
        }
        ctx.restore();
      }
      // The edge catches the light (and where the picture cannot be bent, this ring alone is the effect).
      const edge = (fill ? SW.edge ?? 0.1 : SW.fallbackEdge ?? 0.5) * (1 - t);
      if (edge > 0.004 && mid > 0.5) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = edge;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1, thick * (SW.edgeWidth ?? 0.3));
        ctx.beginPath();
        ctx.arc(lx, ly, mid, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
    if (pulse) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = pulse.alpha * (1 - pulse.age / pulse.life);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }
  // SHOCKWAVE END
  // SUPERJUMP ECHO (drawing only; data/system/effects.json "superJumpEcho", Jay Dec 1): from a super jump until the
  // fighter lands, one faint copy of them follows `lag` frames behind. Each fighter's recent positions and states are
  // kept here (recorded by notice(), once per game frame, not during hit freeze, so the echo holds still with them);
  // the copy's drawing is picked from that snapshot when it is drawn.
  const SJE = FX.superJumpEcho || { on: false };
  const sjEcho = [{ on: false, hist: [] }, { on: false, hist: [] }];
  function echoTrack(game, world) {
    for (const p of game.players) {
      const E = sjEcho[p.id];
      if (p.state === 'superJump') E.on = true;
      else if (E.on && p.y <= 0 && world.chars[p.id].states[p.state]?.stance !== 'air') { E.on = false; E.hist = []; }
      if (!E.on || p.hitstop > 0) continue;
      E.hist.push({ id: p.id, x: p.x, y: p.y, vy: p.vy, facing: p.facing, state: p.state, frame: p.frame, vars: p.vars, input: p.input });
      if (E.hist.length > SJE.lag + 1) E.hist.shift();
    }
  }
  function echoDraw(p, def, pal, game, world) {
    const E = sjEcho[p.id];
    if (!SJE.on || !E.on || E.hist.length <= SJE.lag) return;
    const e = E.hist[0];
    const shown = ruleFrame(e, def, artFrame(e, def, timed(e, def, frameOf(def, e.state, e.frame)).fr), game, world);
    ctx.save();
    ctx.globalAlpha *= SJE.alpha;
    drawSprite(e, def, shown, pal);
    ctx.restore();
  }

  // AFTERIMAGES (drawing only; Jay's j.S brief, Dec 4). A character's art.afterimages: { <state>: { from, lags, alpha,
  // color } }: while a fighter is in that state (from its frame `from` on), flat-coloured copies of them are drawn
  // behind them where they were `lags` game frames ago, each at its `alpha`. Positions are recorded once per game
  // frame by notice() (not during hit freeze, so the copies hold still with him).
  const aiHist = [[], []];
  const DASH_AI = FX.dashAfterimages?.on ? FX.dashAfterimages : null;
  function afterTrack(game, world) {
    for (const p of game.players) {
      const A = world.chars[p.id].art?.afterimages ?? (DASH_AI ? {} : null);
      const H = aiHist[p.id];
      if (!A) { H.length = 0; continue; }
      if (p.hitstop > 0) continue;
      H.push({ id: p.id, x: p.x, y: p.y, vy: p.vy, facing: p.facing, state: p.state, frame: p.frame, vars: p.vars, input: p.input });
      if (H.length > 16) H.shift();
    }
  }
  // A rule can instead (or as well) give `ghosts`: [{ drawing, from, alpha: [..] }] (Jay's Lunar's Advent, Dec 7):
  // from the state's frame `from`, a copy of how he looked the last time that drawing of the state's sheet showed, one
  // alpha per frame (so it can fade), drawn where he was then.
  function afterDraw(p, def, pal, game, world) {
    // A character's own rule wins (false = none for that state); else the shared dash afterimages (effects.json dashAfterimages; Jay, Dec 27).
    const own = def.art?.afterimages?.[p.state];
    const rule = own !== undefined ? own : DASH_AI?.states?.[p.state];
    if (!rule) return;
    const H = aiHist[p.id];
    for (const G of rule.ghosts ?? []) {
      const i = p.frame - G.from;
      if (i < 0 || i >= G.alpha.length) continue;
      for (let k = H.length - 1; k >= 0; k--) {
        const e = H[k], fr = frameOf(def, e.state, e.frame);
        if (fr.sprite?.index !== G.drawing || def.sheets[fr.sprite.sheet]?.image !== def.sheets[p.state]?.image) continue; // the same drawing of the same sheet
        const shown = ruleFrame(e, def, artFrame(e, def, timed(e, def, fr).fr), game, world);
        ctx.save();
        ctx.globalAlpha *= G.alpha[i];
        drawSprite(e, def, shown, pal, G.color ?? rule.color ?? 'rgb(170,200,255)');
        ctx.restore();
        break;
      }
    }
    if (p.frame < (rule.from ?? 0)) return;
    (rule.lags ?? []).forEach((lag, i) => {
      const e = H[H.length - 1 - lag];
      if (!e || e.state !== p.state || e.frame < (rule.from ?? 0)) return;
      const shown = ruleFrame(e, def, artFrame(e, def, timed(e, def, frameOf(def, e.state, e.frame)).fr), game, world);
      ctx.save();
      ctx.globalAlpha *= rule.alpha?.[i] ?? 0.2;
      drawSprite(e, def, shown, pal, rule.color ?? 'rgb(170,200,255)');
      ctx.restore();
    });
  }

  // CASTSHADOW (drawing only; Jay, Dec 13; numbers in polish.json "castShadow"). The fighter's drawing as it shows now,
  // in flat colour, stood on the floor under them, squashed flat and leaning away from the stage's light; fades with
  // height. Drawn for both fighters before either body, so a shadow never covers a fighter.
  function castShadow(p, def, game, world, stage, pal) {
    const C = { ...POLISH.castShadow, ...stage?.shadow }; // a stage can give its own numbers (negative flat = falls toward the viewer)
    if (moonStep(p, def, false)) return; // MOON: hidden between vanishing and coming out
    const fade = 1 - p.y / UNIT / (C.fadeHeight ?? 320);
    if (fade <= 0) return;
    const fr = frameOf(def, p.state, p.frame);
    const shown = ruleFrame(p, def, artFrame(p, def, timed(p, def, fr).fr), game, world);
    if (!shown.sprite) return;
    const side = stage?.light?.side;
    // The shadow falls away from the light. `fan` (a stage's shadow block): the light hangs over the middle of the
    // stage, so the lean grows with the fighter's distance from the middle, full at `fan` px, none in the middle.
    const lean = C.fan ? Math.max(-1, Math.min(1, p.x / UNIT / C.fan)) * (C.flat < 0 ? -1 : 1) : side === 'left' ? 1 : side === 'right' ? -1 : 0;
    const [gx, gy] = toScreen(p.x, 0);
    const [bx] = scriptedBody(p, def); // SCRIPTED: the body drawing off his position
    const keep = stretch;
    stretch = [1, 1];
    ctx.save();
    ctx.globalAlpha *= (C.alpha ?? 0.4) * fade;
    ctx.translate(gx + bx, gy);
    ctx.transform(1, 0, -lean * (C.slant ?? 0.9) * (C.flat ?? 0.22), C.flat ?? 0.22, 0, 0); // up the drawing = sideways along the floor
    ctx.translate(-gx, -gy);
    drawSprite({ ...p, y: 0 }, def, shown, pal, C.color ?? '#000000');
    ctx.restore();
    stretch = keep;
  }

  // STAGELOOK BEGIN (drawing only; Jay, Dec 30). What a stage file asks for so the fighters sit in its picture:
  //  - reflection { alpha, squash, fadeHeight, tint, tintAlpha }: a polished floor. Each fighter's drawing upside down
  //    under their feet, `squash` of its height, faint, only below the floor line; a jump moves it away and fades it.
  //    `tint` washes it toward the floor's colour.
  //  - grade { color, alpha }: the stage's light on the fighters: their drawing multiplied by that colour (white = no
  //    change; a dim violet = darker and violet, like the room).
  //  - vignette { color, alpha, inner, outer }: the corners of the fight fall off into that colour (HUD not included).
  function floorReflection(p, def, game, world, stage, pal) {
    const R = stage?.reflection;
    if (!R || !canTint || moonStep(p, def, false)) return;
    const fade = 1 - p.y / UNIT / (R.fadeHeight ?? 260);
    if (fade <= 0) return;
    const fr = frameOf(def, p.state, p.frame);
    const shown = ruleFrame(p, def, artFrame(p, def, timed(p, def, fr).fr), game, world);
    if (!shown.sprite) return;
    const [gx, gy] = toScreen(p.x, 0);
    const [bx] = scriptedBody(p, def);
    const keep = stretch;
    stretch = [1, 1];
    ctx.save();
    ctx.beginPath(); ctx.rect(gx - 2000, gy, 4000, 2000); ctx.clip(); // the floor in front of the feet only
    ctx.translate(gx + bx, gy);
    ctx.transform(1, 0, 0, -(R.squash ?? 0.6), 0, 0); // flipped about the floor line
    ctx.translate(-gx, -gy);
    ctx.globalAlpha *= (R.alpha ?? 0.2) * fade;
    drawSprite(p, def, shown, pal, null);
    if (R.tint) { ctx.globalAlpha *= R.tintAlpha ?? 0.5; drawSprite(p, def, shown, pal, R.tint); }
    ctx.restore();
    stretch = keep;
  }
  function gradeFighter(p, def, shown, pal, stage) {
    const G = stage?.grade;
    if (!G || !canTint || !shown.sprite) return;
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha *= G.alpha ?? 1;
    drawSprite(p, def, shown, pal, G.color);
    ctx.restore();
  }
  function stageVignette(stage, width, height) {
    const V = stage?.vignette;
    if (!V || !ctx.createRadialGradient) return;
    const g = ctx.createRadialGradient(width / 2, height * 0.55, height * (V.inner ?? 0.5), width / 2, height * 0.55, width * (V.outer ?? 0.7));
    g.addColorStop(0, `${V.color}00`);
    g.addColorStop(1, V.color);
    ctx.save();
    ctx.globalAlpha = V.alpha ?? 0.5;
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
  // STAGELOOK END

  // RITECANCEL BEGIN (drawing only; Jay's brief, Dec 4; numbers in data/system/effects.json "riteCancel", frames
  // worked out by src/render/rite-cancel.js). On a ritecancel cue the effect runs its `length` frames (advanced once
  // per game frame by collect(), freezes included), placed on the cancelling fighter's chest every frame: the ring
  // behind his body (riteLayer 'ring'), the threads in front of it ('threads'), the white flash over everything in the
  // fight (riteTop), the tint over the whole picture once the zoom ends (riteTint), and on top of that the RITE word
  // and end dot, a banner pinned to the screen that slides in from the canceller's side like a counter hit (riteBanner).
  const RC = FX.riteCancel;
  const stinger = createStinger(ctx, STINGER); // RITEFUL STINGER (src/render/riteful-stinger.js)
  const cutin = createCutin(ctx, brush); // CUTIN: a super's full-screen film (src/render/cutin.js)
  const riteFx = []; // { p, f, set }: set = the colour set (a whiff cancel uses whiffColour, Jay Dec 5)
  function riteTrack(game) {
    if (!RC) return;
    for (let i = riteFx.length - 1; i >= 0; i--) if (++riteFx[i].f > Math.max(RC.length, riteFx[i].burst ? burstLen : 0)) riteFx.splice(i, 1);
    for (const c of game.cues) if (c.type === 'ritecancel') {
      const name = (c.whiff && RC.whiffColour) || RC.colour;
      // burst (Jay, Dec 26): for the colour sets it lists, one strip in place of the ring, the threads and the flash
      riteFx.push({ p: c.p, f: 1, set: RC.colours[name] ?? RC.colours[RC.colour], burst: !!RC.burst && RC.burst.for.includes(RC.colours[name] ? name : RC.colour) });
    }
  }
  /** The cancelling fighter's chest on screen and the size factor (their height / the brief's 434 px). */
  function riteChest(p, def) {
    const own = def?.art?.riteCancel ?? {};
    const h = own.height ?? RC.height;
    const chest = own.chest ?? [0, h * RC.chestPct];
    const [x, y] = toScreen(p.x + p.facing * chest[0] * UNIT, p.y + chest[1] * UNIT);
    return { x, y, k: h / RC.preview };
  }
  const riteSheet = (name, set) => ({ ...RC.sheets[name], image: set[name] });
  const burstLen = RC?.burst ? RC.burst.holds.slice(RC.burst.start ?? 0).reduce((a, b) => a + b, 0) : 0;
  /** The burst strip, in front of the fighter: centred on the chest, never mirrored, sized by the fighter's height. */
  function riteBurst(p, def, e) {
    const B = RC.burst, cell = cellAt(B.holds.slice(B.start ?? 0), 1, e.f);
    if (cell < 0) return;
    const own = def?.art?.riteCancel ?? {}, h = own.height ?? RC.height;
    const { x, y } = riteChest(p, def);
    drawSheetFrame(null, { ...B.sprite, image: B.sheet, scale: (B.size * h) / B.sprite.frameW }, (B.start ?? 0) + cell, x, y, 1, 0);
  }
  function riteLayer(p, def, name) {
    if (!RC) return;
    for (const e of riteFx) {
      if (e.burst) { if (e.p === p.id && name === 'threads') riteBurst(p, def, e); continue; }
      const fr = e.p === p.id && riteFrame(RC, e.f);
      const L = fr && fr[name];
      if (!L) continue;
      const { x, y, k } = riteChest(p, def);
      const sheet = riteSheet(name, e.set);
      for (const c of L.fan) {
        ctx.save();
        ctx.globalAlpha *= c.w; // the copies' weights add up to 1, so the burst never washes out
        drawSheetFrame(null, { ...sheet, scale: sheet.scale * L.scale * k * c.k }, L.cell, x, y, p.facing, 0);
        ctx.restore();
      }
    }
  }
  function riteGlow(x, y, r, colour, alpha) {
    if (r <= 0 || alpha <= 0) return;
    for (let a = alpha; a > 0; a -= 1) { // brighter than 1: drawn again on top
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, colour);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = Math.min(1, a);
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
  function riteTop(game, world) {
    if (!RC) return;
    for (const e of riteFx) {
      const fr = riteFrame(RC, e.f);
      const p = game.players[e.p];
      if (!fr || !p || e.burst) continue;
      if (!fr.flash) continue;
      const { x, y, k } = riteChest(p, world.chars[p.id]);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      riteGlow(x, y, fr.flash.radius * k, '#ffffff', fr.flash.bright);
      ctx.restore();
    }
  }
  /** The RITE banner and its end dot: pinned to the screen (drawn after the zoom), sliding in from the canceller's side. */
  function riteBanner(width, height) {
    if (!RC) return;
    const Wd = RC.word, S = RC.sheets.word;
    for (const e of riteFx) {
      const fr = riteFrame(RC, e.f);
      if (!fr || (!fr.word && !fr.dot)) continue;
      const pl = wordPlace(Wd, fr.word?.at ?? 1, e.p, width, height);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      if (fr.word) {
        const img = spriteImage(null, e.set.word);
        const sc = (Wd.width * width) / S.frameW;
        if (img) for (let a = fr.word.bright; a > 0; a -= 1) {
          ctx.save();
          ctx.globalAlpha = Math.min(1, a);
          ctx.translate(pl.x, pl.y);
          ctx.rotate(pl.angle);
          ctx.scale(fr.word.sx * sc, fr.word.sy * sc); // never mirrored: only its side and slant are
          ctx.drawImage(img, 0, 0, S.frameW, S.frameH, -S.originX, -S.originY, S.frameW, S.frameH);
          ctx.restore();
        }
      }
      if (fr.dot) {
        const d = width / 1280; // the brief's preview px
        riteGlow(pl.x, pl.y, fr.dot.glow * d, e.set.glow, 1);
        riteGlow(pl.x, pl.y, fr.dot.core * d, '#ffffff', 1);
      }
      ctx.restore();
    }
  }
  function riteTint(width, height) {
    if (!RC) return;
    let a = 0, tint = null;
    for (const e of riteFx) { const t = riteFrame(RC, e.f)?.tint ?? 0; if (t > a) { a = t; tint = e.set.tint; } }
    if (a <= 0) return;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
  // RITECANCEL END

  // The universal systems' effect slots (data/system/effects.json "slots").
  const SLOTS = FX.slots || { sheets: {}, absorbPoseFrames: 8, ritefulTint: 0.45 };
  // GROUNDFX BEGIN (drawing only). art.groundFx: { <move>: { play: <effect>, ring: { frame, set } } } in a character's
  // file: when a fighter last hit by that move next touches the ground (a ground bounce or a knockdown), the effect
  // plays at that spot on the ground line; ring = a shockwave set fired when the effect reaches that drawing (1 = first).
  const struck = [null, null]; // per fighter hit: { rule, by, up } (up: seen off the ground since the hit)
  const ringsDue = []; // { left, set, x, y, who }
  /** An effect whose entry has ring: { frame, set } fires that shockwave set when it reaches that drawing (1 = the first). */
  const ringOf = (named, x, y, who) => { const g = named.ring; if (g) ringsDue.push({ left: (named.holds ?? []).slice(0, Math.max(0, (g.frame ?? 1) - 1)).reduce((a, b) => a + b, 0), set: g.set, x, y, who }); };
  function groundFxHit(c, world) {
    const rule = world.chars[c.p]?.art?.groundFx?.[c.move];
    struck[1 - c.p] = rule ? { rule, by: c.p, up: false } : null; // any other hit takes over
  }
  function groundFxLand(id, x, game, world) {
    const s = struck[id];
    struck[id] = null;
    const def = world.chars[s.by], named = def?.effects?.[s.rule.play];
    if (!named) return;
    effects.push({ sheet: named, def, x, y: 0, facing: game.players[s.by].facing, age: 0, life: lifeOf(named) });
    ringOf({ holds: named.holds, ring: s.rule.ring }, x, 0, id);
  }
  function groundFxAge(game, world) {
    for (let i = ringsDue.length - 1; i >= 0; i--) {
      const r = ringsDue[i];
      if (r.left-- > 0) continue;
      shockStart(r.set, r.x, r.y, r.who);
      ringsDue.splice(i, 1);
    }
    for (const p of game.players) {
      const s = struck[p.id];
      if (!s) continue;
      if (p.y > 0) s.up = true;
      else if (s.up) groundFxLand(p.id, p.x, game, world); // came down without a bounce: a knockdown
      else if (!p.combo) struck[p.id] = null; // the combo ended on the ground
    }
  }
  // GROUNDFX END
  const lastMove = [null, null]; // drawing only: last seen state and x, to notice a dash starting or a landing
  const absorbUntil = [-1, -1]; // drawing only: the game frame until which a fighter shows the vow_absorb drawing
  const absorbLen = [0, 0]; // and how many frames that drawing plays for
  /** How far above the feet an effect sits: 'feet', 'body' or 'head'. */
  const heightOf = (at) => (at === 'body' ? FX.motion.bodyY : at === 'head' ? SLOTS.headY ?? 200 : 0) * UNIT;
  /** Play the effects a rule (or a list of rules) names. p = the fighter the cue is about, c = the cue. */
  function slotPlay(rules, p, game, c) {
    for (const rule of Array.isArray(rules) ? rules : rules ? [rules] : []) {
      const s = SLOTS.sheets[rule.play];
      if (!s) continue;
      const o = game.players[1 - p.id];
      const who = rule.on === 'other' ? o : p;
      let x = who.x + who.facing * (rule.forward ?? 0) * UNIT, y = who.y + heightOf(rule.at);
      if (rule.on === 'point' && c) { x = c.x; y = c.y; }
      if (rule.on === 'between') x = (p.x + o.x) / 2;
      effects.push({ motion: s, screen: rule.on === 'screen', x, y, facing: s.fixed ? 1 : who.facing, age: 0, life: mLife(s) }); // fixed: never mirrored
    }
  }
  function slotCue(c, game, world) {
    const p = game.players[c.p];
    if (!p) return;
    const rules = SLOTS.cues || {};
    if (c.type === 'absorb') {
      // The cue is the attacker's; the fighter holding Vow is the other one. Their absorb drawing starts over.
      const d = game.players[1 - c.p];
      const own = world.chars[d.id];
      absorbLen[d.id] = own.sheets.vow_absorb ? own.states.vow_absorb.frames.length : SLOTS.absorbPoseFrames;
      absorbUntil[d.id] = game.frame + absorbLen[d.id];
    }
    if ((c.type === 'hit' || c.type === 'counter' || c.type === 'witness') && String(c.move).startsWith('vow_strike')) slotPlay(rules.vowhit, p, game, c);
    if (c.type === 'burst' && ABS) return; // ABSOLVEFX: replaces the older burst sheet
    slotPlay(rules[c.type], p, game, c);
  }
  // RITEFUL AURA BEGIN (drawing only; effects.json slots.ritefulAura). While a fighter is Riteful (p.riteful > 0): a soft
  // purple glow round their drawing and a rising aura or glints looping on them (sheet RA.glints, behind them when RA.behind) (glow: copies of it in one colour, `width` px out in eight directions behind them,
  // and a faint wash of that colour over them, both pulsing every `pulse` frames) and a column of glints looping on them.
  const RA = SLOTS.ritefulAura;
  // It shows while Riteful, through the Riteful move (a state ending _rf), and RA.linger game frames after both,
  // fading over the last RA.fade of them (Jay, Dec 7). ritefulSeen[id] = the last game frame either was true.
  const ritefulSeen = [-1e9, -1e9];
  function ritefulTrack(game) {
    for (const q of game.players) if ((q.riteful | 0) > 0 || q.state.endsWith('_rf')) ritefulSeen[q.id] = game.frame;
  }
  /** 0..1: how strongly the aura shows on p now (0 = not at all). */
  function ritefulLevel(p, game) {
    if (!RA) return 0;
    const since = game.frame - ritefulSeen[p.id];
    if (since < 0) { ritefulSeen[p.id] = -1e9; return 0; } // a new game or a rewind
    const linger = RA.linger ?? 0, fade = Math.max(1, RA.fade ?? 1);
    if (since > linger) return 0;
    return Math.min(1, (linger - since) / fade + (since <= 0 ? 1 : 0));
  }
  const riteful = (p, game) => ritefulLevel(p, game) > 0;
  function ritefulGlints(p, game, behind) {
    const lv = ritefulLevel(p, game), s = lv > 0 && SLOTS.sheets[RA.glints];
    if (!s || !!RA.behind !== behind) return;
    const [x, y] = toScreen(p.x, p.y + (RA.y !== undefined ? RA.y * UNIT : heightOf(RA.at)));
    ctx.save();
    if (s.additive) ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha *= lv;
    fxOp = opOf(s, null, null, 'aura'); // FXOPACITY
    drawSheetFrame(null, s.sprite, Math.floor(game.frame / s.hold) % s.sprite.count, x, y, p.facing);
    ctx.restore();
  }
  function ritefulGlow(p, def, shown, pal, game, behind) {
    const g = RA?.glow;
    const lv = ritefulLevel(p, game);
    if (!g || lv <= 0 || !canTint) return;
    const pulse = lv * (g.pulse ? 1 - (g.pulseDepth ?? 0.3) * (0.5 + 0.5 * Math.cos((game.frame / g.pulse) * 2 * Math.PI)) : 1);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (behind) {
      ctx.globalAlpha *= g.alpha * pulse;
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.save();
        ctx.translate(Math.round(Math.cos(a) * g.width), Math.round(Math.sin(a) * g.width));
        drawSprite(p, def, shown, pal, g.color);
        ctx.restore();
      }
    } else {
      ctx.globalAlpha *= g.tint * pulse;
      drawSprite(p, def, shown, pal, g.color);
    }
    ctx.restore();
  }
  // RITEFUL AURA END
  // AWAKENING BEGIN (drawing only; Jay's brief, Dec 30; numbers in data/system/awakening.json, the character's colour and
  // body sparks in its art.awakening). While a fighter's Awakening is on (p.awake): the shared aura behind them (the
  // ignite clip once, then the loop), tinted their colour, trailing them by AU.follow of the gap a frame, squashed while
  // they crouch; a soft light of that colour hugging their drawing; and art.awakening.sparks = small sparks on their
  // body by how full a mechanic var is (Augustus's Live Guard charge).
  const AU = AWAKENING.aura;
  const awkSt = [{ since: -1, x: 0, y: 0 }, { since: -1, x: 0, y: 0 }];
  const awkSum = (h) => h.reduce((a, b) => a + b, 0);
  const awkHash = (a, b, c) => { let h = (a * 73856093) ^ (b * 19349663) ^ (c * 83492791); h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function awkTrack(game) {
    for (const p of game.players) {
      const s = awkSt[p.id];
      if (!p.awake) { s.since = -1; continue; }
      const fresh = game.cues.some((c) => c.type === 'awakening' && c.p === p.id);
      if (s.since < 0 || game.frame < s.since || fresh) { s.since = fresh ? game.frame : game.frame - awkSum(AU.ignite.holds); s.x = p.x; s.y = p.y; }
      s.x += Math.round((p.x - s.x) * AU.follow); s.y += Math.round((p.y - s.y) * AU.follow);
      if (Math.abs(p.x - s.x) < UNIT) s.x = p.x;
      if (Math.abs(p.y - s.y) < UNIT) s.y = p.y;
    }
  }
  const awkColour = (def) => def.art?.awakening?.colour ?? AWAKENING.colour;
  function awkDraw(p, def, game) {
    const s = awkSt[p.id];
    if (s.since < 0 || !AU) return;
    const t = game.frame - s.since, n = awkSum(AU.ignite.holds);
    const clip = t < n ? AU.ignite : AU.loop;
    const idx = drawingAt(clip.holds, t < n ? t : t - n, t >= n);
    const [x, y] = toScreen(s.x, s.y);
    const crouch = def.states[p.state]?.stance === 'crouch' ? AU.crouch : 1;
    ctx.save();
    ctx.translate(x, y); ctx.scale(1, crouch); ctx.translate(-x, -y);
    ctx.globalAlpha *= AU.opacity ?? 1;
    drawSheetFrame(null, { ...clip.sprite, additive: true, tint: awkColour(def) }, idx, x, y, p.facing);
    ctx.restore();
  }
  function awkGlow(p, def, shown, pal, game) {
    const g = AU?.glow;
    if (!g || awkSt[p.id].since < 0 || !canTint) return;
    const k = g.low + (g.high - g.low) * (0.5 - 0.5 * Math.cos((game.frame / g.pulse) * 2 * Math.PI));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha *= k;
    if (g.blur && 'filter' in ctx) ctx.filter = `blur(${g.blur}px)`;
    drawSprite(p, def, shown, pal, awkColour(def));
    ctx.restore();
  }
  function awkSparks(p, def, game) {
    const S = def.art?.awakening?.sparks;
    if (!S || !p.awake) return;
    const v = p.vars[S.var] | 0, ph = [...S.phases].reverse().find((q) => v >= q.from);
    if (!ph) return;
    const len = awkSum(S.holds), box = (frameOf(def, p.state, p.frame).hurt[0]) ?? [-3000, 0, 6000, 16000];
    const at = (seed, j) => [p.x + p.facing * (box[0] + box[2] * (0.15 + 0.7 * awkHash(seed, j, 1))), p.y + box[1] + box[3] * (0.3 + 0.65 * awkHash(seed, j, 2))];
    ctx.save();
    for (let j = 0; j < ph.count; j++) {
      const f = game.frame + j * Math.floor(ph.every / ph.count) * 7 + p.id * 13, born = Math.floor(f / ph.every), t = f % ph.every;
      if (t >= len) continue;
      const [gx, gy] = at(born, j), [x, y] = toScreen(gx, gy);
      const sheet = awkHash(born, j, 3) < 0.5 ? S.sheets.crawl : S.sheets.knot;
      drawSheetFrame(def, { ...sheet, scale: sheet.scale * (ph.scale ?? 1) }, drawingAt(S.holds, t, false), x, y, awkHash(born, j, 4) < 0.5 ? 1 : -1, awkHash(born, j, 5) * 2 * Math.PI);
    }
    if (ph.arcEvery && S.sheets.arc) {
      const born = Math.floor(game.frame / ph.arcEvery), t = game.frame % ph.arcEvery;
      if (t < len) {
        const [ax, ay] = toScreen(...at(born, 91)), [bx, by] = toScreen(...at(born, 92));
        const d = Math.hypot(bx - ax, by - ay) || 1, A = S.sheets.arc;
        drawSheetFrame(def, { ...A, scale: Math.max(0.2, d / (A.frameW * 0.8)) }, drawingAt(S.holds, t, false), (ax + bx) / 2, (ay + by) / 2, 1, Math.atan2(by - ay, bx - ax));
      }
    }
    ctx.restore();
  }
  // AWAKENING END
  // STANCE AURA BEGIN (drawing only; a character's art.aura: { states, layers, fadeIn, fadeOut }; Neta's stance, Dec 24).
  // While they are in one of `states` their named effects `layers` loop on them (each at its own `at`, behind the body
  // when it says `behind`), all on one clock, fading in over fadeIn game frames and out over fadeOut once they leave.
  const aura = [{ lv: 0, t: 0 }, { lv: 0, t: 0 }];
  let auraFrame = 0;
  function auraTrack(game, world) {
    if (game.frame < auraFrame) for (const a of aura) a.lv = 0; // a new game or a rewind
    auraFrame = game.frame;
    for (const p of game.players) {
      const A = world.chars[p.id].art?.aura, a = aura[p.id];
      if (!A) { a.lv = 0; continue; }
      a.t = a.lv > 0 ? a.t + 1 : 0;
      a.lv = A.states.includes(p.state) ? Math.min(1, a.lv + 1 / Math.max(1, A.fadeIn ?? 1)) : Math.max(0, a.lv - 1 / Math.max(1, A.fadeOut ?? 1));
    }
  }
  function auraDraw(p, def, game, behind) {
    const A = def.art?.aura, a = aura[p.id];
    if (!A || a.lv <= 0) return;
    ctx.save();
    ctx.globalAlpha *= a.lv;
    for (const name of A.layers) {
      const e = def.effects?.[name], at = e?.at ?? [0, 0];
      if (e && !!e.behind === behind) drawNamed({ sheet: e, def, x: p.x + p.facing * at[0] * UNIT, y: p.y + at[1] * UNIT, facing: p.facing, age: a.t }, game);
    }
    ctx.restore();
  }
  // STANCE AURA END
  /** The effect looping on a fighter for as long as they are in a state (the Vow guard, the crumple stars...). */
  function drawWhile(p, behind) {
    const rule = SLOTS.while?.[p.state];
    const s = rule && SLOTS.sheets[rule.play];
    if (!s || !!rule.behind !== behind) return;
    const t = (lastMove[p.id]?.state === p.state ? lastMove[p.id].since : 0) - (rule.after ?? 0);
    if (t < 0) return;
    const n = s.sprite.count, step = Math.floor(t / s.hold), from = Math.min(n - 1, rule.loopFrom ?? 0);
    const index = step < n ? step : rule.once ? n - 1 : from + ((step - from) % (n - from));
    const [x, y] = toScreen(p.x, p.y + (rule.y !== undefined ? rule.y * UNIT : heightOf(rule.at)));
    ctx.save();
    if (s.additive) ctx.globalCompositeOperation = 'lighter';
    fxOp = opOf(s, null, null, 'aura'); // FXOPACITY
    drawSheetFrame(null, s.sprite, index, x, y, p.facing);
    ctx.restore();
  }
  /**
   * Where a projectile drawn 'on the ground' stands (a hand rising out of the floor): the floor point its path
   * starts from, or, for one coming down, the point it is heading for. Worked out from the game state alone.
   */
  function groundX(pr, d) {
    if (d.speedY < 0 && pr.y > 0) return pr.x + pr.facing * d.speed * Math.ceil(pr.y / -d.speedY);
    return pr.x - pr.facing * d.speed * pr.age;
  }
  /** Where a projectile's sheet is drawn: on the floor ('ground'), where its path began ('rooted': the hand it grows from), or on it. */
  const rootOf = (pr, d) => d.sprite.ground ? [groundX(pr, d), 0] : d.sprite.rooted ? [pr.x - pr.facing * d.speed * pr.age, pr.y - d.speedY * pr.age] : [pr.x, pr.y];
  /** A sheet drawn upright can be tilted forward by 'angle' degrees. */
  // spin (projectile field, Riteful Air Crescents): it turns `spin` degrees a frame of its age as well.
  const tiltOf = (d, facing, age = 0, pr = null) => (facing * ((d.sprite.angle ?? 0) + (d.spin ?? 0) * age) * Math.PI) / 180
    + (pr && d.faceFlight && (pr.vx || pr.vy) ? facing * Math.atan2(-(pr.vy ?? 0), Math.abs(pr.vx ?? 0)) : 0); // faceFlight: turned the way it flies
  const groundSeen = {}; // drawing only: where each ground-drawn or rooted projectile last stood, for its ending frames
  const lastVars = [{}, {}]; // drawing only: last seen mechanic vars, to notice a mark running out
  // Movement effects (dash dust, air dash burst and trail, landing dust): data/system/effects.json "motion".
  function motionFx(rule, p, dx) {
    const M = FX.motion;
    const facing = rule.back ? -p.facing : p.facing;
    const y = p.y + (rule.at === 'body' ? M.bodyY * UNIT : 0);
    let name = rule.play;
    if (rule.byDrift) { const d = Math.abs(dx) > M.driftMax * UNIT ? 0 : Math.sign(dx) * p.facing; name = rule.byDrift[d > 0 ? 0 : d < 0 ? 2 : 1]; }
    const s = M.sheets[name];
    if (s) effects.push({ motion: s, x: p.x, y: rule.at === 'body' ? y : 0, facing, age: 0, life: mLife(s) });
    // `also`: more sheets played with the rule, listed first so they sit under its own (a name, { play, back }, or a list).
    for (const a of [].concat(rule.also ?? [])) {
      const extra = M.sheets[typeof a === 'string' ? a : a.play];
      if (extra) effects.splice(s ? effects.length - 1 : effects.length, 0, { motion: extra, x: p.x, y: rule.at === 'body' ? y : 0, facing: a.back ? -facing : facing, age: 0, life: mLife(extra) });
    }
    const t = M.sheets[rule.trail];
    // A trail sheet with `once: true` (the dash streak) plays its drawings once, riding the fighter while the state lasts
    // and finishing where they left it; other trails loop for as long as the state does.
    if (t) effects.push({ motion: t, follow: p.id, state: p.state, dy: y - p.y, x: p.x, y, facing: t.fixed ? 1 : facing, age: 0, life: t.once ? mLife(t) : 1 });
  }
  // CAMERA FOLLOW (Jay, Dec 10: Toyle's walk steps shook the camera). Where the camera looks across the stage eases
  // toward the fighters' midpoint once per game frame (camera.json follow: the share of the gap closed each frame,
  // 1 = snaps as before); a jump bigger than followSnap px (a reset, a new round) snaps.
  let camMid = null;
  function camTrack(game) {
    const mid = (game.players[0].x + game.players[1].x) / 2 / UNIT;
    const F = CAMERA.follow ?? 1;
    camMid = camMid === null || Math.abs(mid - camMid) > (CAMERA.followSnap ?? 200) ? mid : camMid + (mid - camMid) * F;
  }
  /** A motion / slot sheet's length and drawing: `holds` (frames per drawing; Jay's universal effects, Dec 27) or one `hold` for all. */
  const mLife = (s) => (s.holds ? s.holds.reduce((a, b) => a + b, 0) : s.sprite.count * s.hold);
  /** How long a sheet effect lasts: its `holds` (frames per drawing), or one `hold` for every drawing. */
  const lifeOf = (e) => (e.holds ? e.holds.reduce((a, b) => a + b, 0) : e.sprite.count * (e.hold ?? 3));
  function collect(game, world) {
    if (game.frame === collected) return;
    collected = game.frame;
    if (world) throwTrack(game, world); // THROWART
    if (world) blockTrack(game, world); // BLOCKART
    if (world) hitTrack(game, world); // HITART
    camTrack(game); // CAMERA FOLLOW
    hud.notice(game);
    if (world) echoTrack(game, world); // SUPERJUMP ECHO
    if (world) tetherTrack(game, world); // TETHER
    momentsTrack(game, world); // MOMENTS
    ritefulTrack(game); // RITEFUL AURA
    awkTrack(game); // AWAKENING
    if (world) auraTrack(game, world); // STANCE AURA
    if (world) afterTrack(game, world); // AFTERIMAGES
    riteTrack(game); // RITECANCEL
    stinger.track(game, world); // RITEFUL STINGER
    absolveTrack(game); // ABSOLVEFX
    parryTrack(game, world); // PARRYFX
    cutin.track(game, world); // CUTIN
    if (shake.left > 0) shake.left--;
    for (const i of [0, 1]) if (hitFlash[i] > 0) hitFlash[i]--;
    for (const i of [0, 1]) if (counterTint[i] && !(game.players[i].hitstop > 0)) counterTint[i] = null; // COUNTERTINT
    if (impactLeft > 0) impactLeft--;
    for (const T of pfx) if (T.flash > 0) T.flash--;
    blockAge(game, world); // BLOCKFX
    shockAge(game); // SHOCKWAVE
    markTrack(game, world); // MARK
    relicTrack(game, world); // RELIC
    moonTrack(game, world); // MOON
    for (let i = burstShakes.length - 1; i >= 0; i--) if (--burstShakes[i].left <= 0) { jolt(burstShakes[i].amp); burstShakes.splice(i, 1); }
    for (const c of game.cues) {
      shockCue(c, game, world); // SHOCKWAVE
      if (c.type === 'hit' || c.type === 'counter' || c.type === 'witness') groundFxHit(c, world); // GROUNDFX
      if (c.type === 'groundbounce' && struck[c.p]) groundFxLand(c.p, c.x, game, world); // GROUNDFX
      if (FX.impact) {
        if (c.type === 'hit' || c.type === 'counter' || c.type === 'witness') {
          const src = world.chars[c.p];
          const base = (src?.states[c.move]?.move ?? src?.projectiles[c.move]?.move)?.damage ?? 0;
          const size = FX.hit.find((h) => h.below === undefined || base < h.below) ?? FX.hit[FX.hit.length - 1];
          jolt(FX.impact.shake[size.name] ?? 0);
          hitFlash[1 - c.p] = FX.impact.flash.frames;
          const CT = FX.impact.counter; // COUNTERTINT (effects.json impact.counter): a counter hit paints the fighter who was hit
          if (CT && CT.on !== false && c.type !== 'hit' && !c.throw) counterTint[1 - c.p] = c.type === 'witness' ? (CT.witness ?? CT.color) : CT.color;
        } else jolt(FX.impact.shake[c.type] ?? 0);
      }
      if (c.type === 'hit' || c.type === 'counter' || c.type === 'witness') polishHit(c, game, world);
      slotCue(c, game, world);
      if (c.type === 'projBurst') { // a burst strong enough (burstArt.ring: { from, set }) brings a shockwave ring
        const ring = world.chars[c.p]?.projectiles[c.name]?.burstArt?.ring;
        if (ring && c.lv >= ring.from) shockStart(ring.set, c.x, c.y, -1); // SHOCKWAVE
        const sh = world.chars[c.p]?.projectiles[c.name]?.burstArt?.shake; // the screen jolts `at` frames into the burst, harder per level
        if (sh) burstShakes.push({ left: sh.at ?? 0, amp: (sh.px ?? 0) + (sh.perLevel ?? 0) * Math.max(0, c.lv) });
      }
      const named = c.type === 'fx' && world.chars[c.p]?.effects?.[c.name];
      if (named) {
        const at = named.at ?? [0, 0];
        // onOpponent: true (Lunar's Advent's crescents and explosion): placed from the opponent's feet on the ground, not
        // from the fighter who played it (at[0] still counts forward for that fighter).
        const o = named.onOpponent ? game.players[1 - c.p] : null, bx = o ? o.x : c.x, by = o ? 0 : c.y;
        // `follow: true` keeps it on the fighter as they move; `behind: true` draws it behind their body.
        const e = { sheet: named, def: world.chars[c.p], x: bx + c.facing * at[0] * UNIT, y: by + at[1] * UNIT, facing: c.facing, age: 0, life: named.life ?? lifeOf(named), owner: named.follow || named.behind ? c.p : undefined, off: at, by: c.p, state: game.players[c.p].state };
        // `onHit: true` (214's crescent and shards): only if this move hits; then it plays from where and when it was
        // called, as if it had started with the rest (fxOnHit, below).
        if (named.onHit) fxOnHit.push({ e, p: c.p, state: game.players[c.p].state, born: game.frame });
        else effects.push(e);
        if (!named.onHit) ringOf(named, bx + c.facing * at[0] * UNIT, by + at[1] * UNIT, undefined); // GROUNDFX: a move's effect can bring a ring
      }
      if (c.type === 'hit' || c.type === 'counter' || c.type === 'witness') {
        for (const w of fxOnHit) if (w.p === c.p) { w.e.age = game.frame - w.born; effects.push(w.e); } // in call order (draw order)
        for (let i = fxOnHit.length - 1; i >= 0; i--) if (fxOnHit[i].p === c.p) fxOnHit.splice(i, 1);
      }
      if (c.type === 'lobLand') { // LOB: the slam and the dust play out where it fell, and the screen jolts
        const A = world.chars[c.p]?.projectiles[c.name]?.lobArt;
        if (A) { lobEnds.push({ A, def: world.chars[c.p], x: c.x, facing: c.facing, age: 0 }); jolt(A.shake ?? 0); }
      }
      if (c.type === 'projectileEnd') {
        // The projectile's impact frames play where it hit or vanished.
        const d = world.chars[c.p]?.projectiles[c.name];
        // a named effect for this way of ending (a burst on the ground), or a list of them
        for (const n of [d?.endFx?.[c.why]].flat()) {
          const endFx = world.chars[c.p]?.effects?.[n];
          if (endFx) effects.push({ sheet: endFx, def: world.chars[c.p], x: c.x, y: c.y, facing: c.facing, age: 0, life: lifeOf(endFx), by: c.p });
        }
        if (d?.sprite && d.anim?.impact) {
          const first = (d.anim.release?.length ?? 0) + (d.anim.loop?.length ?? 0) + (d.anim.wake?.length ?? 0);
          const [ex, ey] = groundSeen[`${c.p}:${c.name}`] ?? [c.x, c.y];
          effects.push({ proj: d, def: world.chars[c.p], first, x: ex, y: ey, facing: c.facing, age: 0, endAge: c.age ?? 0, life: d.anim.impact.reduce((a, b) => a + b, 0) - 1 });
        }
      }
      if (c.type === 'burst' && ABS) continue; // ABSOLVEFX: Jay's effect replaces the ABSOLVE spark
      if (c.type === 'parry' && PFX) continue; // PARRYFX: the shield's burst is the whole effect
      if (!SPARK[c.type] && c.type !== 'witness') continue; // (a Witness counter has art only, no code-drawn spark)
      if (c.type === 'block' && blockCue(c, game, world)) continue; // BLOCKFX
      // A move (or projectile) with its own hit effect (art) shows that instead of the generic spark.
      const src = world.chars[c.p];
      // (hitFx as a name, "slash", picks one of the universal strips instead: see below.)
      const ownFx = (c.type === 'hit' || c.type === 'counter' || c.type === 'witness') && (c.fx ?? (src?.states[c.move]?.move ?? src?.projectiles[c.move]?.move)?.hitFx
        ?? (String(c.move).startsWith('relic:') ? src?.art?.relic?.hitFx?.[String(c.move).slice(6)] : null)); // a set object's own hit art, per action (art.relic.hitFx)
      // art.hitPulse: { moves: { <move or projectile>: effect name }, other: effect name, only } (Neta, Dec 24): a named effect of the
      // attacker's at the hit point of every hit, pushed first so the spark is drawn over it.
      const HP = ['hit', 'counter', 'witness'].includes(c.type) ? src?.art?.hitPulse : null;
      const pulse = HP && !HP.not?.includes(c.move) && src.effects?.[HP.moves?.[c.move] ?? HP.other]; // not: moves that keep the universal spark (Neta's crouching normals, Dec 27)
      if (pulse) effects.push({ sheet: pulse, def: src, x: c.x, y: c.y, age: -1, life: lifeOf(pulse) - 1, facing: pulse.faces ? game.players[c.p].facing * pulse.faces : undefined,
        // angles: { <move>: degrees } = the way that attack travels, written facing right like cutAngle (0 forward, 90 up, -45 down-forward): the pulse is
        // turned by it, so one with faces 1 sprays out along the blow and one with faces -1 opposite it (Augustus, Dec 31: forward, after trying back).
        angle: HP.angles?.[c.move] ? (-game.players[c.p].facing * HP.angles[c.move] * Math.PI) / 180 : undefined }); // -1: its first drawing may last a single frame
      // over: { <pulse effect>: effect }, a second layer on top, from the same frame on its own holds; overBy: { <move>: effect }
      // adds one more layer on top for that move (Neta's sonic rings on his physical hits, Dec 26); an effect's `faces` turns it with the attacker.
      for (const name of pulse ? [HP.over?.[HP.moves?.[c.move] ?? HP.other], HP.overBy?.[c.move]] : []) {
        const layer = name && src.effects[name];
        if (layer) effects.push({ sheet: layer, def: src, x: c.x, y: c.y, age: -1, life: lifeOf(layer) - 1, facing: layer.faces ? game.players[c.p].facing * layer.faces : undefined });
      }
      if (pulse && HP.only) { // only: no spark of any kind with it (the COUNTER label stays)
        if (c.type === 'counter') effects.push({ ...SPARK.counter, labelOnly: true, x: c.x, y: c.y, age: 0 });
        continue;
      }
      if (ownFx === 'none') continue; // a hit with no spark of its own (its effect is drawn by the move)
      const fx = ownFx && typeof ownFx === 'object' ? ownFx : null;
      if (fx) effects.push({ sheet: fx, def: world.chars[c.p], x: c.x, y: c.y, age: 0, life: lifeOf(fx), facing: fx.faces ? game.players[c.p].facing * fx.faces : undefined }); // faces: 1 / -1 = the art points forward / back, so it turns with the attacker
      // The universal effects: a Witness counter, a counter hit and a projectile's hit have their own strips, a move
      // can name one (a slash), and every other hit is sized by the move's base damage. A block is the block flash,
      // which curves toward the attacker.
      const isHit = c.type === 'hit' || c.type === 'counter' || c.type === 'witness';
      let uni = false;
      const ownFlash = isHit && String(c.move).startsWith('vow_strike') && !!SLOTS.sheets[SLOTS.cues?.vowhit?.play];
      // SLASHHIT: a move whose hitFx is "slash" plays the three-layer slash hit instead (polish switch slashHit).
      if (isHit && !fx && !ownFlash && ownFx === 'slash' && POLISH.slashHit?.on && FX.slashHit) {
        slashHitCue(c, src, game);
        continue;
      }
      if ((isHit && !fx && !ownFlash) || c.type === 'block') {
        let row, spark = null;
        let facing = game.players[c.p].facing;
        if (isHit) {
          const base = (src?.states[c.move]?.move ?? src?.projectiles[c.move]?.move)?.damage ?? 0;
          let i = FX.hit.findIndex((h) => h.below === undefined || base < h.below);
          if (i < 0) i = FX.hit.length - 1;
          const byKind = FX.sparkFor?.[c.type] ?? (typeof ownFx === 'string' ? ownFx : null) ?? (src?.projectiles[c.move] && !src.states[c.move] ? FX.sparkFor?.projectile : null);
          // Polish switch testSparks: a damage-sized spark shows its '<name>Test' strip when there is one (to compare), and
          // a move asking for a named strip shows '<name>Test' when there is one (Jay, Dec 7: the new slash).
          const on = POLISH.testSparks?.on, test = on && FX.sparks?.[FX.hit[i].name + 'Test'];
          const sized = test || FX.sparks?.[FX.hit[i].name];
          spark = (on && byKind && FX.sparks?.[byKind + 'Test']) || (FX.sparks?.[byKind] ?? sized ?? null);
          if (c.type === 'counter' || c.type === 'witness') i = Math.min(FX.hit.length - 1, i + 1);
          row = FX.hit[i].row;
        } else {
          row = FX.block.row;
          facing = game.players[1 - c.p].facing;
        }
        // spark.spin: a turn of its own per hit, so repeats don't look the same (from the frame count: a replay draws the same)
        if (spark) effects.push({ spark, turn: spark.spin ? ((game.frame * 137.5) % 360) * Math.PI / 180 : undefined, x: c.x, y: c.y, facing, age: 0, life: spark.holds.reduce((a, b) => a + b, 0) });
        else effects.push({ uni: row * FX.sheet.columns, x: c.x, y: c.y, facing, age: 0, life: FX.frames * FX.hold });
        uni = true;
      }
      // The drawn-in-code spark stays for what has no art (clash, armor, throw, tech, bounces, burst), and as the
      // COUNTER label over the art.
      const drawnArt = [].concat(SLOTS.cues?.[c.type] ?? []).some((r) => r.replacesSpark && SLOTS.sheets[r.play]);
      if (!uni && !fx && !ownFlash && !drawnArt && SPARK[c.type]) effects.push({ ...SPARK[c.type], x: c.x, y: c.y, age: 0 });
      else if (c.type === 'counter') effects.push({ ...SPARK.counter, labelOnly: true, x: c.x, y: c.y, age: 0 });
    }
    // A mark that runs out (the Brand fading by itself) plays its fizzle on the opponent.
    for (const p of game.players) {
      const def = world.chars[p.id];
      const o = game.players[1 - p.id];
      for (const [k, v] of Object.entries(def.mechanic?.vars || {})) {
        const was = lastVars[p.id][k] ?? 0;
        lastVars[p.id][k] = p.vars[k];
        if (v.mark?.fizzle && was === 1 && p.vars[k] === 0) {
          const f = v.mark.fizzle;
          effects.push({ sheet: f, def, x: o.x, y: o.y + (v.mark.at ?? 90) * UNIT, age: 0, life: f.sprite.count * (f.hold ?? 3) });
        }
      }
    }
    groundFxAge(game, world); // GROUNDFX
    for (const p of game.players) {
      const was = lastMove[p.id];
      const ex = exitArt[p.id];
      if (ex && (!ex.rule.into.includes(p.state) || ++ex.t >= ex.total)) exitArt[p.id] = null;
      if (was && was.state !== p.state) {
        const swapped = Object.entries(world.chars[p.id].mechanic?.vars || {}).some(([k, v]) => v.art?.[was.state] && p.vars[k] > 0); // drawn from another state's art: its exit drawings don't belong
        const rule = swapped ? null : world.chars[p.id].art?.exit?.find((r) => r.from === was.state && r.into.includes(p.state) && was.since >= (r.after ?? 0));
        // An exit rule with `continue` carries on from where the state left off (time already spent in it), so a state left
        // early (a free state, as the parry catch) still finishes its drawings and one that ran its length shows none.
        const t0 = rule?.continue ? was.since + 1 : 0, total = rule ? rule.holds.reduce((a, b) => a + b, 0) : 0;
        exitArt[p.id] = rule && t0 < total ? { rule, t: t0, total } : null;
        const dx = p.x - was.x;
        if (FX.impact && (p.state === 'knockdown' || p.state === 'knockdownSoft' || p.state === 'slide')) jolt(FX.impact.shake.knockdown);
        if (FX.motion.leave[was.state]) motionFx(FX.motion.leave[was.state], p, dx);
        // art.enterFx: { <state>: { play: <effect>, only } } = a character's own named effect at his feet on entering a
        // state (Augustus's landing dust); `only` leaves out the shared effect for that state.
        const ownIn = world.chars[p.id].art?.enterFx?.[p.state], ownFx = ownIn && world.chars[p.id].effects?.[ownIn.play];
        if (ownFx) { const at = ownFx.at ?? [0, 0]; effects.push({ sheet: ownFx, def: world.chars[p.id], x: p.x + p.facing * at[0] * UNIT, y: at[1] * UNIT, facing: p.facing, age: 0, life: lifeOf(ownFx), owner: ownFx.behind ? p.id : undefined, off: at, by: p.id, state: p.state }); }
        if (FX.motion.enter[p.state] && !(ownFx && ownIn.only)) motionFx(FX.motion.enter[p.state], p, dx);
      }
      lastMove[p.id] = { state: p.state, x: p.x, since: was && was.state === p.state ? was.since + 1 : 0 }; // since: frames in this state
      polishTrack(p, world.chars[p.id]);
      // art.motion: { <state>: { play, at, from, every, until } }: dust under a move that runs or slides, every
      // `every` frames from frame `from` to frame `until` of the state.
      const dust = world.chars[p.id].art?.motion?.[p.state];
      if (dust) {
        const t = lastMove[p.id].since - (dust.from ?? 0);
        if (t >= 0 && lastMove[p.id].since <= (dust.until ?? dust.from ?? 0) && t % (dust.every ?? 1000) === 0) motionFx(dust, p, 0);
      }
    }
    for (const pr of game.projectiles) {
      const d = world.chars[pr.owner].projectiles[pr.kind];
      if (d?.sprite?.ground || d?.sprite?.rooted) groundSeen[`${pr.owner}:${pr.kind}`] = rootOf(pr, d);
    }
    // A trail rides its fighter and lasts as long as the state that started it.
    for (const e of effects) {
      if (e.follow === undefined) continue;
      const p = game.players[e.follow];
      if (p.state === e.state) { e.x = p.x; e.y = p.y + e.dy; if (!e.motion?.once) e.life = e.age + 1; }
    }
    // freeze: true (a named effect: Avner's crescents, Jay Dec 1): it pauses while the fighter who played it is in a hit
    // pause, as his body does, so a crescent that hits a second time is still there when play resumes.
    for (const e of effects) if (!(e.sheet?.freeze && e.by !== undefined && game.players[e.by].hitstop > 0) && !(e.slashHit && game.players[e.victim].hitstop > 0)) e.age++; // SLASHHIT: held on its first cells through the hit-stop
    // keep: [states] (a charge ring): it goes as soon as its fighter is in neither the state it was played in nor one of these.
    for (let i = effects.length - 1; i >= 0; i--) { const e = effects[i], K = e.sheet?.keep; if (K && e.by !== undefined && game.players[e.by].state !== e.state && !K.includes(game.players[e.by].state)) effects.splice(i, 1); }
    // cutBefore: <frame> (Neta's stance M): its fighter left the move before that frame (cancelled it), so the part still to come never plays.
    for (let i = effects.length - 1; i >= 0; i--) {
      const e = effects[i], cut = e.sheet?.cutBefore, o = cut && e.by !== undefined && !e.past ? game.players[e.by] : null;
      if (!o) continue;
      if (o.state !== e.state) effects.splice(i, 1);
      else if (o.frame >= cut) e.past = true;
    }
    for (let i = fxOnHit.length - 1; i >= 0; i--) if (game.players[fxOnHit[i].p].state !== fxOnHit[i].state) fxOnHit.splice(i, 1); // the move ended without a hit
    for (let i = lobEnds.length - 1; i >= 0; i--) if (++lobEnds[i].age > 40) lobEnds.splice(i, 1); // LOB
    for (let i = effects.length - 1; i >= 0; i--) if (effects[i].age > effects[i].life) effects.splice(i, 1);
  }

  return {
    cam,
    toScreen: onScreen,
    notice: collect,
    /**
     * One fighter alone, on one frame of one state, feet at screen x, y, enlarged by zoom, facing right (the box
     * editor). Draws the sprite (or the placeholder figure), its layers and its chain; no stage, no boxes.
     */
    pose(def, state, frame, x, y, zoom = 1, pal = 0) {
      const keep = [cam.x, cam.y];
      cam.x = 0;
      cam.y = 0;
      const p = { id: 0, x: 0, y: 0, facing: 1, state, frame, contact: 0, vars: {} };
      const fr = frameOf(def, state, frame);
      ctx.save();
      ctx.translate(x - (zoom * W) / 2, y - zoom * GROUND);
      ctx.scale(zoom, zoom);
      drawLayers(p, def, fr, true);
      if (!drawSprite(p, def, fr, pal)) drawPlaceholder(p, def, fr, placeholderColors(def.palettes, pal));
      drawLayers(p, def, fr, false);
      drawChain(p, def, { x: 0, y: 0, slideLeft: 0 });
      ctx.restore();
      [cam.x, cam.y] = keep;
    },
    /**
     * The box editor's onion skin: one drawing of a state, see-through (alpha) and washed with a colour, placed like
     * pose(). The sprite only (no layers, no chain). Returns false when that frame has no drawing.
     */
    ghost(def, state, frame, x, y, zoom, color, alpha) {
      const keep = [cam.x, cam.y];
      cam.x = 0;
      cam.y = 0;
      const p = { id: 0, x: 0, y: 0, facing: 1, state, frame, contact: 0, vars: {} };
      const fr = frameOf(def, state, frame);
      ctx.save();
      ctx.translate(x - (zoom * W) / 2, y - zoom * GROUND);
      ctx.scale(zoom, zoom);
      ctx.globalAlpha = alpha;
      const drawn = drawSprite(p, def, fr, 0);
      if (drawn) { ctx.globalAlpha = alpha * 0.6; drawSprite(p, def, fr, 0, color); }
      ctx.restore();
      [cam.x, cam.y] = keep;
      return drawn;
    },
    /** One frame of one of a character's sheets (a projectile, an effect) with its origin at screen x, y. For the box editor. */
    poseSheet(def, sheet, index, x, y, zoom = 1) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(zoom, zoom);
      if (sheet.additive) ctx.globalCompositeOperation = 'lighter';
      const drawn = drawSheetFrame(def, sheet, index, 0, 0, 1);
      ctx.restore();
      return drawn;
    },
    /** opts: { boxes: bool, labels: bool } */
    /** Play a shockwave set at a place in the game (for picture and timing tools; the game itself uses the hit cues). */
    shock(name, x, y) { shockStart(name, x, y, -1); }, // SHOCKWAVE
    /** WARM: how many sheets are still waiting to be got ready (tools). */
    warmLeft: () => warmJobs.length + warmBusy,
    /** WARM: the sheets that were drawn without ready copies ("character/sheet" -> times), most first. */
    warmMissed: () => [...warmMissed.entries()].sort((a, b) => b[1] - a[1]),
    /** WARM: MB of drawings held ready. */
    warmHeld: () => Math.round(cellBytes / 1e6),
    draw(game, world, opts = {}) {
      // WARM: only a real fight (the HUD showing). The small demonstrations (an Awakening card on character select,
      // the command list, the editors) draw other fighters and colours with other renderers at the same time; warming
      // for each in turn threw the copies away and began again every frame, which froze character select on Augustus.
      if (world && opts.hud !== false && opts.warm !== false) warmFor(world, opts.palettes);
      // The camera's zoom, rise and push-in move once per GAME frame, like the fighters and the sideways follow: eased
      // per drawing they ran at the screen's speed instead (twice as fast on a 120 Hz screen, and unevenly whenever a
      // drawing came without a game step), which showed as the picture shivering against the fighters.
      const fresh = game.frame !== lastFrame;
      if (game.frame !== lastFrame) {
        collect(game, world);
        lastFrame = game.frame;
        for (const p of game.players) {
          if (p.combo) comboShow[p.id] = { c: p.combo, hold: 70, live: true };
          else if (comboShow[p.id]) {
            const s = comboShow[p.id];
            if (s.live && p.lastCombo) { s.c = p.lastCombo; s.live = false; }
            if (--s.hold <= 0) comboShow[p.id] = null;
          }
        }
      }
      // The zoom and the rise (movement.json, cameraTarget): at rest until they are far enough apart, then smoothly to the
      // widest; a fighter high in the air widens it too and lifts the camera. Eased here: presentation only.
      const V = world.battle.view, Z = CAMERA.zoom;
      const [pa, pb] = game.players.map((p) => ({ x: p.x / UNIT, y: p.y / UNIT }));
      const half = world.battle.stage.halfWidth;
      const wantZ = opts.zoom === false ? 1 : cameraTarget(V, pa, pb, half).z;
      if (!cam.z || opts.zoom === false) cam.z = wantZ;
      else if (fresh) cam.z += (wantZ - cam.z) * Z.ease;
      if (Math.abs(wantZ - cam.z) < 0.0005) cam.z = wantZ;
      // However fast they part, both stay in the picture (never wider than the widest zoom).
      if (opts.zoom !== false) cam.z = Math.min(cam.z, Math.max(V.min, W / (Math.abs(pa.x - pb.x) + 2 * Z.sideMargin)));
      // Camera follows the midpoint, held inside the stage and never leaving a fighter behind.
      const rawMid = (pa.x + pb.x) / 2;
      let mid = camMid !== null && Math.abs(camMid - rawMid) <= (CAMERA.followSnap ?? 200) ? camMid : rawMid; // CAMERA FOLLOW
      const reach = W / cam.z / 2 - Z.sideMargin, from = Math.max(pa.x, pb.x) - reach, to = Math.min(pa.x, pb.x) + reach;
      mid = from <= to ? Math.max(from, Math.min(to, mid)) : rawMid;
      cam.x = cameraX(V, cam.z, mid, half);
      // Rise with the highest fighter so super jumps stay on screen, then settle back.
      const wantY = opts.zoom === false ? 0 : cameraY(V, cam.z, Math.max(pa.y, pb.y), Math.max(0, Math.min(pa.y, pb.y)));
      if (opts.zoom === false) cam.y = 0;
      else if (fresh) cam.y += (wantY - cam.y) * CAMERA.jump.ease;
      // MOMENTS: the push-in, for this drawing only (taken off again at the end of draw): closer, with the zoom's centre
      // moved toward the focus so the focus stays where it was on the screen, kept inside the stage.
      const camKeep = { x: cam.x, y: cam.y, z: cam.z };
      if (PUNCH && opts.zoom !== false) {
        if (fresh) punch.k += (punch.want - punch.k) * (punch.want > punch.k ? PUNCH.in : PUNCH.out);
        if (punch.want === 0 && punch.k < 0.001) punch.k = 0;
        const k = Math.max(0, Math.min(punch.k, (PUNCH.maxZoom ?? 2) / cam.z - 1));
        if (k > 0) {
          const s = k / (1 + k);
          cam.z *= 1 + k;
          const lim2 = Math.max(0, half - W / cam.z / 2 + CAMERA.wallMargin);
          cam.x = Math.max(-lim2, Math.min(lim2, cam.x + (punch.x / UNIT - cam.x) * s));
          cam.y = Math.max(0, cam.y + (punch.y / UNIT - cam.y) * s);
        }
      }
      // The screen jolt: the world shifts for this drawing only (the HUD stays still), mostly up and down.
      const jk = shake.left > 0 ? (shake.amp * shake.left) / FX.impact.shake.frames * (shake.left % 2 ? 1 : -1) : 0;
      const joltX = -jk * 0.4, joltY = jk;
      cam.x += joltX;
      cam.y += joltY;
      // Everything in the fight is enlarged about the ground line under the middle of the screen; the HUD is not.
      ctx.save();
      ctx.translate(W / 2, GROUND);
      ctx.scale(cam.z, cam.z);
      ctx.translate(-W / 2, -GROUND);
      drawStage(world, opts);
      if (absolveDark(game) > 0) { ctx.save(); ctx.fillStyle = `rgba(0,0,0,${absolveDark(game)})`; ctx.fillRect(-W, -H, 3 * W, 3 * H); ctx.restore(); } // ABSOLVEFX: the stage dims
      if (opts.hud !== false) { // the HUD's bars: over the stage, under the fighters and their effects; not zoomed
        ctx.save();
        ctx.translate(W / 2, GROUND);
        ctx.scale(1 / cam.z, 1 / cam.z);
        ctx.translate(-W / 2, -GROUND);
        hud.drawBack(game, world, H);
        ctx.restore();
      }
      const impact = impactLeft > 0 && POLISH.impactFrame.on && canTint;
      if (impact) {
        // The impact frame: the stage inverted and drained of colour (or blacked out); the fighters are flat shapes.
        ctx.save();
        if (POLISH.impactFrame.style === 'whiteOnBlack') { ctx.fillStyle = '#000000d8'; ctx.fillRect(0, 0, W, H); } else {
          ctx.globalCompositeOperation = 'difference'; ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
          ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, W, H);
        }
        ctx.restore();
      }
      // Super flash: the stage goes dark while the game is frozen; the super's user stays lit.
      const flashing = game.flash > 0 && !(absolve && game.flashBy === absolve.p); // (ABSOLVEFX: its freeze has its own dimming, no super look)
      if (flashing) {
        ctx.fillStyle = '#05030acc';
        ctx.fillRect(0, 0, W, H);
        const sp = game.players[game.flashBy];
        if (sp) {
          const [fx, fy] = toScreen(sp.x, sp.y + 9000);
          const glow = ctx.createRadialGradient(fx, fy, 10, fx, fy, 160);
          glow.addColorStop(0, '#ffe9a855');
          glow.addColorStop(1, '#ffe9a800');
          ctx.fillStyle = glow;
          ctx.fillRect(fx - 160, fy - 160, 320, 320);
        }
        // Speed lines over the whole screen (their empty middle is where the fighters stand).
        const lines = SLOTS.sheets[SLOTS.flash?.lines];
        if (lines) {
          ctx.save();
          ctx.globalAlpha = lines.alpha ?? 1;
          const k = (W * 1.24) / lines.sprite.frameW, at = Math.floor(game.flash / lines.hold);
          fxOp = opOf(lines, null, null, 'burst'); // FXOPACITY
          drawSheetFrame(null, { ...lines.sprite, scale: k, additive: lines.additive }, at % lines.sprite.count, W / 2, H / 2, 1);
          fxOp = opOf(lines, null, null, 'burst'); // FXOPACITY
          drawSheetFrame(null, { ...lines.sprite, scale: k * 0.58, additive: lines.additive }, (at + 2) % lines.sprite.count, W / 2, H / 2, 1);
          ctx.restore();
        }
      }
      for (const e of effects) if (e.slashHit) slashHitDraw(e, true); // SLASHHIT: the sphere, behind the fighters
      // Whole-screen effects (the super's slash) go behind the fighters: centred, stretched to the screen's width.
      for (const e of effects) {
        if (!e.screen) continue;
        const m = e.motion;
        ctx.save();
        if (m.additive) ctx.globalCompositeOperation = 'lighter';
        fxOp = opOf(m, null, null, 'burst'); // FXOPACITY
        drawSheetFrame(null, { ...m.sprite, scale: (W * 1.04) / m.sprite.frameW }, Math.min(m.sprite.count - 1, Math.floor((e.age - 1) / m.hold)), W / 2, toScreen(e.x, e.y)[1], e.facing);
        ctx.restore();
      }
      // Motion sheets with `behind: true` (Jay's dash lines and air dash ring, Dec 27) go behind the fighters, left where they began.
      for (const e of effects) {
        const m = e.motion;
        if (!m?.behind || e.screen) continue;
        const [bx, by] = toScreen(e.x, e.y);
        ctx.save();
        if (m.additive) ctx.globalCompositeOperation = 'lighter';
        fxOp = opOf(m, null, null, 'dust'); // FXOPACITY
        drawSheetFrame(null, m.sprite, Math.min(m.sprite.count - 1, m.holds ? heldFrame(m.holds, Math.max(0, e.age - 1), false)[0] : Math.floor((e.age - 1) / m.hold)), bx, by, e.facing);
        ctx.restore();
      }
      rodPal = opts.palettes ?? null; rodStage = opts.stage ?? null; // ROD
      drawProjectiles(game, world, true); // pools on the ground, under the fighters
      drawLobs(game, world, true); // LOB: the marker and the dust lie on the floor, under the fighters
      // Draw the attacker last so the whole move (wind-up, hit, follow-through) sits in front of the other fighter:
      // 2 = hitbox out, 1 = anywhere in an attack, 0 = anything else. A tie keeps whoever was in front, so nothing flickers.
      const rank = (p) => {
        const st = world.chars[p.id].states[p.state];
        if (!st?.move) return 0;
        return frameOf(world.chars[p.id], p.state, p.frame).hit.length ? 2 : 1;
      };
      const r0 = rank(game.players[0]), r1 = rank(game.players[1]);
      if (r0 !== r1) front = r0 > r1 ? 0 : 1;
      for (const q of game.players) if (q.state === 'thrown' && q.throwBy >= 0 && throwArt(q, world)) front = q.throwBy; // THROWART: the thrower in front
      // A held fighter is drawn in front of or behind the holder when the holder's frame says so (`hold.front`).
      for (const q of game.players) if (q.state === 'grabbed' && q.heldBy >= 0 && world) {
        const hf = world.chars[q.heldBy].states[game.players[q.heldBy].state].frames, hd = hf[Math.min(game.players[q.heldBy].frame, hf.length - 1)].hold;
        if (hd && hd.front !== null && hd.front !== undefined) front = hd.front ? q.id : q.heldBy;
      }
      const order = [game.players[1 - front], game.players[front]];
      if (POLISH.castShadow?.on && canTint) for (const p of game.players) castShadow(p, world.chars[p.id], game, world, opts.stage, opts.palettes ? opts.palettes[p.id] : p.id); // CASTSHADOW: on the floor, under both
      for (const p of game.players) floorReflection(p, world.chars[p.id], game, world, opts.stage, opts.palettes ? opts.palettes[p.id] : p.id); // STAGELOOK: on the floor, under both
      for (const p of game.players) drawRelic(p, world.chars[p.id], game.frame); // RELIC: set lanterns hang behind the fighters
      for (const p of game.players) drawPuppet(p, world.chars[p.id], game.frame); // PUPPET: the imp floats behind the fighters
      for (const p of game.players) drawMoon(p, world.chars[p.id], world, game); // MOON: behind the fighters too
      bodies = game.players.map((q) => bodyRect(q, world)); fxPlain = opts.effectsOpacity === false; // FXOPACITY
      for (const p of order) {
        if (moonStep(p, world.chars[p.id], true)) continue; // MOON: Moonstep hides his body between vanishing and coming out
        const def = world.chars[p.id];
        const fr = frameOf(def, p.state, p.frame);
        // Shadow.
        const [shx] = toScreen(p.x, 0);
        if (POLISH.shadow.on && shadowImg) {
          // A soft oval that shrinks and fades as the fighter leaves the ground.
          const S = POLISH.shadow, near = 0.5 + 0.5 * Math.max(0, 1 - p.y / UNIT / S.fadeHeight);
          ctx.globalAlpha = S.alpha * (2 * near - 1) ** 0.7 * 0.75 + S.alpha * 0.25;
          ctx.drawImage(shadowImg, shx - S.width * near, GROUND + cam.y + 3 - S.height * near, S.width * 2 * near, S.height * 2 * near);
          ctx.globalAlpha = 1;
        } else {
          ctx.fillStyle = '#00000066';
          ctx.beginPath();
          ctx.ellipse(shx, GROUND + cam.y + 3, 34, 6, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        if (flashing && p.id !== game.flashBy) ctx.globalAlpha = 0.45;
        const pal = opts.palettes ? opts.palettes[p.id] : p.id; // palette index (presentation only)
        const T = pfx[p.id];
        // Hit-freeze: while the attacker is frozen on a hit, nothing of his moves (the guardian's bob, an aura's loop).
        if (!(POLISH.hitFreeze.on && p.hitstop > 0 && !p.stun)) T.still = game.frame;
        riteLayer(p, def, 'ring'); // RITECANCEL: behind him
        drawAuras(p, def, T.still, true);
        drawWhile(p, true);
        ritefulGlints(p, game, true); // RITEFUL AURA (behind him)
        auraDraw(p, def, game, true); // STANCE AURA (behind him)
        awkDraw(p, def, game); // AWAKENING: the aura, behind him
        drawLayers(p, def, fr, true);
        scriptedFx(p, def, true); // SCRIPTED: behind him
        for (const e of effects) if (e.sheet?.behind && e.owner === p.id) drawNamed(e, game);
        let shown = ruleFrame(p, def, artFrame(p, def, timed(p, def, fr).fr), game, world);
        echoDraw(p, def, pal, game, world); // SUPERJUMP ECHO
        afterDraw(p, def, pal, game, world); // AFTERIMAGES
        // GRABBED (drawing only): a held fighter with no drawing of their own for it shows their air hit drawing, turned
        // about the middle of their body by the angle the holder's frame gives (`hold.rot`, degrees).
        let turn = 0;
        if (p.state === 'grabbed') {
          const h = game.players[p.heldBy];
          const hf = h && world ? world.chars[h.id].states[h.state].frames : null;
          const hold = hf ? hf[Math.min(h.frame, hf.length - 1)].hold : null;
          // hold.pose: the held fighter shows that state's first drawing (Lunar's Advent keeps them standing, hit).
          const pose = hold?.pose && def.states[hold.pose]?.frames[0]?.sprite;
          if (pose) shown = { ...shown, sprite: pose };
          else if (!shown.sprite && def.states.hitAir) shown = { ...shown, sprite: def.states.hitAir.frames[0].sprite };
          turn = (hold?.rot ?? 0) * (h?.facing ?? 1);
        }
        // THROWART (drawing only): a thrown fighter is drawn where the throw's own art holds them, in their air hit drawing.
        const lift = throwLift(p, game, world);
        if (lift?.pose && def.states[lift.pose]?.frames[0]?.sprite) shown = { ...shown, sprite: def.states[lift.pose].frames[0].sprite };
        if (lift) turn = lift.rot * (game.players[p.throwBy]?.facing ?? 1);
        const [nx0, ny0] = polishOffset(p, T), nx = nx0 + (lift ? lift.dx : 0), ny = ny0 + (lift ? lift.dy : 0);
        const [bx, by] = scriptedBody(p, def); // SCRIPTED: the body drawing off his position
        ctx.save();
        ctx.translate(nx + bx, ny + by);
        if (turn) { const [cx, cy] = toScreen(p.x, p.y + 80 * UNIT); ctx.translate(cx, cy); ctx.rotate((turn * Math.PI) / 180); ctx.translate(-cx, -cy); }
        drawRelicHand(p, def, shown, game.frame, true); // RELIC: the held lantern's light, behind him
        if (!impact) ritefulGlow(p, def, shown, pal, game, true); // RITEFUL AURA: the glow behind him
        if (!impact) awkGlow(p, def, shown, pal, game); // AWAKENING: the light hugging his body, behind him
        if (!drawSprite(p, def, shown, pal, impact ? (POLISH.impactFrame.style === 'whiteOnBlack' ? '#ffffff' : '#000000') : null)) drawPlaceholder(p, def, fr, placeholderColors(def.palettes, pal));
        else if (!impact && p.state.endsWith('_rf') && def.sheets[p.state]?.image === def.sheets[p.state.slice(0, -3)]?.image) {
          // A Riteful move with no art of its own: the normal animation, brightened (in the aura's purple when there is one).
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = SLOTS.ritefulTint;
          drawSprite(p, def, shown, pal, canTint ? RA?.glow?.color : undefined);
          ctx.restore();
        }
        if (!impact) gradeFighter(p, def, shown, pal, opts.stage); // STAGELOOK: the stage's light on him
        if (!impact) ritefulGlow(p, def, shown, pal, game, false); // RITEFUL AURA: the wash over him
        if (!impact && POLISH.rimLight.on && opts.stage?.light) drawRim(p, def, shown, opts.stage.light, pal);
        if (impact) { /* flat shapes only */ } else if (POLISH.hitFlash.on && canTint) {
          if (T.flash > 0) {
            // Just hit: the fighter pushed toward white, harder on heavy hits.
            ctx.save();
            ctx.globalAlpha *= T.flashHeavy ? POLISH.hitFlash.heavyAlpha : POLISH.hitFlash.alpha;
            drawSprite(p, def, shown, pal, '#ffffff');
            ctx.restore();
          }
        } else if (hitFlash[p.id] > 0 && FX.impact.flash.alpha > 0) {
          // Just hit: the fighter drawn again as light for a moment.
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = FX.impact.flash.alpha;
          drawSprite(p, def, shown, pal);
          ctx.restore();
        }
        if (!impact && canTint && absolve && p.id !== absolve.p && absolveDark(game) > 0) { // ABSOLVEFX: the other fighter dims with the stage
          ctx.save();
          ctx.globalAlpha *= absolveDark(game);
          drawSprite(p, def, shown, pal, '#000000');
          ctx.restore();
        }
        if (!impact && canTint && counterTint[p.id]) { // COUNTERTINT: one flat colour over him for the whole hit pause
          ctx.save();
          ctx.globalAlpha *= FX.impact.counter.alpha ?? 0.85;
          drawSprite(p, def, shown, pal, counterTint[p.id]);
          ctx.restore();
        }
        drawRibbons(def, T);
        if (!impact) awkSparks(p, def, game); // AWAKENING: body sparks (Live Guard's charge)
        drawLantern(p, def, shown);
        drawRelicHand(p, def, shown, game.frame, false); // RELIC: snuff / relight on top
        drawLayers(p, def, fr, false);
        stretch = [1, 1];
        ctx.restore();
        scriptedFx(p, def, false); // SCRIPTED: in front of him
        riteLayer(p, def, 'threads'); // RITECANCEL: in front of him
        drawAuras(p, def, T.still, false);
        drawWhile(p, false);
        ritefulGlints(p, game, false); // RITEFUL AURA
        auraDraw(p, def, game, false); // STANCE AURA (in front)
        if (!BLK?.front) blockDraw(p); // BLOCKFX
        drawChain(p, def, game.players[1 - p.id]);
        ctx.globalAlpha = 1;
        drawOpponentMarks(p, game.players[1 - p.id], world.chars[1 - p.id], game.frame, def);
        if (opts.boxes) drawBoxes(p, fr);
        if (opts.labels) {
          const [lx, ly] = toScreen(p.x, p.y + 18500 + p.id * 1600);
          ctx.fillStyle = '#e8e2d4';
          ctx.font = '12px ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.fillText(`${p.state} ${p.frame}${p.hitstop ? ` (stop ${p.hitstop})` : ''}${p.stun ? ` stun ${p.stun}` : ''}`, lx, ly);
        }
      }
      if (BLK?.front) for (const p of order) blockDraw(p); // BLOCKFX: in front of both fighters
      for (const p of order) parryShield(game, p); // PARRYFX: each shield in front of the fighters
      parryBursts(game); // PARRYFX: over both fighters
      absolveDraw(game); // ABSOLVEFX: over both fighters
      drawProjectiles(game, world);
      drawTethers(game, world); // TETHER
      if (opts.boxes) for (const p of game.players) drawMoonDebug(p, world.chars[p.id]); // MOON
      if (opts.boxes) {
        for (const pr of game.projectiles) {
          const pd = world.chars[pr.owner].projectiles[pr.kind];
          const live = pd.phases ? pd.phases.find((ph) => pr.age >= ph.from && pr.age <= ph.to)?.box[0] : pd.hitbox[0]; // a box with phases shows only while it is out
          if (!live || pr.hit || pd.noHit || pr.age < 0) continue;
          const [bx, by, bw, bh] = boxRect(pr, live);
          ctx.strokeStyle = '#ff3b3b';
          ctx.lineWidth = 1;
          ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
        }
      }
      // Sparks.
      for (const e of effects) {
        const [sx, sy] = toScreen(e.x, e.y);
        if (e.screen) continue; // drawn behind the fighters, above
        if (e.slashHit) { slashHitDraw(e, false); continue; } // SLASHHIT: beam, then star, in front
        if (e.proj) {
          ctx.save();
          if (e.proj.sprite.additive) ctx.globalCompositeOperation = 'lighter';
          fxOp = opOf(e.proj, e.def, nameOf(e.def, e.proj), 'projectile'); // FXOPACITY
          drawSheetFrame(e.def, e.proj.sprite, e.first + heldFrame(e.proj.anim.impact, e.age - 1, false)[0], sx, sy, e.facing, tiltOf(e.proj, e.facing, e.endAge + e.age));
          ctx.restore();
          continue;
        }
        if (e.motion) {
          if (e.motion.behind) continue; // drawn before the fighters (drawMotion below)
          const m = e.motion, n = m.sprite.count;
          const step = m.holds ? heldFrame(m.holds, Math.max(0, e.age - 1), false)[0] : Math.floor((e.age - 1) / m.hold);
          const fr = e.follow !== undefined && !m.once ? step % n : Math.min(n - 1, step);
          ctx.save();
          if (m.additive) ctx.globalCompositeOperation = 'lighter';
          if (m.alpha) ctx.globalAlpha = m.alpha;
          // Dust thins out over its last drawing.
          if (m.fade && !m.holds && fr === n - 1) ctx.globalAlpha = Math.max(0.15, 1 - ((e.age - 1) - (n - 1) * m.hold) / m.hold);
          fxOp = opOf(m, null, null, 'dust'); // FXOPACITY
          drawSheetFrame(null, m.sprite, fr, sx, sy, e.facing);
          ctx.restore();
          continue;
        }
        if (e.spark) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          fxOp = opSpark(e.spark, heldFrame(e.spark.holds, Math.max(0, e.age - 1), false)[0]); // FXOPACITY
          drawSheetFrame(null, e.spark.sprite, heldFrame(e.spark.holds, Math.max(0, e.age - 1), false)[0], sx, sy, e.facing, e.turn);
          ctx.restore();
          continue;
        }
        if (e.uni !== undefined) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          fxOp = opOf(null, null, null, 'hitSpark'); // FXOPACITY
          drawSheetFrame(null, FX.sheet, e.uni + Math.min(FX.frames - 1, Math.floor((e.age - 1) / FX.hold)), sx, sy, e.facing);
          ctx.restore();
          continue;
        }
        if (e.sheet) {
          if (!(e.sheet.behind && e.owner !== undefined)) drawNamed(e, game); // the ones behind a fighter were drawn with them
          continue;
        }
        const t = e.age / e.life;
        const r = e.size * (0.5 + t);
        ctx.globalAlpha = 1 - t;
        ctx.strokeStyle = e.color;
        ctx.globalAlpha *= opFor(opOf(null, null, null, 'hitSpark'), {}, 0, 0, 1, 0, 0, 0); // FXOPACITY
        ctx.lineWidth = 4 * (1 - t) + 1;
        ctx.beginPath();
        for (let k = 0; k < 8 && !e.labelOnly; k++) {
          const ang = (k / 8) * Math.PI * 2 + e.age * 0.05;
          ctx.moveTo(sx + Math.cos(ang) * r * 0.35, sy + Math.sin(ang) * r * 0.35);
          ctx.lineTo(sx + Math.cos(ang) * r, sy + Math.sin(ang) * r);
        }
        ctx.stroke();
        if (e.text) {
          ctx.fillStyle = e.color;
          ctx.font = '700 16px system-ui';
          ctx.textAlign = 'center';
          ctx.fillText(e.text, sx, sy - e.size - 6 - e.age);
        }
        ctx.globalAlpha = 1;
      }
      // wash: { from, to, alpha } on a named effect (Lunar's Advent's explosion): the whole fight washed white on those
      // frames of the effect.
      for (const e of effects) {
        const Wsh = e.sheet?.wash;
        if (!Wsh || e.age < Wsh.from || e.age > Wsh.to) continue;
        ctx.save();
        ctx.globalAlpha = Wsh.alpha ?? 0.2;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-W, -H, 3 * W, 3 * H); // the zoom and the jolt only ever enlarge or nudge: this covers the screen
        ctx.restore();
      }
      riteTop(game, world); // RITECANCEL: the white flash over everything in the fight
      ctx.restore(); // the zoom ends here
      cam.x -= joltX;
      cam.y -= joltY;
      if (opts.shockwave !== false) shockDraw(); // SHOCKWAVE
      stageVignette(opts.stage, W, H); // STAGELOOK
      riteTint(W, H); // RITECANCEL
      riteBanner(W, H); // RITECANCEL: the RITE word and end dot, pinned to the screen
      if (opts.stinger !== false) stinger.draw(W, H); // RITEFUL STINGER: the mover's portrait on their side
      // Combo counter, on the attacker's side: hits, damage, current scaling (opts.combo: false leaves it out).
      for (const v of opts.combo === false ? [] : [0, 1]) {
        const s = comboShow[v], N = FX.numbers?.combo;
        if (!s || s.c.hits < 1) continue;
        const left = v === 1; // P2 is the victim: P1 attacking, show on the left
        const x = left ? (N?.x ?? 130) : W - (N?.x ?? 130);
        ctx.textAlign = left ? 'left' : 'right';
        ctx.globalAlpha = s.live ? 1 : Math.min(1, s.hold / 30);
        ctx.fillStyle = s.live ? '#ffd36b' : '#a99fb8';
        // BRUSHFONT: the count in Jay's brush lettering (numbers.combo in effects.json: size, colours, edge); until its
        // pictures have loaded, or with numbers.combo.on false, the plain font as before.
        // The number big, the word HITS small after it (the HUD brief's combo anchor).
        const words = `${s.c.hits} HIT${s.c.hits > 1 ? 'S' : ''}`, word = words.slice(words.indexOf(' ') + 1);
        const look = N ? { color: s.live ? N.color : N.dropped, outline: N.outline, alpha: ctx.globalAlpha } : null;
        const numW = N ? brush.width(String(s.c.hits), N.cap) : 0, wordW = N ? brush.width(word, N.label) : 0;
        if (!(N && N.on !== false
          && brush.write(String(s.c.hits), left ? x : x - wordW - N.gap, N.y, { ...look, cap: N.cap, align: left ? 'left' : 'right' })
          && brush.write(word, left ? x + numW + N.gap : x, N.y, { ...look, cap: N.label, align: left ? 'left' : 'right' }))) {
          ctx.font = '800 34px system-ui';
          ctx.fillText(words, x, (N?.y ?? 100) - 4);
        }
        ctx.font = '600 15px system-ui';
        ctx.fillStyle = '#e8e2d4';
        ctx.fillText(`${s.c.damage} damage  ·  scaling ${Math.round(s.c.scale / 100)}%  ·  ${s.c.time}f`, x, (N?.y ?? 100) + 18);
        ctx.globalAlpha = 1;
      }
      if (opts.hud !== false) hud.draw(game, world, H);
      if (opts.hud !== false && opts.cutin !== false) cutin.draw(game, W, H); // CUTIN: over everything while its super's freeze lasts (a real fight only: not the small demo windows)
      Object.assign(cam, camKeep); // MOMENTS: the push-in was for this drawing only
    },
    /** MOMENTS: how fast the screen should play right now (1 = normal; below 1 = slow motion). Drawing only. */
    timeScale() { return slowMo.left > 0 ? slowMo.speed : 1; },
  };
}
