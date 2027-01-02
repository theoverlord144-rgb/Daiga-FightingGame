// Draws a stage from its data file (data/stages/*.json): layers back to front, each sliding with the camera at its
// own parallax rate. The far layers' outlines (ridges, arches, railing) are worked out once, wide enough to cover the
// whole stage, and filled as shapes each frame: under the fight camera's zoom that is many times cheaper than
// enlarging a stored picture of them, and the edges stay sharp at any zoom. Drawing only: the stage never affects the game.

// Painted stage pieces (layer type "image"): every picture under data/stages/, found by its path from there.
// (Vite fills this in when it builds; under plain Node, as in the tests, there are no pictures.)
let STAGE_URLS = {};
try { STAGE_URLS = import.meta.glob('../../data/stages/**/*.{png,webp,jpg}', { eager: true, query: '?url', import: 'default' }); } catch { /* plain Node */ }
const stageImages = new Map();
// Ready-to-draw copies (img.held): the browser lets an unpacked picture go and unpacks it again when it is next drawn,
// which stalled frames by 20 to 60 ms as a crowd or a living background came round (measured). Up to STAGE_ROOM bytes.
let STAGE_ROOM = 350e6, stageBytes = 0;
export function setStageMemory(mb) { STAGE_ROOM = mb * 1e6; }
function hold(img) {
  const bytes = img.naturalWidth * img.naturalHeight * 4;
  if (typeof createImageBitmap !== 'function' || img.held !== undefined || stageBytes + bytes > STAGE_ROOM) return;
  img.held = null;
  stageBytes += bytes;
  createImageBitmap(img).then((b) => { if (img.held === null) img.held = b; else b.close(); }, () => { img.held = undefined; stageBytes -= bytes; });
}
const stageKeys = new Map(); // path -> its key in STAGE_URLS (looked up once: this runs for every layer, every frame)
function stageKey(path) {
  let key = stageKeys.get(path);
  if (key === undefined) { key = Object.keys(STAGE_URLS).find((k) => k.endsWith(`/stages/${path}`)) ?? null; stageKeys.set(path, key); }
  return key;
}
function stageImage(path) {
  const key = stageKey(path);
  if (!key) return null;
  let img = stageImages.get(key);
  if (!img) {
    img = new Image();
    img.src = STAGE_URLS[key];
    // Unpacked off to the side now, so its first drawing does not stall a frame: as a ready copy, or (no room, or no
    // such thing here) by the browser's own unpacking.
    img.addEventListener?.('load', () => { hold(img); if (img.held === undefined) img.decode?.().catch(() => {}); }, { once: true });
    stageImages.set(key, img);
  }
  return img.complete && img.naturalWidth ? img : null;
}
/** The path of a moving picture's i-th drawing (from 0): `<from>01.<ext>`, `<from>02.<ext>` ... (`pad` digits, default 2). */
export function framePath(frames, i) {
  return `${frames.from}${String(i + 1).padStart(frames.pad ?? 2, '0')}.${frames.ext ?? 'png'}`;
}
/** Which drawing of a moving picture shows on game frame t. */
export function frameAt(frames, t) {
  const n = Math.max(1, frames.count), hold = Math.max(1, frames.hold ?? 1);
  return ((Math.floor(t / hold) % n) + n) % n;
}
/**
 * A crowd piece: a moving picture with a second set of drawings, `cheer: { frames, ground, x }`, played once when the
 * stage is told of a big moment, then back to the calm loop. `cheer` here is the running cheer `{ t0, from }` (the
 * game frame it began on and the drawing it began at), or null. Returns which set shows on game frame t and which
 * drawing of it (from 0). Before the first cheer the calm loop runs from its own `frames.start` so the sections are
 * out of step; after a cheer it restarts on its first drawing, the pose the cheer ends on.
 */
export function crowdFrame(L, t, cheer) {
  const C = L.frames, hold = Math.max(1, C.hold ?? 1);
  const K = L.cheer?.frames;
  if (!cheer || !K || t < cheer.t0) return { set: 'calm', index: frameAt(C, t + (C.start ?? 0) * hold) };
  const khold = Math.max(1, K.hold ?? 1);
  const i = cheer.from + Math.floor((t - cheer.t0) / khold);
  if (i < K.count) return { set: 'cheer', index: i };
  return { set: 'calm', index: frameAt(C, t - (cheer.t0 + (K.count - cheer.from) * khold)) };
}
/**
 * A one-time event (layer `sequence: [clip, clip ...]`, each clip a moving picture `{ from, ext, pad, count, hold,
 * ground, x }`): the clips play once each in order from frame 0 and the last one loops for good. Returns which clip
 * shows t frames in, which drawing of it (from 0), and `into` = how many frames that clip has been showing.
 */
export function sequenceFrame(seq, t) {
  let left = Math.max(0, t);
  for (let c = 0; c < seq.length; c++) {
    const hold = Math.max(1, seq[c].hold ?? 1), len = seq[c].count * hold;
    if (c === seq.length - 1) return { clip: c, index: Math.floor(left / hold) % seq[c].count, into: left };
    if (left < len) return { clip: c, index: Math.floor(left / hold), into: left };
    left -= len;
  }
  return { clip: 0, index: 0, into: 0 };
}
/**
 * Which crowd pieces start their cheer how many frames late: the one nearest x (px from the stage's middle, where the
 * moment happened) at once, each farther one `stagger` frames after the one before. pieces: each piece's own x.
 */
export function cheerWaits(pieces, x, stagger) {
  if (!(stagger > 0) || !Number.isFinite(x)) return pieces.map(() => 0);
  const order = pieces.map((px, i) => [Math.abs(px - x), i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const out = pieces.map(() => 0);
  order.forEach(([, i], rank) => { out[i] = rank * stagger; });
  return out;
}
// MOVING PICTURES are streamed, like a film (Jay's optimisation pass, Dec 31). A stage's crowds, living background
// and one-time events are hundreds of pictures (Desert Market: over 1.4 GB unpacked), far too many to keep ready, and
// the browser unpacking one on the frame it was first drawn stalled that frame. So each moving picture keeps only the
// drawing showing and the next WINDOW - 1 ready, unpacked off to the side from the file (never on the game's own
// thread), and lets a drawing go once it has been shown. Some are pinned (kept for good): where a cheer can start.
// A drawing that is not ready in time shows the last one that was; nothing waits.
const WINDOW = 12; // drawings kept ready ahead (12 x a hold of 5 = one second)
const films = new Map(); // path -> { bmp: the ready copy or null, gone: let go while still being made }
function filmWant(path) {
  if (films.has(path) || typeof createImageBitmap !== 'function' || typeof fetch !== 'function') return;
  const key = stageKey(path);
  if (!key) return;
  const e = { bmp: null, gone: false };
  films.set(path, e);
  fetch(STAGE_URLS[key]).then((r) => r.blob()).then((b) => createImageBitmap(b)).then((bmp) => { if (e.gone) bmp.close(); else e.bmp = bmp; }, () => { if (films.get(path) === e) films.delete(path); });
}
function filmDrop(path) {
  const e = films.get(path);
  if (!e) return;
  e.gone = true; films.delete(path);
  // A drawing still standing in as "the last one that was ready" is not closed yet (a closed copy has no size: drawing
  // it froze the game on stage select, Dec 31): it goes when another takes its place.
  if (e.bmp) { if (e.bmp.standIn) e.bmp.orphan = true; else e.bmp.close(); }
}
const filmNow = (path) => films.get(path)?.bmp ?? null;
const reels = new Map(); // a moving picture's `from` -> { at: the drawing its window starts on, held: Set of drawings, pin: drawings kept for good }
/** Keeps drawings index .. index + WINDOW - 1 of a moving picture ready (round the loop when it loops) and lets the others go. */
function reel(frames, index, loops = true, pin = 0) {
  let r = reels.get(frames.from);
  if (!r) { r = { at: -1, held: new Set(), pin: 0 }; reels.set(frames.from, r); }
  if (pin > r.pin) { for (let i = r.pin; i < Math.min(pin, frames.count); i++) filmWant(framePath(frames, i)); r.pin = pin; }
  if (r.at === index) return;
  r.at = index;
  const n = frames.count, want = new Set();
  for (let k = 0; k < Math.min(WINDOW, n); k++) { const i = index + k; if (i < n) want.add(i); else if (loops) want.add(i % n); }
  for (const i of r.held) if (!want.has(i)) { r.held.delete(i); if (i >= r.pin) filmDrop(framePath(frames, i)); }
  for (const i of want) if (!r.held.has(i)) { r.held.add(i); filmWant(framePath(frames, i)); }
}
/** A whole moving picture let go (a one-time clip that is over). */
function reelDrop(frames) {
  const r = reels.get(frames.from);
  if (!r) return;
  for (const i of r.held) filmDrop(framePath(frames, i));
  for (let i = 0; i < r.pin; i++) filmDrop(framePath(frames, i));
  reels.delete(frames.from);
}
const lastFrame = new Map(); // per moving picture: the last drawing that was ready
function frameImage(frames, index, loops = true) {
  reel(frames, index, loops);
  const img = filmNow(framePath(frames, index));
  if (img) {
    const was = lastFrame.get(frames.from);
    if (was !== img) {
      if (was) { was.standIn = false; if (was.orphan) was.close(); }
      img.standIn = true;
      lastFrame.set(frames.from, img);
    }
  }
  return img ?? lastFrame.get(frames.from) ?? null;
}

function lcg(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

/** Smooth 1D value noise in 0..1, `n` control points across the width. */
function ridgeHeights(width, n, seed) {
  const r = lcg(seed);
  const pts = Array.from({ length: n + 2 }, () => r());
  const out = new Float32Array(width);
  for (let x = 0; x < width; x++) {
    const t = (x / width) * n;
    const i = Math.floor(t);
    const f = t - i;
    const s = f * f * (3 - 2 * f);
    out[x] = pts[i] * (1 - s) + pts[i + 1] * s;
  }
  return out;
}

export function createStageRenderer(stage, W, H, GROUND, halfWidth) {
  // Each scrolling layer gets a canvas as wide as the screen plus the distance it can travel.
  const layers = stage.layers.map((L) => {
    const par = L.parallax ?? 0;
    const travel = Math.ceil(halfWidth * par) + 40;
    const width = W + travel * 2;
    let canvas = null, shapes = null;
    // Pictures start loading as the stage is made, in layer order (the still painting before the moving pieces
    // over it). A moving picture loads all its drawings, so it never shows a gap the first time round.
    if (L.type === 'image' && L.image) stageImage(L.image);
    // A one-time event is hundreds of big pictures: only its opening is loaded now, the rest a few seconds ahead of
    // being shown (see draw), and a clip that is over is let go.
    if (L.type === 'image' && L.sequence) reel(L.sequence[0], 0, L.sequence.length === 1);
    // A moving picture's opening is made ready now; a crowd also keeps for good the drawings its calm loop restarts
    // on after a cheer and the ones a cheer can start on (crowd.from / again), so a cheer never waits.
    if (L.type === 'image' && L.frames) {
      reel(L.frames, frameAt(L.frames, (L.frames.start ?? 0) * Math.max(1, L.frames.hold ?? 1)), true, L.cheer ? WINDOW : 0);
      if (L.cheer?.frames) reel(L.cheer.frames, stage.crowd?.from ?? 0, false, Math.max(stage.crowd?.from ?? 0, stage.crowd?.again ?? 0) + WINDOW);
    }
    if (L.type === 'ridge' || L.type === 'arches' || L.type === 'railing') {
      if (typeof Path2D !== 'undefined') {
        // The outlines, kept as shapes. Each closed piece is its own path, so overlapping pieces never cancel out.
        shapes = [];
        const pen = { fillStyle: '', beginPath() { shapes.push(new Path2D()); }, moveTo: (x, y) => shapes.at(-1).moveTo(x, y), lineTo: (x, y) => shapes.at(-1).lineTo(x, y),
          arc: (...a) => shapes.at(-1).arc(...a), closePath: () => shapes.at(-1).closePath(), fill() {}, fillRect(x, y, w, h) { const p = new Path2D(); p.rect(x, y, w, h); shapes.push(p); } };
        paint(pen, L, width);
      } else {
        // No shapes here (a picture tool's plain canvas): the layer is painted once into its own canvas instead.
        canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = H;
        paint(canvas.getContext('2d'), L, width);
      }
    }
    return { L, par, travel, canvas, shapes, cheer: null, next: null, seq: L.sequence ? { off: 0, last: -1, at: '', dropped: -1 } : null };
  });

  function paint(c, L, width) {
    const base = GROUND; // heights are above the ground line
    c.fillStyle = L.color;
    if (L.type === 'ridge') {
      const h = ridgeHeights(width, L.roughness, L.seed);
      c.beginPath();
      c.moveTo(0, H * 2); // well below the screen, so the camera rising never shows its lower edge
      for (let x = 0; x < width; x += 2) c.lineTo(x, base - L.height - h[x] * L.variation);
      c.lineTo(width, H * 2);
      c.closePath();
      c.fill();
    } else if (L.type === 'arches') {
      const r = lcg(L.seed);
      for (let x = 20; x < width; x += L.spacing) {
        const broken = r() < L.broken;
        const top = base - L.height;
        const w = L.width;
        const t = L.thickness;
        c.fillRect(x, top, t, L.height); // left column
        c.fillRect(x + w - t, top + (broken ? L.height * 0.45 : 0), t, L.height * (broken ? 0.55 : 1)); // right column
        if (!broken) {
          c.beginPath(); // the arch
          c.arc(x + w / 2, top, w / 2, Math.PI, 0);
          c.arc(x + w / 2, top, w / 2 - t, 0, Math.PI, true);
          c.closePath();
          c.fill();
        }
        c.fillRect(x - 6, base - 10, w + 12, 10); // plinth
      }
    } else if (L.type === 'railing') {
      const top = base - L.height;
      c.fillRect(0, top, width, 6);
      c.fillRect(0, top + L.height * 0.55, width, 4);
      for (let x = 0; x < width; x += L.postSpacing) c.fillRect(x, top, 8, L.height);
    }
  }

  // Soft light is painted once into its own small canvas and stamped each frame (a gradient a frame is slow).
  const light = (size, stops) => {
    const c = document.createElement('canvas');
    c.width = c.height = size * 2;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(size, size, 0, size, size, size);
    for (const [at, col] of stops) grad.addColorStop(at, col);
    g.fillStyle = grad;
    g.fillRect(0, 0, size * 2, size * 2);
    return c;
  };
  for (const layer of layers) {
    const { L } = layer;
    if (L.type === 'torches') {
      layer.glow = light(L.radius, [[0, `${L.glow}88`], [0.35, `${L.glow}2e`], [1, `${L.glow}00`]]);
      layer.pool = light(L.radius, [[0, `${L.glow}3a`], [1, `${L.glow}00`]]);
    } else if (L.type === 'vignette') {
      const c = document.createElement('canvas');
      c.width = W; c.height = H;
      const g = c.getContext('2d');
      const grad = g.createRadialGradient(W / 2, H * 0.55, H * L.inner, W / 2, H * 0.55, W * L.outer);
      grad.addColorStop(0, `${L.color}00`);
      grad.addColorStop(1, L.color);
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);
      layer.shade = c;
    } else if (L.type === 'floor' && L.sheen) {
      layer.sheen = light(L.sheen.radius, [[0, `${L.sheen.color}66`], [1, `${L.sheen.color}00`]]);
    }
  }
  // Scattered things (stars, motes) get their places once, from the layer's seed: the same every time.
  for (const layer of layers) {
    const { L } = layer;
    if (L.type !== 'stars' && L.type !== 'motes') continue;
    const r = lcg(L.seed ?? 1);
    layer.dots = Array.from({ length: L.count }, () => ({ x: r(), y: r(), phase: r() * Math.PI * 2, size: r() < 0.25 ? 2 : 1, speed: 0.5 + r() }));
  }

  // The crowd's cheer (stage `crowd: { on: [moments], from, again }`): react(kind) is called by the fight renderer on
  // big moments; a listed one starts the cheer at the next draw.
  // Each piece cheers by itself: with `stagger` the piece nearest the moment starts at once and the others that many
  // frames later, one after another. `fade`: frames a change of set (calm to cheer, a jump back, cheer to calm) is
  // blended over.
  const CROWD = stage.crowd ?? null;
  const FADE = Math.max(0, CROWD?.fade ?? 0);
  const crowdLayers = layers.filter((l) => l.L.cheer && l.L.frames);
  let wantCheer = false, cheerX = NaN, lastT = -1, camX = 0;
  /** One painted picture: P gives ground and x (a clip or cheer has its own), L the scale, repeat, drift, alpha. */
  function piece(ctx, L, P, img, dx, dy, t, alpha) {
    const iw = img.naturalWidth ?? img.width, ih = img.naturalHeight ?? img.height; // (a still picture, or a moving picture's ready copy)
    const s = L.scale ?? 1, w = iw * s, h = ih * (L.scaleY ?? s); // scaleY: its own height scale (a floor painted in perspective)
    if (!(w > 0) || !(h > 0)) return; // (a picture with no size can't be drawn, and would never finish tiling)
    // Placed exactly, never on whole pixels: a layer snapped to the pixel grid stepped against the fighters and the
    // other layers as the camera glided (the background "jitter"; under the fight camera's zoom a step was 2 to 3
    // screen pixels). Tiles overlap by half a pixel so no seam shows between them.
    const y = GROUND + dy - (P.ground ?? ih) * (L.scaleY ?? s);
    const x0 = W / 2 - w / 2 + dx + (P.x ?? 0) + (L.drift ? (L.drift * t) % w : 0);
    const pic = img.held || img;
    ctx.globalAlpha = (L.alpha ?? 1) * alpha;
    if (L.shear) {
      // A floor with depth: every row slides at its own rate, `shear` more per px below the ground line and less per
      // px above it (so its far edge keeps pace with what stands on it, and the ground line with the fighters' feet).
      // One straight slant does it: each row is moved sideways in proportion to its distance from the ground line.
      const k = -L.shear * camX;
      ctx.save();
      ctx.transform(1, 0, k, 1, -k * (GROUND + dy), 0);
      ctx.drawImage(pic, 0, 0, iw, ih, x0, y, w, h);
      ctx.restore();
    } else if (L.repeat === false) ctx.drawImage(pic, 0, 0, iw, ih, x0, y, w, h);
    else for (let x = x0 - Math.ceil((x0 + W) / w) * w; x < 2 * W; x += w) ctx.drawImage(pic, 0, 0, iw, ih, x, y, w + 0.5, h);
    ctx.globalAlpha = 1;
  }

  return {
    /** kind: the moment (see the stage's crowd.on); x: where it happened, px from the stage's middle (optional). */
    react(kind, x) { if (CROWD?.on?.includes(kind)) { wantCheer = true; cheerX = x; } },
    /** cam.x, cam.y in px (the fight renderer's camera). t: the frame count, for things that flicker or drift. */
    draw(ctx, cam, t = 0) {
      if (t < lastT) {
        // The clock went back (a new game): cheers end; a one-time event carries on from where it was, never again.
        for (const l of crowdLayers) { l.cheer = null; l.next = null; }
        for (const l of layers) if (l.seq) l.seq.off += lastT - t;
      }
      lastT = t;
      camX = cam.x;
      if (wantCheer && CROWD) {
        const waits = cheerWaits(crowdLayers.map((l) => l.L.x ?? 0), cheerX, CROWD.stagger ?? 0);
        crowdLayers.forEach((l, i) => { l.next ??= t + waits[i]; });
      }
      wantCheer = false;
      for (const l of crowdLayers) {
        if (l.next === null || t < l.next) continue;
        // A cheer already past its `again` drawing jumps back to it; an earlier one carries on; otherwise it starts at
        // `from`. `under` = what was showing, for the blend.
        const run = crowdFrame(l.L, t, l.cheer);
        const under = crowdFrame(l.L, t - 1, l.cheer);
        if (run.set !== 'cheer') l.cheer = { t0: t, from: CROWD.from ?? 0, under };
        else if (run.index > (CROWD.again ?? 0)) l.cheer = { t0: t, from: CROWD.again ?? 0, under };
        l.next = null;
      }
      for (const layer of layers) {
        const { L, par, travel, canvas, shapes, dots, glow: glowImg, shade, sheen } = layer;
        const dx = -cam.x * par;
        const dy = cam.y * (L.parallaxY ?? par); // parallaxY: how much it follows the camera up (1 = fully: layers that only slide sideways)
        if (L.type === 'image') {
          // A painted piece: `scale` screen px per picture px, its picture row `ground` on the ground line (default: its
          // bottom edge), centred on the stage's middle, sliding with the camera at its parallax. `repeat` (default
          // on) tiles it sideways so no edge shows however far the camera goes. `drift`: screen px a frame it slides on
          // its own (plus = to the right; for clouds, with repeat on); `alpha`: its opacity (default 1).
          // `frames: { from, ext, count, hold }` in place of `image` makes it a moving picture: the numbered pictures
          // `<from>01.<ext>` up to `count`, each shown for `hold` game frames, looping. One not loaded yet shows the
          // last one that was drawn.
          // `x`: screen px its centre sits right of the stage's middle (default 0). `cheer`: see crowdFrame; a cheer's own
          // `ground` and `x` place its drawings, which can be another size than the calm ones.
          // `sequence` in place of both: a one-time event, see sequenceFrame; `fade` = frames one clip blends into the next.
          if (L.sequence) {
            const S = L.sequence, q = layer.seq, now = sequenceFrame(S, t + q.off), fade = Math.max(0, L.fade ?? 0);
            const at = `${now.clip}:${now.index}`;
            if (at !== q.at) {
              // Load a few seconds ahead (into the next clip, or round the loop), and let a finished clip go.
              q.at = at;
              // The next clip's opening is made ready as this one nears its end.
              if (now.clip < S.length - 1 && now.index + WINDOW >= S[now.clip].count) reel(S[now.clip + 1], 0, now.clip + 1 === S.length - 1);
              if (now.clip > 0 && now.into >= fade && q.dropped < now.clip - 1) {
                for (let c = q.dropped + 1; c < now.clip; c++) { reelDrop(S[c]); const was = lastFrame.get(S[c].from); if (was) { was.standIn = false; if (was.orphan) was.close(); } lastFrame.delete(S[c].from); }
                q.dropped = now.clip - 1;
              }
            }
            const C = S[now.clip], img = frameImage(C, now.index, now.clip === S.length - 1);
            const B = now.clip > 0 && now.into < fade ? S[now.clip - 1] : null, old = B && filmNow(framePath(B, B.count - 1));
            if (old) piece(ctx, L, B, old, dx, dy, t, 1);
            if (img) piece(ctx, L, C, img, dx, dy, t, old ? (now.into + 1) / (fade + 1) : 1);
            continue;
          }
          const now = L.frames ? crowdFrame(L, t, layer.cheer) : null;
          const setOf = (n) => (n.set === 'cheer' ? { ...L, ...L.cheer } : L);
          const P = now ? setOf(now) : L;
          const img = L.frames ? frameImage(P.frames, now.index, now.set !== 'cheer') : stageImage(L.image);
          if (now?.set === 'cheer') reel(L.frames, 0); // (the calm loop restarts on its first drawing when the cheer ends)
          if (!img) continue;
          // A change of set is blended over crowd.fade frames: what showed before under, the new drawing coming up over it.
          let under = null, since = 0;
          if (now && layer.cheer && FADE) {
            const K = L.cheer.frames, end = layer.cheer.t0 + (K.count - layer.cheer.from) * Math.max(1, K.hold ?? 1);
            if (t >= layer.cheer.t0 && t < layer.cheer.t0 + FADE && layer.cheer.under) { under = layer.cheer.under; since = t - layer.cheer.t0; }
            else if (t >= end && t < end + FADE) { under = { set: 'cheer', index: K.count - 1 }; since = t - end; }
          }
          const U = under && setOf(under), old = U && filmNow(framePath(U.frames, under.index));
          if (old) piece(ctx, L, U, old, dx, dy, t, 1);
          piece(ctx, L, P, img, dx, dy, t, old ? (since + 1) / (FADE + 1) : 1);
        } else if (L.type === 'sky') {
          const g = ctx.createLinearGradient(0, 0, 0, GROUND + cam.y);
          for (const [at, col] of L.stops) g.addColorStop(at, col);
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, W, H);
        } else if (L.type === 'sun') {
          const x = W / 2 + L.x + dx;
          const y = GROUND - L.height + dy;
          const glow = ctx.createRadialGradient(x, y, L.radius * 0.6, x, y, L.radius * 3.2);
          glow.addColorStop(0, `${L.glow}aa`);
          glow.addColorStop(1, `${L.glow}00`);
          ctx.fillStyle = glow;
          ctx.fillRect(x - L.radius * 3.2, y - L.radius * 3.2, L.radius * 6.4, L.radius * 6.4);
          ctx.fillStyle = L.color;
          ctx.beginPath();
          ctx.arc(x, y, L.radius, 0, Math.PI * 2);
          ctx.fill();
        } else if (L.type === 'haze') {
          const y = GROUND - L.height + cam.y * 0.3;
          const g = ctx.createLinearGradient(0, y - L.thickness, 0, y + L.thickness);
          g.addColorStop(0, `${L.color}00`);
          g.addColorStop(0.5, L.color);
          g.addColorStop(1, `${L.color}00`);
          ctx.globalAlpha = L.alpha;
          ctx.fillStyle = g;
          ctx.fillRect(0, y - L.thickness, W, L.thickness * 2);
          ctx.globalAlpha = 1;
        } else if (L.type === 'floor') {
          const gy = GROUND + cam.y;
          const g = ctx.createLinearGradient(0, gy, 0, H);
          g.addColorStop(0, L.top);
          g.addColorStop(1, L.bottom);
          ctx.fillStyle = g;
          ctx.fillRect(0, gy, W, H - gy);
          // Tile seams that fan out toward the viewer.
          ctx.strokeStyle = L.line;
          ctx.lineWidth = 1;
          ctx.globalAlpha = 0.5;
          ctx.beginPath();
          const off = (((-cam.x) % L.tile) + L.tile) % L.tile;
          for (let x = off - L.tile * 4; x < W + L.tile * 4; x += L.tile) {
            ctx.moveTo(x, gy);
            ctx.lineTo(W / 2 + (x - W / 2) * 1.8, H);
          }
          for (const f of [0.25, 0.55]) { ctx.moveTo(0, gy + (H - gy) * f); ctx.lineTo(W, gy + (H - gy) * f); }
          ctx.stroke();
          ctx.globalAlpha = 1;
          ctx.fillStyle = L.line;
          ctx.fillRect(0, gy - 1, W, 2);
          if (L.sheen) {
            // The low sun lying on the stone: a soft band of light on the floor under it.
            const sx = W / 2 + L.sheen.x - cam.x * (L.sheen.parallax ?? 0);
            const r = L.sheen.radius;
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.drawImage(sheen, 0, r, r * 2, r, Math.round(sx - r), gy, r * 2, r * 0.35); // its lower half, flattened onto the floor
            ctx.restore();
          }
          // The floor is drawn last, over everything behind it, so it carries the braziers' pools of light (the
          // lower half of a glow, flattened) and the vignette's shade itself.
          for (const o of layers) {
            if (o.L.type === 'torches') {
              const T = o.L, width = W + o.travel * 2, pr = T.radius * 1.2;
              ctx.save();
              ctx.globalCompositeOperation = 'lighter';
              let n = 0;
              for (let x = T.offset ?? 0; x < width; x += T.spacing, n++) {
                const px = x - cam.x * o.par - o.travel;
                if (px < -pr || px > W + pr) continue;
                ctx.globalAlpha = 0.82 + 0.1 * Math.sin(t * 0.21 + n * 1.7) + 0.08 * Math.sin(t * 0.47 + n * 2.9);
                ctx.drawImage(o.pool, 0, T.radius, T.radius * 2, T.radius, px - pr, gy, pr * 2, pr * 0.3);
              }
              ctx.restore();
            } else if (o.L.type === 'vignette' && gy < H) {
              ctx.globalAlpha = o.L.alpha;
              ctx.drawImage(o.shade, 0, gy, W, H - gy, 0, gy, W, H - gy);
              ctx.globalAlpha = 1;
            }
          }
        } else if (L.type === 'stars') {
          // Faint stars in the top of the sky, each twinkling at its own pace.
          const span = (GROUND + cam.y) * L.band;
          ctx.fillStyle = L.color;
          for (const d of dots) {
            ctx.globalAlpha = L.alpha * (1 - d.y) * (0.55 + 0.45 * Math.sin(t * 0.03 * d.speed + d.phase));
            ctx.fillRect(Math.round(d.x * W), Math.round(d.y * span), d.size, d.size);
          }
          ctx.globalAlpha = 1;
        } else if (L.type === 'torches') {
          // Braziers on posts along the railing: a flickering flame, its glow, and its light pooled on the floor.
          const gy = GROUND + cam.y;
          const width = W + travel * 2;
          let n = 0;
          for (let x = L.offset ?? 0; x < width; x += L.spacing, n++) {
            const px = x + dx - travel;
            if (px < -L.radius || px > W + L.radius) continue;
            const top = gy - L.height;
            const flick = 0.82 + 0.1 * Math.sin(t * 0.21 + n * 1.7) + 0.08 * Math.sin(t * 0.47 + n * 2.9);
            ctx.fillStyle = L.color;
            ctx.fillRect(px - 3, top, 6, L.height); // post
            ctx.fillRect(px - 11, top - 5, 22, 7); // bowl
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const gr = L.radius * flick;
            ctx.drawImage(glowImg, px - gr, top - 12 - gr, gr * 2, gr * 2);
            ctx.restore();
            // The flame: two tongues that lean and stretch.
            const lean = 2.5 * Math.sin(t * 0.17 + n * 2.3);
            for (const [col, w, h] of [[L.flame, 7, 17 * flick], [L.core, 3.5, 9 * flick]]) {
              ctx.fillStyle = col;
              ctx.beginPath();
              ctx.moveTo(px - w, top - 5);
              ctx.quadraticCurveTo(px - w, top - 5 - h * 0.6, px + lean, top - 5 - h);
              ctx.quadraticCurveTo(px + w, top - 5 - h * 0.6, px + w, top - 5);
              ctx.closePath();
              ctx.fill();
            }
          }
        } else if (L.type === 'motes') {
          // Dust and embers adrift in the evening light: they rise slowly, sway and wrap around.
          const width = W + travel * 2;
          const tall = GROUND * L.band;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = L.color;
          for (const d of dots) {
            const x = (((d.x * width + t * L.drift * d.speed + dx) % width) + width) % width - travel;
            const y = GROUND + cam.y - ((((d.y * tall + t * L.rise * d.speed) % tall) + tall) % tall) + 6 * Math.sin(t * 0.02 * d.speed + d.phase);
            if (x < -4 || x > W + 4) continue;
            ctx.globalAlpha = L.alpha * (0.5 + 0.5 * Math.sin(t * 0.05 * d.speed + d.phase));
            ctx.fillRect(Math.round(x), Math.round(y), d.size, d.size);
          }
          ctx.restore();
        } else if (L.type === 'vignette') {
          // The edges of the screen fall into shadow, so the eye stays on the middle.
          const gy = Math.min(H, GROUND + cam.y);
          ctx.globalAlpha = L.alpha;
          ctx.drawImage(shade, 0, 0, W, gy, 0, 0, W, gy);
          ctx.globalAlpha = 1;
        } else if (shapes) {
          ctx.save();
          ctx.translate(dx - travel, dy);
          ctx.fillStyle = L.color;
          for (const p of shapes) ctx.fill(p);
          ctx.restore();
        } else if (canvas) {
          ctx.drawImage(canvas, dx - travel, dy);
        }
      }
    },
  };
}
