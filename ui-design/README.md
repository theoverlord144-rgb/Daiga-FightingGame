# Toska / Daiga: UI & UX design workspace

All of the game's menu, HUD and screen design lives here, from the first sketch to the finished piece.
The game doesn't read from this folder. When a piece is finished, its game-ready file goes into
`09_game-ready-exports/`, and from there it gets wired into `data/` (the only place the game loads art from).

## The canvas
- **The game draws at 960 × 540** (16:9), then scales up to fit the window (`src/ui/boot.js`).
- **Design at 1920 × 1080** (2×). That keeps the art sharp on big screens and halves cleanly down to 960 × 540.
- **Every menu has to work without a mouse.** Players use a gamepad, a fight stick or a keyboard. Each screen needs
  a clear "where am I" cursor, plus Confirm and Back.

## Folder map

| Folder | What goes in it |
| --- | --- |
| `00_brief/` | The UI brief, the screen list, mood boards, reference shots, screenshots of the game as it looks now |
| `01_brand/` | Logo, fonts, color palette, icon style |
| `02_design-system/` | Reusable parts: buttons, frames, cursors, popups, sliders, button-prompt glyphs (keyboard, Xbox, PlayStation, stick), icons, patterns |
| `03_screens/` | One folder per screen, each with `wireframes/` (layout), `mockups/` (full look), `exports/` (finished pieces) |
| `04_hud/` | In-fight HUD: health, Devotion meter, burst, timer, round pips, combo counter, portraits, name plates, ROUND 1 / FIGHT / K.O. text. `_current-in-game/` holds copies of today's HUD art |
| `05_characters/` | Per-fighter UI art: select icon, select portrait, HUD portrait, VS splash, name plate, win pose, results art. Copy `_template/` for a new fighter |
| `06_stages/` | Per-stage thumbnail, name card and preview for stage select. Copy `_template/` for a new stage |
| `07_motion/` | Transitions, menu and HUD animation, announcer animation, storyboards |
| `08_audio-ui/` | Menu sounds, announcer voice, music cues per screen |
| `09_game-ready-exports/` | Finished, cut, correctly sized files, ready to move into `data/` |
| `_archive/` | Old versions. Move things here instead of deleting them |

## File naming
`<area>_<thing>_<state>_v<NN>.<ext>`. For example: `hud_health-bar_p1_v03.png`, `select_cursor_p2-hover_v01.png`,
`avner_vs-splash_v02.psd`. States: `idle`, `hover`, `pressed`, `disabled`, `p1`, `p2`, `full`, `empty`.

Keep the layered source files (`.psd`, `.fig`, `.ai`, `.kra`, `.procreate`) next to their PNG exports.
Exported PNGs have transparent backgrounds unless they're full-screen backgrounds.

See `00_brief/ui-brief.md` for the screen list and the open design questions, and
`00_brief/asset-checklist.md` for every piece that has to be made.
