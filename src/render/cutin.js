// CUTIN: a super's full-screen film (Jay, Jan 1: Augustus's Full Circuit). Drawing only: the game is already frozen by
// the move's superFlash; this only decides what covers the screen during that freeze. A character's art.cutins names
// the film per move: { <state>: { video, flash, title, cap, y } } (video = a file in data/characters/<id>/cinematic/,
// flash = frames of white before and after, title = the move's name written over it in the brush font).
let URLS = {};
try { URLS = import.meta.glob('../../data/characters/*/cinematic/*.{mp4,webm}', { eager: true, query: '?url', import: 'default' }); } catch { /* plain Node */ }

/**
 * What covers the screen on frame t of a freeze `total` frames long (pure). white = how strong the white is (0 to 1),
 * film = whether the film shows, time = the film's own time in seconds, title = how strong the title is.
 */
export function cutinFrame(t, total, C = {}) {
  const flash = C.flash ?? 3, fade = C.fade ?? 5;
  if (t < 0 || t >= total) return { white: 0, film: false, time: 0, title: 0 };
  if (t < flash || t >= total - flash) return { white: 1, film: t >= flash, time: Math.max(0, t - flash) / 60, title: 0 };
  const into = t - flash, left = total - flash - 1 - t;
  return { white: Math.max(0, 1 - (into + 1) / (fade + 1)), film: true, time: into / 60, title: Math.min(1, into / 12, left / 6) };
}

export function createCutin(ctx, brush) {
  const films = new Map(); // url -> <video>
  let on = null; // { C, id, total, video, lastT, still }
  const urlOf = (id, file) => { const k = Object.keys(URLS).find((u) => u.endsWith(`/characters/${id}/cinematic/${file}`)); return k ? URLS[k] : null; };
  function filmOf(id, file) {
    const url = urlOf(id, file);
    if (!url || typeof document === 'undefined') return null;
    if (!films.has(url)) {
      const v = document.createElement('video');
      v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
      films.set(url, v);
    }
    return films.get(url);
  }
  const stop = () => { if (on?.video) { try { on.video.pause(); } catch { /* nothing to stop */ } } on = null; };
  return {
    /** Once per game frame: start the film of a move whose super flash began; get the fighters' films ready. */
    track(game, world) {
      if (!world) return;
      for (const def of world.chars) for (const C of Object.values(def.art?.cutins ?? {})) filmOf(def.id, C.video); // loaded ahead
      for (const c of game.cues) {
        if (c.type !== 'superflash') continue;
        const def = world.chars[c.p], C = def.art?.cutins?.[game.players[c.p].state];
        if (!C) continue;
        stop();
        on = { C, id: c.p, total: c.frames, video: filmOf(def.id, C.video), lastT: -1, still: 0, began: false };
      }
      if (on && !game.cues.some((c) => c.type === 'superflash') && !(game.flash > 0)) stop(); // the freeze is over
    },
    active: () => !!on,
    /** Over everything, the HUD too. */
    draw(game, W, H) {
      if (!on) return;
      if (!(game.flash > 0) || game.flashBy !== on.id) { stop(); return; }
      const t = on.total - game.flash, f = cutinFrame(t, on.total, on.C), v = on.video;
      if (v && !on.began) { on.began = true; try { v.currentTime = 0; v.play()?.catch?.(() => {}); } catch { /* shown without the film */ } }
      ctx.save();
      if (f.film) {
        ctx.fillStyle = '#0a0612';
        ctx.fillRect(0, 0, W, H);
        if (v && v.readyState >= 2) {
          // the film runs by itself in real time; it is held when the game is (a pause), and pulled back if it strays
          if (t === on.lastT) { if (++on.still > 3 && !v.paused) v.pause(); }
          else { on.still = 0; if (v.paused && !v.ended) v.play()?.catch?.(() => {}); }
          if (Math.abs(v.currentTime - f.time) > 0.3 && f.time < (v.duration || 1e9)) { try { v.currentTime = f.time; } catch { /* keeps playing */ } }
          const k = Math.max(W / v.videoWidth, H / v.videoHeight), w = v.videoWidth * k, h = v.videoHeight * k;
          ctx.drawImage(v, (W - w) / 2, (H - h) / 2, w, h);
        }
        on.lastT = t;
        if (on.C.title && f.title > 0) {
          const cap = on.C.cap ?? 64, y = on.C.y ?? H - 56, x = W / 2 - (1 - f.title) * 40;
          ctx.globalAlpha = f.title;
          if (!brush?.write(on.C.title, x, y, { cap, align: 'center', color: on.C.color ?? ['#fff6c8', '#ffc83a'], outline: on.C.outline ?? { color: '#1a1006', px: 4 } })) {
            ctx.font = `800 ${cap}px Impact, system-ui`; ctx.textAlign = 'center'; ctx.lineWidth = 6; ctx.strokeStyle = '#1a1006'; ctx.fillStyle = '#ffd24a';
            ctx.strokeText(on.C.title, x, y); ctx.fillText(on.C.title, x, y);
          }
          ctx.globalAlpha = 1;
        }
      }
      if (f.white > 0) { ctx.globalAlpha = f.white; ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H); }
      ctx.restore();
    },
  };
}
