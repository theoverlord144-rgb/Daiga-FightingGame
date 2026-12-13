# Moon Cycle: Avner's Rite Cashout (Dec 11)

## What changed

- **R+H is Avner's Cashout, Moon Cycle.** It only comes out with all 5 Rite bars full. Like every Cashout it costs 3 bars and drops his maximum by 1 for the rest of the round. It resets his moon to Dark Moon. Holding a direction doesn't stop it. Pressing R or H a frame early still works.
- **The move plays the brief's art.** He holds the ready stance through the Cashout freeze, bolts through the opponent, spins, and skids out the far side. Then the moon forms, gets cut and bursts. All eight drawings and all six effect layers are placed frame by frame from the brief's `moon_cycle.json`, so the game matches the preview. Side by side with `avner_mooncycle_v2_fx3_60fps.mp4`, the body, trails, dust, blade arcs and moon land in the same places on the same frames.
- **He ends about 277 px forward** (the brief's 1,019 px at his game size), past the opponent. Once he's back in idle he turns to face them.
- **The rules (placeholders for you to tune):**

| | Frames (after the freeze) | Notes |
| --- | --- | --- |
| Ready stance | 1-17 | Invulnerable to strikes and throws through the dash (to frame 22) |
| Swipe | 18-22 | 400 damage, holds them in place: 45 frames of hitstun, no pushback |
| Skid | 23-42 | No body collision from the bolt to the end, so he passes through |
| Moon burst | 35-36 | 1,800 damage, hard knockdown, on the moon |
| Can act | 43 | |

## Decisions and why

- **Invulnerable through the dash.** The brief doesn't say either way. A Cashout that gets stuffed on the way in feels bad, and Lunar's Advent works the same way.
- **The burst fires whether or not the swipe hit.** It's tied to the moon.
- **The one frame of moon still fading over his idle (tick 43) is dropped.** The burst is drawn as part of his move, and the move is over by then.
- **Pressing R a frame before H:** that used to start his normal Rite and spend a bar first, which left too few bars for the Cashout. Now the swap to the Cashout gives that bar back. This is a general rule: any two-button move taking over a one-button Rite move refunds the bar.

## Things that don't match the brief, or need your call

- **Range.** With the brief's suggested hitboxes, both hits land only when the opponent starts about 100 to 260 px away. Closer than that, he dashes past and the swipe and the moon both miss. At about 80 px only the swipe lands. Fixes worth trying: a hitbox on the bolt itself, or a bigger swipe. Your call in the move editor.
- **Skid to idle is a hard cut,** as the brief says. A stand-up drawing will slot in when it exists.
- **In the corner** he stops at the wall instead of travelling the full distance.

## Tests

- `tests/moon-cycle.test.js`, 6 tests:
  - it needs full bars and costs 3 bars and 1 max
  - it resets the moon
  - the chord works a frame apart either way
  - down-down + H+R is still Moonrise H
  - it's 42 frames, with the swipe and burst on the brief's ticks and the knockdown
  - it ends 276.6 px on, past the opponent, turned round
  - the drawing list matches the brief
- All 796 tests pass, `npm run build` passes, and the drawing smoke test passes.
- Filmed with `node scripts/shots.mjs <folder> mc`.

## What to play-test

- Training mode, Avner, Rite set to full: press R+H at a few distances.
- Whether the freeze length (30 frames) feels right for a Cashout.
- The damage (400 + 1,800).
- Whether it should catch point blank (see Range).
