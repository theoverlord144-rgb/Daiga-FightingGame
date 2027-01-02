// Riteful stinger (Jay, Dec 17; numbers in data/system/riteful-stinger.json). Drawing only: when a Riteful move starts
// (the core's 'riteful' cue) the mover's close-up portrait pops up in a slanted panel on their own side of the screen.
// stingerFrame is pure (tested); createStinger tracks cues once per game frame and draws pinned to the screen.

let URLS = {};
let SELECT = null;
try {
  URLS = import.meta.glob('../../data/ui/portraits/*.{png,jpg,webp}', { eager: true, query: '?url', import: 'default' });
  SELECT = Object.values(import.meta.glob('../../data/ui/select.json', { eager: true, import: 'default' }))[0] ?? null;
} catch { /* plain Node: no pictures */ }

const ease = (t) => 1 - (1 - t) * (1 - t) * (1 - t);

/**
 * Where the stinger is on frame f (1 = the cue's frame) of its life: null when it is off screen.
 * show = 0 (outside the screen) .. 1 (in place); flash = 0..1 white over the panel; hold = 0..1 through the hold.
 */
export function stingerFrame(cfg, f) {
  if (!cfg || cfg.on === false || f < 1 || f > cfg.length) return null;
  const outFrom = cfg.length - cfg.out;
  let show = 1;
  if (f <= cfg.in) show = ease(f / cfg.in);
  else if (f > outFrom) show = 1 - ease((f - outFrom) / cfg.out);
  const flash = f > cfg.in && f <= cfg.in + cfg.flash ? 1 - (f - cfg.in - 1) / cfg.flash : 0;
  const hold = Math.min(1, Math.max(0, (f - cfg.in) / Math.max(1, outFrom - cfg.in)));
  return { show, flash, hold };
}

/** The select screen's portrait slot for a character id: { url, focus } or null. */
const portraits = new Map();
export function portraitOf(id) {
  if (!portraits.has(id)) portraits.set(id, findPortrait(id));
  return portraits.get(id);
}
function findPortrait(id) {
  const slot = SELECT?.slots?.find((s) => s.id === id);
  if (!slot?.portrait) return null;
  const url = Object.entries(URLS).find(([k]) => k.endsWith('/ui/' + slot.portrait))?.[1];
  return url ? { url, focus: slot.focus } : null;
}

/** S = data/system/riteful-stinger.json (passed in: this file stays importable under plain Node for the tests). */
export function createStinger(ctx, S) {
  const live = []; // { p, id, f }
  const pics = new Map();
  let last = -1;
  function picture(id) {
    if (typeof Image === 'undefined') return null;
    let e = pics.get(id);
    if (!e) {
      const pt = portraitOf(id);
      e = { pt, img: null };
      if (pt) { e.img = new Image(); e.img.src = pt.url; }
      pics.set(id, e);
    }
    return e.img && e.img.complete && e.img.naturalWidth ? e : null;
  }
  /** Once per game frame: age the stingers, start one per 'riteful' cue (a new one on the same side replaces it). */
  function track(game, world) {
    if (S.on === false) return;
    if (world) for (const d of world.chars) picture(d?.id); // load both portraits before they are needed
    if (game.frame < last) live.length = 0; // a rewind or a new game
    last = game.frame;
    for (let i = live.length - 1; i >= 0; i--) if (++live[i].f > S.length) live.splice(i, 1);
    for (const c of game.cues) {
      if (c.type !== 'riteful') continue;
      const id = world?.chars?.[c.p]?.id;
      for (let i = live.length - 1; i >= 0; i--) if (live[i].p === c.p) live.splice(i, 1);
      live.push({ p: c.p, id, f: 1 });
      picture(id); // start loading
    }
  }
  function draw(W, H) {
    for (const e of live) {
      const fr = stingerFrame(S, e.f);
      if (fr) one(e, fr, W, H);
    }
  }
  function one(e, fr, W, H) {
    const P = S.panel, C = S.colours;
    const h = P.height * H, w = P.width * W, y0 = P.top * H, lean = P.slant * h;
    const reach = w + lean + 40; // how far it travels from outside the screen
    const dx = -(1 - fr.show) * reach;
    ctx.save();
    if (e.p === 1) { ctx.translate(W, 0); ctx.scale(-1, 1); } // P2: the right side, facing inward
    ctx.translate(dx, 0);
    // The panel: from beyond the screen edge to a leaning inner edge (wider at the top).
    const shape = () => {
      ctx.beginPath();
      ctx.moveTo(-40, y0);
      ctx.lineTo(w + lean, y0);
      ctx.lineTo(w, y0 + h);
      ctx.lineTo(-40, y0 + h);
      ctx.closePath();
    };
    // Streaks trailing it as it lands.
    if (fr.show < 1 || fr.flash > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = C.glow;
      ctx.lineWidth = 2;
      for (let i = 0; i < S.streaks; i++) {
        const y = y0 + h * ((i + 0.5) / S.streaks);
        const x = w + lean * (1 - (y - y0) / h);
        ctx.globalAlpha = 0.5 * (1 - fr.hold * 4) * (i % 2 ? 0.6 : 1);
        if (ctx.globalAlpha <= 0) continue;
        ctx.beginPath();
        ctx.moveTo(x - 160 - i * 30, y);
        ctx.lineTo(x - 10, y);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.save();
    shape();
    ctx.clip();
    ctx.globalAlpha = C.backAlpha;
    ctx.fillStyle = C.back;
    ctx.fillRect(-40, y0, w + lean + 40, h);
    ctx.globalAlpha = 1;
    // A purple glow rising from the bottom, behind the portrait.
    const g = ctx.createLinearGradient(0, y0 + h, 0, y0);
    g.addColorStop(0, C.glow);
    g.addColorStop(0.7, 'rgba(0,0,0,0)');
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = g;
    ctx.fillRect(-40, y0, w + lean + 40, h);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    const pic = picture(e.id);
    if (pic) {
      const img = pic.img;
      const k = h / S.crop.height; // screen px per portrait px
      const [fx, fy] = pic.pt.focus ?? [img.naturalWidth / 2, img.naturalHeight / 2];
      const cx = (w + lean / 2) * 0.55 + S.crop.drift * fr.hold; // the face a little in from the middle, creeping inward
      const cy = y0 + h * (0.5 - S.crop.lift);
      ctx.drawImage(img, cx - fx * k, cy - fy * k, img.naturalWidth * k, img.naturalHeight * k);
    }
    if (fr.flash > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = fr.flash * 0.8;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-40, y0, w + lean + 40, h);
    }
    ctx.restore();
    // Edges: the leaning inner edge in the energy colours, thin lines top and bottom.
    const eg = ctx.createLinearGradient(0, y0, 0, y0 + h);
    C.edge.forEach((c, i) => eg.addColorStop(i / Math.max(1, C.edge.length - 1), c));
    ctx.strokeStyle = eg;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(w + lean, y0);
    ctx.lineTo(w, y0 + h);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.moveTo(-40, y0); ctx.lineTo(w + lean, y0);
    ctx.moveTo(-40, y0 + h); ctx.lineTo(w, y0 + h);
    ctx.stroke();
    ctx.restore();
    // The word, never mirrored: along the panel's bottom, on its inner half.
    if (S.word) {
      const tx = e.p === 1 ? W - (w * 0.95 + dx) : w * 0.95 + dx;
      ctx.save();
      ctx.font = `${Math.round(h * 0.17)}px Anton, Impact, sans-serif`;
      ctx.textAlign = e.p === 1 ? 'left' : 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = C.word;
      ctx.shadowColor = C.glow;
      ctx.shadowBlur = 12;
      ctx.fillText(S.word, tx, y0 + h - 6);
      ctx.restore();
    }
  }
  return { track, draw };
}
