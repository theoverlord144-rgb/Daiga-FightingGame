// Pictures of real game frames without a browser:  node scripts/shots.mjs <out-folder>
//
// Loads the real renderer through Vite, gives it a small software canvas (sprites, flips, light blending and flat
// fills only: no text, no outlines, no gradients, no HUD), plays scripted situations with the real game rules and
// saves a PNG of the moments worth looking at. It shows whether the fighters' drawings and the effects land in the
// right place at the right size. It is not the game's real screen: the HUD and the stage are left out.
import fs from 'node:fs';
import path from 'node:path';
import { createServer } from 'vite';
import { decodePng, encodePng } from './png.mjs';

const OUT = process.argv[2] || 'shots';
fs.mkdirSync(OUT, { recursive: true });

// ---------- a tiny software canvas ----------
const colour = (s) => {
  if (typeof s !== 'string' || s[0] !== '#') return [40, 36, 50, 255];
  const h = s.slice(1);
  const full = h.length <= 4 ? [...h].map((c) => c + c).join('') : h;
  return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16), full.length >= 8 ? parseInt(full.slice(6, 8), 16) : 255];
};
function canvas(W, H) {
  const px = new Uint8ClampedArray(W * H * 4);
  let m = [1, 0, 0, 1, 0, 0];
  const stack = [];
  const none = () => {};
  let path = []; // lines only (for stroke): lists of screen points
  const at = (x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  const ctx = {
    globalAlpha: 1, globalCompositeOperation: 'source-over', fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, font: '', textAlign: 'left', lineCap: 'butt',
    save() { stack.push([m.slice(), this.globalAlpha, this.globalCompositeOperation, this.strokeStyle, this.lineWidth]); },
    restore() { const s = stack.pop(); if (s) [m, this.globalAlpha, this.globalCompositeOperation, this.strokeStyle, this.lineWidth] = s; },
    translate(x, y) { m[4] += m[0] * x + m[2] * y; m[5] += m[1] * x + m[3] * y; },
    scale(x, y) { m[0] *= x; m[1] *= x; m[2] *= y; m[3] *= y; },
    rotate(a) { const c = Math.cos(a), s = Math.sin(a); m = [m[0] * c + m[2] * s, m[1] * c + m[3] * s, m[2] * c - m[0] * s, m[3] * c - m[1] * s, m[4], m[5]]; },
    put(i, r, g, b, a) {
      if (a <= 0) return;
      if (this.globalCompositeOperation === 'lighter') { px[i] += r * a; px[i + 1] += g * a; px[i + 2] += b * a; } else if (this.globalCompositeOperation === 'screen') { for (const [k, v] of [[0, r], [1, g], [2, b]]) px[i + k] += v * a * (1 - Math.min(255, px[i + k]) / 255); } else { px[i] = r * a + px[i] * (1 - a); px[i + 1] = g * a + px[i + 1] * (1 - a); px[i + 2] = b * a + px[i + 2] * (1 - a); }
      px[i + 3] = 255;
    },
    /** A radial glow (the Rite Cancel's flash and end dot): its first colour stop fading to nothing at radius r. */
    createRadialGradient(x0, y0, r0, x, y, r) { return { radial: [x, y, r], stops: [], addColorStop(o, c) { this.stops.push(c); } }; },
    fillRect(x, y, w, h) {
      if (this.fillStyle?.radial) { // a radial glow, axis-aligned (no rotation)
        const [gx, gy, gr] = this.fillStyle.radial;
        const [r, g, b, a] = colour(this.fillStyle.stops[0]);
        const [cx, cy] = at(gx, gy), R = gr * Math.abs(m[0]);
        for (let yy = Math.max(0, Math.floor(cy - R)); yy < Math.min(H, Math.ceil(cy + R)); yy++) for (let xx = Math.max(0, Math.floor(cx - R)); xx < Math.min(W, Math.ceil(cx + R)); xx++) {
          const d = Math.hypot(xx + 0.5 - cx, yy + 0.5 - cy) / R;
          if (d < 1) this.put((yy * W + xx) * 4, r, g, b, (a / 255) * this.globalAlpha * (1 - d));
        }
        return;
      }
      if (typeof this.fillStyle !== 'string') return; // other gradients are left out
      const [r, g, b, a] = colour(this.fillStyle);
      const x0 = Math.max(0, Math.round(m[4] + x * m[0])), x1 = Math.min(W, Math.round(m[4] + (x + w) * m[0]));
      const y0 = Math.max(0, Math.round(m[5] + y * m[3])), y1 = Math.min(H, Math.round(m[5] + (y + h) * m[3]));
      for (let yy = Math.min(y0, y1); yy < Math.max(y0, y1); yy++) for (let xx = Math.min(x0, x1); xx < Math.max(x0, x1); xx++) this.put((yy * W + xx) * 4, r, g, b, (a / 255) * this.globalAlpha);
    },
    drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh) {
      if (!img?.data) return;
      const det = m[0] * m[3] - m[1] * m[2];
      if (!det) return;
      const corners = [[dx, dy], [dx + dw, dy], [dx, dy + dh], [dx + dw, dy + dh]].map(([x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]);
      const x0 = Math.max(0, Math.floor(Math.min(...corners.map((c) => c[0])))), x1 = Math.min(W - 1, Math.ceil(Math.max(...corners.map((c) => c[0]))));
      const y0 = Math.max(0, Math.floor(Math.min(...corners.map((c) => c[1])))), y1 = Math.min(H - 1, Math.ceil(Math.max(...corners.map((c) => c[1]))));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const ux = x + 0.5 - m[4], uy = y + 0.5 - m[5];
        const lx = (m[3] * ux - m[2] * uy) / det, ly = (m[0] * uy - m[1] * ux) / det; // back to the drawing's own space
        const u = (lx - dx) / dw, v = (ly - dy) / dh;
        if (u < 0 || u >= 1 || v < 0 || v >= 1) continue;
        const ix = Math.floor(sx + u * sw), iy = Math.floor(sy + v * sh);
        if (ix < 0 || iy < 0 || ix >= img.width || iy >= img.height) continue;
        const s = (iy * img.width + ix) * 4;
        this.put((y * W + x) * 4, img.data[s], img.data[s + 1], img.data[s + 2], (img.data[s + 3] / 255) * this.globalAlpha);
      }
    },
    createLinearGradient: () => ({ addColorStop: none }), // (radial glows: createRadialGradient above)
    // Outlines (straight lines, circles, ovals, boxes), drawn as a solid line of the stroke colour. Fills and curves are left out.
    beginPath() { path = []; },
    moveTo(x, y) { path.push([at(x, y)]); },
    lineTo(x, y) { if (!path.length) path.push([]); path.at(-1).push(at(x, y)); },
    ellipse(cx, cy, rx, ry, rot, a0, a1) { const pts = []; const n = 28; for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; pts.push(at(cx + rx * Math.cos(a), cy + ry * Math.sin(a))); } path.push(pts); },
    arc(cx, cy, r, a0, a1) { this.ellipse(cx, cy, r, r, 0, a0, a1); },
    rect(x, y, w, h) { path.push([at(x, y), at(x + w, y), at(x + w, y + h), at(x, y + h), at(x, y)]); },
    stroke() {
      if (typeof this.strokeStyle !== 'string' || this.strokeStyle[0] !== '#') return;
      const [r, g, b, a] = colour(this.strokeStyle), half = Math.max(0.5, (this.lineWidth * Math.hypot(m[0], m[1])) / 2), al = (a / 255) * this.globalAlpha;
      const done = new Set();
      for (const pts of path) for (let i = 1; i < pts.length; i++) {
        const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], dx = x1 - x0, dy = y1 - y0, len2 = dx * dx + dy * dy || 1;
        for (let y = Math.max(0, Math.floor(Math.min(y0, y1) - half)); y <= Math.min(H - 1, Math.ceil(Math.max(y0, y1) + half)); y++)
          for (let x = Math.max(0, Math.floor(Math.min(x0, x1) - half)); x <= Math.min(W - 1, Math.ceil(Math.max(x0, x1) + half)); x++) {
            const k = Math.max(0, Math.min(1, ((x + 0.5 - x0) * dx + (y + 0.5 - y0) * dy) / len2));
            if (Math.hypot(x + 0.5 - x0 - k * dx, y + 0.5 - y0 - k * dy) > half || done.has(y * W + x)) continue;
            done.add(y * W + x);
            this.put((y * W + x) * 4, r, g, b, al);
          }
      }
    },
    strokeRect(x, y, w, h) { const keep = path; this.beginPath(); this.rect(x, y, w, h); this.stroke(); path = keep; },
    fill: none, clip: none, closePath: none, fillText: none, measureText: () => ({ width: 0 }), setLineDash: none, quadraticCurveTo: none, bezierCurveTo: none, roundRect: none,
  };
  return { ctx, px, clear() { for (let i = 0; i < W * H; i++) { px[i * 4] = 34; px[i * 4 + 1] = 30; px[i * 4 + 2] = 44; px[i * 4 + 3] = 255; } } };
}
// Images load straight from the project's files.
globalThis.Image = class {
  set src(v) {
    this._src = v;
    try {
      // Vite serves files outside its root as /@fs/<absolute path> (it does so when the folder's spelling differs in case)
      const u = decodeURIComponent(String(v).split('?')[0]);
      const im = decodePng(fs.readFileSync(u.startsWith('/@fs/') ? u.slice(5) : path.join(process.cwd(), u.replace(/^\/+/, ''))));
      this.data = im.data; this.width = this.naturalWidth = im.width; this.height = this.naturalHeight = im.height; this.complete = true;
    } catch (e) { if (process.env.SHOTS_DEBUG) console.error("image", v, e.message); this.complete = false; this.naturalWidth = 0; }
  }
  get src() { return this._src; }
};
globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => canvas(1, 1).ctx }) };
globalThis.localStorage = { getItem: () => null, setItem() {} };

const server = await createServer({ server: { middlewareMode: true, watch: null }, optimizeDeps: { noDiscovery: true }, appType: 'custom', logLevel: 'error' }) // (no file watching, no dependency scan: with thousands of raw drawings in the folder they took minutes);
try {
  const boot = await server.ssrLoadModule('/src/ui/boot.js');
  const { createFightRenderer } = await server.ssrLoadModule('/src/render/fight-renderer.js');
  const { createGame, step } = await server.ssrLoadModule('/src/core/game.js');
  const { RAW } = await server.ssrLoadModule('/src/core/input.js');
  const { enterState } = await server.ssrLoadModule('/src/core/fighter.js');
  const chars = boot.loadCharacters();
  const { W, H } = boot;
  const B = { L: RAW.L, M: RAW.M, H: RAW.H, S: RAW.S, R: RAW.R, U: RAW.UP, D: RAW.DOWN, F: RAW.RIGHT, K: RAW.LEFT };
  /** "MH" → the raw input holding those (F = right, K = left, U, D). */
  const raw = (s) => [...(s || '')].reduce((a, c) => a | (B[c] ?? 0), 0);

  /** One situation: a = Player 1 (left, facing right), b = Player 2. gap = px between them. */
  const ONLY = process.argv[3] || ''; // a second argument: only the scenes whose name starts with it
  function scene(name, a, b, gap, play, match = null) {
    if (ONLY && !name.startsWith(ONLY)) return;
    const world = boot.makeWorld(chars[a], chars[b], match);
    const game = createGame(world);
    if (game.match) game.match.phase = 'fight'; // a scene with match rules (km-) skips the round intro
    const c = canvas(W, H);
    const renderer = createFightRenderer(c.ctx, W, H);
    game.players[0].x = -gap * 50; game.players[1].x = gap * 50;
    for (const p of game.players) p.meter = 40000;
    let n = 0;
    const api = {
      game, world,
      /** Step `frames` times holding p1 / p2 (strings of buttons). */
      go(p1, p2, frames = 1) { for (let i = 0; i < frames; i++) { step(game, [raw(p1), raw(p2)], world); renderer.notice(game, world); } },
      /** Step until test(game) is true (at most `max` frames); returns whether it happened. */
      until(p1, p2, test, max = 120) { for (let i = 0; i < max; i++) { api.go(p1, p2); if (test(game)) return true; } return false; },
      cue: (type) => (g) => g.cues.some((q) => q.type === type),
      speed: () => Math.round(renderer.timeScale() * 100) / 100,
      shot(label, save = true) {
        c.clear();
        renderer.draw(game, world, { hud: false, zoom: false, palettes: [0, 0], ...(this.opts ?? {}) });
        if (!save) return; // drawn only (the camera push-in eases once per drawing, as on the real screen)
        const file = path.join(OUT, `${name}-${String(++n).padStart(2, '0')}-${label}.png`);
        fs.writeFileSync(file, encodePng({ width: W, height: H, data: Buffer.from(c.px) }));
        console.log(`${file}  [P1 ${game.players[0].state} ${game.players[0].frame}, P2 ${game.players[1].state} ${game.players[1].frame}]`);
      },
    };
    play(api);
  }

  // ----- Avner, the Lampbearer (node scripts/shots.mjs <folder> lamp) -----
  const qcf = (s, b) => { s.go('D', '', 1); s.go('DF', '', 1); s.go('F' + b, '', 1); };
  const qcb = (s, b) => { s.go('D', '', 1); s.go('DK', '', 1); s.go('K' + b, '', 1); };
  const dp = (s, b) => { s.go('F', '', 1); s.go('D', '', 1); s.go('DF' + b, '', 1); };
  scene('lamp-stand', 'avner', 'largos', 260, (s) => {
    s.go('', '', 20); s.shot('idle');
    s.go('D', '', 30); s.shot('crouch'); s.go('D', '', 70); s.shot('crouch-lantern-down'); s.go('', '', 2); s.shot('stand-up');
    s.go('F', '', 12); s.shot('walk'); s.go('', '', 4);
    s.go('U', '', 1); s.go('', '', 8); s.shot('jump-rising'); s.go('', '', 12); s.shot('jump-apex'); s.go('', '', 14); s.shot('jump-falling'); s.go('', '', 8); s.shot('landed');
    s.go('K', 'L', 3); s.shot('guard'); s.go('K', '', 6); s.shot('pushed-back');
  });
  scene('lamp-normals', 'avner', 'largos', 170, (s) => {
    for (const [name, input, frames] of [['5L', 'L', 5], ['5M', 'M', 9], ['5H', 'H', 15], ['4H', 'KH', 15], ['5S', 'S', 13], ['2M', 'DM', 10]]) {
      s.go('', '', 50); s.game.players[1].x = s.game.players[0].x + 17000; s.go(input, '', 1); s.go(input.includes('D') ? 'D' : '', '', frames); s.shot(name);
    }
    s.go('', '', 60); s.go('U', '', 1); s.go('', '', 14); s.go('H', '', 1); s.go('', '', 13); s.shot('jH');
  });
  scene('lamp-heavy', 'avner', 'largos', 150, (s) => {
    s.go('', '', 20); s.go('H', '', 1); s.go('', '', 12); s.shot('5H-last-startup'); s.go('', '', 4); s.shot('5H-hitstop'); s.go('', '', 22); s.shot('5H-after');
    s.go('', '', 70); s.game.players[1].x = s.game.players[0].x + 15000; s.go('DH', '', 1); s.go('D', '', 6); s.shot('2H-reach'); s.go('D', '', 7); s.shot('2H-slide'); s.go('D', '', 18); s.shot('2H-recover');
  });
  scene('lamp-low', 'avner', 'largos', 120, (s) => {
    s.go('', '', 10); s.go('DL', '', 1); s.go('D', '', 4); s.shot('2L'); s.go('D', '', 40); s.go('DH', '', 1); s.go('D', '', 9); s.shot('2H-sliding');
  });
  scene('lamp-drag', 'avner', 'largos', 230, (s) => {
    s.go('', '', 10); s.go('DFH', '', 1); s.go('', '', 3); s.shot('windup'); s.go('', '', 5); s.shot('lunge'); s.go('', '', 3); s.shot('kick');
    s.until('', '', s.cue('hit'), 10); s.shot('hit'); s.go('', '', 3); s.shot('sparks'); s.go('', '', 14); s.shot('drag'); s.go('', '', 8); s.shot('rise'); s.go('', '', 12); s.shot('up');
  });
  // Rebound Strike (j.2H) and Moon Phase Assault (j.236): node scripts/shots.mjs <folder> moon   (one picture per frame)
  /** Films `n` frames, one picture each; p1(game, i) gives Player 1's buttons for that frame. */
  const filmEach = (s, n, p1 = () => '', p2 = '') => { for (let i = 0; i < n; i++) { s.go(p1(s.game, i) || '', p2, 1); s.shot('f'); } };
  /** Player 1 repeats the rekka motion once each listed move has landed (hit or blocked) its count of times. */
  const rekka = (button, needs) => {
    const seen = {}; let roll = 0; const done = new Set();
    return (g) => {
      for (const c of g.cues) if ((c.type === 'hit' || c.type === 'block') && c.p === 0) seen[c.move] = (seen[c.move] ?? 0) + 1;
      if (roll) return ['', 'F' + button, 'DF'][--roll];
      for (const [move, n] of needs) if (!done.has(move) && (seen[move] ?? 0) >= n) { done.add(move); roll = 2; return 'D'; }
      return '';
    };
  };
  const kick = (s) => { s.go('UF', '', 6); s.go('', '', 16); s.go('DH', '', 1); };
  scene('moon-rebound-hit', 'avner', 'largos', 260, (s) => { kick(s); filmEach(s, 28); filmEach(s, 50, (g, i) => (i === 14 ? 'M' : '')); });
  scene('moon-rebound-block', 'avner', 'largos', 260, (s) => { kick(s); filmEach(s, 70, () => '', 'F'); });
  scene('moon-rebound-whiff', 'avner', 'largos', 700, (s) => { kick(s); filmEach(s, 60); });
  const hop = (s, b) => { s.go('U', '', 6); s.go('', '', 22); qcf(s, b); };
  scene('moon-part1', 'avner', 'largos', 120, (s) => { hop(s, 'L'); filmEach(s, 80); });
  scene('moon-part2', 'avner', 'largos', 120, (s) => { hop(s, 'L'); filmEach(s, 110, rekka('L', [['waxingL', 3]])); });
  scene('moon-full', 'avner', 'largos', 120, (s) => { hop(s, 'L'); filmEach(s, 170, rekka('L', [['waxingL', 3], ['halfMoonEndL', 1]])); });
  scene('moon-ex', 'avner', 'largos', 120, (s) => { hop(s, 'LS'); filmEach(s, 200); });
  // The newer sheets (owner, Nov 24): stance, crouch and the ground normals side by side, to check sizes and boxes.
  scene('lamp-bb', 'avner', 'largos', 300, (s) => {
    s.go('', '', 14); s.shot('idle'); s.go('F', '', 12); s.shot('walk'); s.go('', '', 6); s.go('D', '', 2); s.shot('crouch-down'); s.go('D', '', 20); s.shot('crouch');
    s.go('DL', '', 1); s.go('D', '', 5); s.shot('2L'); s.go('D', '', 20); s.go('DM', '', 1); s.go('D', '', 8); s.shot('2M'); s.go('D', '', 30); s.go('DH', '', 1); s.go('D', '', 12); s.shot('2H'); s.go('D', '', 40);
    s.go('', '', 12); s.go('L', '', 1); s.go('', '', 5); s.shot('5L'); s.go('', '', 20); s.go('M', '', 1); s.go('', '', 8); s.shot('5M'); s.go('', '', 30); s.go('H', '', 1); s.go('', '', 12); s.shot('5H'); s.go('', '', 40);
    s.go('S', '', 1); s.go('', '', 10); s.shot('5S'); s.go('', '', 40); s.go('KH', '', 1); s.go('', '', 12); s.shot('4H'); s.go('', '', 16); s.shot('4H-landing');
  });
  scene('lamp-bb-move', 'avner', 'largos', 600, (s) => {
    s.go('U', '', 4); s.go('', '', 6); s.shot('jump-rise'); s.go('', '', 12); s.shot('jump-top'); s.go('', '', 14); s.shot('jump-fall'); s.go('', '', 14);
    s.go('F', '', 1); s.go('', '', 1); s.go('F', '', 1); s.go('', '', 5); s.shot('dash'); s.go('', '', 30); s.go('K', '', 1); s.go('', '', 1); s.go('K', '', 1); s.go('', '', 7); s.shot('backdash'); s.go('', '', 30);
    s.go('U', '', 4); s.go('', '', 10); s.go('F', '', 1); s.go('', '', 1); s.go('F', '', 1); s.go('', '', 7); s.shot('airdash');
  });
  scene('lamp-hop', 'avner', 'largos', 190, (s) => {
    s.go('', '', 10); s.go('FM', '', 1); s.go('', '', 3); s.shot('windup'); s.go('', '', 6); s.shot('hop'); s.go('', '', 8); s.shot('raised');
    s.until('', '', s.cue('hit'), 12); s.shot('hit'); s.go('', '', 4); s.shot('swing'); s.go('', '', 14); s.shot('landed'); s.go('', '', 10); s.shot('rise');
  });
  // ----- Avner's Moon (node scripts/shots.mjs <folder> mk-moon): the Rite's circle, Crescent, fill, Full, shatter, fade -----
  scene('mk-moon-5R', 'avner', 'largos', 420, (s) => {
    s.go('', '', 10); s.go('R', '', 1);
    for (const t of [6, 12, 16, 19]) { s.go('', '', t - (s.t ?? 0)); s.t = t; s.shot(`rite-${t}`); }
    s.go('', '', 10); s.shot('crescent'); s.go('', '', 22); s.shot('fill'); s.go('', '', 16); s.shot('full'); s.go('', '', 12); s.shot('full-later');
    s.opts = { boxes: true }; s.shot('full-boxes'); s.opts = {};
  });
  scene('mk-moon-places', 'avner', 'largos', 420, (s) => {
    s.go('', '', 10); s.go('DR', '', 1); s.go('', '', 30); s.shot('2R');
    s.go('', '', 10); s.go('FR', '', 1); s.go('', '', 30); s.shot('6R');
    s.go('', '', 10); s.go('U', '', 1); s.go('', '', 8); s.go('R', '', 1); s.go('', '', 24); s.shot('jR');
  });
  scene('mk-moon-break', 'avner', 'largos', 500, (s) => {
    s.go('', '', 10); s.go('R', 'D', 1); s.go('', 'DK', 1); s.go('', 'KL', 1); // Largos's orb, thrown from the right (his forward is left), reaches it while it is a Crescent
    s.until('', '', s.cue('moonShatter'), 60); s.shot('shatter-0');
    for (const k of [3, 7, 12, 18]) { s.go('', '', k === 3 ? 3 : k - [3, 7, 12, 18][[3, 7, 12, 18].indexOf(k) - 1]); s.shot(`shatter-${k}`); }
  });
  scene('mk-moon-fade', 'avner', 'largos', 420, (s) => {
    s.go('', '', 10); s.go('R', '', 1); s.go('', '', 225); s.shot('fade-0'); s.go('', '', 3); s.shot('fade-3'); s.go('', '', 4); s.shot('fade-7');
  });
  // ----- Avner's Moon kit, Phase 2 (node scripts/shots.mjs <folder> mk-sp): 214 through the Moon, 236 and its stance, j.236 -----
  const qcfA = (s, b) => { s.go('D', '', 1); s.go('DF', '', 1); s.go('F' + b, '', 1); };
  const qcbA = (s, b) => { s.go('D', '', 1); s.go('DK', '', 1); s.go('K' + b, '', 1); };
  const after = (s, type, label, waits) => { s.until('', '', s.cue(type), 90); let t = 0; for (const w of waits) { s.go('', '', w - t); t = w; s.shot(`${label}-${w}`); } };
  for (const [b, gap, full] of [['L', 420, 0], ['L', 420, 1], ['M', 600, 0], ['M', 600, 1], ['H', 200, 0], ['H', 200, 1]]) {
    scene(`mk-sp-214${b}${full ? '-full' : ''}`, 'avner', 'largos', gap, (s) => {
      s.go('', '', 10); s.go('R', '', 1); s.go('', '', full ? 60 : 40);
      qcbA(s, b); after(s, 'moonUse', 'use', b === 'M' ? [0, 6, 20, 40] : [0, 3, 6, 10, 16]);
    });
  }
  scene('mk-sp-214-body', 'avner', 'largos', 420, (s) => { // the redrawn Waning, no Moon: entry, stab, recovery
    s.go('', '', 10); qcbA(s, 'H');
    for (let k = 2; k <= 44; k += 3) { s.go('', '', 3); s.shot(`f${String(k + 1).padStart(2, '0')}`); }
  });
  scene('mk-sp-236', 'avner', 'largos', 150, (s) => {
    s.go('', '', 10); qcfA(s, 'L');
    for (const t of [3, 9, 11, 15, 19, 24, 32, 44]) { s.go('', '', t - (s.t ?? 0)); s.t = t; s.shot(`f${String(t).padStart(2, '0')}`); }
  });
  for (const [b, waits] of [['L', [6, 10, 16, 24]], ['M', [6, 10, 16, 24]], ['R', [6, 12, 18]]]) scene(`mk-sp-stance-${b}`, 'avner', 'largos', 150, (s) => {
    s.go('', '', 10); qcfA(s, 'L'); s.until('', '', (g) => g.players[0].state === 'lunarStance', 80); s.go('', '', 3); s.shot('stance');
    s.go(b, '', 1); let t = 0; for (const w of waits) { s.go('', '', w - t); t = w; s.shot(`${b}-${w}`); }
  });
  scene('mk-sp-moonstep', 'avner', 'largos', 600, (s) => {
    s.go('', '', 10); s.go('FR', '', 1); s.go('', '', 40); qcfA(s, 'L'); s.until('', '', (g) => g.players[0].state === 'lunarStance', 80); s.go('H', '', 1);
    for (const t of [1, 3, 5, 7, 9, 11, 13, 17, 20]) { s.go('', '', t - (s.t ?? 0)); s.t = t; s.shot(`step-${String(t).padStart(2, '0')}`); }
  });
  scene('mk-sp-feint', 'avner', 'largos', 600, (s) => {
    s.go('', '', 10); qcfA(s, 'L'); s.until('', '', (g) => g.players[0].state === 'lunarFeint', 120);
    for (const t of [0, 3, 6, 9]) { s.go('', '', t - (s.t ?? 0)); s.t = t; s.shot(`feint-${t}`); }
  });
  for (const [b, moon] of [['L', 0], ['M', 0], ['H', 0], ['L', 1]]) scene(`mk-sp-j236${b}${moon ? '-moon' : ''}`, 'avner', 'largos', 420, (s) => {
    s.go('', '', 10); if (moon) { s.go('R', '', 1); s.go('', '', 40); }
    s.go('U', '', 1); s.go('', '', 6); qcfA(s, b);
    for (const t of [6, 9, 13, 16, 22, 30]) { s.go('', '', t - (s.t ?? 0)); s.t = t; s.shot(`t${String(t).padStart(2, '0')}`); }
  });
  // Jay's redrawn j.S (Dec 4): draw back, glint, the 40 degree dive and its trail, the landing. A still every 2 frames.
  for (const [name, gap] of [['dec4-jS', 260], ['dec4-jS-whiff', 560]]) scene(name, 'avner', 'largos', gap, (s) => {
    s.go('', '', 6); s.go('UF', '', 1); s.go('', '', 10); s.go('S', '', 1);
    for (let i = 0; i < 30; i++) { s.go('', '', 2); s.shot(`f${String(i * 2 + 2).padStart(2, '0')}`); }
  });
  scene('mk-5M', 'avner', 'largos', 120, (s) => {
    s.go('', '', 10); s.go('M', '', 1);
    for (let k = 1; k <= 48; k += 3) { s.go('', '', 3); s.shot(`f${String(k + 2).padStart(2, '0')}`); }
  });
  // ----- The universal hit effects (node scripts/shots.mjs <folder> fx-hits): each kind, 3 and 7 frames after it lands -----
  scene('fx-hits', 'avner', 'largos', 100, (s) => {
    const hit = (label, p1, p2 = '', wait = 0, gap = 100) => {
      s.go('', '', 50); s.game.players[1].x = s.game.players[0].x + gap * 100; for (const p of s.game.players) p.health = 99999;
      if (p2) s.go('', p2, 1);
      s.go('', '', wait); s.go(p1, '', 1);
      const ok = s.until('', '', (g) => g.cues.some((q) => q.type === 'hit' || q.type === 'counter' || q.type === 'witness'), 40);
      const kind = s.game.cues.find((q) => q.type === 'hit' || q.type === 'counter' || q.type === 'witness')?.type ?? 'none';
      s.go('', '', 2); s.shot(label + '-' + kind + '-a'); s.go('', '', 4); s.shot(label + '-' + kind + '-b');
      return ok;
    };
    hit('light', 'L'); hit('medium', 'M'); hit('heavy', 'H');
    hit('counter', 'DL', 'H', 2); // he is hit while his heavy is still winding up
    hit('witness', 'DFH', 'H', 6, 230); // his heavy misses from far; Lantern Drag reaches him while he recovers
  });
  // Damage-sized sparks (Largos's normals; Avner's use the slash): the test sparks while polish testSparks is on.
  scene('fx-sized', 'largos', 'avner', 100, (s) => {
    for (const [label, b] of [['light', 'L'], ['medium', 'M'], ['heavy', 'H']]) {
      s.go('', '', 50); s.game.players[1].x = s.game.players[0].x + 9000; for (const p of s.game.players) p.health = 99999;
      s.go(b, '', 1); s.until('', '', (g) => g.cues.some((q) => q.type === 'hit'), 40);
      for (const n of [1, 2, 3, 4]) { s.go('', '', 2); s.shot(label + '-' + n); }
    }
  });
  scene('fx-hits-projectile', 'avner', 'largos', 200, (s) => { qcf(s, 'M'); s.until('', '', s.cue('hit'), 60); s.go('', '', 2); s.shot('a'); s.go('', '', 4); s.shot('b'); });
  // ----- Air normals redrawn Nov 29 (node scripts/shots.mjs <folder> an): j.L, j.M, j.H from a jump, a still every 2 frames
  // (j.H pressed late in the jump: its head-height swing reaches a standing fighter only then) -----
  for (const [b, wait, n] of [['L', 9, 12], ['M', 9, 12], ['H', 24, 16]]) scene(`an-j${b}`, 'avner', 'largos', 80, (s) => {
    s.go('U', '', 1); s.go('', '', wait); s.shot('before');
    s.go(b, '', 1);
    for (let i = 0; i < n; i++) { s.go('', '', 2); s.shot(`f${String(i * 2 + 1).padStart(2, '0')}`); }
  });
  // 214 Waning, the no-look back-stab (Jay's final brief, Nov 29): L / M / H against Largos 140 px away, a still every 2 frames.
  // (wan-whiff: 214L out of reach: the pierce effect without its crescent and shards)
  for (const [b, gap, name] of [['L', 140, 'wan-L'], ['M', 140, 'wan-M'], ['H', 140, 'wan-H'], ['L', 320, 'wan-whiff']]) scene(name, 'avner', 'largos', gap, (s) => {
    s.go('D', '', 1); s.go('DK', '', 1); s.go('K' + b, '', 1);
    for (let i = 0; i < 18; i++) { s.go('', '', 2); s.shot(`f${String(i * 2 + 2).padStart(2, '0')}`); }
  });
  // Riteful Air Crescents (Jay's brief, Dec 12): Riteful j.236L from a jump, a still on every tick (the brief's checks:
  // ticks 4, 8, 11, 15, 18, 22); rwc-left faces left; rwc-hit has Largos close enough for the crescents to land.
  for (const [name, gap, left] of [['rwc-right', 600, false], ['rwc-left', 600, true], ['rwc-hit', 260, false]]) scene(name, 'avner', 'largos', gap, (s) => {
    if (left) { s.game.players[1].x = s.game.players[0].x - (s.game.players[1].x - s.game.players[0].x); }
    s.go('', '', 4);
    const fwd = left ? 'K' : 'F';
    s.go('U', '', 1); s.go('', '', 8); s.game.players[0].riteful = 180;
    s.go('D', '', 1); s.go('D' + fwd, '', 1); s.go(fwd + 'L', '', 1);
    for (let t = 1; t <= 36; t++) { s.shot('t' + String(t).padStart(2, '0')); s.go('', '', 1); }
  });
  // Riteful Waning (Jay's brief, Dec 12): Riteful 214L out of reach, a still on every tick (tick = state frame + 1; the
  // brief's checks: ticks 16, 19, 24, 30, 34), facing right; rw-left faces left (the opponent behind him); rw-hit lands it.
  for (const [name, gap, left] of [['rw-right', 420, false], ['rw-left', 420, true], ['rw-hit', 180, false]]) scene(name, 'avner', 'largos', gap, (s) => {
    if (left) { s.game.players[1].x = s.game.players[0].x - (s.game.players[1].x - s.game.players[0].x); }
    s.go('', '', 4); s.game.players[0].riteful = 180;
    const back = left ? 'F' : 'K', down = left ? 'DF' : 'DK';
    s.go('D', '', 1); s.go(down, '', 1); s.go(back + 'L', '', 1);
    for (let t = 1; t <= 36; t++) { s.shot('t' + String(t).padStart(2, '0')); s.go('', '', 1); }
  });
  // Jay's Nov 30 brief (node scripts/shots.mjs <folder> n30): 5L's stab, 5H's slash arc, the 2L kick, a still every 2
  // frames; crouching down and standing up (every frame). j.M / j.H: the an-jM / an-jH scenes above.
  for (const [name, input, gap] of [['n30-5L', 'L', 110], ['n30-5H', 'H', 150], ['n30-2L', 'DL', 100], ['n30-5M', 'M', 130], ['n30-5M-far', 'M', 420], ['dec1-2M', 'DM', 150], ['dec1-2H', 'DH', 120], ['dec3-5S', 'S', 110], ['dec3-5S-far', 'S', 200]]) scene(name, 'avner', 'largos', gap, (s) => {
    s.go('', '', 4); s.go(input, '', 1);
    for (let i = 0; i < 14; i++) { s.go(input.startsWith('D') ? 'D' : '', '', 2); s.shot(`f${String(i * 2 + 2).padStart(2, '0')}`); }
  });
  // The three-layer slash hit (Jay's brief, Dec 7): Avner's 5S / 5H / 5L on Largos, a still every 2 frames past the hit-stop.
  for (const [name, input, gap] of [['slash-5S', 'S', 110], ['slash-5H', 'H', 150], ['slash-5L', 'L', 110]]) scene(name, 'avner', 'largos', gap, (s) => {
    s.go('', '', 4); s.go(input, '', 1);
    for (let i = 0; i < 30; i++) { s.go('', '', 2); s.shot(`f${String(i * 2 + 2).padStart(2, '0')}`); }
  });
  // Specials feel pass (Nov 30): 236L on hit, a still every 2 frames through both hits, the freezes and the stance.
  scene('feel-236', 'avner', 'largos', 150, (s) => {
    s.go('', '', 10); qcfA(s, 'L');
    for (let i = 0; i < 30; i++) { s.go('', '', 2); s.shot(`f${String(i * 2 + 2).padStart(2, '0')}`); }
  });
  // Jay's Dec 1 brief: the three Rites (tapped, then held = charged, with the Moon at that Rite's stage), the Crescent
  // Throw (236 L / H) and 22R into Lunar Stance. A still every 2 frames.
  for (const [name, stage, hold] of [['dec1-rite1', 0, 0], ['dec1-rite1C', 0, 20], ['dec1-rite2', 1, 0], ['dec1-rite2C', 1, 20], ['dec1-rite3', 2, 0], ['dec1-rite3C', 2, 22]]) scene(name, 'avner', 'largos', 90, (s) => {
    s.go('', '', 4); s.game.players[0].vars.moonStage = stage; s.go('R', '', 1);
    for (let i = 0; i < 36; i++) { s.go(i * 2 < hold ? 'R' : '', '', 2); s.shot(`f${String(i * 2 + 2).padStart(2, '0')}`); }
  });
  for (const [name, b] of [['dec1-throw-L', 'L'], ['dec1-throw-H', 'H']]) scene(name, 'avner', 'largos', 320, (s) => {
    s.go('', '', 4); qcfA(s, b);
    for (let i = 0; i < 34; i++) { s.go('', '', 2); s.shot(`f${String(i * 2 + 2).padStart(2, '0')}`); }
  });
  // 22R Moonrise (Jay's Dec 1 brief; replaces the Lunar Stance's dec1-stance): mr-1 / mr-2 / mr-3 spent from Crescent /
  // Half / Full (M, 18 frames of warning) on Largos 300 px away, a still every 3 frames; mr-2-L / mr-2-H the other
  // warnings; mr-0 the fizzle at Dark Moon.
  for (const [name, stage, btn, n] of [['mr-1', 1, 'R', 30], ['mr-2', 2, 'R', 30], ['mr-3', 3, 'R', 30], ['mr-2-L', 2, 'LR', 26], ['mr-2-H', 2, 'HR', 34], ['mr-0', 0, 'R', 14]]) scene(name, 'avner', 'largos', 300, (s) => {
    s.go('', '', 4); s.game.players[0].vars.moonStage = stage; s.go('D', '', 1); s.go('', '', 1); s.go(`D${btn}`, '', 1);
    for (let i = 0; i < n; i++) { s.go('', '', 3); s.shot(`f${String(i * 3 + 3).padStart(3, '0')}`); }
  });
  // Lunar's Advent (236236S, Jay Dec 7; it replaced Halved Moon): la-0 … la-3 = with that much Moonrite, Largos 149 px
  // away (the brief's 550 canvas px); a still every 3 frames, labelled by the super's own frame (frame 0 = its first),
  // so they compare with the brief's previews frame for frame. la-whiff = from 500 px away.
  for (const name of ['la-0', 'la-1', 'la-2', 'la-3', 'la-whiff']) scene(name, 'avner', 'largos', name === 'la-whiff' ? 500 : 149, (s) => {
    const n = name === 'la-whiff' ? 3 : +name.slice(3);
    s.go('', '', 4); s.game.players[0].vars.moonStage = n; s.game.players[0].meter = 40000;
    s.go('', '', 4); s.shot('before');
    qcf(s, ''); qcf(s, 'S');
    let f = 0;
    while (!s.game.players[0].state.startsWith('lunarAdvent') && f++ < 6) s.go('', '', 1);
    for (f = 0; f < 165; f++) { if (f % 3 === 0) s.shot(`f${String(f).padStart(3, '0')}`); s.go('', '', 1); }
  });
  // Moon Cycle, Avner's Rite Cashout (R+H, Jay Dec 11): mc = the dummy 150 px away; mc-whiff = from 500 px. A still on
  // every brief tick (t01 = the move's first frame, after the freeze), to lay beside the brief's slow preview.
  for (const name of ['mc', 'mc-whiff']) scene(name, 'avner', 'largos', name === 'mc' ? 150 : 500, (s) => {
    s.go('', '', 4); s.game.players[0].rite = s.game.players[0].riteMax; s.shot('before');
    s.go('HR', '', 1);
    for (let f = 0; f < 140 && !(s.game.players[0].state === 'moonCycle' && !s.game.flash); f++) s.go('', '', 1);
    for (let t = 1; t <= 50; t++) { s.shot('t' + String(t).padStart(2, '0')); s.go('', '', 1); }
  });
  // The Rite meter (Jay, Dec 4): rite-cancel = 5M hits Largos, R+S Rite Cancels it: a still on each of the Rite Cancel
  // effect's 27 frames (f01 = the cancel; Jay's brief, the RITECANCEL block); rite-cancel-p2 = the same by Largos on
  // the right, facing left (the word must not read backwards); rite-236 = then 236 M in the Riteful state, the
  // Riteful Crescent Throw (every 2).
  for (const name of ['rite-cancel', 'rite-cancel-p2', 'rite-236']) scene(name, 'avner', 'largos', name === 'rite-cancel-p2' ? 90 : 110, (s) => {
    const p2 = name === 'rite-cancel-p2';
    const by = (b) => (p2 ? ['', b] : [b, '']);
    s.go('', '', 4); s.go(...by('M'), 1);
    s.until('', '', s.cue('hit'), 20); s.shot('hit');
    s.go(...by('RS'), 1);
    if (!s.until('', '', s.cue('ritecancel'), 14)) throw new Error('no Rite Cancel');
    if (name !== 'rite-236') { for (let f = 1; f <= 27; f++) { s.shot(`f${String(f).padStart(2, '0')}`); s.go('', '', 1); } return; }
    s.go('', '', 8); qcfA(s, 'M');
    for (let i = 0; i < 24; i++) { s.go('', '', 2); s.shot(`f${String(i * 2 + 2).padStart(2, '0')}`); }
  });
  // Whiff Rite Cancel (Jay, Dec 5): 5H whiffs from far away, R+S cancels it for 2 bars: the green set, every 3 frames.
  scene('rite-whiff', 'avner', 'largos', 500, (s) => {
    s.go('', '', 4); s.go('H', '', 1); s.go('', '', 4);
    s.go('RS', '', 1);
    if (!s.cue('ritecancel')(s.game) && !s.until('', '', s.cue('ritecancel'), 14)) throw new Error('no whiff Rite Cancel');
    for (let f = 1; f <= 27; f++) { if (f % 3 === 1) s.shot(`f${String(f).padStart(2, '0')}`); s.go('', '', 1); }
  });
  // Big moments (Jay, Dec 2): the camera push-in and slow motion, fight camera on, drawn every frame, a still every 2
  // (km-ko: the round-ending 5H on Largos; km-super: Halved Moon's flash; km-witness: a Witness counter 5H). The label
  // carries the screen speed (x1 / x0.35 ...), which stills cannot show.
  const filmEvery = (s, frames, input = '') => { for (let i = 1; i <= frames; i++) { s.go(input, '', 1); s.shot(`f${String(i).padStart(3, '0')}-x${s.speed()}`, i % 2 === 0); } };
  scene('km-ko', 'avner', 'largos', 150, (s) => { s.opts = { zoom: true }; s.game.players[1].health = 1; s.go('', '', 4); s.go('H', '', 1); filmEvery(s, 110); }, boot.MATCH);
  scene('km-super', 'avner', 'largos', 160, (s) => { s.opts = { zoom: true }; s.go('', '', 4); qcf(s, ''); qcf(s, 'S'); filmEvery(s, 80); });
  scene('km-witness', 'avner', 'largos', 150, (s) => { s.opts = { zoom: true }; s.game.players[1].forceCounter = 2; s.go('', '', 4); s.go('H', '', 1); filmEvery(s, 50); });
  // Two-hit crescents (Jay, Dec 1): 2M / 5M / j.H whiffing, boxes drawn, every frame from the first hit through the
  // crescent's (hit2-*); and on Largos 120 px away (hit2on-*), a still every 2 frames.
  for (const [name, input] of [['2M', 'DM'], ['5M', 'M'], ['jH', 'H']]) {
    for (const on of [false, true]) scene(`hit2${on ? 'on' : ''}-${name}`, 'avner', 'largos', on ? 120 : 500, (s) => {
      s.opts = { boxes: true }; s.go('', '', 4);
      if (name === 'jH') { s.go('U', '', 1); s.go('', '', 8); }
      s.go(input, '', 1);
      const hold = input.startsWith('D') ? 'D' : '';
      if (!on) { s.go(hold, '', 6); for (let i = 7; i <= 24; i++) { s.go(hold, '', 1); s.shot(`f${String(i).padStart(2, '0')}`); } }
      else for (let i = 0; i < 20; i++) { s.go(hold, '', 2); s.shot(`f${String(i * 2 + 2).padStart(2, '0')}`); }
    });
  }
  // Charged 5H (Jay, Dec 1): H held through the raised pose (the glint on the blade tip), the slash, the ground bounce.
  scene('dec1-5HC', 'avner', 'largos', 120, (s) => {
    s.go('', '', 4); s.go('H', '', 1);
    for (let i = 0; i < 40; i++) { s.go(i < 12 ? 'H' : '', '', 2); s.shot(`f${String(i * 2 + 2).padStart(2, '0')}`); }
  });
  // Jay's route (Dec 1), the timing pinned in tests/avner-normals.test.js; a still every 4 frames.
  scene('dec1-route', 'avner', 'largos', 100, (s) => {
    let n = 0;
    const DIR = { 5: '', 6: 'F', 2: 'D', 3: 'DF', 4: 'K', 8: 'U', 9: 'UF' };
    for (const tok of '5+L 5*8 5+M 5*34 5+H*30 5*8 5+R*40 5*30 5+M 5*28 6 5 6 5*3 5+M 5*6 5+S 5*66 2 3 6+MS 5*42 5+M 5*40'.split(' ')) {
      const [body, times = '1'] = tok.split('*'), [d, b = ''] = body.split('+');
      for (let i = 0; i < +times; i++) { s.go(DIR[d] + b, '', 1); if (++n % 4 === 0) s.shot(`f${String(n).padStart(3, '0')}`); }
    }
  });
  // The super jump echo (Jay, Dec 1; effects.json superJumpEcho): super jump, j.M near the top, land; every 3 frames.
  scene('sj-echo', 'avner', 'largos', 500, (s) => {
    s.go('', '', 10); s.go('D', '', 2); s.go('UF', '', 1);
    for (let n = 1; n <= 66; n++) { s.go(n === 20 ? 'M' : n < 4 ? 'UF' : '', '', 1); if (n % 3 === 0) s.shot(`f${String(n).padStart(2, '0')}`); }
  });
  scene('n30-crouch', 'avner', 'largos', 300, (s) => {
    s.go('', '', 4);
    for (let i = 0; i < 16; i++) { s.go('D', '', 1); s.shot(`down${String(i + 1).padStart(2, '0')}`); }
    s.go('D', '', 20);
    for (let i = 0; i < 8; i++) { s.go('', '', 1); s.shot(`up${String(i + 1).padStart(2, '0')}`); }
  });
  // Air momentum (Jay's brief, Nov 29): both jump, j.L > j.M > j.H air-to-air, a still every 4 frames to the landing.
  scene('an-string', 'avner', 'largos', 80, (s) => {
    s.go('U', 'U', 1); s.go('', '', 4); s.go('L', '', 1); s.go('', '', 7); s.go('M', '', 1); s.go('', '', 12); s.go('H', '', 1);
    for (let i = 0; i < 14; i++) { s.go('', '', 4); s.shot(`f${String(i * 4 + 4).padStart(2, '0')}`); }
  });
  // ----- Moon Trace + Waxing (Jay, Nov 29; node scripts/shots.mjs <folder> mt): 5H's trace, then jabs waxing it -----
  scene('mt-trace', 'avner', 'largos', 120, (s) => {
    s.go('H', '', 1);
    s.until('', '', s.cue('moonTrace'), 80); s.shot('trace-start');
    for (const t of [4, 4, 4]) { s.go('', '', t); s.shot('trace'); }
    s.until('', '', s.cue('moonSpawn'), 20); s.shot('moon-appears');
  });
  scene('mt-wax', 'avner', 'largos', 100, (s) => {
    s.go('', '', 10); s.go('R', '', 1);
    s.until('', '', s.cue('moonSpawn'), 40); s.go('', '', 18);
    s.game.players[0].moon.wax = 2; // two wax already: the next jab turns it Half
    s.go('L', '', 1);
    s.until('', '', s.cue('moonWax'), 30);
    for (const t of [0, 2, 2, 2, 2, 2]) { s.go('', '', t); s.shot('pulse'); }
    s.go('', '', 10); s.shot('half');
    s.game.players[1].x += 30000; s.go('', '', 1); s.shot('half-clear'); // Largos moved off it, to see the Moon
  });
  // ----- Avner's specials with their effects (owner, Nov 25): node scripts/shots.mjs <folder> lamp-sp -----
  // A still every 2 game frames, so the stills played at 30 a second are the move at game speed.
  const film = (s, frames, label) => { for (let k = 0; k < frames; k += 2) { s.shot(label); s.go('', '', 2); } };
  for (const [b, gap] of [['L', 150], ['M', 300], ['H', 500]]) scene('lamp-sp-moon-' + b, 'avner', 'largos', gap, (s) => { qcf(s, b); film(s, 76, 'f'); });
  scene('lamp-sp-moon-ex', 'avner', 'largos', 250, (s) => { qcf(s, 'MS'); film(s, 90, 'f'); });
  for (const b of ['L', 'H']) scene('lamp-sp-halo-' + b, 'avner', 'largos', 70, (s) => { dp(s, b); film(s, 56, 'f'); });
  scene('lamp-sp-tide-M', 'avner', 'largos', 250, (s) => { qcb(s, 'M'); film(s, 70, 'f'); });
  scene('lamp-sp-tide-ex', 'avner', 'largos', 250, (s) => { qcb(s, 'MS'); film(s, 90, 'f'); });
  scene('lamp-sp-moonlit-5', 'avner', 'largos', 300, (s) => { s.go('R', '', 1); film(s, 50, 'f'); });
  scene('lamp-sp-moonlit-2', 'avner', 'largos', 300, (s) => { s.go('DR', '', 1); film(s, 50, 'f'); });
  scene('lamp-sp-moonlit-j', 'avner', 'largos', 300, (s) => { s.go('U', '', 1); s.go('', '', 12); s.go('R', '', 1); film(s, 50, 'f'); });
  scene('lamp-sp-snap', 'avner', 'largos', 110, (s) => { s.go('R', '', 1); s.go('', '', 40); s.go('H', '', 1); s.go('', '', 13); s.go('R', '', 1); s.go('', '', 16); film(s, 60, 'f'); });
  // Everything at once, for the frame-time measure: two moons (EX), a Moonlit zone, then a Tide.
  scene('lamp-sp-busy', 'avner', 'largos', 420, (s) => { s.go('R', '', 1); s.go('', '', 34); qcf(s, 'MS'); s.go('', '', 24); s.shot('two-moons-and-zone'); s.go('', '', 40); qcb(s, 'H'); s.go('', '', 19); s.shot('zone-and-tide'); });
  scene('lamp-supers', 'avner', 'largos', 240, (s) => {
    qcf(s, ''); qcf(s, 'S'); s.go('', '', 3); s.shot('new-moon-flash'); s.until('', '', s.cue('hit'), 60); s.shot('new-moon-hit'); s.go('', '', 12); s.shot('new-moon-after'); s.go('', '', 90);
    s.game.players[0].meter = 40000; qcb(s, ''); qcb(s, 'S'); s.go('', '', 6); s.shot('full-moon-flash'); s.until('', '', s.cue('hit'), 90); s.go('', '', 3); s.shot('full-moon-column');
  });

  // ----- Vow: guard, an absorbed hit, the three strikes, the crumple -----
  for (const [name, dir] of [['athrow-f', 'F'], ['athrow-b', 'K']]) scene(name, 'avner', 'largos', 60, (s) => {
    s.go('', '', 10); s.go(dir + 'H', '', 1); s.go('', '', 4); s.shot('grab'); s.go('', '', 9); s.shot('hold'); s.go('', '', 6); s.shot('finish-1'); s.go('', '', 8); s.shot('finish-2'); s.go('', '', 8); s.shot('finish-3'); s.go('', '', 12); s.shot('after');
  });
  scene('tech', 'avner', 'largos', 60, (s) => {
    s.go('', '', 10); s.go('FH', '', 1); s.go('', '', 3); s.go('', 'H', 1); s.go('', '', 4); s.shot('guard'); s.go('', '', 5); s.shot('push'); s.go('', '', 6); s.shot('recoil');
  });
  // ----- Avner's blocks, hit reactions, throws and system poses (node scripts/shots.mjs <folder> lamp-sys) -----
  const P0 = (st) => (g) => g.players[0].state === st;
  for (const [label, hold, hit] of [['stand', 'K', 'M'], ['crouch', 'DK', 'DM']]) scene('lamp-sys-block-' + label, 'avner', 'largos', 90, (s) => {
    if (!s.until(hold, hit, s.cue('block'), 40)) return console.log(label + ': no block');
    s.shot('impact'); s.until(hold, '', (g) => !g.players[0].hitstop, 30); s.go(hold, '', 6); s.shot('guard');
    s.until('', '', (g) => !/^block/.test(g.players[0].state), 40); s.go('', '', 1); s.shot('out');
  });
  for (const [label, hold, hit] of [['stand', '', 'M'], ['crouch', 'D', 'DM']]) scene('lamp-sys-hit-' + label, 'avner', 'largos', 90, (s) => {
    if (!s.until(hold, hit, s.cue('hit'), 40)) return console.log(label + ': no hit');
    s.shot('hit'); s.until(hold, '', (g) => !g.players[0].hitstop, 30); s.go(hold, '', 8); s.shot('reel');
  });
  scene('lamp-sys-down', 'avner', 'largos', 90, (s) => {
    if (!s.until('', 'DH', P0('knockdown'), 80)) return console.log('down: no knockdown, in ' + s.game.players[0].state);
    s.go('', '', 2); s.shot('landing'); s.go('', '', 12); s.shot('lying');
    if (!s.until('', '', P0('wakeup'), 80)) return console.log('down: no wakeup');
    s.go('', '', 1); s.shot('up-1'); s.go('', '', 3); s.shot('up-2'); s.go('', '', 3); s.shot('up-3'); s.go('', '', 3); s.shot('up-4');
  });
  // Dec 7 (Jay's redrawn air hit and knockdown): Largos moved out of the way once Avner is hit, so the drawings show clear.
  scene('dec7-air', 'avner', 'largos', 120, (s) => {
    s.go('', '', 10); s.go('U', '', 1);
    for (let i = 0; i < 40 && s.game.players[0].state !== 'hitAir'; i++) s.go('', i % 2 ? 'M' : '', 1);
    if (s.game.players[0].state !== 'hitAir') return console.log('dec7-air: not hit in the air, in ' + s.game.players[0].state);
    s.shot('hit'); s.go('', '', 1); s.game.players[1].x = s.game.players[0].x + 30000;
    for (let n = 1; n <= 5; n++) { s.go('', '', 4); s.shot('fall-' + n); }
  });
  // Largos's 5S launches him (hitLaunch); fall: a ground bounce armed by hand (hitBounce), then a slide armed by hand.
  for (const [label, arm] of [['launch', null], ['bounce', 'gb'], ['slide', 'slide']]) scene('dec7-' + label, 'largos', 'avner', 80, (s) => {
    s.go('', '', 10); s.go('S', '', 1);
    if (!s.until('', '', (g) => g.players[1].state === 'hitLaunch', 20)) return console.log('dec7-' + label + ': not launched, in ' + s.game.players[1].state);
    const d = s.game.players[1];
    if (arm === 'gb') d.gbY = 1000;
    if (arm === 'slide') { d.slideV = -1000; d.slideT = 30; }
    s.go('', '', 1); s.game.players[0].x = d.x + 30000;
    for (let n = 1; n <= 30; n++) { s.go('', '', 4); s.shot(d.state + '-' + n); }
  });
  // Riteful (set by hand): the aura loops behind him (the purple glow needs a real canvas: not in these pictures).
  // Parry (Jay, Dec 7): Avner parries Largos's 5L (M+H as it comes out), then a missed parry.
  scene('dec7-parry', 'avner', 'largos', 130, (s) => {
    s.go('', 'L', 1); s.go('MH', '', 1);
    for (let n = 1; n <= 10; n++) { s.shot(s.game.players[0].state + '-' + n); s.go('', '', 2); }
    s.go('', '', 40); s.go('MH', '', 1);
    for (let n = 1; n <= 8; n++) { s.shot('miss-' + n); s.go('', '', 4); }
  });
  scene('dec7-riteful', 'avner', 'largos', 300, (s) => {
    s.go('', '', 10); s.game.players[0].riteful = 60;
    for (let n = 1; n <= 4; n++) { s.go('', '', 6); s.shot('aura-' + n); }
  });
  scene('dec7-down', 'avner', 'largos', 90, (s) => {
    if (!s.until('', 'DH', P0('knockdown'), 80)) return console.log('dec7-down: no knockdown, in ' + s.game.players[0].state);
    s.game.players[1].x = s.game.players[0].x + 30000;
    s.go('', '', 4); s.shot('landing'); s.go('', '', 14); s.shot('lying'); s.go('', '', 14); s.shot('lying-2');
    s.until('', '', P0('wakeup'), 60); for (let n = 1; n <= 7; n++) { s.shot('getup-' + n); s.go('', '', 2); }
  });
  scene('lamp-sys-air', 'avner', 'largos', 90, (s) => {
    if (!s.until('', 'S', (g) => /^hit(Air|Tumble)$/.test(g.players[0].state), 60)) return console.log('air: not launched, in ' + s.game.players[0].state);
    for (let n = 1; n <= 8; n++) { s.until('', '', (g) => !g.players[0].hitstop, 30); s.go('', '', 5); s.shot('fall-' + n); }
  });
  for (const [label, dir, wait] of [['f', 'F', 12], ['b', 'K', 8]]) scene('lamp-sys-throw-' + label, 'avner', 'largos', 60, (s) => {
    s.go('', '', 10); s.go(dir + 'H', '', 1); s.go('', '', 3); s.shot('grab'); s.go('', '', 6); s.shot('hold-2'); s.go('', '', 5); s.shot('hold-3');
    s.go('', '', 3); s.shot('finish-1'); s.go('', '', 7); s.shot('finish-2'); s.go('', '', wait - 6); s.shot('finish-3'); s.go('', '', 12); s.shot('finish-4');
  });
  scene('lamp-sys-vow', 'avner', 'largos', 90, (s) => {
    s.go('MH', '', 3); s.shot('start'); s.go('MH', '', 12); s.shot('hold');
    if (s.until('MH', 'M', s.cue('absorb'), 40)) { s.go('MH', '', 2); s.shot('absorb-1'); s.go('MH', '', 9); s.shot('absorb-2'); } else console.log('vow: no absorb');
  });
  scene('lamp-sys-vowstrike', 'avner', 'largos', 110, (s) => {
    s.go('MH', '', 50); s.go('', '', 4); s.shot('1'); s.go('', '', 8); s.shot('2'); s.go('', '', 5); s.shot('3-hit'); s.go('', '', 8); s.shot('4'); s.go('', '', 8); s.shot('5'); s.go('', '', 8); s.shot('6');
  });
  for (const [label, dir] of [['repel', 'K'], ['draw', 'F']]) scene('lamp-sys-' + label, 'avner', 'largos', 100, (s) => {
    if (!s.until('K', 'H', s.cue('block'), 40)) return console.log(label + ': no block');
    s.until('K', '', (g) => !g.players[0].hitstop, 30);
    s.go(dir + 'LM', '', 1); s.go(dir, '', 1); s.shot('1'); s.go(dir, '', 3); s.shot('2'); s.go(dir, '', 4); s.shot('3'); s.go(dir, '', 5); s.shot('4');
  });
  // Each throw just before, on and after its hit drawing (node scripts/shots.mjs <folder> thit)
  for (const [name, who, other, dir, wait] of [['thit-avner-f', 'avner', 'largos', 'F', 12], ['thit-avner-b', 'avner', 'largos', 'K', 8]]) scene(name, who, other, 60, (s) => {
    s.go('', '', 10); s.go(dir + 'H', '', 1); s.go('', '', 14 + wait); s.shot('before'); s.go('', '', 3); s.shot('hit'); s.go('', '', 5); s.shot('after');
  });
  // Dust under moves that run or slide (node scripts/shots.mjs <folder> dust)
  scene('dust-slide', 'avner', 'largos', 300, (s) => { s.go('', '', 10); s.go('DH', '', 1); s.go('', '', 7); s.shot('a'); s.go('', '', 5); s.shot('b'); });
  // ----- Absolve: the burst, and the baited recovery -----
  const inState = (i, name) => (g) => g.players[i].state === name;
  scene('absolve', 'avner', 'largos', 90, (s) => {
    if (!s.until('M', '', s.cue('hit'), 40)) return console.log('absolve: no hit');
    if (!s.until('', 'RS', inState(1, 'absolve'), 30)) return console.log('absolve: did not come out');
    s.go('', '', 2); s.shot('curl'); s.go('', '', 4); s.shot('burst'); s.go('', '', 3); s.shot('burst-2'); s.go('', '', 8); s.shot('landing');
  });
  // The baited recovery, put there directly (this is a look at the drawing, not a test of the rule).
  scene('absolve-bait', 'avner', 'largos', 140, (s) => {
    s.go('', '', 2);
    enterState(s.game.players[1], s.world.chars[1], 'absolve_recovery');
    s.go('', '', 3); s.shot('shroud-1'); s.go('', '', 12); s.shot('shroud-2'); s.go('', '', 16); s.shot('shroud-3');
  });
  // ----- Largos crumpling (hit by a Vow strike) -----
  scene('crumple', 'avner', 'largos', 110, (s) => {
    s.go('MH', '', 26);
    if (!s.until('', '', inState(1, 'crumple'), 40)) return console.log('crumple: did not happen');
    s.go('', '', 3); s.shot('1'); s.go('', '', 6); s.shot('2'); s.go('', '', 8); s.shot('3'); s.go('', '', 12); s.shot('4'); s.go('', '', 12); s.shot('5');
  });
  // ----- Repel and Draw -----
  for (const [label, dir] of [['repel', 'F'], ['draw', 'K']]) {
    scene(label, 'avner', 'largos', 100, (s) => {
      if (!s.until('H', 'F', s.cue('block'), 40)) return console.log(label + ': no block');
      s.until('', 'F', (g) => !g.players[1].hitstop, 30);
      s.go('', dir + 'LM', 1); s.go('', dir, 1); s.shot('1'); s.go('', dir, 3); s.shot('2'); s.go('', dir, 4); s.shot('3'); s.go('', dir, 5); s.shot('4');
    });
  }
  // ----- War'Teun (node scripts/shots.mjs <folder> wt): each special filmed (a still every 2 or 3 frames) -----
  const wtFilm = (s, frames, every = 2, p2 = '') => { every = Number(process.env.WT_EVERY) || every; for (let i = 0; i < frames; i += every) { s.shot('f' + String(i + 1).padStart(2, '0')); s.go('', p2, every); } };
  // Khai'ro: only his idle so far.
  // Toyle (Nov 26): only his idle and walk are drawn.
  scene('ty-idle', 'toyle', 'avner', 260, (s) => { s.go('', '', 4); for (let k = 0; k < 10; k++) { s.shot('f' + String(k + 1).padStart(2, '0')); s.go('', '', 6); } });
  // Toyle's heavies (Nov 27): 5H and 6H on a standing Avner, a still every 3 frames, boxes on.
  for (const [n, input, gap] of [['5H', 'H', 150], ['6H', 'FH', 110]]) scene('ty-' + n, 'toyle', 'avner', gap, (s) => {
    s.opts = { boxes: true };
    s.go('', '', 4); s.go(input, '', 1);
    for (let k = 0; k < 16; k++) { s.shot('f' + String(k * 3 + 1).padStart(2, '0')); s.go('', '', 3); }
  });
  scene('ty-walk', 'toyle', 'avner', 700, (s) => { s.go('', '', 4); for (let k = 0; k < 10; k++) { s.go('F', '', 5); s.shot('f' + String(k + 1).padStart(2, '0')); } for (let k = 10; k < 20; k++) { s.go('K', '', 5); s.shot('f' + String(k + 1).padStart(2, '0')); } });
  // Toyle's dashes (Dec 10): every frame of the forward dash (with its afterimages), then the back hop.
  scene('ty-dash', 'toyle', 'avner', 700, (s) => { s.go('', '', 4); s.go('F', '', 1); s.go('', '', 1); s.go('F', '', 1); for (let k = 0; k < 22; k++) { s.shot('f' + String(k + 1).padStart(2, '0')); s.go('', '', 1); } s.go('', '', 10); s.go('K', '', 1); s.go('', '', 1); s.go('K', '', 1); for (let k = 22; k < 39; k++) { s.shot('f' + String(k + 1).padStart(2, '0')); s.go('', '', 1); } });
  // Toyle's crouch and jump (Dec 10): going down, the loop, standing up; then a jump every 4 frames.
  scene('ty-cj', 'toyle', 'avner', 300, (s) => { s.go('', '', 4); s.go('D', '', 1); s.shot('down'); s.go('D', '', 20); s.shot('crouch'); s.go('', '', 1); s.shot('stand-up'); s.go('', '', 10); s.go('U', '', 1); for (let k = 0; k < 13; k++) { s.go('', '', 4); s.shot('jump' + String(k + 1).padStart(2, '0')); } });
  // Toyle's air dashes (Dec 10): forward, a still every 3 frames, then back.
  // Toyle's standing normals (Dec 10): a still every 3 frames (5L mashed once).
  for (const [b, gap, n, mash] of [['L', 100, 14, true], ['M', 250, 16]]) scene(`ty-5${b}`, 'toyle', 'avner', gap, (s) => { s.go('', '', 10); s.go(b, '', 1); for (let k = 0; k < n; k++) { if (mash && k === 6) s.go(b, '', 1); s.shot(String(k + 1).padStart(2, '0')); s.go('', '', 3); } });
  scene('ty-air', 'toyle', 'avner', 500, (s) => { for (const [d, n] of [['F', 0], ['K', 1]]) { s.go('', '', 30); s.go('U', '', 1); s.go('', '', 9); s.go(d, '', 1); s.go('', '', 1); s.go(d, '', 1); for (let k = 0; k < 8; k++) { s.shot(`${n ? 'back' : 'fwd'}${String(k + 1).padStart(2, '0')}`); s.go('', '', 3); } } });
  // Neta (Dec 24): each normal on a standing Avner with boxes, a still every 3 frames; then the stance, in and out.
  for (const [n, keys, gap, len] of [['5L', 'L', 110, 9], ['5M', 'M', 140, 16], ['5H', 'H', 100, 16], ['4H', 'KH', 80, 16]]) scene('ne-' + n, 'neta', 'avner', gap, (s) => { s.opts = { boxes: true }; s.go('', '', 4); s.go(keys, '', 1); for (let k = 0; k < len; k++) { s.shot(String(k + 1).padStart(2, '0')); s.go('', '', 3); } });
  // Neta's Daiga: a miss with boxes, then a hit without, every 2nd frame from just before it appears.
  for (const [n, keys, gap, wait] of [['5L', 'L', 190, 1], ['5M', 'M', 230, 5], ['5H', 'H', 180, 13], ['4H', 'KH', 170, 8]]) for (const hit of [0, 1]) scene(`nefx-${n}-${hit ? 'hit' : 'miss'}`, 'neta', 'avner', hit ? gap : 500, (s) => { s.opts = { boxes: !hit }; s.go('', '', 4); s.go(keys, '', 1); s.go('', '', wait); for (let k = 0; k < 10; k++) { s.shot(String(k + 1).padStart(2, '0')); s.go('', '', 2); } });
  // The stance's attacks, with boxes, every 4th frame; 214 with each button (ne-214L / M / H), boxes, every 4th frame.
  for (const n of ['L', 'M', 'H', '214L', '214M', '214H']) scene('ne-' + (n.length > 1 ? n : 'st' + n), 'neta', 'avner', { '214L': 130, '214H': 300 }[n] ?? 230, (s) => {
    s.opts = { boxes: true }; s.go('', '', 4);
    if (n.length > 1) for (const k of ['D', 'DK', 'K' + n[3]]) s.go(k, '', 1); else { s.go('R', '', 1); s.go('', '', 34); s.go(n, '', 1); }
    for (let k = 0; k < 16; k++) { s.shot(String(k + 1).padStart(2, '0')); s.go('', '', 4); }
  });
  // 236: the pool laid at medium range, then Avner walks into it (boxes, every 4th frame).
  scene('ne-236', 'neta', 'avner', 260, (s) => { s.opts = { boxes: true }; s.go('', '', 4); for (const k of ['D', 'DF', 'FM']) s.go(k, '', 1); for (let k = 0; k < 11; k++) { s.shot('lay' + String(k + 1).padStart(2, '0')); s.go('', '', 4); } s.until('', 'K', (g) => g.projectiles[0]?.woke >= 0, 60); for (let k = 0; k < 14; k++) { s.shot('set' + String(k + 1).padStart(2, '0')); s.go('', '', 3); } });  // Riteful Catalyst and Riteful Gehenna, with boxes (ne-rf214, ne-rf236).
  scene('ne-rf214', 'neta', 'avner', 160, (s) => { s.opts = { boxes: true }; s.go('', '', 4); s.game.players[0].riteful = 180; for (const k of ['D', 'DK', 'KL']) s.go(k, '', 1); for (let k = 0; k < 24; k++) { s.shot(String(k * 3).padStart(2, '0')); s.go('', '', 3); } });
  scene('ne-rf236', 'neta', 'avner', 170, (s) => { s.opts = { boxes: true }; s.go('', '', 4); s.game.players[0].riteful = 180; for (const k of ['D', 'DF', 'FM']) s.go(k, '', 1); s.go('', '', 27); for (let k = 0; k < 30; k++) { s.shot(String(28 + k * 3)); s.go('', '', 3); } });

  // His walks; 2R (the ball rises, darts at a fighter behind and above, pops); stance M's shot and spike on an airborne Avner.
  scene('ne-walk', 'neta', 'avner', 500, (s) => { s.go('', '', 4); for (let k = 0; k < 6; k++) { s.go('F', '', 10); s.shot('fwd' + (k + 1)); } s.go('', '', 6); for (let k = 0; k < 6; k++) { s.go('K', '', 15); s.shot('back' + (k + 1)); } });
  scene('ne-2R', 'neta', 'avner', 300, (s) => { s.opts = { boxes: true }; s.go('', '', 4); s.go('DR', '', 1); s.go('', '', 27); for (let k = 0; k < 30; k++) { s.go('', '', 4); s.shot('f' + String(k + 1).padStart(2, '0')); } });
  // The Daiga Storm super, a still every 12 frames.
  scene('ne-super', 'neta', 'avner', 260, (s) => { s.game.players[0].meter = 20000; s.go('', '', 4); for (const k of ['D', 'DF', 'F', 'D', 'DF', 'F']) s.go(k, '', 2); s.go('FS', '', 1); s.go('', '', 32); for (let k = 0; k < 24; k++) { s.go('', '', 11); s.shot('f' + String(k + 1).padStart(2, '0')); } });
  // Stance M's burst cancelled into 214: the spike must not play. (ne-stMair is the same without the cancel.)
  scene('ne-stMcut', 'neta', 'avner', 130, (s) => { s.go('', '', 4); s.go('R', '', 1); s.go('', '', 34); s.go('M', '', 1); s.go('', '', 12); const o = s.game.players[1]; Object.assign(o, { state: 'jump', frame: 0, y: 16000, vy: 0 }); s.go('', '', 9); s.go('D', '', 2); s.go('DK', '', 2); s.go('K', '', 2); s.go('KL', '', 2); for (let k = 0; k < 14; k++) { s.go('', '', 3); s.shot('f' + String(k + 1).padStart(2, '0')); } });
  scene('ne-stMair', 'neta', 'avner', 130, (s) => { s.opts = { boxes: true }; s.go('', '', 4); s.go('R', '', 1); s.go('', '', 34); s.go('M', '', 1); s.go('', '', 12); const o = s.game.players[1]; Object.assign(o, { state: 'jump', frame: 0, y: 16000, vy: 0 }); for (let k = 0; k < 24; k++) { s.go('', '', 3); s.shot('f' + String(k + 1).padStart(2, '0')); } });
  // His crouch and crouching normals: down, up, then each one's hit frame and after (boxes).
  scene('ne-crouch', 'neta', 'avner', 110, (s) => {
    s.go('', '', 10); for (let k = 0; k < 4; k++) { s.go('D', '', 3); s.shot('down' + (k + 1)); }
    s.opts = { boxes: true };
    for (const [b, n] of [['L', 7], ['M', 14], ['H', 17]]) { s.game.players[1].x = s.game.players[0].x + 11000; s.go('D', '', 30); s.go('D' + b, '', 1); s.go('D', '', n - 4); s.shot(b + '-before'); s.go('D', '', 3); s.shot(b + '-hit'); s.go('D', '', 24); s.shot(b + '-after'); s.go('D', '', 130); }
    s.opts = {}; for (let k = 0; k < 4; k++) { s.go('', '', 3); s.shot('up' + (k + 1)); } });
  // Jump (forward) and both dashes, every 4th frame.
  scene('ne-move', 'neta', 'avner', 400, (s) => {
    const film = (n, name, k = 4) => { for (let i = 0; i < n; i++) { s.go('', '', k); s.shot(name + String(i + 1).padStart(2, '0')); } };
    s.go('', '', 4); s.go('F', '', 1); s.go('', '', 1); s.go('F', '', 1); film(8, 'dash');
    s.go('', '', 20); s.go('K', '', 1); s.go('', '', 1); s.go('K', '', 1); film(9, 'back');
    s.go('', '', 20); s.go('U', '', 1); film(13, 'jump'); });
  // Air normals, with boxes, every 3rd frame.
  for (const [b, gap, wait] of [['L', 110, 24], ['M', 80, 20], ['H', 130, 14]]) scene('ne-j' + b, 'neta', 'avner', gap, (s) => { s.opts = { boxes: true }; s.go('', '', 4); s.go('U', '', 1); s.go('', '', wait); s.go(b, '', 1); for (let k = 0; k < (b === 'H' ? 14 : 8); k++) { s.go('', '', 3); s.shot('f' + String(k + 1).padStart(2, '0')); } });
  // The throw: grab, lift with the Daiga wrap, blast, slam (every 3rd frame); ne-throw-miss = the grab alone.
  scene('ne-throw', 'neta', 'avner', 60, (s) => { s.go('', '', 4); s.go('FH', '', 1); for (let k = 0; k < 26; k++) { s.go('', '', 3); s.shot('f' + String(k + 1).padStart(2, '0')); } });
  scene('ne-throw-miss', 'neta', 'avner', 300, (s) => { s.go('', '', 4); s.go('FH', '', 1); for (let k = 0; k < 10; k++) { s.go('', '', 3); s.shot('f' + String(k + 1).padStart(2, '0')); } });
  // His blocks (Dec 26): guard going in, a blocked 5H (every 2nd frame through the brace and back to the loop), letting go; crouching the same.
  for (const [label, hold] of [['ne-block', 'K'], ['ne-block-crouch', 'DK']]) scene(label, 'neta', 'avner', 150, (s) => {
    s.go(hold, 'H', 1); for (let k = 0; k < 28; k++) { s.go(hold, '', 2); s.shot('b' + String(k + 1).padStart(2, '0')); }
    for (let k = 0; k < 6; k++) { s.go(hold.replace('K', ''), '', 2); s.shot('out' + (k + 1)); }
  });
  // Getting hit (Dec 26): Avner's 5L (high), 2M (low) on him standing, 5M on him crouching; every 2nd frame through the stun and the recovery.
  for (const [label, hold, hit] of [['ne-hit-high', '', 'L'], ['ne-hit-low', '', 'DM'], ['ne-hit-crouch', 'D', 'M']]) scene(label, 'neta', 'avner', 110, (s) => {
    s.go(hold, hit, 1); for (let k = 0; k < 34; k++) { s.go(hold, '', 2); s.shot('h' + String(k + 1).padStart(2, '0')); }
  });
  // Air dashes (Dec 26): jump, dash forward / back in the air, every 2nd frame through the dash and the brake.
  for (const [label, d] of [['ne-airdash', 'F'], ['ne-airdash-back', 'K']]) scene(label, 'neta', 'avner', 500, (s) => {
    s.go('U', '', 2); s.go('', '', 16); s.go(d, '', 1); s.go('', '', 1); s.go(d, '', 1);
    for (let k = 0; k < 16; k++) { s.shot('a' + String(k + 1).padStart(2, '0')); s.go('', '', 2); }
  });
  // Sonic rings (Dec 26): his 5L, 5M, 5H landing, a few frames after each hit.
  for (const b of ['L', 'M', 'H']) scene('ne-sonic-' + b, 'neta', 'avner', 110, (s) => { if (!s.until(b, '', s.cue('hit'), 40)) return console.log('no hit'); for (let k = 0; k < 7; k++) { s.shot('r' + k); s.go('', '', 2); } });
  // Launched, falling, knockdown, getting up (Dec 27): Avner's 5S on him, every 4th frame until he is standing.
  scene('ne-launched', 'neta', 'avner', 90, (s) => { s.go('', 'S', 1); for (let k = 0; k < 44; k++) { s.go('', '', 4); s.shot('k' + String(k + 1).padStart(2, '0')); } });
  // Parry (Dec 27): Neta parries Avner's 5L (the catch, every 2nd frame), then a missed parry (every 4th); ne-tech = a broken throw.
  // Jan 1: the parry shield and its burst (effects.json parryFx): Augustus catches Avner's 5L, then parries at nothing.
  scene('parry-fx', 'augustus', 'avner', 110, (s) => {
    s.go('', 'L', 1); s.go('MH', '', 1);
    for (let n = 1; n <= 12; n++) { s.shot(s.game.players[0].state + '-' + String(n).padStart(2, '0')); s.go('', '', 3); }
    s.go('', '', 50); s.go('MH', '', 1);
    for (let n = 1; n <= 8; n++) { s.shot('miss-' + n); s.go('', '', 3); }
  });
  scene('ne-parry', 'neta', 'avner', 110, (s) => {
    s.go('', 'L', 1); s.go('MH', '', 1);
    for (let n = 1; n <= 14; n++) { s.shot(s.game.players[0].state + '-' + n); s.go('', '', 2); }
    s.go('', '', 50); s.go('MH', '', 1);
    for (let n = 1; n <= 8; n++) { s.shot('miss-' + n); s.go('', '', 4); }
  });
  scene('ne-tech', 'neta', 'avner', 60, (s) => { s.go('', '', 4); s.go('FH', '', 1); s.go('', '', 8); s.go('', 'H', 1); for (let n = 1; n <= 9; n++) { s.shot(s.game.players[0].state + '-' + n); s.go('', '', 3); } });
  // Augustus's blocks, hit reactions, launch to get-up and parry (Dec 30), as Neta's scenes above but fewer pictures.
  for (const [label, hold] of [['aug8-block', 'K'], ['aug8-block-crouch', 'DK']]) scene(label, 'augustus', 'avner', 150, (s) => {
    s.go(hold, 'H', 1); for (let k = 0; k < 14; k++) { s.go(hold, '', 4); s.shot('b' + String(k + 1).padStart(2, '0')); }
  });
  for (const [label, hold, hit] of [['aug8-hit-high', '', 'L'], ['aug8-hit-low', '', 'DM'], ['aug8-hit-crouch', 'D', 'M']]) scene(label, 'augustus', 'avner', 110, (s) => {
    s.go(hold, hit, 1); for (let k = 0; k < 12; k++) { s.go(hold, '', 3); s.shot('h' + String(k + 1).padStart(2, '0')); }
  });
  scene('aug8-launched', 'augustus', 'avner', 90, (s) => { s.go('', 'S', 1); for (let k = 0; k < 30; k++) { s.go('', '', 6); s.shot('k' + String(k + 1).padStart(2, '0')); } });
  scene('aug8-parry', 'augustus', 'avner', 110, (s) => {
    s.go('', 'L', 1); s.go('MH', '', 1);
    for (let n = 1; n <= 8; n++) { s.shot(s.game.players[0].state + '-' + n); s.go('', '', 2); }
    s.go('', '', 50); s.go('MH', '', 1);
    for (let n = 1; n <= 7; n++) { s.shot('miss-' + n); s.go('', '', 4); }
  });
  // Dash effects and afterimages (Dec 27): forward dash, back dash, air dash; every 2nd frame.
  scene('dashfx-ground', 'neta', 'avner', 600, (s) => { s.go('', '', 4); s.go('F', '', 1); s.go('', '', 1); s.go('F', '', 1); for (let k = 1; k <= 9; k++) { s.go('', '', 2); s.shot('f' + k); } s.go('', '', 30); s.go('K', '', 1); s.go('', '', 1); s.go('K', '', 1); for (let k = 1; k <= 8; k++) { s.go('', '', 2); s.shot('b' + k); } });
  scene('dashfx-air', 'avner', 'neta', 600, (s) => { s.go('U', '', 1); s.go('', '', 14); s.go('F', '', 1); s.go('', '', 1); s.go('F', '', 1); for (let k = 1; k <= 9; k++) { s.go('', '', 2); s.shot('a' + k); } });
  // Augustus (Dec 27): his standing normals against Avner, every 2nd / 3rd frame, boxes on. AUG_PAL=1 films crimson.
  for (const [k, n, every] of [['L', 14, 2], ['M', 14, 3], ['H', 17, 3]]) scene('aug-5' + k, 'augustus', 'avner', 80, (s) => { s.opts = { boxes: true }; s.go('', '', 4); s.go(k, '', 1); for (let i = 0; i < n; i++) { s.go('', '', every); s.shot('f' + String(i + 1).padStart(2, '0')); } });
  // Charged 2H (Jay, Jan 1): H held through the wind-up: he stays coiled, then the harder rising fist.
  scene('aug-2HC', 'augustus', 'avner', 75, (s) => { s.opts = { boxes: true }; s.go('D', '', 16); s.go('DH', '', 14); for (let i = 0; i < 18; i++) { s.go('', '', 3); s.shot('f' + String(i + 1).padStart(2, '0')); } });
  // Jan 1: the charged 2H's backflip tumble on Neta (his drawings) and on Augustus himself; the 6M knee.
  for (const v of ['neta', 'augustus']) scene('aug-flip-' + v, 'augustus', v, 75, (s) => { s.go('D', '', 16); s.go('DH', '', 14); s.go('', '', 8); for (let i = 0; i < 18; i++) { s.go('', '', 4); s.shot('f' + String(i + 1).padStart(2, '0')); } });
  scene('aug-6M', 'augustus', 'avner', 110, (s) => { s.opts = { boxes: true }; s.go('', '', 4); s.go('FM', '', 1); for (let i = 0; i < 13; i++) { s.go('', '', 3); s.shot('f' + String(i + 1).padStart(2, '0')); } });
  scene('aug-5S', 'augustus', 'avner', 150, (s) => { s.opts = { boxes: true }; s.go('', '', 4); s.go('S', '', 1); for (let i = 0; i < 12; i++) { s.go('', '', 3); s.shot('f' + String(i + 1).padStart(2, '0')); } });
  for (const [k, n, gap] of [['L', 10, 100], ['M', 14, 120], ['H', 14, 75]]) scene('aug-2' + k, 'augustus', 'avner', gap, (s) => { s.opts = { boxes: true }; s.go('D', '', 16); s.go('D' + k, '', 1); for (let i = 0; i < n; i++) { s.go('D', '', 3); s.shot('f' + String(i + 1).padStart(2, '0')); } });
  scene('aug-plant', 'augustus', 'avner', 300, (s) => { s.go('', '', 4); s.go('R', '', 1); for (let i = 0; i < 12; i++) { s.go('', '', 4); s.shot('f' + String(i + 1).padStart(2, '0')); } });
  for (const k of ['L', 'H']) scene('aug-attract-' + k, 'augustus', 'avner', 350, (s) => { s.go('', '', 4); s.go('R', '', 1); s.go('', '', 50); s.go('D', '', 1); s.go('DF', '', 1); s.go('F' + k, '', 1); for (let i = 0; i < 12; i++) { s.go('', '', 4); s.shot('f' + String(i + 1).padStart(2, '0')); } });
  scene('aug-repel', 'augustus', 'avner', 450, (s) => { s.go('', '', 4); s.go('D', '', 1); s.go('DK', '', 1); s.go('KL', '', 1); for (let i = 0; i < 12; i++) { s.go('', '', 4); s.shot('f' + String(i + 1).padStart(2, '0')); } });
  // Augustus, sixth drop (Dec 28): Repel M / H, Drop (j.R), Skyhook (j.236), and the core rod combo at its key moments.
  for (const k of ['M', 'H']) scene('aug6-repel-' + k, 'augustus', 'avner', 450, (s) => { s.go('', '', 4); s.go('D', '', 1); s.go('DK', '', 1); s.go('K' + k, '', 1); for (let i = 0; i < 16; i++) { s.go('', '', 4); s.shot('f' + String(i + 1).padStart(2, '0')); } });
  // Dec 29: Repel L beside a rod (the shoulder charge) and the remade Repel M (the rising knee, aug6-repel-M)
  scene('aug7-repel-rod', 'augustus', 'avner', 450, (s) => { s.go('', '', 4); s.go('R', '', 1); s.go('', '', 52); s.go('D', '', 1); s.go('DK', '', 1); s.go('KL', '', 1); for (let i = 0; i < 14; i++) { s.go('', '', 3); s.shot('f' + String(i + 1).padStart(2, '0')); } });
  // Dec 29: an overclocked rod: the warning smoke, then the explosion (Repel L beside it overclocks it at once; it blows 330 frames later)
  // Full Circuit (Jay, Jan 1): the super with two rods out, one under Avner and one behind Augustus (the film is not in these pictures)
  scene('aug-circuit', 'augustus', 'avner', 330, (s) => {
    s.go('', '', 4);
    for (const x of [30000, -33000]) s.game.projectiles.push({ owner: 0, kind: 'rod', x: s.game.players[0].x + x, y: 0, facing: 1, age: 30, vx: 0, vy: 0, hit: 0 });
    for (const k of ['D', 'DF', 'F', 'D', 'DF', 'F']) s.go(k, '', 2); s.go('FS', '', 1);
    s.go('', '', 6); s.shot('a-gather'); s.go('', '', 142); // (the freeze)
    for (let k = 0; k < 22; k++) { s.go('', '', 3); s.shot('f' + String(k + 1).padStart(2, '0')); }
  });
  scene('aug7-overclock', 'augustus', 'avner', 600, (s) => { s.go('', '', 4); s.go('R', '', 1); s.go('', '', 52); s.go('D', '', 1); s.go('DK', '', 1); s.go('KL', '', 1); s.go('', '', 60); s.shot('warn1'); s.go('', '', 150); s.shot('warn2'); s.go('', '', 117); for (let i = 0; i < 8; i++) { s.go('', '', 3); s.shot('boom' + (i + 1)); } });
  scene('aug6-drop', 'augustus', 'avner', 300, (s) => { s.go('', '', 4); s.go('U', '', 3); s.go('', '', 14); s.go('R', '', 1); for (let i = 0; i < 12; i++) { s.go('', '', 3); s.shot('f' + String(i + 1).padStart(2, '0')); } });
  scene('aug6-skyhook', 'augustus', 'avner', 120, (s) => { s.opts = { boxes: true }; s.go('', '', 5); s.go('UF', 'U', 10); s.go('D', 'K', 1); s.go('DF', 'K', 1); s.go('FL', 'K', 1); for (let i = 0; i < 12; i++) { s.go('', 'K', 3); s.shot('f' + String(i + 1).padStart(2, '0')); } });
  scene('aug6-combo', 'augustus', 'avner', 100, (s) => {
    const keys = { 10: 'M', 23: 'S', 46: 'R', 66: 'D', 67: 'DF', 68: 'FM', 114: 'M', 128: 'DH', 168: 'M', 180: 'H', 198: 'R' };
    const shots = { 22: 'a-5M', 47: 'b-5S', 62: 'c-skid', 72: 'd-rod', 90: 'e-pull', 99: 'f-shock', 128: 'g-5M', 150: 'h-2H', 180: 'i-jM', 199: 'j-jH', 214: 'k-drop', 232: 'l-rod2' };
    for (let f = 0; f <= 232; f++) { s.go(keys[f] ?? (f > 128 && f < 143 ? 'D' : f >= 150 && f < 162 ? 'UF' : ''), '', 1); if (shots[f]) s.shot(shots[f]); }
  });
  scene('aug-jump', 'augustus', 'avner', 300, (s) => { s.go('', '', 4); s.go('U', '', 3); for (let i = 0; i < 14; i++) { s.go('', '', 4); s.shot('f' + String(i + 1).padStart(2, '0')); } });
  scene('aug-recall', 'augustus', 'avner', 200, (s) => { s.go('', '', 4); s.go('R', '', 1); s.go('', '', 50); s.go('K', '', 40); s.go('R', '', 1); s.go('', '', 50); s.go('K', '', 60); s.go('DR', '', 1); for (let i = 0; i < 14; i++) { s.go('', '', 4); s.shot('f' + String(i + 1).padStart(2, '0')); } });
  for (const k of ['L', 'H']) scene('aug-gw-' + k, 'augustus', 'avner', k === 'L' ? 120 : 170, (s) => { s.opts = { boxes: true }; s.go('', '', 4); s.go('F', '', 1); s.go('D', '', 1); s.go('DF' + k, '', 1); for (let i = 0; i < 16; i++) { s.go('', '', 4); s.shot('f' + String(i + 1).padStart(2, '0')); } });
  for (const [k, wait] of [['L', 20], ['M', 10], ['H', 10], ['S', 10]]) scene('aug-j' + k, 'augustus', 'avner', 80, (s) => { s.opts = { boxes: true }; s.go('', '', 4); s.go('UF', '', 3); s.go('', '', wait); s.go(k, '', 1); for (let i = 0; i < 10; i++) { s.go('', '', 3); s.shot('f' + String(i + 1).padStart(2, '0')); } });
  scene('aug-dash', 'augustus', 'avner', 500, (s) => { s.go('', '', 4); s.go('F', '', 1); s.go('', '', 1); s.go('F', '', 1); for (let i = 0; i < 12; i++) { s.go('', '', 3); s.shot('f' + String(i + 1).padStart(2, '0')); } });
  scene('aug-backdash', 'augustus', 'avner', 300, (s) => { s.go('', '', 4); s.go('K', '', 1); s.go('', '', 1); s.go('K', '', 1); for (let i = 0; i < 12; i++) { s.go('', '', 3); s.shot('f' + String(i + 1).padStart(2, '0')); } });
  for (const [label, d] of [['aug-airdash', 'F'], ['aug-airdash-back', 'K']]) scene(label, 'augustus', 'avner', 500, (s) => { s.go('', '', 4); s.go('U', '', 3); s.go('', '', 12); s.go(d, '', 1); s.go('', '', 1); s.go(d, '', 1); for (let i = 0; i < 12; i++) { s.go('', '', 3); s.shot('f' + String(i + 1).padStart(2, '0')); } });
  scene('aug-throw', 'augustus', 'avner', 120, (s) => { s.go('', '', 4); s.go('F', '', 1); s.go('D', '', 1); s.go('DFL', '', 1); for (let i = 0; i < 24; i++) { s.go('', '', 5); s.shot('f' + String(i + 1).padStart(2, '0')); } });
  scene('aug-crouch', 'augustus', 'avner', 300, (s) => { for (let i = 0; i < 12; i++) { s.go(i < 6 ? 'D' : '', '', 4); s.shot('f' + String(i + 1).padStart(2, '0')); } });
  scene('aug-walk', 'augustus', 'avner', 400, (s) => { for (let i = 0; i < 12; i++) { s.go(i < 7 ? 'F' : 'K', '', 6); s.shot('f' + String(i + 1).padStart(2, '0')); } });
  // Rite Cashout, the Daiga dome (R+H with every Rite bar full): the freeze, the coil, the dome, the blow away.
  scene('ne-cashout', 'neta', 'avner', 110, (s) => { s.opts = { boxes: true }; s.go('', '', 4); s.go('HR', '', 1); s.go('', '', 30); for (let k = 0; k < 14; k++) { s.go('', '', 4); s.shot('f' + String(k + 1).padStart(2, '0')); } });
  scene('ne-5S', 'neta', 'avner', 110, (s) => { s.opts = { boxes: true }; s.go('', '', 4); s.go('S', '', 1); for (let k = 0; k < 18; k++) { s.go('', '', 3); s.shot('f' + String(k + 1).padStart(2, '0')); } });
  // j.S, the ender (wheel hits then the spike), every 3rd frame, on a jumping opponent.
  scene('ne-jS', 'neta', 'avner', 110, (s) => { s.opts = { boxes: true }; s.go('', '', 4); s.go('U', 'U', 1); s.go('', '', 12); s.go('S', '', 1); for (let k = 0; k < 26; k++) { s.go('', '', 3); s.shot('f' + String(k + 1).padStart(2, '0')); } });
  // One stance move, then out: H's wave, back to idle, and a walk away while the bands hold.
  scene('ne-out', 'neta', 'avner', 200, (s) => { s.go('', '', 4); s.go('R', '', 1); s.go('', '', 34); s.go('H', '', 1); s.go('', '', 62); for (let k = 0; k < 9; k++) { s.go(k > 4 ? 'K' : '', '', 3); s.shot('f' + String(k + 1).padStart(2, '0')); } });
  scene('ne-stance', 'neta', 'avner', 260, (s) => { s.go('', '', 4); s.shot('idle'); s.go('R', '', 1); for (let k = 0; k < 14; k++) { s.shot('in' + String(k + 1).padStart(2, '0')); s.go('', '', 3); } s.go('K', '', 1); for (let k = 0; k < 5; k++) { s.go('', '', 2); s.shot('out' + (k + 1)); } });
  scene('kh-idle', 'khairo', 'largos', 260, (s) => { s.go('', '', 4); for (let k = 0; k < 10; k++) { s.shot('f' + String(k + 1).padStart(2, '0')); s.go('', '', 8); } });
  scene('kh-walk', 'khairo', 'largos', 700, (s) => { s.go('', '', 4); for (let k = 0; k < 20; k++) { s.go('F', '', 3); s.shot('f' + String(k + 1).padStart(2, '0')); } });
  scene('kh-dash', 'khairo', 'largos', 700, (s) => { s.go('', '', 4); s.go('F', '', 1); s.go('', '', 1); s.go('F', '', 1); for (let k = 0; k < 24; k++) { s.shot('f' + String(k + 1).padStart(2, '0')); s.go('', '', 1); } });
  // Khai'ro's normals (Nov 26): stance, the move, stance again, every other frame (WT_EVERY=1 for every frame).
  for (const [n, keys, len] of [['5L', 'L', 22], ['5M', 'M', 32], ['5H', 'H', 42], ['5S', 'S', 46]]) scene('khn-' + n, 'khairo', 'largos', 300, (s) => { s.go('', '', 4); s.go(keys, '', 1); wtFilm(s, len, 2); });
  for (const [n, keys, len] of [['2L', 'DL', 22], ['2M', 'DM', 34], ['2H', 'DH', 44]]) scene('khn-' + n, 'khairo', 'largos', 300, (s) => { s.go('D', '', 8); s.go(keys, '', 1); wtFilm(s, len, 2, ''); });
  for (const [n, keys, len] of [['jL', 'L', 22], ['jM', 'M', 28], ['jH', 'H', 34], ['jS', 'S', 34]]) scene('khn-' + n, 'khairo', 'largos', 300, (s) => { s.go('U', '', 1); s.go('', '', 9); s.go(keys, '', 1); wtFilm(s, len, 2); });
  scene('khn-jump', 'khairo', 'largos', 300, (s) => { s.go('', '', 4); s.go('U', '', 1); wtFilm(s, 48, 2); });
  scene('khn-crouch', 'khairo', 'largos', 300, (s) => { s.go('', '', 4); for (let k = 0; k < 10; k++) { s.shot('c' + String(k + 1).padStart(2, '0')); s.go('D', '', 7); } s.shot('up1'); s.go('', '', 2); s.shot('up2'); });
  // Khai'ro's 236 Bracelet Slam (Nov 26): each strength from mid-screen and by each wall (SHOT_BOXES=1 draws the boxes).
  const khThrow = (name, b, ax, dx, extra) => scene('khb-' + name, 'khairo', 'largos', 300, (s) => {
    if (process.env.SHOT_BOXES) s.opts = { boxes: true };
    s.game.players[0].x = ax * 100; s.game.players[1].x = dx * 100;
    if (b.includes('S')) s.game.players[0].meter = 40000;
    s.go('', '', 4); qcf(s, b); wtFilm(s, extra ?? 80, 1);
  });
  for (const [b, name] of [['L', 'L'], ['M', 'M'], ['H', 'H'], ['MS', 'EX']]) {
    khThrow(name + '-mid', b, -330, 330);
    khThrow(name + '-leftwall', b, -700, -80);
    khThrow(name + '-rightwall', b, 420, 700);
  }
  // 4H Back Heavy, three kicks (SHOT_BOXES=1 draws the boxes).
  scene('khn-4H', 'khairo', 'largos', 180, (s) => { if (process.env.SHOT_BOXES) s.opts = { boxes: true }; s.go('', '', 4); s.go('KH', '', 1); wtFilm(s, 76, 2); });
  // j.214 Sky Maul: both jump, he grabs on the way up (SKY=L|M|H picks the strength, SHOT_BOXES=1 draws the boxes).
  scene('khn-skymaul', 'khairo', 'largos', 75, (s) => { if (process.env.SHOT_BOXES) s.opts = { boxes: true }; s.go('', '', 4); s.go('U', 'U', 1); s.go('', '', 12); qcb(s, process.env.SKY || 'H'); wtFilm(s, 120, 2); });
  // 214 Low Blade (SHOT_BOXES=1 draws the boxes).
  for (const b of ['L', 'M', 'H']) scene('khl-' + b, 'khairo', 'largos', 300, (s) => {
    if (process.env.SHOT_BOXES) s.opts = { boxes: true };
    s.game.players[0].x = -33000; s.game.players[1].x = b === 'L' ? 33000 : 12000;
    s.go('', '', 4); qcb(s, b); wtFilm(s, 60, 1);
  });
  scene('kh-back', 'khairo', 'largos', 300, (s) => { s.go('', '', 4); for (let k = 0; k < 10; k++) { s.go('K', '', 6); s.shot('w' + String(k + 1).padStart(2, '0')); } s.go('', '', 6); s.go('K', '', 1); s.go('', '', 1); s.go('K', '', 1); for (let k = 0; k < 25; k++) { s.shot('x' + String(k + 1).padStart(2, '0')); s.go('', '', 1); } });
  const dd = (s, b) => { s.go('D', '', 2); s.go('', '', 2); s.go('D' + b, '', 1); };
  for (const vs of ['avner', 'largos']) {
    scene('wt-stand-' + vs, 'warteun', vs, 240, (s) => { s.go('', '', 20); s.shot('idle'); s.go('F', '', 14); s.shot('walk'); s.go('D', '', 20); s.shot('crouch'); s.go('', '', 4); s.go('U', '', 1); s.go('', '', 14); s.shot('jump'); s.go('', '', 40); s.go('K', 'L', 6); s.shot('block'); });
  }
  scene('wt-normals', 'warteun', 'largos', 150, (s) => {
    for (const [dir, b] of [['', 'L'], ['', 'M'], ['', 'H'], ['', 'S'], ['F', 'M'], ['K', 'H'], ['F', 'H'], ['D', 'L'], ['D', 'M'], ['D', 'H']]) {
      s.game.players[0].x = -7500; s.game.players[1].x = 7500; s.game.players[1].health = 10000; s.go('', '', 50);
      s.go(dir + b, '', 1);
      if (s.until(dir, '', (g) => g.cues.some((q) => q.type === 'hit' || q.type === 'counter'), 40)) s.shot((dir || 'N') + b + '-hit'); else s.shot((dir || 'N') + b + '-nohit');
      s.go('', '', 60);
    }
  });
  scene('wt-warpstep', 'warteun', 'largos', 600, (s) => { s.go('', '', 10); qcf(s, 'L'); wtFilm(s, 60, 3); });
  scene('wt-warpstep-marked', 'warteun', 'largos', 600, (s) => { s.go('', '', 10); s.game.players[0].vars.wiretap = 300; qcf(s, 'H'); wtFilm(s, 44, 4); });
  scene('wt-displacement', 'warteun', 'largos', 160, (s) => { s.go('', '', 10); qcb(s, 'M'); wtFilm(s, 52, 3); });
  scene('wt-listen', 'warteun', 'largos', 110, (s) => { s.go('', '', 10); dp(s, 'M'); s.go('', '', 4); s.go('', 'L', 1); wtFilm(s, 30, 2); });
  scene('wt-listen-whiff', 'warteun', 'largos', 300, (s) => { s.go('', '', 10); dp(s, 'M'); wtFilm(s, 44, 4); });
  scene('wt-wiretap', 'warteun', 'largos', 120, (s) => { s.go('', '', 10); dd(s, 'M'); wtFilm(s, 40, 4); s.go('', '', 30); s.shot('marked'); });
  scene('wt-tune', 'warteun', 'largos', 520, (s) => {
    s.go('', '', 10); s.game.players[0].vars.resonance = 18;
    qcf(s, 'H'); s.go('', '', 40); s.game.players[0].x = -30000; qcf(s, 'H'); s.go('', '', 40); s.game.players[0].x = -5000; s.game.players[1].x = -24000; s.go('', '', 2);
    s.shot('before'); s.go('R', '', 1); wtFilm(s, 30, 2);
  });
  scene('wt-swap', 'warteun', 'largos', 600, (s) => { s.go('', '', 10); qcf(s, 'S'); wtFilm(s, 34, 2); });
  scene('wt-air', 'warteun', 'largos', 300, (s) => { s.go('', '', 10); s.go('U', '', 1); s.go('', '', 16); s.go('S', '', 1); wtFilm(s, 40, 3); });
  // Silent Drop hitting: the fork planted on the strike, the burst inside the freeze, the slide (boxes drawn).
  scene('wt-drop', 'warteun', 'largos', 130, (s) => { s.opts = { boxes: true }; s.go('', '', 10); s.go('U', '', 1); s.go('', '', 16); s.go('S', '', 1); wtFilm(s, 80, 2); });
  // The warp tell, Wiretap Pursuit and the mark (owner, Nov 26).
  for (const b of ['L', 'M', 'H']) scene('wt-tell-' + b, 'warteun', 'largos', 600, (s) => { s.go('', '', 10); qcf(s, b); wtFilm(s, 60, 2); });
  scene('wt-tell-marked', 'warteun', 'largos', 600, (s) => { s.go('', '', 10); s.game.players[0].vars.wiretap = 300; s.go('', '', 20); qcf(s, 'H'); wtFilm(s, 24, 1); });
  scene('wt-pursuit', 'warteun', 'largos', 500, (s) => { s.go('', '', 10); s.game.players[0].vars.wiretap = 300; s.go('', '', 20); s.go('D', '', 2); s.go('DR', '', 1); wtFilm(s, 60, 2); });
  scene('wt-pursuit-jump', 'warteun', 'largos', 500, (s) => { s.go('', '', 10); s.game.players[0].vars.wiretap = 300; s.go('', '', 12); s.go('D', '', 2); s.go('DR', '', 1); s.go('', 'U', 1); wtFilm(s, 60, 2); });
  scene('wt-mark', 'warteun', 'largos', 300, (s) => { s.go('', '', 10); s.game.players[0].vars.wiretap = 60; wtFilm(s, 70, 3); });
  scene('wt-airwarp', 'warteun', 'largos', 500, (s) => { s.go('', '', 10); s.go('U', '', 1); s.go('', '', 14); qcb(s, 'M'); wtFilm(s, 50, 3); });
  scene('wt-dash', 'warteun', 'largos', 600, (s) => { s.go('', '', 10); s.go('F', '', 1); s.go('', '', 1); s.go('F', '', 1); wtFilm(s, 22, 2); s.go('', '', 10); s.go('K', '', 1); s.go('', '', 1); s.go('K', '', 1); wtFilm(s, 22, 2); });
  scene('wt-2M', 'warteun', 'largos', 320, (s) => { s.go('', '', 10); s.go('DM', '', 1); wtFilm(s, 50, 3); });
  // ----- Avner, the Lantern-Bearer (Nov 27): node scripts/shots.mjs <folder> lant   (LANT_EVERY=1 films every frame) -----
  const lantEvery = Number(process.env.LANT_EVERY) || 2;
  const lantFilm = (s, frames, p1 = '', p2 = '') => { for (let i = 0; i < frames; i += lantEvery) { s.shot('f' + String(i + 1).padStart(3, '0')); s.go(p1, p2, lantEvery); } };
  /** Presses a motion (a list of raw-button strings, one a frame) until Player 1 is in `want`, filming each frame if asked. */
  const lantAct = (s, seq, want, film) => {
    for (let i = 0; i < 3; i++) { s.go('', '', 1); if (film) s.shot('f'); } // a gap, so the last press and this one never read as two buttons together (M then H = Vow)
    for (let k = 0; k < 60; k++) {
      for (const b of seq) { s.go(b, '', 1); if (film) s.shot('f'); }
      if (s.game.players[0].state === want) return true;
      s.go('', '', 1); if (film) s.shot('f');
      if (s.game.players[0].state === want) return true;
    }
    return false;
  };
  const QCB = (b) => ['D', 'DK', 'K' + b], QCF = (b) => ['D', 'DF', 'F' + b];
  const lantRoute = (s) => {
    for (const [seq, want] of [[['L'], '5L'], [['M'], '5M'], [['H'], '5H'], [QCB('L'), 'moonstruckL'], [['DR'], 'riteSlide'], [QCB('L'), 'pulseL'], [['FH'], 'e6H'], [QCB('L'), 'pulseL']]) lantAct(s, seq, want, true);
    for (let i = 0; i < 60; i++) { s.go('', '', 1); s.shot('f'); }
  };
  scene('lant-route', 'avner', 'largos', 90, lantRoute);
  scene('lant-corner', 'avner', 'largos', 90, (s) => { const e = s.world.battle.halfWidthUnits; s.game.players[1].x = e - 3000; s.game.players[0].x = s.game.players[1].x - 9000; lantRoute(s); });
  scene('lant-hang', 'avner', 'largos', 500, (s) => { s.go('', '', 10); s.go('R', '', 1); lantFilm(s, 24); s.go('', '', 30); s.go('R', '', 1); lantFilm(s, 40); });
  scene('lant-lob', 'avner', 'largos', 600, (s) => { s.go('', '', 10); s.go('FR', '', 1); lantFilm(s, 30); s.go('', '', 30); s.go('R', '', 1); lantFilm(s, 60); });
  scene('lant-slide', 'avner', 'largos', 600, (s) => { s.go('', '', 10); s.go('DR', '', 1); lantFilm(s, 40, 'D'); });
  scene('lant-leave', 'avner', 'largos', 500, (s) => { s.go('', '', 10); s.go('U', '', 1); s.go('', '', 10); s.go('R', '', 1); lantFilm(s, 40); });
  scene('lant-pendulum', 'avner', 'largos', 300, (s) => { s.go('', '', 10); s.go('R', '', 1); s.go('', '', 24); s.go('DR', '', 1); lantFilm(s, 130, 'D'); });
  // The two-layer block effect (Nov 27): P1 blocks Largos standing, crouching, a heavy, and in the air (a still every 2 frames).
  for (const [label, hold, hit, gap] of [['stand', 'K', 'M', 90], ['crouch', 'DK', 'DM', 90], ['heavy', 'K', 'H', 100], ['air', 'UK', 'H', 100]]) scene('block-fx-' + label, 'avner', 'largos', gap, (s) => {
    if (label === 'air') { s.go('UK', '', 3); if (!s.until('K', 'H', s.cue('block'), 40)) return console.log('air: no block'); }
    else if (!s.until(hold, hit, s.cue('block'), 40)) return console.log(label + ': no block');
    for (let k = 0; k < 14; k++) { s.shot(label); s.go(hold.replace('U', ''), '', 2); }
  });
  // Stages (Nov 27): the painted desert, wide (no zoom) and as the fight camera frames it, with a jump and a walk to the wall.
  scene('stage-desert', 'avner', 'largos', 300, (s) => {
    s.opts = { stage: boot.STAGES['desert-test'] };
    s.go('', '', 10); s.shot('wide');
    s.opts.zoom = true; s.go('', '', 30); s.shot('zoomed');
    s.go('U', '', 1); s.go('', '', 18); s.shot('jump');
    s.go('', '', 40); s.go('K', '', 200); s.shot('left-wall');
    s.opts.zoom = false; s.shot('left-wall-wide');
  });
  scene('lant-pendulum-hit', 'avner', 'largos', 300, (s) => { s.go('', '', 10); s.go('R', '', 1); s.go('', '', 24); s.game.players[1].x = s.game.players[0].relic.x + 2500; s.go('DR', '', 1); lantFilm(s, 60, 'D'); });
  scene('lant-idles', 'avner', 'largos', 500, (s) => { s.go('', '', 10); s.shot('lantern-idle'); s.go('R', '', 1); lantFilm(s, 24); s.go('', '', 10); s.shot('empty-idle'); s.go('R', '', 1); lantFilm(s, 40); s.shot('lantern-idle-again'); });
  const lantCrescent = (rite, wait, gap, mark) => (s) => { s.go('', '', 10); s.go(rite, '', 1); s.go('', '', wait); s.game.players[1].x = s.game.players[0].relic.x + gap * 100; if (mark) s.game.players[0].vars.mark = 250; lantAct(s, QCF('H'), 'sliverH', true); lantFilm(s, 70); }; // with the lantern set 236 is the Sliver
  scene('lant-sliver', 'avner', 'largos', 700, (s) => { s.go('', '', 10); s.go('R', '', 1); s.go('', '', 30); s.game.players[0].relic.x = s.game.players[0].x + 60000; s.game.players[1].x = s.game.players[0].x + 30000; lantAct(s, QCF('M'), 'sliverM', true); lantFilm(s, 50); });
  scene('lant-crescent-low', 'avner', 'largos', 600, lantCrescent('DR', 40, 150, false));
  scene('lant-crescent-high', 'avner', 'largos', 600, lantCrescent('FR', 30, 150, false));
  scene('lant-crescent-marked', 'avner', 'largos', 600, lantCrescent('FR', 30, 260, true));
  scene('lant-halo', 'avner', 'largos', 600, (s) => { s.go('', '', 10); s.go('R', '', 1); s.go('', '', 24); s.game.players[1].x = s.game.players[0].relic.x + 2000; lantAct(s, ['F', 'D', 'DFL'], 'haloSetL', true); lantFilm(s, 40); });
  scene('lant-pulse', 'avner', 'largos', 600, (s) => { s.go('', '', 10); s.go('R', '', 1); s.go('', '', 24); s.game.players[1].x = s.game.players[0].relic.x + 4000; lantAct(s, QCB('L'), 'pulseL', true); lantFilm(s, 40); });
  scene('lant-struck', 'avner', 'largos', 300, (s) => { s.go('', '', 10); s.go('R', '', 1); s.go('', '', 24); s.game.players[1].x = s.game.players[0].relic.x + 6000; s.go('', 'H', 1); lantFilm(s, 30); });
  scene('lant-dark', 'avner', 'largos', 600, (s) => { s.go('', '', 10); s.go('FR', '', 1); s.go('', '', 30); s.game.players[0].vars.flames = 0; lantFilm(s, 40); s.go('', '', 120); s.shot('relit'); });
  // ----- Largos (node scripts/shots.mjs <folder> lg-) -----
  const lgFilm = (s, n, every = 2) => { for (let i = 0; i < n; i += every) { s.go('', '', every); s.shot('f' + s.game.players[0].frame); } };
  scene('lg-5S', 'largos', 'avner', 160, (s) => { s.go('', '', 10); s.go('S', '', 1); lgFilm(s, 40); });
  scene('lg-6R-air', 'largos', 'avner', 240, (s) => { s.go('', '', 10); s.go('', 'U', 1); s.go('', '', 6); s.go('FR', '', 1); lgFilm(s, 50); });
  scene('lg-6R-far', 'largos', 'avner', 600, (s) => { s.go('', '', 10); s.go('FR', '', 1); lgFilm(s, 90, 3); });
  scene('lg-6M', 'largos', 'avner', 400, (s) => { s.go('', '', 10); s.shot('idle'); s.go('FM', '', 1); lgFilm(s, 34); });
  scene('lg-5M', 'largos', 'avner', 150, (s) => { s.go('', '', 10); s.go('M', '', 1); lgFilm(s, 26, 1); });
  scene('lg-4H', 'largos', 'avner', 70, (s) => { s.go('', '', 10); s.go('KH', '', 1); lgFilm(s, 56); });
  scene('lg-4H-left', 'avner', 'largos', 70, (s) => { s.go('', '', 10); s.go('', 'FH', 1); for (let i = 0; i < 56; i += 2) { s.go('', '', 2); s.shot('f' + s.game.players[1].frame); } });
  // New design (Dec 2): node scripts/shots.mjs <folder> lgn-
  const lgn = (name, gap, setup, inputs, n, every) => scene('lgn-' + name, 'largos', 'avner', gap, (s) => {
    s.go('', '', 10); setup(s.game.players[0]); for (const k of inputs) s.go(k, '', 1);
    for (let i = 0; i < n; i += every) { s.go(inputs.hold ?? '', '', every); s.shot(s.game.players[0].state + '-' + s.game.players[0].frame); }
  });
  const none = () => {};
  lgn('idle', 300, none, [], 64, 8);
  lgn('walk', 400, none, Object.assign([], { hold: 'F' }), 48, 6);
  lgn('back', 300, none, Object.assign([], { hold: 'K' }), 48, 6);
  lgn('5L', 140, none, ['L'], 16, 2);
  lgn('5M', 140, none, ['M'], 50, 2);
  lgn('5H', 120, none, ['H'], 46, 2);
  lgn('2M', 140, none, ['DM'], 26, 2);
  lgn('2H', 160, none, ['DH'], 40, 3);
  lgn('bull', 300, none, ['D', 'DK', 'KL'], 36, 3);
  lgn('cork', 140, none, ['F', 'D', 'DFL'], 44, 3);
  lgn('toss', 300, none, ['D', 'DF', 'FL'], 42, 3);
  lgn('rite5', 300, none, ['R'], 30, 3);
  lgn('drink', 300, (p) => { p.vars.fume = 5; }, ['D', '', 'DR'], 140, 6);
  lgn('feral', 300, (p) => { p.vars.feral = 600; }, [], 64, 8);
  lgn('crouch', 300, none, Object.assign([], { hold: 'D' }), 48, 6);
  lgn('5S', 140, none, ['S'], 30, 3);
  lgn('6S', 140, none, ['FS'], 30, 3);
  lgn('jump', 300, none, ['U'], 60, 5);
  lgn('5H', 150, none, ['H'], 36, 3);
  lgn('4H', 170, none, ['KH'], 44, 3);
  lgn('jL', 200, none, ['U', '', '', '', '', '', '', '', '', '', 'L'], 18, 2);
  lgn('jM', 200, none, ['U', '', '', '', '', '', '', '', '', '', 'M'], 24, 2);
  lgn('j2H', 260, none, ['U', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', 'DH'], 30, 3);
  // v7 (Dec 3)
  const up10 = ['U', '', '', '', '', '', '', '', '', ''];
  lgn('2L', 140, none, ['DL'], 16, 2);
  lgn('6M', 300, none, ['FM'], 38, 3);
  lgn('4S', 200, none, ['KS'], 40, 3);
  lgn('jH', 200, none, [...up10, 'H'], 26, 2);
  lgn('jS', 300, none, [...up10, 'S'], 60, 4);
  lgn('dash', 400, none, ['F', '', 'F'], 22, 2);
  lgn('backdash', 400, none, ['K', '', 'K'], 22, 2);
  // the imp corner man (Dec 3)
  const imp = (p) => { p.puppet.x = p.x - 12000; p.puppet.y = 18500; };
  lgn('imp5R', 400, imp, ['R'], 64, 4);
  lgn('imp2R', 400, imp, ['DR'], 64, 4);
  lgn('imp4R', 260, imp, ['KR'], 36, 3);
  lgn('imp6R', 200, imp, ['FR'], 36, 3);
  lgn('impjR', 300, imp, [...up10, 'R'], 40, 3);
  lgn('impPost', 500, imp, ['D', 'DK', 'KR', ...Array(30).fill(''), 'R'], 40, 4);
  // Dec 3 batch: the Feral form, the new base drawings, the imp kept on screen
  const fer = (p) => { p.vars.feral = 900; };
  for (const [n, k, len] of [['5L', 'L', 16], ['5M', 'M', 24], ['5H', 'H', 32], ['2L', 'DL', 16], ['2M', 'DM', 26], ['2H', 'DH', 36], ['5S', 'S', 34], ['4H', 'KH', 34], ['5R', 'R', 40], ['2R', 'DR', 40]]) lgn('f' + n, 160, fer, [k], len, 2);
  lgn('fidle', 300, fer, [], 60, 6);
  lgn('fwalk', 300, fer, Object.assign([], { hold: 'F' }), 30, 6);
  lgn('fcrouch', 300, fer, Object.assign([], { hold: 'D' }), 40, 5);
  lgn('fjump', 300, fer, ['U'], 60, 5);
  lgn('fdash', 400, fer, ['F', '', 'F'], 22, 2);
  lgn('fpounce', 300, fer, ['D', 'DK', 'KL'], 40, 3);
  lgn('fupper', 160, fer, ['F', 'D', 'DFL'], 40, 3);
  lgn('fjL', 200, fer, [...up10, 'L'], 16, 2);
  lgn('fjH', 200, fer, [...up10, 'H'], 24, 2);
  lgn('fjS', 200, fer, [...up10, 'S'], 30, 3);
  lgn('fjR', 300, fer, [...up10, 'R'], 30, 3);
  lgn('fsky', 300, fer, [...up10, 'D', 'DK', 'KL'], 30, 3);
  lgn('fhit', 140, fer, [], 30, 3);
  lgn('drink2', 300, (p) => { p.vars.fume = 5; }, ['D', '', 'DR'], 170, 8);
  lgn('throwF', 60, none, ['FH'], 60, 4);
  lgn('throwB', 60, none, ['KH'], 60, 4);
  lgn('vial', 60, none, ['K', 'DK', 'D', 'DF', 'FH'], 70, 5);
  lgn('flick', 300, imp, [...up10, 'R'], 30, 2);
  lgn('impFrost', 300, imp, ['DR'], 30, 2);
  lgn('impSpiral', 400, imp, ['KR'], 50, 3);
  lgn('impEdge', 820, imp, [], 40, 8);
} catch (e) { console.log('ERROR', e.stack.split('\n').slice(0, 8).join('\n')); }
await server.close();
