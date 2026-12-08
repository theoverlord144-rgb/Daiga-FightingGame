// Training overlay: draws what the frame meter, the readout and the training controller measured. Changes nothing.
//   - top: the frame bar (one row per player, one cell per frame), each player's last move's frame data, the
//     advantage of the last exchange and any gap in it,
//   - under it: recording, playback and the 3-2-1 countdown; a REVERSAL tag when the dummy's reversal came out on its
//     first free frame; short messages (state saved, loaded),
//   - on each attacker's side: the attack data card (the last hit and the combo).
// Colours are data (data/system/training.json frameColors); the menus' look comes from screens/common.js.
import { FONT, DISPLAY, UI } from '../screens/common.js';
import { TRAINING } from './training.js';

export const BAR_COLORS = TRAINING.frameColors;
const GOOD = '#5fd38a';
const BAD = '#ff6b6b';
const sign = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

const CELLS = 80;
const BAR_Y = 158;
const LINE = 16; // the attack card's line height
const HISTORY_END = 294; // the input history column ends at 290 (main.js drawHistories)

/** A slanted glass panel, the same shape as the menu bars. */
function glass(ctx, x, y, w, h, edge = UI.haze) {
  ctx.fillStyle = 'rgba(14,10,23,0.78)';
  ctx.beginPath();
  ctx.moveTo(x + 10, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w - 10, y + h); ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = edge;
  ctx.fillRect(x + 10, y, w - 10, 2);
}

/** A small rounded tag with text, centred at x. */
function pill(ctx, x, y, text, color, { fill = 'rgba(14,10,23,0.86)', size = 13 } = {}) {
  ctx.font = `700 ${size}px ${FONT}`;
  const w = ctx.measureText(text).width + 22;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - size, w, size + 10, (size + 10) / 2);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y + 1);
  return w;
}

function drawFrames(ctx, W, meter, names) {
  const cw = Math.floor((W - 260) / CELLS);
  const x0 = Math.round((W - cw * CELLS) / 2);
  const y0 = BAR_Y;
  glass(ctx, x0 - 46, y0 - 12, cw * CELLS + 66, 78);
  ctx.textBaseline = 'alphabetic';
  for (const i of [0, 1]) {
    const y = y0 + i * 15;
    ctx.font = `400 12px ${DISPLAY}`;
    ctx.textAlign = 'right';
    ctx.fillStyle = UI.mist;
    ctx.fillText(`P${i + 1}`, x0 - 10, y + 11);
    const bar = meter.bars[i];
    for (let c = 0; c < CELLS; c++) {
      const cell = bar[c];
      ctx.fillStyle = cell ? BAR_COLORS[cell.kind] : '#1a1722';
      ctx.fillRect(x0 + c * cw, y, cw - 1, 12);
      if (cell?.inv || cell?.armor) {
        ctx.fillStyle = cell.inv ? BAR_COLORS.invincible : BAR_COLORS.armor;
        ctx.fillRect(x0 + c * cw, y, cw - 1, 3);
      }
    }
  }
  // Each player's last move, measured as it played: startup is the first active frame.
  const line = (i) => {
    const r = meter.last[i];
    if (!r) return null;
    const name = names[i]?.(r.move) ?? r.move;
    if (r.startup === null) return [name, `${r.total}f · no hitbox`];
    return [name, `startup ${r.startup}  ·  active ${r.active}  ·  recovery ${r.recovery}  ·  total ${r.total}${r.cancelled ? '  (cancelled)' : ''}`];
  };
  for (const i of [0, 1]) {
    const l = line(i);
    if (!l) continue;
    const y = y0 + 52;
    const left = i === 0;
    ctx.textAlign = left ? 'left' : 'right';
    const x = left ? x0 : x0 + cw * CELLS;
    ctx.font = `400 13px ${DISPLAY}`;
    ctx.fillStyle = UI.white;
    ctx.fillText(l[0].toUpperCase(), x, y);
    const nw = ctx.measureText(l[0].toUpperCase()).width + 8;
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = UI.mist;
    ctx.fillText(l[1], left ? x + nw : x - nw, y);
  }
  // The advantage of the last exchange, and a gap in it (where the defender could have acted).
  const a = meter.advantage;
  const g = meter.gap;
  let cx = W / 2;
  const y = y0 - 22;
  if (a?.done) {
    if (a.value === null) pill(ctx, cx, y, `${(names[a.attacker]?.(a.move) ?? a.move).toUpperCase()} CANCELLED`, UI.mist);
    else {
      const c = a.value > 0 ? GOOD : a.value < 0 ? BAD : UI.white;
      const w = pill(ctx, cx, y, `P${a.attacker + 1}  ON ${a.kind.toUpperCase()}  ${sign(a.value)}`, c, { size: 15 });
      cx += w / 2;
    }
  }
  if (g) {
    ctx.font = `700 15px ${FONT}`;
    const text = `GAP ${g.frames}`;
    const w = ctx.measureText(text).width + 22;
    pill(ctx, cx + 10 + w / 2, y, text, BAD, { fill: 'rgba(80,16,24,0.9)', size: 15 });
  }
}

/** The attack data card for attacker i: their last hit and the combo, on their own side. */
function drawAttackCard(ctx, W, i, readout, game, names) {
  const h = readout.hit(i);
  if (!h) return;
  const k = readout.combo[i];
  const left = i === 0;
  const w = 226;
  const x = left ? 10 : W - 10 - w;
  const rows = [];
  const kind = h.kind === 'block' ? 'BLOCK' : h.kind === 'throw' ? 'THROW' : h.kind === 'counter' ? 'COUNTER' : h.kind === 'witness' ? 'WITNESS' : 'HIT';
  if (h.kind === 'block') rows.push(['Chip', String(h.damage || 0)]);
  else rows.push(['Damage', h.raw != null ? `${h.damage}  (${h.raw} × ${h.scalePct}%)` : String(h.damage)]);
  if (h.guard) rows.push(['Guard', String(h.guard).toUpperCase()]);
  if (h.stun != null) rows.push([h.kind === 'block' ? 'Blockstun' : h.air ? 'Untechable' : 'Hitstun', `${h.stun}f`]);
  rows.push(['Devotion', `+${Math.max(0, h.gain)} you · +${Math.max(0, h.gainD)} them`]);
  const combo = [];
  if (k) {
    combo.push(['Hits', `${k.hits}   ·   ${k.damage} damage`]);
    combo.push(['Next hit', `${k.scalePct}% scaling`]);
    combo.push(['Juggle', `${k.juggle}${k.juggleLimit !== null ? ` / ${k.juggleLimit}` : ''}   ·   decay ${k.decay}${k.decayEnd !== null ? ` / ${k.decayEnd}` : ''}`]);
  }
  // (A counter or Witness starter is already the tag in the corner.)
  const extra = readout.lines(i, game).filter((l) => /^(state|Rite|Debt)/.test(l));
  const H = 36 + rows.length * LINE + (combo.length ? 24 + combo.length * LINE : 0) + extra.length * 14 + 6;
  const y = Math.max(HISTORY_END, 488 - H); // under the input history column, above the Devotion meter
  glass(ctx, x, y, w, H, h.kind === 'block' ? UI.periwinkle : h.kind === 'hit' || h.kind === 'throw' ? UI.haze : UI.coral);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.font = `400 15px ${DISPLAY}`;
  ctx.fillStyle = UI.white;
  const name = (names[i]?.(h.move) ?? h.move).toUpperCase();
  ctx.fillText(name.length > 20 ? `${name.slice(0, 19)}…` : name, x + 18, y + 22);
  ctx.font = `700 10px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillStyle = h.kind === 'block' ? UI.periwinkle : h.kind === 'counter' || h.kind === 'witness' ? UI.coral : UI.lavender;
  ctx.fillText(kind, x + w - 16, y + 21);
  let yy = y + 40;
  const put = ([label, val]) => {
    ctx.textAlign = 'left';
    ctx.font = `11px ${FONT}`;
    ctx.fillStyle = UI.mist;
    ctx.fillText(label, x + 18, yy);
    ctx.font = `600 12px ${FONT}`;
    ctx.fillStyle = UI.white;
    ctx.fillText(val, x + 92, yy);
    yy += LINE;
  };
  rows.forEach(put);
  if (combo.length) {
    yy += 4;
    ctx.fillStyle = UI.haze;
    ctx.fillRect(x + 18, yy - 12, w - 40, 1);
    ctx.font = `700 9px ${FONT}`;
    ctx.fillStyle = UI.coral;
    ctx.textAlign = 'left';
    ctx.fillText(k.live ? 'C O M B O' : 'L A S T   C O M B O', x + 18, yy + 2);
    yy += 18;
    combo.forEach(put);
    yy -= 2;
  }
  ctx.font = `11px ${FONT}`;
  for (const l of extra) {
    ctx.fillStyle = /COUNTER|WITNESS/.test(l) ? '#ffe9a8' : l.startsWith('Debt') ? BAD : UI.mist;
    ctx.textAlign = 'left';
    ctx.fillText(l, x + 18, yy);
    yy += 14;
  }
}

/**
 * opts: { meter, training, readout, game, names: [fn(moveId) → shown name] x2, frames, attackData, toast: { text, left } }
 */
export function drawTrainingOverlay(ctx, W, H, { meter, training, readout = null, game = null, names = [null, null], frames = true, attackData = true, toast = null } = {}) {
  ctx.save();
  if (frames) drawFrames(ctx, W, meter, names);
  if (attackData && readout && game) for (const i of [0, 1]) drawAttackCard(ctx, W, i, readout, game, names);

  // Recording, playback, countdown.
  const y = BAR_Y + 92;
  if (training.mode === 'countdown') {
    const n = Math.ceil(training.count / TRAINING.countdown);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `400 64px ${DISPLAY}`;
    ctx.fillStyle = UI.coral;
    ctx.globalAlpha = 0.4 + 0.6 * ((training.count % TRAINING.countdown) / TRAINING.countdown);
    ctx.fillText(String(n), W / 2, y + 60);
    ctx.globalAlpha = 1;
    pill(ctx, W / 2, y, `GET READY · SLOT ${training.recordSlot + 1}`, UI.coral);
  } else if (training.mode === 'record') {
    pill(ctx, W / 2, y, `● REC  SLOT ${training.playing + 1}  ·  ${training.recording.length}f  ·  F6 stops`, BAD);
  } else if (training.mode === 'playback') {
    pill(ctx, W / 2, y, `▶  SLOT ${training.playing + 1}  ·  ${training.settings.playback}  ·  F7 stops`, GOOD);
  }

  // The dummy's reversal came out on its very first free frame.
  if (game && training.reversal && game.frame - training.reversal.frame < 50) {
    ctx.globalAlpha = Math.min(1, (50 - (game.frame - training.reversal.frame)) / 12);
    pill(ctx, W - 250, y, `REVERSAL  ${(names[1]?.(training.reversal.move) ?? training.reversal.move).toUpperCase()}`, UI.lavender);
    ctx.globalAlpha = 1;
  }
  if (toast && toast.left > 0) {
    ctx.globalAlpha = Math.min(1, toast.left / 12);
    pill(ctx, W / 2, y + (training.mode === 'dummy' ? 0 : 30), toast.text, UI.white, { size: 14 });
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

