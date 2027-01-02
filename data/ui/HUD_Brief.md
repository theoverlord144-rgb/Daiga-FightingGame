# Daiga HUD: full package

Everything needed to draw the fight HUD. All positions are in `hud_layout.json`, measured in a **2720 x 1536 HUD space**. Scale every piece and position by `screen_width / 2720` (0.7059 at 1920 wide). The top bar is placed from the top of the screen. The Devotion meters are placed from the bottom: use their `y_from_bottom`.

`hud_test_sheol.jpg` and `hud_test_market.jpg` were drawn from this package alone, using only the json and the pieces, so they show what a correct build looks like.

## Draw order
1. Portrait backing colour and the portrait, inside each portrait polygon
2. `pieces/frame_top.png` (its portrait windows are transparent holes)
3. Health: `pieces/hp_fill.png`, tinted
4. Rite cells
5. Absolve flame (additive)
6. Vigil lanterns
7. `pieces/devotion_frame_p1.png` / `_p2.png`, then `pieces/devotion_fill.png`
8. Text: timer, names, Devotion stock number, combo counter

Player two uses the same sprites flipped left to right wherever the json says `flip_x`. The frame pieces are not flipped: they are already whole.

## Health
- `hp_fill.png` is a white bar the exact shape of the trough. Tint it: health `colours.hp_health`, recent damage `colours.hp_recent_damage`.
- Health is anchored at the end nearest the timer and drains from the outer end. Draw the damage-coloured part first at its length, then the health part over it.
- The empty trough is already painted dark in the frame.

## Rite cells
- `rite_cell_lit.png` and `rite_cell_empty.png`, one sprite each, placed at `p1_slots` / `p2_slots`.
- Slot 1 is next to the Absolve socket and the slots run outward. Draw only as many slots as the character has (3, 4 or 5): empty sprite for an unfilled cell, lit sprite for a filled one.
- Cells fill from slot 1 outward.

## Absolve flame (`absolve_flame/`)
- Additive blend. Place the cell's anchor (the flame's base) at `anchors.absolve_socket_pN.flame_anchor`, scaled by `flame_scale` times the HUD scale.
- 5 ticks per frame at 60 ticks a second.

| Segment | Use |
|---|---|
| `full_loop` | Absolve ready. Loop. |
| `burst` | Once, when Absolve is used. |
| `level1_loop` to `level4_loop` | Recharging: 0-20%, 20-40%, 40-60%, 60% and up. Loop. |
| `surge_1_to_2`, `surge_2_to_3`, `surge_3_to_4` | Once, when recharge passes 20%, 40%, 60%. |
| `surge_4_to_5_flare` | Once, when Absolve is back. Then `full_loop`. |

## Vigil lanterns (`vigil_lantern/`)
- Normal blend. Centre each on `anchors.vigil_lanterns_pN.centres`, scaled by `scale` times the HUD scale. The first vigil won lights the lantern nearest the centre.
- `unlit/01.png` until won; `lighting/` once (25 frames, 5 ticks each); then `lit_loop/` (8 frames, 5 ticks each).

## Devotion meter
- One unsegmented bar. `devotion_fill.png` fills from the outer screen edge toward the centre: show the outer fraction of the sprite.
- The stock number goes in the tab, at `anchors.devotion_stock_pN`.
- `anchors.character_gauge_pN` is the free area beside each meter for that character's own gauge. Nothing is drawn there yet.

## Text (`font/`)
The Daiga brush font, with its own `font.json` and brief. Sizes and positions are in `anchors`: timer (two digits, fixed width, centred), names (left-aligned for player one, right-aligned for player two), stock numbers, combo counter with the word HITS.

## Known limits
- The frame keeps a warm glow near the timer end of each health bar. It is painted into the frame, so it stays when the bar is empty.
- The Devotion fill is a clean gradient rebuilt from the painting's colours, not the painted texture.
- Lit Rite cells keep a faint diagonal mark in the middle where the lightning bolt was painted out.
- Names are plain white and are hard to read on a bright stage. Give them a dark outline or shadow in the engine.
