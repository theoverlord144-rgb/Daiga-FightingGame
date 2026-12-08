# UI / UX brief (living document)

## What the game is
An original 2D fighter on the Toska Engine. It moves at the speed of Ultimate Marvel vs. Capcom 3 and has the
combo depth of BlazBlue Central Fiction. The cast so far: **Avner** (the Lantern-Bearer), **Malik**, **Khairo**,
**War'Teun** and **Toyle**. The game's own systems need their own UI: the **Devotion** meter (4 bars), **Burst /
Absolve**, **Vow / Parry**, **Witness** counters.

## The screens that exist today (in `src/ui/screens/`)
These run now, with plain placeholder styling (system font, flat text menus):

| Screen | File | Notes |
| --- | --- | --- |
| Title | `title.js` | Main menu lives here right now |
| Character select | `select.js` | |
| Sides (P1 / P2) | `sides.js` | |
| Stage select | `stage-select.js` | Comes after character select in Versus, Versus CPU and Training |
| Fight | `fight.js` + `src/render/hud.js` | HUD: health frame, Devotion meter (bottom corners), timer, rounds |
| Training | `training-screen.js` + `src/ui/training/` | Frame meter, input history, systems readout, training panel |
| Settings | `settings-screen.js` | Controls, rounds to win, timer |

Match rules today: first to **2 rounds**, **99-second** timer, meter carries over between rounds, burst refills each round.

## Screens to design (new or restyled)
1. Boot / splash
2. Title ("press start")
3. Main menu (Versus, Versus CPU, Training, Online, Replays, Settings)
4. Character select
5. Sides
6. Stage select
7. VS / loading splash
8. Fight HUD
9. Pause menu (in-fight)
10. Round results (K.O., Time Up, Perfect)
11. Match results / rematch
12. Training mode overlays and menu
13. Settings
14. Controls / button remap
15. Netplay lobby (rollback netcode exists in `src/net/`)
16. Replays
17. Credits

## Fixed constraints
- **960 × 540 game canvas.** Design at 1920 × 1080.
- **The HUD can't hide the fight.** Keep the middle of the screen and the ground line clear. Health and timer go
  along the top, meters along the bottom corners.
- **Gamepad and keyboard first.** Every screen needs a cursor, Confirm and Back, and on-screen button prompts that
  change to match the device being used.
- **Two players at once.** Select screens need P1 and P2 cursors in different colors, both readable when they sit
  on the same tile.
- **Readable during fast play.** Health has to read at a glance, and combo and meter numbers have to read mid-combo.

## Current placeholder palette (`src/ui/screens/common.js`)
| Name | Hex | Use |
| --- | --- | --- |
| INK | `#f2ecdf` | Main text |
| DIM | `#8f86a3` | Secondary text |
| GOLD | `#ffd36b` | Highlight / selected |
| OUTLINE | `#0b0910` | Title stroke |

## Open design questions (we'll settle these together)
- [x] Visual theme: **Ember Ink**, C's ink look and palette with B's glow (see `01_brand/theme-directions/`)
- [x] Game title: **DAIGA**. Logo concept v1 (brush-slash lettering, coral to lavender energy) in `01_brand/logo/source/`
- [x] Fonts: Anton (display) + IBM Plex Sans Condensed (body)
- [x] Palette (Dec 3, from the DAIGA logo): Dusk Violet `#1b142a` base, Moon White text, Coral `#ee8581` (P1), Periwinkle `#a7b4f4` (P2), Hot Pink `#ff4f7b` damage, and the logo's coral-to-sky energy gradient for glows (`02_design-system/tokens.json`)
- [x] Menu bars: **Slash bars** (dark glass bars; selected is moon white, slides right, energy glow). Use for main, pause and settings menus. See `03_screens/03_main-menu/mockups/v1-menu-bars/`
- [ ] HUD layout: where the portraits, combo counter and burst gauge go
- [ ] Character select layout: grid, ring, or a row of portraits
- [ ] Transition style between screens
