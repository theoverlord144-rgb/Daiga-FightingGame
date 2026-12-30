// The TRAINING menu: every training setting, on pages, drawn in the game's slash-bar style over the paused fight.
// Opened from the training pause menu or with F2. Changes apply on the next frame (nothing reloads).
//
// The movement and camera baseline (data/system/movement.json) brings a page per group: DISTANCE AND CAMERA, JUMPS, AIR DASH.
// Layout: a tab row (DUMMY, REVERSALS, RECORDING, RESOURCES, DISPLAY, then those), the page's settings as slash bars under it
// (scrolling when there are more than fit), and a card on the right saying what the picked setting does, with the
// training hotkeys. Up from the first setting reaches the tab row, where left / right changes page.
// The settings themselves are data (data/system/training.json); the rows the characters bring (their gauges, their
// moves for reversals, the recording slots) are built here from the game's data.
import { drawMenu, hintBar, shade, FONT, DISPLAY, UI } from './common.js';
import { TRAINING, OPTIONS, defaultSettings, resourceRows } from '../training/training.js';
import { GROUPS, stepped, shown, hasOwn, saveMovementTuning } from '../movement-tuning.js';

const KEY = 'toska.training.v1';
const LIST_X = 48;
const LIST_W = 500;
const TOP = 160; // the first row's text line
const GAP = 34;
const SHOWN = 9;
const CARD = { x: 596, y: 126, w: 316 };
const KEY_NAMES = { BracketLeft: '[', BracketRight: ']', Backslash: '\\', KeyR: 'R' };
const keyName = (code) => KEY_NAMES[code] ?? code.replace(/^Key/, '');

/** Saved settings, checked against what the menu offers (an old or broken save falls back to the defaults). */
export function loadTrainingSettings() {
  const s = defaultSettings();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    for (const k of Object.keys(s)) {
      if (k === 'res') s.res = saved.res && typeof saved.res === 'object' ? { ...saved.res } : {};
      else if (OPTIONS[k]?.includes(saved[k]) || (!OPTIONS[k] && typeof saved[k] === 'string')) s[k] = saved[k];
    }
  } catch { /* no storage: defaults */ }
  return s;
}

export function saveTrainingSettings(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* no storage */ }
}

/** Breaks text into lines that fit `width` px in the current font. */
function wrap(ctx, text, width) {
  const out = [];
  let line = '';
  for (const word of String(text).split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > width) { out.push(line); line = word; } else line = next;
  }
  if (line) out.push(line);
  return out;
}

/**
 * training: the controller (createTraining); world: the training world; app: for the time controls and opts.
 * files: the two character files (which movement settings they override); onMovement(over): the tuned movement settings changed.
 * onChange(key) is called after any change, so the screen can follow (boxes, frame data, history, speed).
 */
export function createTrainingMenu({ app, training, world, files = [null, null], onMovement = () => {}, onChange = () => {} }) {
  const { ctx, W, H } = app;
  const settings = training.settings;
  const reversalValues = [...training.choices.map((c) => c.label), ...Array.from({ length: TRAINING.slots }, (_, i) => `slot ${i + 1}`)];

  // Each page's rows: { key, label, values, help } plus what the characters bring.
  const pages = TRAINING.pages.map((pg) => {
    let rows = pg.options.map((o) => ({ ...o, values: o.values ?? reversalValues }));
    if (pg.id === 'record') {
      rows = [...rows, ...training.slots.map((_, i) => ({ slot: i, key: `slot${i}`, values: ['on', 'off'],
        help: 'Left / right: whether random and in-order playback use this slot. Confirm (L) empties it.' })),
      { action: 'clear', label: 'CLEAR THE RECORD SLOT', help: 'Empties the slot RECORD INTO points at.' }];
    }
    if (pg.id === 'resources') rows = [...rows, ...[0, 1].flatMap((i) => resourceRows(world.chars[i], world, i).map((r) => ({ ...r, res: true })))];
    return { ...pg, rows };
  });
  const over = { ...(app.movementNow?.() ?? {}) }; // the movement settings that differ from the file
  const own = (key) => [0, 1].filter((i) => hasOwn(files[i], key)).map((i) => String(world.chars[i].name).split(' (')[0]);
  for (const g of GROUPS) {
    pages.push({ id: g.id, title: g.title, rows: [
      ...g.settings.map((s) => {
        const who = [...new Set(own(s.key))];
        return { move: s, key: s.key, label: s.label, help: `${s.help} Baseline: ${shown(s, s.value)}.${who.length ? ` ${who.join(' and ')} ${who.length > 1 ? 'have their' : 'has its'} own number, so this does not change ${who.length > 1 ? 'them' : 'it'}.` : ''}` };
      }),
      { action: 'baseline', group: g, label: 'RESET THIS PAGE', help: 'Puts every setting on this page back to the baseline (data/system/movement.json).' }] });
  }
  // A character's own settings (its file's `tuning`): a page each, once in a mirror match.
  for (const t of new Set(files.map((f) => f?.tuning).filter(Boolean))) {
    pages.push({ id: `tuning-${t.title}`, title: t.title, rows: [
      ...t.settings.map((s) => ({ move: s, key: s.key, label: s.label, help: `${s.help} Baseline: ${shown(s, s.value)}.` })),
      { action: 'baseline', group: t, label: 'RESET THIS PAGE', help: 'Puts every setting on this page back to the number in the character file.' }] });
  }
  // The combo test rules (data/system/combo-test.json): one switch for the whole set.
  if (app.retest) pages.push({ id: 'test-rules', title: 'TEST RULES', rows: [{ rules: true, key: 'comboTest', label: 'COMBO TEST RULES', values: ['on', 'off'],
    help: 'The trial tuning set: shorter heavy hit freeze, longer juggles with faster-fading stun, scaling by button, counter hit damage, chip, stronger throws, cheaper Absolve, guarding in place. Off = the game as it was. Kept in this browser; netplay never uses it.' }] });
  const moved = () => { saveMovementTuning(over); onMovement({ ...over }); };
  const setMove = (s, v) => { if (v === s.value) delete over[s.key]; else over[s.key] = v; };

  // Saved values that no longer fit a row (a move renamed, a gauge gone) go back to the first value.
  for (const pg of pages) for (const r of pg.rows) {
    if (!r.values || r.slot !== undefined) continue;
    const v = r.res ? settings.res[r.key] : settings[r.key];
    if (v !== undefined && !r.values.includes(v)) { if (r.res) delete settings.res[r.key]; else settings[r.key] = r.values[0]; }
  }

  let page = 0;
  let sel = -1; // -1 = the tab row
  let top = 0;
  let opened = 0; // frames since it opened (the bars slide in)

  const value = (r) => {
    if (r.slot !== undefined) return training.slots[r.slot].on ? 'on' : 'off';
    if (r.res) return settings.res[r.key] ?? r.values[0];
    if (r.rules) return app.comboTestNow() ? 'on' : 'off';
    if (r.move) return `${shown(r.move, over[r.key] ?? r.move.value)}${over[r.key] === undefined ? '' : ' *'}`; // * = not the baseline
    return settings[r.key];
  };
  function change(r, dir) {
    if (r.action) return;
    if (r.slot !== undefined) { training.slots[r.slot].on = !training.slots[r.slot].on; onChange('slots'); return; }
    if (r.move) { setMove(r.move, stepped(r.move, over[r.key] ?? r.move.value, dir)); moved(); return; }
    if (r.rules) { app.retest(!app.comboTestNow()); onMovement({ ...over }); return; }
    const vs = r.values;
    const next = vs[(vs.indexOf(value(r)) + dir + vs.length) % vs.length];
    if (r.res) { if (next === 'normal') delete settings.res[r.key]; else settings.res[r.key] = next; } else settings[r.key] = next;
    saveTrainingSettings(settings);
    onChange(r.key);
  }
  function confirm(r) {
    if (r.slot !== undefined) { training.clearSlot(r.slot); onChange('slots'); return; }
    if (r.action === 'clear') { training.clearSlot(training.recordSlot); onChange('slots'); return; }
    if (r.action === 'baseline') { for (const s of r.group.settings) delete over[s.key]; moved(); return; }
    if (r.move) { delete over[r.key]; moved(); return; }
    change(r, 1);
  }
  const rowsNow = () => pages[page].rows;
  function moveTo(i) {
    sel = i;
    if (sel >= 0 && sel < top) top = sel;
    if (sel >= top + SHOWN) top = sel - SHOWN + 1;
    if (sel < 0) top = 0;
  }

  /** A row's label, with a slot's length (and whether it is being recorded or played). */
  function labelOf(r) {
    if (r.slot === undefined) return r.label;
    const s = training.slots[r.slot];
    const secs = s.inputs.length ? `${(s.inputs.length / 60).toFixed(1)} s` : 'empty';
    const now = training.mode === 'record' && training.playing === r.slot ? ' · REC' : training.mode === 'playback' && training.playing === r.slot ? ' · PLAYING' : '';
    return `SLOT ${r.slot + 1}   ${secs}${now}`;
  }

  function drawTabs() {
    let x = LIST_X;
    const y = 112;
    ctx.save();
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    // Every title fits on one row: smaller letters when there are many.
    ctx.font = `400 19px ${DISPLAY}`;
    const full = pages.reduce((n, pg) => n + ctx.measureText(pg.title).width, 0);
    const room = W - LIST_X * 2, gap = 18;
    const size = Math.min(19, Math.floor((19 * (room - gap * (pages.length - 1))) / full));
    pages.forEach((pg, i) => {
      const on = i === page;
      ctx.font = `400 ${size}px ${DISPLAY}`;
      const w = ctx.measureText(pg.title).width;
      if (on && sel < 0) {
        ctx.fillStyle = 'rgba(238,133,129,0.16)';
        ctx.beginPath();
        ctx.moveTo(x - 6, y + 8); ctx.lineTo(x + w + 2, y + 8); ctx.lineTo(x + w + 10, y - 22); ctx.lineTo(x + 2, y - 22);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = on ? UI.white : UI.mist;
      ctx.globalAlpha = on ? 1 : 0.7;
      ctx.fillText(pg.title, x, y);
      ctx.globalAlpha = 1;
      if (on) {
        ctx.fillStyle = UI.coral;
        ctx.fillRect(x, y + 7, w, 3);
      }
      x += w + gap;
    });
    if (sel < 0) {
      ctx.font = `600 11px ${FONT}`;
      ctx.fillStyle = UI.lavender;
      ctx.fillText('◀ ▶  CHANGE PAGE', LIST_X + 150, 62);
    }
    ctx.restore();
  }

  function drawCard() {
    const r = sel >= 0 ? rowsNow()[sel] : null;
    const help = r ? r.help : 'Pick a page with left / right, then go down into it. Every change works at once.';
    const hk = TRAINING.hotkeys;
    const keys = [
      [keyName(hk.reset), 'Reset position (+ ← → corner, ↓ swap)'],
      [hk.record, 'Record the dummy'],
      [hk.playback, 'Play back'],
      [`${keyName(hk.saveState)} ${keyName(hk.loadState)}`, 'Save / load state'],
      [keyName(hk.stateSlot), `Save slot (now ${training.stateSlot + 1})`],
      ['F9 F10', 'Pause / one frame'],
      [hk.menu, 'This menu'],
    ];
    ctx.save();
    ctx.font = `14px ${FONT}`;
    const lines = wrap(ctx, help ?? '', CARD.w - 36);
    const h = 64 + lines.length * 19 + 34 + keys.length * 21;
    ctx.fillStyle = 'rgba(14,10,23,0.82)';
    ctx.beginPath();
    ctx.moveTo(CARD.x + 14, CARD.y); ctx.lineTo(CARD.x + CARD.w, CARD.y); ctx.lineTo(CARD.x + CARD.w - 14, CARD.y + h); ctx.lineTo(CARD.x, CARD.y + h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = UI.haze;
    ctx.fillRect(CARD.x + 14, CARD.y, CARD.w - 14, 2);
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    ctx.font = `400 17px ${DISPLAY}`;
    ctx.fillStyle = UI.lavender;
    ctx.fillText(r ? labelOf(r) : pages[page].title, CARD.x + 22, CARD.y + 32);
    ctx.font = `14px ${FONT}`;
    ctx.fillStyle = UI.mist;
    lines.forEach((l, i) => ctx.fillText(l, CARD.x + 22, CARD.y + 58 + i * 19));
    let y = CARD.y + 58 + lines.length * 19 + 22;
    ctx.fillStyle = UI.haze;
    ctx.fillRect(CARD.x + 22, y - 14, CARD.w - 58, 1);
    ctx.font = `600 10px ${FONT}`;
    ctx.fillStyle = UI.coral;
    ctx.fillText('H O T K E Y S', CARD.x + 22, y + 2);
    y += 22;
    for (const [k, what] of keys) {
      ctx.font = `600 11px ${FONT}`;
      const bw = Math.max(22, ctx.measureText(k).width + 12);
      ctx.strokeStyle = UI.mist;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(CARD.x + 22, y - 12, bw, 17, 8);
      ctx.stroke();
      ctx.fillStyle = UI.white;
      ctx.textAlign = 'center';
      ctx.fillText(k, CARD.x + 22 + bw / 2, y);
      ctx.textAlign = 'left';
      ctx.font = `13px ${FONT}`;
      ctx.fillStyle = UI.mist;
      ctx.fillText(what, CARD.x + 30 + bw, y);
      y += 21;
    }
    ctx.restore();
  }

  return {
    get pages() { return pages; },
    get page() { return page; },
    get sel() { return sel; },
    /** One frame of menu input. Returns true when the menu closes. */
    step(menu) {
      opened++;
      const rows = rowsNow();
      for (const m of menu) {
        if (m.back || m.start) return true;
        if (sel < 0) {
          if (m.left || m.right) { page = (page + (m.left ? -1 : 1) + pages.length) % pages.length; opened = 0; }
          if (m.down || m.confirm) moveTo(0);
          continue;
        }
        if (m.up) moveTo(sel - 1);
        else if (m.down && sel < rows.length - 1) moveTo(sel + 1);
        else if (m.left) change(rows[sel], -1);
        else if (m.right) change(rows[sel], 1);
        else if (m.confirm) confirm(rows[sel]);
      }
      return false;
    },
    draw() {
      shade(ctx, W, H, 0.72);
      ctx.save();
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
      ctx.font = `400 34px ${DISPLAY}`;
      ctx.fillStyle = UI.white;
      ctx.fillText('TRAINING', LIST_X, 64);
      ctx.restore();
      drawTabs();
      const rows = rowsNow();
      const items = rows.slice(top, top + SHOWN).map((r) => ({ label: labelOf(r), value: r.action ? undefined : value(r) }));
      drawMenu(ctx, items, sel - top, LIST_X, TOP, { width: LIST_W, gap: GAP, align: 'left', enter: opened });
      if (rows.length > SHOWN) {
        // Where the window sits: a thin track on the right of the bars, and "more" arrows.
        const trackH = SHOWN * GAP - 8;
        const barH = Math.max(18, Math.round((trackH * SHOWN) / rows.length));
        const x = LIST_X + LIST_W + 30;
        ctx.fillStyle = UI.haze;
        ctx.fillRect(x, TOP - 20, 3, trackH);
        ctx.fillStyle = UI.coral;
        ctx.fillRect(x, TOP - 20 + Math.round(((trackH - barH) * top) / (rows.length - SHOWN)), 3, barH);
      }
      drawCard();
      const r = sel >= 0 ? rows[sel] : null;
      hintBar(ctx, W, H, { label: 'TRAINING', text: pages[page].title,
        keys: sel < 0 ? [['←→', 'Page'], ['↓', 'Settings'], ['M', 'Back']]
          : [['↑↓', 'Choose'], ...(r?.values || r?.move ? [['←→', 'Change']] : []), ...(r?.move ? [['L', 'Baseline']] : r?.action === 'baseline' ? [['L', 'Reset']] : []), ...(r?.slot !== undefined || r?.action === 'clear' ? [['L', 'Empty slot']] : []), ['M', 'Back']] });
    },
  };
}
