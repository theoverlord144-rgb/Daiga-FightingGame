# Avner: Lunar's Advent (Dec 7)

Jay's brief and art: `data/characters/avner/Avner_LunarsAdvent/` (unpacked from `Avner_LunarsAdvent.zip`).
Jay: "For now it will replace the current one."

## What changed

- **236236S is now Lunar's Advent** (level 1 super, one bar). Avner dashes through the opponent with the first cut,
  skids out behind them, turns, and cuts again. Then the Moonrite he had decides the rest: nothing more at 0, 2 falling
  crescents per Moonrite at 1-3, and an explosion at 3. **All his Moonrite is spent when the super starts**, as the
  brief says.
- **Halved Moon is gone from his live file.** It is saved whole in `data/characters/_archive/avner_halved/`, and its
  tests still run against that copy, so it can come back.
- **Every hit lands on the brief's exact frame**: cuts on 32 and 45; crescents on 67/69, 75/77 and 83/85; the explosion on 91.
  The super also lasts exactly the brief's 90 / 114 / 122 / 160 frames. The 30-frame freeze is the super flash.
- **The opponent is held in place.** The first cut takes hold of them, like Khai'ro's Sky Maul grab:
  - They stay standing in their hit pose, 149 px in front of where Avner started (the brief's 550 art pixels), until
    the last hit.
  - The last hit pops them up a little into a hard knockdown.
  - Nobody else can hit them while they are held.
- **Avner ends 315 px further on, facing back at them.** That is the brief's 1160 pixels: the brief's art is drawn at
  700 px for his standing height, and the game uses 190, the same scale as his other new drawings. In the corner he
  stops at the wall.
- **Effects**, all from the brief:
  - Each cut gets the slash flash at the opponent's chest, at size 0.9, angled 0 then 10. These hits have no hit pause, as the brief asks.
  - The crescents and the explosion fall on the opponent's feet: in front of them, behind Avner, mirrored when
    Avner started on the right.
  - The explosion washes the screen white for 3 frames.
  - The opponent flashes white on every impact.
  - The dash leaves the two pale afterimages the brief describes.

## What I decided, and why

- **Blocked or missed:** he still dashes through and turns, and the second cut swings from behind, so the blocker has
  to switch their block. There are no crescents.
  - On block he is very punishable, about -40.
  - If the first cut misses but the second cut hits, the second cut knocks down.
- **Damage (mine; the brief leaves it to the design).** Cuts 900 each, crescents 330 each, explosion 800. Against
  Malik from neutral:

  | Moonrite | Damage | Halved Moon (old) |
  |---|---|---|
  | 0 | 1728 | 1706 |
  | 1 | 2263 | 2433 |
  | 2 | 2716 | 3080 |
  | 3 | 3510 | 3385 |

- **Advantage after a hit:** Avner can act 21 / 20 / 19 frames before they get up at 0 / 1 / 2 Moonrite. At 3 it is
  even, because the long Judgment pose eats the knockdown.
- **The first cut's reach** is a long box covering the whole dash, up to 330 px in front of him. Anyone it touches is
  pulled to the 149 px spot so the art lines up.
- **He is invincible** through the dash, and for the whole cinematic once the first cut hits. He can be hit again in
  the last 35 frames (lowering the blade, then the recovery pose).
- **Screen shake:** I kept the game's usual hit shake instead of the brief's exact shake. The brief's numbers are tiny
  at game scale, under 3 px for a crescent.
- **The freeze's dark background** is the game's usual super flash dimming, which is darker than the brief's 45%.
  There is no cut-in portrait yet.
- A counter hit on the first cut adds the usual 3 frames of counter hit pause, which shifts everything after it by 3.

## Engine pieces (general, in `docs/toska-format.md`)

- Move `lock`: a blockable hit that takes hold of the opponent like a grab, on the ground or in the air.
- `hold.still` keeps the held fighter where they are. `hold.pose` picks the drawing they show while held.
- Drawing only:
  - `sparkAt` puts a hit's flash a set height above the opponent's feet.
  - `slashSize` sets the slash flash's size.
  - `hitFx: "none"` turns off a hit's spark, and can be set per hit.
  - Effect `onOpponent` draws an effect from the opponent's feet; effect `wash` washes the screen white.
  - Afterimage `ghosts` show copies of chosen drawings with fading strength.

## Tests

- `tests/lunar-advent.test.js` (new, 7 tests) checks:
  - the level is picked by Moonrite and all of it is spent
  - every hit frame and the length at each level
  - the 315 px dash, the turn, and the opponent held at 149 px from 149 and from 250 px away
  - the hard knockdown, and damage rising with Moonrite
  - where the slash flashes sit and their size, and no sparks on the crescents
  - block and miss
  - the effect settings
- `tests/halved-moon.test.js` now reads the archived file.
- Full run: every test passes. `npm run build` passes.

## Files

- Body sheet `sheets/lunar-advent-new.png` (all 10 drawings). Crescent and explosion sheets `sheets/advent-crescent.png`
  and `sheets/advent-boom.png`. All cut by `node scripts/avner-canvas-prep.mjs advent`.
- The moves were written once by `scripts/lunar-advent-wire.mjs`. It refuses to run again, so edit the file by hand or
  in the editor from now on.
- Pictures: `node scripts/shots.mjs <folder> la-` gives la-0 … la-3 and la-whiff, one picture every 3 frames,
  labelled by the super's own frame so they compare with Jay's previews.

## To play-test

- Training mode, set the Moon level, then 236236S from about 150 px. Check each level against
  `previews/LunarsAdvent_*moon_60fps.mp4`.
- From farther away (up to about 330 px) the cut still catches them and pulls them in. Check that this looks all right.
- Blocked: check the cross-up second cut and how punishable it feels.
- In the corner, check where he ends.
