// Which song plays where. Pure: the list is data (data/system/music.json), the player is music.js.
//
//   screens: screen name → song id (menus)        battle: the songs offered on stage select, the first is the default
//
// A fight or training plays the song picked on stage select (`params.song`), else the last one picked, else the
// first battle song. A screen with no entry (the box editor) is silent.

const BATTLE_SCREENS = ['versus', 'training'];

/** The battle songs as { id, name }, in the order of `battle`; ids with no song entry are left out. */
export function battleSongs(cfg) {
  return (cfg.battle ?? []).map((id) => cfg.songs.find((s) => s.id === id)).filter(Boolean);
}

/** The id of the song for a screen, or null for silence. */
export function songFor(cfg, screen, params = {}, lastPicked = null) {
  const known = (id) => (cfg.songs.some((s) => s.id === id) ? id : null);
  if (BATTLE_SCREENS.includes(screen)) return known(params.song) ?? known(lastPicked) ?? battleSongs(cfg)[0]?.id ?? null;
  return known(cfg.screens?.[screen]);
}

/**
 * The menu sound for one step's presses, or null. `kind` is what the screen says about itself (`menuSounds`):
 * false = not in a menu; 'title' = the title's PRESS ANY BUTTON prompt (only the title confirm sound); otherwise the
 * directions that move something there ('ud', 'lr', 'udlr'; true = all four). Back wins over confirm (Esc is both
 * back and start), confirm over a move.
 */
export function menuSound(kind, menu) {
  if (!kind) return null;
  const any = (f) => menu.some(f);
  if (kind === 'title') return any((m) => m.confirm || m.start) ? 'titleConfirm' : null; // any button that passes the prompt
  if (any((m) => m.back)) return 'back';
  if (any((m) => m.confirm || (m.start && !m.escape))) return 'confirm';
  const dirs = kind === true ? 'udlr' : kind;
  const on = { u: 'up', d: 'down', l: 'left', r: 'right' };
  return any((m) => [...dirs].some((d) => m[on[d]])) ? 'scroll' : null;
}
