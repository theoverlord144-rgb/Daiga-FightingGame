# Riteful stinger (Jay, Dec 17)

## What changed
When a fighter starts a Riteful move (a special done during the Riteful window after a Rite Cancel), their close-up
portrait, the one from the roster tiles on character select, pops up in a slanted panel on their own side of the screen.
Player 1's shows on the left and Player 2's on the right, mirrored so the face looks toward the middle. The panel slides
in, flashes white as it lands, holds with the portrait creeping slowly inward and a purple glow behind it, then slides
back out. It shows the word RITEFUL along the bottom. Total time: 46 frames (about 0.75 seconds).

It only draws. It changes nothing in the game, so frame data, netplay and replays are untouched.

## What I decided and why
- **Portraits:** the select screen's close-ups (`data/ui/portraits/`), framed on the same face point the roster tiles use,
  so every character works with no new art. If a character ever gets a special "stinger" drawing, it can replace these.
- **Look:** dark violet panel, purple glow, and an edge in the menu's energy colours, to match the Riteful aura and the
  slash-bar menus.
- **Height:** about the upper middle of the screen, under the health bars and above the fighters' feet.
- **Numbers** (length, slide in / out, size, crop, the word) are all in `data/system/riteful-stinger.json`, and
  `"on": false` turns it off. Every number is my first guess.

## Tests
- New `tests/riteful-stinger.test.js`: it shows only for its length, slides in, flashes once as it lands, holds, slides out,
  and every roster slot has a portrait and a face point.
- All 824 tests pass, `npm run build` passes, and the drawing smoke test (3,000 frames per matchup) runs clean.
- Checked on the real screen (Edge): Avner's Riteful Waning (Rite Cancel, then 214L) shows his portrait on the left.
  Picture: `docs/reports/riteful-stinger/avner-waning.png`.

## To play-test
- Rite Cancel, then a special, as Avner. Does the portrait show long enough? Is it in the right spot, at the right size?
- Do the same as Player 2 and check the right-hand side.
- Do you want the word RITEFUL, the character's name, or nothing?
