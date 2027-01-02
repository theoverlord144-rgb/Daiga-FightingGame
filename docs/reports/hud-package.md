# The new HUD and the camera scale (Dec 31)

Jay's HUD package (`data/ui/Daiga_HUD_Full.zip`, unpacked to `data/ui/hud/`), `HUD_Brief.md` and
`Camera_Scale_Brief.md`.

## What changed

- **The fight HUD is drawn from the package**, by the brief's draw order and `hud_layout.json` alone: portraits in
  the two windows (the select screen's close-ups, cropped on the face), the top frame, health, Rite cells, the Absolve
  flame, a lantern per round won, the Devotion meter as one bar with its stock number, the timer and names in the
  brush font. `src/render/hud.js` was rewritten; the old health frame, Rite bar, bronze Devotion meter, plasma timer,
  round dots and Absolve diamond are no longer drawn.
- **Health** is white, the damage just taken red behind it, anchored at the timer end. Under a quarter it turns warm.
- **Rite cells**: as many as the character has (Avner 5, others 3), filling from the socket outward; the one
  refilling grows across; a cell lost to a Cashout is dark and crossed; while Riteful the lit cells flash and the word
  RITEFUL shows past the last cell.
- **Absolve flame**: full while unused, the burst when used, then the level for how far the gauge has come back, with
  the surges and the flare. Since Absolve only comes back at the next round, in play it goes full, burst, smallest
  flame, then flare at the new round. It is drawn dim while there is not enough Devotion to pay for it.
- **Lanterns** are the round markers: unlit, the lighting animation once when a round is won, then burning.
- **Character gauges** (Augustus's rods, War'Teun's Resonance and Wiretap, Khai'ro's bracelet, the Moon line) sit in
  the free area beside the Devotion meter, as they were drawn before. The Awakening name sits under the top bar's
  outer end.
- **Combo counter** moved to the brief's anchor: big number, small HITS after it.
- **Camera**: rest zoom 0.85 to 0.9257 (a standing fighter is 60% of the screen's height). The floor line moved from
  0.895 to 0.9056 of the screen's height (the brief's y 978 for Sheol Circuit).

## Later the same day (Jay)

- **Fighters are in front of the HUD.** The bars are now drawn right after the stage, under the fighters and their
  effects, so a jumping fighter passes over the top bar. Only COUNTER / WITNESS and the round banners stay on top.
- **55% instead of 60%**: rest zoom 0.8486 (a standing fighter is 594 px of 1080). The floor line stays at 978.

## Decisions

- **One floor line for every stage.** The brief gives Sheol Circuit 978 and Desert Market 923. The engine has one
  floor line for all stages, and Sheol's cannot go higher, so every stage uses 978. Desert Market's feet therefore sit
  55 px lower than its brief's picture. A floor line per stage is a bigger change; say if you want it.
- **The widest zoom, start distance and maximum distance are unchanged**, as the brief says.
- Names with a mark the brush font does not have (WAR'TEUN, KHAI'RO) fall back to the plain font.
- The brief's known limits stand (warm glow in the frame, clean Devotion gradient, the mark in lit Rite cells).

## Tests

`tests/hud.test.js` (the package is whole; the flame plays the brief's segments). `tests/movement-baseline.test.js`
pinned the old rest zoom in two places: changed to the new number. `npm test` 1065 pass, `npm run build` passes,
`draw-smoke` passes.

## Seen and not seen

Seen on the real screen (Edge, 1920 x 1080): the HUD at full health on Sheol Circuit, Desert Market and Dusk Terrace.
Not seen: health going down, the red trail, the combo counter in its new place, the flame burst, a lantern lighting,
Rite cells refilling, the Riteful flash.

## Left over

- Training mode's input history and frame bar were placed for the old HUD; the history columns now start just under
  the top bar's lower edge. They may want moving.
- The old HUD art in `data/effects/` (health-frame, rite-bar, devotion-*, timer-frame) and its blocks in
  `effects.json` are no longer used. One old test still checks the Devotion pieces exist, so they are left in place
  until Jay says cut.
- `data/ui/hud/font/` is a second copy of the brush font; the game uses `data/ui/fonts/daiga/`.
