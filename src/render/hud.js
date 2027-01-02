// The fight HUD, drawn from Jay's HUD package (Dec 31; data/ui/hud/: HUD_Brief.md, hud_layout.json, pieces/,
// absolve_flame/, vigil_lantern/). Top bar: portraits, names, health (with the red trail of the damage just taken, and
// Debt), the timer, Rite cells, the Absolve flame, a lantern per round won. Bottom corners: the Devotion meter (one
// bar and a stock number) with the character's own gauge beside it. Also the pop-up words (COUNTER, WITNESS) and the
// round banners.
// Every position comes from hud_layout.json, in its 2720-wide HUD space (top group from the top of the screen, bottom
// group from the bottom), scaled by screen width / 2720.
// It only reads the game; all it remembers is presentation (the red trail, which flame / lantern drawing is playing,
// the pop-up words still on screen).
import LAYOUT from '../../data/ui/hud/hud_layout.json';
import FLAME from '../../data/ui/hud/absolve_flame/absolve_flame.json';
import LANTERN from '../../data/ui/hud/vigil_lantern/vigil_lantern.json';
import { markLive } from './mark-live.js';
import { lobAges } from '../core/lob.js';
import { portraitOf } from './riteful-stinger.js';
import { flameLevel, flameStep } from './hud-flame.js';
import AWAKENING from '../../data/system/awakening.json'; // AWAKENING

const FONT = 'system-ui, sans-serif';

let URLS = {};
try {
  URLS = {
    ...import.meta.glob('../../data/ui/hud/pieces/*.png', { eager: true, query: '?url', import: 'default' }),
    ...import.meta.glob('../../data/ui/hud/absolve_flame/**/*.png', { eager: true, query: '?url', import: 'default' }),
    ...import.meta.glob('../../data/ui/hud/vigil_lantern/**/*.png', { eager: true, query: '?url', import: 'default' }),
  };
} catch { /* plain Node: no pictures */ }
const pics = new Map(), found = new Map(); // found: path -> URL, looked up once
/** A picture of the package by its path inside data/ui/hud/ (or any URL), or null while it loads. */
function pic(path, url = null) {
  if (typeof Image === 'undefined') return null;
  let src = url;
  if (!src) {
    src = found.get(path);
    if (src === undefined) { src = Object.entries(URLS).find(([k]) => k.endsWith('/ui/hud/' + path))?.[1] ?? null; found.set(path, src); }
  }
  if (!src) return null;
  let img = pics.get(src);
  if (!img) {
    img = new Image(); img.src = src; pics.set(src, img);
    // The flame and lantern drawings (107 MB unpacked) are kept as ready copies: the browser lets an unpacked picture
    // go and unpacked it again as the flame came round to it, a couple of ms each time, all through a fight (measured).
    if (/absolve_flame|vigil_lantern/.test(src) && typeof createImageBitmap === 'function') img.addEventListener('load', () => { createImageBitmap(img).then((b) => { img.ready = b; }, () => {}); }, { once: true });
  }
  return img.complete && img.naturalWidth ? img : null;
}
const two = (n) => String(n).padStart(2, '0');
const rgb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;

/** brush: the Daiga brush writer (brush-font.js), or null = plain lettering. */
export function createHud(ctx, W, { brush = null } = {}) {
  const trail = [null, null]; // the red damage trail, per player (visual only)
  const popups = []; // { p, text, color, frame }: words shown for a moment (visual only)
  const flames = [null, null]; // the Absolve flame's place in its animation, per player
  const lit = [[], []]; // per player, per lantern: the frame it was lit on
  const POPUP_LIFE = 50;
  const POPUP = { perfect: ['PERFECT', '#ffffff'], counter: ['COUNTER', '#ff9a4a'], witness: ['WITNESS', '#c9a2ff'] };
  const K = W / LAYOUT.hud_space.width; // screen px per HUD px
  const P = LAYOUT.pieces, A = LAYOUT.anchors, C = LAYOUT.colours;
  const INK = { color: '#1b142a', px: 1.6 }; // the dark edge under lettering, so it reads on a bright stage
  for (const k of Object.keys(URLS)) pic(null, URLS[k]); // start loading everything now, so nothing pops in later

  /** A piece at (x, y) in HUD px, mirrored left to right when flip. */
  function put(img, x, y, w, h, flip = false) {
    if (!img) return;
    if (!flip) { ctx.drawImage(img, x, y, w, h); return; }
    ctx.save(); ctx.translate(x + w, y); ctx.scale(-1, 1); ctx.drawImage(img, 0, 0, w, h); ctx.restore();
  }
  /** A white piece in a colour (made once and kept). */
  const tints = new Map();
  function tinted(img, colour) {
    if (!img || typeof document === 'undefined') return null;
    const key = img.src + colour;
    let c = tints.get(key);
    if (!c) {
      c = document.createElement('canvas');
      c.width = img.naturalWidth; c.height = img.naturalHeight;
      const q = c.getContext('2d');
      q.drawImage(img, 0, 0);
      q.globalCompositeOperation = 'source-in';
      q.fillStyle = colour;
      q.fillRect(0, 0, c.width, c.height);
      tints.set(key, c);
    }
    return c;
  }
  /** A line of lettering in screen px: the brush font where it can, else the plain font. baseline = its foot. */
  function write(text, x, baseline, cap, align, color, opts = {}) {
    if (brush && brush.write(text, x, baseline, { cap, align, color, outline: INK, ...opts })) return;
    ctx.save();
    ctx.font = `800 ${Math.round(cap * 1.05)}px ${FONT}`;
    ctx.textAlign = align;
    ctx.lineWidth = 3; ctx.strokeStyle = INK.color;
    ctx.strokeText(text, x, baseline); ctx.fillStyle = color; ctx.fillText(text, x, baseline);
    ctx.restore();
  }
  /** The scaled HUD space: fn draws in HUD px. */
  function inHud(fn) { ctx.save(); ctx.scale(K, K); fn(); ctx.restore(); }

  /** Portrait (under the frame): a dark backing and the fighter's close-up, inside the window's shape. */
  function portrait(def, left) {
    const a = left ? A.portrait_p1 : A.portrait_p2, [bx, by, bw, bh] = a.bbox;
    ctx.save();
    ctx.beginPath();
    a.polygon.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = rgb(C.portrait_backing);
    ctx.fillRect(bx, by, bw, bh);
    const slot = portraitOf(def.id), img = slot ? pic(null, slot.url) : null;
    if (img) { // a crop round the face (select.json focus), the window's shape; Player 2 faces the middle too
      const sw = Math.min(img.naturalWidth, 470), sh = (sw * bh) / bw;
      const [fx, fy] = slot.focus ?? [img.naturalWidth / 2, img.naturalHeight / 2];
      const sx = Math.max(0, Math.min(img.naturalWidth - sw, fx - sw / 2)), sy = Math.max(0, Math.min(img.naturalHeight - sh, fy - sh * 0.45));
      if (left) ctx.drawImage(img, sx, sy, sw, sh, bx, by, bw, bh);
      else { ctx.translate(bx + bw, by); ctx.scale(-1, 1); ctx.drawImage(img, sx, sy, sw, sh, 0, 0, bw, bh); }
    }
    ctx.restore();
  }

  /** Health: anchored at the timer end, draining from the outer end. The red trail first, then the health over it. */
  function health(p, def, left) {
    const max = def.stats.health, at = left ? P.hp_fill.p1 : P.hp_fill.p2, w = P.hp_fill.width, h = P.hp_fill.height;
    const quad = (left ? A.hp_p1 : A.hp_p2).quad, img = pic(P.hp_fill.file);
    // Trail: holds while the player is being comboed, then drains toward the real health.
    if (trail[p.id] === null || trail[p.id] < p.health) trail[p.id] = p.health;
    else if (!p.combo) trail[p.id] = Math.max(p.health, trail[p.id] - Math.ceil(max / 220));
    // The part of the bar holding the health between lo and hi, in a colour.
    const part = (lo, hi, colour, stripes = false) => {
      if (hi <= lo) return;
      const x0 = left ? at.x + w * (1 - hi / max) : at.x + (w * lo) / max, x1 = left ? at.x + w * (1 - lo / max) : at.x + (w * hi) / max;
      ctx.save();
      ctx.beginPath(); ctx.rect(x0, at.y - 4, x1 - x0, h + 8); ctx.clip();
      const t = tinted(img, colour);
      if (t) put(t, at.x, at.y, w, h, !left);
      else { ctx.beginPath(); quad.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y)); ctx.closePath(); ctx.fillStyle = colour; ctx.fill(); }
      if (stripes) { // Debt: dark slanted stripes over the red
        ctx.beginPath(); quad.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y)); ctx.closePath(); ctx.clip();
        ctx.fillStyle = '#7a0f22';
        for (let sx = at.x; sx < at.x + w + h; sx += 34) { ctx.beginPath(); ctx.moveTo(sx, at.y); ctx.lineTo(sx + 12, at.y); ctx.lineTo(sx + 12 - h * 0.4, at.y + h); ctx.lineTo(sx - h * 0.4, at.y + h); ctx.fill(); }
      }
      ctx.restore();
    };
    part(Math.max(0, p.health), trail[p.id], rgb(C.hp_recent_damage));
    part(0, p.health, p.health * 4 < max ? '#ffb9a0' : rgb(C.hp_health)); // low health: warm
    if (p.debt > 0 && p.health > 0) { // Debt (Vow): the health that is owed, at the draining end
      const owed = Math.max(Math.min(p.debt, p.health), max / 180);
      part(p.health - owed, p.health, '#ff2f4f', true);
    }
  }

  /** Rite cells: slot 1 beside the Absolve socket, running outward; as many as the character has. */
  function rite(p, def, left, frame) {
    const g = def.rite?.gauge;
    if (!g) return;
    const slots = (left ? P.rite_cell_lit.p1_slots : P.rite_cell_lit.p2_slots).slice(0, g.charges);
    const w = P.rite_cell_lit.width, h = P.rite_cell_lit.height;
    const on = pic(P.rite_cell_lit.file), off = pic(P.rite_cell_empty.file);
    const unlimited = !!g.unlimitedWhile && (p.vars[g.unlimitedWhile] | 0) > 0;
    const need = g.fastWhile && (p.vars[g.fastWhile.var] | 0) > 0 ? g.fastWhile.rechargeFrames : g.rechargeFrames;
    const max = p.riteMax ?? g.charges, riteful = (p.riteful | 0) > 0;
    slots.forEach((s, i) => {
      const lost = i >= max, full = !lost && (unlimited || i < p.rite);
      if (lost) { // taken by a Cashout until the next round: dark, crossed out
        ctx.globalAlpha = 0.35; put(off, s.x, s.y, w, h, !left); ctx.globalAlpha = 1;
        ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(s.x + w * 0.4, s.y + h * 0.25); ctx.lineTo(s.x + w * 0.6, s.y + h * 0.75);
        ctx.moveTo(s.x + w * 0.6, s.y + h * 0.25); ctx.lineTo(s.x + w * 0.4, s.y + h * 0.75);
        ctx.stroke();
        return;
      }
      put(off, s.x, s.y, w, h, !left);
      if (full) put(on, s.x, s.y, w, h, !left);
      else if (i === p.rite) { // refilling: the lit cell grows from the socket side outward
        const share = Math.min(1, p.riteTimer / need);
        ctx.save();
        ctx.beginPath(); ctx.rect(left ? s.x + w * (1 - share) : s.x, s.y, w * share, h); ctx.clip();
        ctx.globalAlpha = 0.6;
        put(on, s.x, s.y, w, h, !left);
        ctx.restore();
      }
      if (full && (unlimited || riteful)) { // free, or Riteful: the lit cells flare
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = unlimited ? 0.35 : 0.25 + 0.3 * (Math.floor(frame / 4) % 2);
        put(on, s.x, s.y, w, h, !left);
        ctx.restore();
      }
    });
    return riteful && slots.length ? slots[slots.length - 1] : null;
  }

  /** The Absolve flame in its socket: full while Absolve is unused, the burst when it is used, then by how far it has
   *  come back. Dimmer while there is not enough Devotion to pay for it. */
  function absolve(p, world, left, frame) {
    const B = world.burst;
    if (!B || !B.enabled) return;
    const a = left ? A.absolve_socket_p1 : A.absolve_socket_p2;
    const st = flames[p.id] = flameStep(FLAME.segments, flames[p.id], flameLevel(p.burst / B.gaugeMax), frame);
    const img = pic(`${FLAME.segments[st.seg].path}/${two(st.cell + 1)}.png`);
    if (!img) return;
    const s = a.flame_scale, [cw, ch] = FLAME.cell_size, [ax, ay] = FLAME.anchor_in_cell;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = st.level === 5 && p.meter < (world.sys?.absolve.cost ?? 0) ? 0.5 : 1;
    ctx.drawImage(img.ready ?? img, a.flame_anchor[0] - ax * s, a.flame_anchor[1] - ay * s, cw * s, ch * s);
    ctx.restore();
  }

  /** A lantern per round to win: unlit, lighting once when the round is won, then burning. */
  function lanterns(game, world, p, left) {
    const m = game.match;
    if (!m) return;
    const a = left ? A.vigil_lanterns_p1 : A.vigil_lanterns_p2, n = world.match.roundsToWin, s = a.scale;
    const step = a.centres.length > 1 ? a.centres[1][0] - a.centres[0][0] : left ? -68 : 68;
    const [cw, ch] = LANTERN.cell_size, [ax, ay] = LANTERN.anchor_in_cell, S = LANTERN.segments;
    for (let i = 0; i < n; i++) {
      const [cx, cy] = a.centres[i] ?? [a.centres[0][0] + step * i, a.centres[0][1]];
      const won = i < m.wins[p.id];
      if (!won || lit[p.id][i] > game.frame) lit[p.id][i] = undefined;
      else if (lit[p.id][i] === undefined) lit[p.id][i] = lit[p.id].started ? game.frame : -100000; // already won when the HUD first saw it: burning
      let path = `${S.unlit.path}/01.png`;
      if (won) {
        const t = Math.floor((game.frame - lit[p.id][i]) / S.lighting.ticks_per_frame);
        path = t < S.lighting.frames ? `${S.lighting.path}/${two(t + 1)}.png` : `${S.lit_loop.path}/${two((Math.floor(game.frame / S.lit_loop.ticks_per_frame) % S.lit_loop.frames) + 1)}.png`;
      }
      const img = pic(path);
      if (img) ctx.drawImage(img.ready ?? img, cx - ax * s, cy - ay * s, cw * s, ch * s);
    }
    lit[p.id].started = true;
  }

  /** The Devotion meter: one bar filling from the screen edge toward the middle. base = the screen's foot in HUD px. */
  function devotion(p, def, left, base, frame) {
    const F = left ? P.devotion_frame_p1 : P.devotion_frame_p2, at = left ? P.devotion_fill.p1 : P.devotion_fill.p2;
    put(pic(F.file), F.x, base - F.y_from_bottom, F.width, F.height);
    const share = Math.max(0, Math.min(1, p.meter / def.meterMax));
    if (share <= 0) return;
    const w = P.devotion_fill.width, h = P.devotion_fill.height, y = base - at.y_from_bottom, img = pic(P.devotion_fill.file);
    ctx.save();
    ctx.beginPath(); ctx.rect(left ? at.x : at.x + w * (1 - share), y - 2, w * share, h + 4); ctx.clip();
    put(img, at.x, y, w, h, !left);
    if (share >= 1) { // full: it breathes
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.18 + 0.18 * Math.sin((frame / 50) * Math.PI * 2);
      put(img, at.x, y, w, h, !left);
    }
    ctx.restore();
  }

  /** Where the character's own gauge goes: the free area beside the Devotion meter. start = px from the screen's
   *  side to its first mark, y = the row's middle (screen px). */
  const gaugeRow = (H) => ({ start: A.character_gauge_p1.area[0] * K + 8, y: H - (A.character_gauge_p1.y_from_bottom - 92) * K });


  /**
   * A mechanic var shown as `display: "flames"` (Avner's lantern flames): one small flame per point of its max, beside
   * the name under the health bar, lit or dark. Drawn in code (no art yet).
   */
  function flameIcons(p, def, x0, cy, left) {
    for (const [k, v] of Object.entries(def.mechanic?.vars || {})) {
      if (v.display !== 'flames' || !v.show) continue;
      const n = p.vars[k] | 0;
      for (let i = 0; i < v.max; i++) {
        const cx = left ? x0 + i * 16 : x0 - i * 16;
        const lit = i < n;
        ctx.save();
        ctx.beginPath(); // a drop: round below, a point above
        ctx.moveTo(cx, cy - 9);
        ctx.bezierCurveTo(cx + 6, cy - 2, cx + 6, cy + 5, cx, cy + 5);
        ctx.bezierCurveTo(cx - 6, cy + 5, cx - 6, cy - 2, cx, cy - 9);
        if (lit) {
          const g = ctx.createLinearGradient(0, cy - 9, 0, cy + 5);
          g.addColorStop(0, '#fff4c8');
          g.addColorStop(0.5, '#ffc24a');
          g.addColorStop(1, '#e0702a');
          ctx.fillStyle = g;
          ctx.shadowColor = '#ffb347';
          ctx.shadowBlur = 8;
        } else ctx.fillStyle = '#2a2535';
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = lit ? '#7a3a12' : '#4a4258';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // AWAKENING (Jay, Dec 30): while a fighter's Awakening is on, its name lit under their Rite row in their colour
  // (bigger and flashing for the first nameFrames), and, for one that charges a var (Live Guard), that charge as a bar.
  const awkSeen = [-1, -1];
  function awakeningRow(p, def, game) {
    const A = def.awakenings?.[p.awk];
    if (!A || !p.awake) { awkSeen[p.id] = -1; return; }
    if (awkSeen[p.id] < 0 || game.frame < awkSeen[p.id]) awkSeen[p.id] = game.frame;
    const age = game.frame - awkSeen[p.id], fresh = age < (AWAKENING.nameFrames ?? 90);
    const left = p.id === 0, x = 40, y = 148; // under the top bar's outer end
    const colour = def.art?.awakening?.colour ?? AWAKENING.colour;
    ctx.save();
    ctx.textAlign = left ? 'left' : 'right';
    ctx.font = `900 ${fresh ? 16 : 11}px ${FONT}`;
    ctx.lineWidth = 3; ctx.strokeStyle = '#0b0910';
    ctx.fillStyle = fresh && Math.floor(age / 4) % 2 ? '#ffffff' : colour;
    const text = '◆ ' + A.name.toUpperCase(), tx = left ? x : W - x;
    ctx.strokeText(text, tx, y); ctx.fillText(text, tx, y);
    if (A.guard) {
      const V = def.mechanic.vars[A.guard.var], share = Math.max(0, Math.min(1, (p.vars[A.guard.var] | 0) / V.max)), bw = 90, bh = 6, by = y + 6;
      const bx = left ? x : W - x - bw;
      ctx.fillStyle = '#0b0910cc'; ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = share >= 1 ? (Math.floor(game.frame / 4) % 2 ? '#ffffff' : colour) : colour;
      ctx.fillRect(left ? bx : bx + bw * (1 - share), by, bw * share, bh);
    }
    ctx.restore();
  }

  /** art.chargeGauge { kind, slots, label } (Jay's Overclock gauge, Dec 28): one small upright bar per slot for the
   *  fighter's projectiles of that kind, oldest first: empty with none out, filling as it charges (pr.chg of the kind's
   *  charge.full), bright once overclocked, flashing red while it counts down to its burst (pr.hot). */
  function chargeGauge(p, def, H, game) {
    const G = def.art?.chargeGauge, C = G && def.projectiles?.[G.kind]?.charge;
    if (!C) return;
    const left = p.id === 0, { start, y } = gaugeRow(H);
    const out = game.projectiles.filter((q) => q.owner === p.id && q.kind === G.kind && !q.end);
    const BW = 8, BH = 26, GAP = 9, n = G.slots ?? 2;
    for (let i = 0; i < n; i++) {
      const x = left ? start + i * (BW + GAP) : W - start - i * (BW + GAP) - BW, top = y - BH / 2 - 4, pr = out[i];
      ctx.fillStyle = '#1c1826';
      ctx.fillRect(x, top, BW, BH);
      ctx.fillRect(x - 3, top - 3, BW + 6, 4); // the rod's head
      if (pr) {
        const share = Math.min(1, (pr.chg | 0) / C.full), full = share >= 1, hot = pr.hot > 0;
        const blink = hot && Math.floor(game.frame / (pr.hot < C.hot / 2 ? 3 : 6)) % 2 === 0;
        ctx.fillStyle = hot ? (blink ? '#ff3020' : '#6a1810') : full ? '#eaf8ff' : '#3f9be8';
        const h = Math.max(2, Math.round(BH * share));
        ctx.fillRect(x, top + BH - h, BW, h);
        if (full) { ctx.fillRect(x - 3, top - 3, BW + 6, 4); ctx.strokeStyle = hot ? '#ff8060' : '#7fd0ff'; ctx.lineWidth = 2; ctx.strokeRect(x - 2, top - 2, BW + 4, BH + 4); }
      }
      ctx.strokeStyle = '#0b0910';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, top + 0.5, BW - 1, BH - 1);
    }
    if (G.label) {
      const end = start + n * (BW + GAP) + 2;
      ctx.font = `700 10px ${FONT}`;
      ctx.fillStyle = '#bfe6ff';
      ctx.textAlign = left ? 'left' : 'right';
      ctx.fillText(G.label.toUpperCase(), left ? end : W - end, y + 4);
    }
  }

  /** Mechanic vars shown as pips (`display: "pips"`, `per` = what one pip holds): bars in the character's gauge area beside the Devotion meter,
   *  the one in progress part-filled. War'Teun's Resonance. */
  function varPips(p, def, H) {
    const left = p.id === 0;
    let { start, y } = gaugeRow(H);
    for (const [k, v] of Object.entries(def.mechanic?.vars || {})) {
      if (v.display !== 'pips' || !v.show) continue;
      const per = v.per || 1, count = Math.ceil(v.max / per), n = p.vars[k] | 0;
      const BW = 16, BH = 9, GAP = 4;
      for (let i = 0; i < count; i++) {
        const x = left ? start + i * (BW + GAP) : W - start - i * (BW + GAP) - BW;
        const share = Math.max(0, Math.min(1, (n - i * per) / per));
        ctx.fillStyle = '#1c1826';
        ctx.fillRect(x, y - BH / 2, BW, BH);
        if (share > 0) {
          ctx.fillStyle = share >= 1 ? '#e8b6ff' : '#8a5fb0';
          const w = Math.round(BW * share);
          ctx.fillRect(left ? x : x + BW - w, y - BH / 2, w, BH);
        }
        ctx.strokeStyle = '#0b0910';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y - BH / 2, BW, BH);
      }
      const end = start + count * (BW + GAP) + 2;
      ctx.font = `700 10px ${FONT}`;
      ctx.fillStyle = '#e8b6ff';
      ctx.textAlign = left ? 'left' : 'right';
      const label = v.label.toUpperCase();
      ctx.fillText(label, left ? end : W - end, y + 4);
      start = end + ctx.measureText(label).width + 12;
    }
    return start;
  }

  /** A mark with a `live` rule (War'Teun's Wiretap): a small icon after the pips, a tuning fork in a ring. Dark with
   *  no mark, dim while the mark is on the opponent, lit while the move that spends it can come out (markLive). */
  function markIcons(p, def, H, start) {
    const left = p.id === 0, { y } = gaugeRow(H);
    for (const [k, v] of Object.entries(def.mechanic?.vars || {})) {
      if (!v.mark?.live) continue;
      const on = (p.vars[k] | 0) > 0, live = markLive(p, def, k);
      const cx = left ? start + 9 : W - start - 9;
      const color = v.mark.color ?? '#d01c3c';
      ctx.save();
      ctx.globalAlpha = live ? 1 : on ? 0.55 : 0.22;
      if (live) { ctx.shadowColor = color; ctx.shadowBlur = 8; }
      ctx.fillStyle = '#12060a';
      ctx.strokeStyle = live ? '#ff6a7c' : color;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, y, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.lineWidth = 1.5;
      ctx.beginPath(); // the fork: two tines, a bend, a stem
      ctx.moveTo(cx - 2.5, y - 5); ctx.lineTo(cx - 2.5, y - 0.5); ctx.quadraticCurveTo(cx, y + 2, cx + 2.5, y - 0.5); ctx.lineTo(cx + 2.5, y - 5);
      ctx.moveTo(cx, y + 1); ctx.lineTo(cx, y + 5.5);
      ctx.stroke();
      ctx.restore();
      start += 26;
    }
    return start;
  }

  /** A fighter with a lobbed projectile (Khai'ro's bracelet): a small ring after the other icons. Bright while the
   *  bracelet is on his wrist; while it is out the ring is dark and fills back round as it comes home. */
  function lobIcon(p, def, H, start, game) {
    const kinds = Object.entries(def.projectiles || {}).filter(([, d]) => d.lob);
    if (!kinds.length) return;
    const { y } = gaugeRow(H);
    const cx = p.id === 0 ? start + 9 : W - start - 9;
    const out = game?.projectiles.find((pr) => pr.owner === p.id && def.projectiles[pr.kind]?.lob);
    const total = out ? lobAges(def.projectiles[out.kind].lob)[4] : 1;
    const done = out ? Math.min(1, out.age / total) : 1;
    ctx.save();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#3a2a12';
    ctx.beginPath(); ctx.arc(cx, y, 7, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = out ? '#E08A2C' : '#FFC861';
    if (!out) { ctx.shadowColor = '#FFC861'; ctx.shadowBlur = 6; }
    ctx.beginPath(); ctx.arc(cx, y, 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * done); ctx.stroke();
    ctx.restore();
  }

  function timer(game) {
    const m = game.match, a = A.timer, cap = a.digits_cap_height * K, x = a.centre[0] * K, y = a.centre[1] * K + cap / 2;
    const t = m && m.timer > 0 ? Math.ceil(m.timer / 60) : m && m.timer === 0 && m.phase !== 'fight' ? 0 : null;
    if (t === null) { // no clock (training)
      ctx.save();
      ctx.font = `800 ${Math.round(cap * 1.3)}px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = '#f2ecdf';
      ctx.fillText('∞', x, y + 2);
      ctx.restore();
    } else write(two(Math.min(99, t)), x, y, cap, 'center', t <= 10 ? '#ff6b4a' : '#ffffff', { fixedDigits: true, outline: null });
  }

  /** One player's side of the bar and their corner. */
  function side(p, def, world, H, game) {
    const left = p.id === 0, base = H / K;
    let ritefulAt = null;
    inHud(() => {
      health(p, def, left);
      ritefulAt = rite(p, def, left, game.frame);
      absolve(p, world, left, game.frame);
      lanterns(game, world, p, left);
      devotion(p, def, left, base, game.frame);
    });
    // Lettering, in screen px.
    const n = left ? A.name_p1 : A.name_p2, name = def.name.toUpperCase(), nx = (left ? n.left : n.right) * K, cap = n.cap_height * K;
    write(name, nx, n.baseline * K, cap, n.align, '#ffffff');
    const nameW = brush ? brush.width(name, cap) : name.length * cap * 0.8;
    flameIcons(p, def, left ? nx + nameW + 16 : nx - nameW - 16, n.baseline * K - cap / 2, left);
    if (ritefulAt) { // RITEFUL, flashing, past the last cell
      const x = (left ? ritefulAt.x - 14 : ritefulAt.x + P.rite_cell_lit.width + 14) * K;
      write('RITEFUL', x, (ritefulAt.y + P.rite_cell_lit.height * 0.72) * K, 9, left ? 'right' : 'left', Math.floor(game.frame / 4) % 2 ? '#ffffff' : '#c9a2ff');
    }
    const s = left ? A.devotion_stock_p1 : A.devotion_stock_p2, sc = s.cap_height * K;
    const bars = Math.floor(p.meter / (world.meter?.barSize ?? 10000));
    write(String(bars), s.centre[0] * K, H - s.y_from_bottom * K + sc / 2, sc, 'center', '#ffffff', { outline: null });
    // The character's own gauge, beside the Devotion meter.
    lobIcon(p, def, H, markIcons(p, def, H, varPips(p, def, H)), game);
    chargeGauge(p, def, H, game);
    awakeningRow(p, def, game); // AWAKENING
    const mech = def.mechanic;
    let line = '';
    if (mech?.gauge) line += `${mech.gauge.label ?? mech.name} ${Math.floor((100 * p.gauge) / mech.gauge.max)}%  `;
    for (const [k, v] of Object.entries(mech?.vars || {})) {
      if (!v.show || v.display === 'pips' || v.display === 'flames' || v.display === 'charge') continue; // 'charge': drawn by awakeningRow
      const c = p.vars[k];
      if (v.display === 'timer') line += c > 0 ? `${v.label} ${(c / 60).toFixed(1)}s  ` : '';
      else line += v.max <= 6 ? `${v.label} ${'●'.repeat(c)}${'○'.repeat(Math.max(0, v.max - c))}  ` : `${v.label} ${c}  `;
    }
    if (line) {
      const { start, y } = gaugeRow(H);
      ctx.save();
      ctx.font = `600 12px ${FONT}`;
      ctx.textAlign = left ? 'left' : 'right';
      ctx.lineWidth = 3; ctx.strokeStyle = INK.color; ctx.fillStyle = '#d9c8ff';
      ctx.strokeText(line.trim(), left ? start : W - start, y - 16);
      ctx.fillText(line.trim(), left ? start : W - start, y - 16);
      ctx.restore();
    }
  }


  function banner(text, sub, t, color = '#ffe9a8') {
    // t: frames since it appeared (a quick scale-in).
    const s = Math.min(1, t / 8);
    ctx.save();
    ctx.translate(W / 2, 235);
    ctx.scale(0.7 + 0.3 * s, 0.7 + 0.3 * s);
    ctx.globalAlpha = s;
    ctx.fillStyle = '#0b0910aa';
    ctx.fillRect(-W / 2, -52, W, sub ? 96 : 78);
    ctx.textAlign = 'center';
    ctx.font = `900 58px ${FONT}`;
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#0b0910';
    ctx.strokeText(text, 0, 10);
    ctx.fillStyle = color;
    ctx.fillText(text, 0, 10);
    if (sub) {
      ctx.font = `700 18px ${FONT}`;
      ctx.fillStyle = '#f2ecdf';
      ctx.fillText(sub, 0, 36);
    }
    ctx.restore();
  }

  function banners(game, world) {
    const m = game.match;
    if (!m) return;
    const rules = world.match;
    const name = (i) => world.chars[i].name.toUpperCase();
    if (m.phase === 'intro') {
      const final = m.wins[0] === rules.roundsToWin - 1 && m.wins[1] === rules.roundsToWin - 1;
      const split = Math.floor(rules.introFrames * 0.6);
      if (m.phaseTime < split) banner(final ? 'FINAL ROUND' : `ROUND ${m.round}`, null, m.phaseTime);
      else banner('FIGHT!', null, m.phaseTime - split, '#ff9a4a');
    } else if (m.phase === 'ko' || m.phase === 'timeup' || m.phase === 'end') {
      const t = m.phase === 'end' ? 999 : m.phaseTime;
      if (m.phase !== 'end' && t < 60) {
        const text = m.phase === 'timeup' ? 'TIME' : m.ko[0] && m.ko[1] ? 'DOUBLE K.O.' : 'K.O.';
        banner(text, null, t, '#ff6b4a');
      } else {
        const w = m.phase === 'end' ? m.winner : m.roundWinner;
        const text = w === 2 ? 'DRAW' : `${name(w)} WINS`;
        banner(text, m.phase === 'end' ? (w === 2 ? 'the match is a draw' : `Player ${w + 1} takes the match`) : null, t - 60);
      }
    }
  }

  /** PERFECT / COUNTER / WITNESS: a word under the health bar of the player who earned it, for a moment. */
  function popupWords(game) {
    for (let i = popups.length - 1; i >= 0; i--) {
      const age = game.frame - popups[i].frame;
      if (age < 0 || age > POPUP_LIFE) popups.splice(i, 1);
    }
    const row = [0, 0];
    for (const w of popups) {
      const age = game.frame - w.frame;
      const left = w.p === 0;
      const s = Math.min(1, age / 5);
      ctx.save();
      ctx.globalAlpha = age > POPUP_LIFE - 12 ? Math.max(0, (POPUP_LIFE - age) / 12) : 1;
      ctx.translate(left ? W / 2 - 220 : W / 2 + 220, 150 + row[w.p]++ * 26);
      ctx.scale(0.8 + 0.2 * s, 0.8 + 0.2 * s);
      ctx.textAlign = 'center';
      ctx.font = `900 22px ${FONT}`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#0b0910';
      ctx.strokeText(w.text, 0, 0);
      ctx.fillStyle = w.color;
      ctx.fillText(w.text, 0, 0);
      ctx.restore();
    }
  }

  return {
    /** Called once per game frame (cues last one frame): remember the words to show. */
    notice(game) {
      for (const c of game.cues) {
        const w = POPUP[c.type];
        if (w) popups.push({ p: c.p, text: w[0], color: w[1], frame: game.frame });
      }
    },
    /** The bars: drawn over the stage and UNDER the fighters (Jay, Dec 31: a jumping fighter passes in front of the
     *  HUD, never behind it). */
    drawBack(game, world, H) {
      // Draw order (the brief's): portraits, the frame, health, Rite, flame, lanterns, Devotion, lettering.
      inHud(() => {
        for (const p of game.players) portrait(world.chars[p.id], p.id === 0);
        const F = P.frame_top;
        put(pic(F.file), F.x, F.y, F.width, F.height);
      });
      for (const p of game.players) side(p, world.chars[p.id], world, H, game);
      timer(game);
    },
    /** The words that go over everything: COUNTER / WITNESS and the round banners. */
    draw(game, world) {
      popupWords(game);
      banners(game, world);
    },
    reset() { trail[0] = trail[1] = null; popups.length = 0; flames[0] = flames[1] = null; lit[0] = []; lit[1] = []; },
  };
}
