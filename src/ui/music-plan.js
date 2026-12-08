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
