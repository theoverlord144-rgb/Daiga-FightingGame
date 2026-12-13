# Avner: Riteful Air Crescents (Dec 12)

Jay's brief and art: `data/characters/avner/Avner_RitefulAirCrescents/` (unpacked from
`Avner_RitefulAirCrescents.zip`; `Riteful_Air_Crescents_Brief.md`, `riteful_air_crescents.json`). Tests:
`tests/riteful-air-crescents.test.js`.

## What changed

- **j.236 + L, M or H while Riteful** plays the new move: coil (6 ticks, the tell), up-swipe, blade high, down-slash,
  16 ticks in all, a crescent thrown on ticks 9 and 16. Then he holds the follow-through pose until a button or the
  ground. Not Riteful, j.236 is the normal Twin Crescents, unchanged.
- **Placement from the JSON.** `node scripts/riteful-air-crescents-prep.mjs` cuts the body (`sheets/rwc-body.png`,
  `rwc-hold.png`), seven effect sheets and the crescent. The brief measures from his hip; the game's hip point was
  found from his gold chest clasp, which is where all his air attacks are lined up (6 px forward, 58 px up from his
  position). The Waning and Air Crescents tools now share one cutter (`scripts/place-cells.mjs`); the Waning sheets
  came out byte for byte the same.
- **Effects:** the flare and the swipe glints follow him; the air-burst rings and the swipe glints left behind stay
  where his hip was (ticks 6 / 13, 9 / 16). Rings behind him, the rest in front, all drawn as light.
- **The crescents** (projectiles `rfCrescentA`, `rfCrescentB`): forward and down at 35 degrees, spinning 22.5 degrees a
  tick (the other way when he faces left), growing in at 45% then 72%, looping cells 1-3, and fading through cells 4-5
  (still spinning) when they hit, reach the end of their range or touch the floor.
- **New general rules:** a state can remember button presses for its whole length (`bufferAll`), and projectiles can
  `spin` and `grow` (drawing only).

## Size fix (same day)

Jay: "he becomes extremely small when he does it". The brief says its art is drawn at the 700 px idle's scale, but it
is really drawn 1.6 times smaller (measured on his face, earring and moon clasp against Riteful Waning's idle
reference, which is truly 700). Everything from the brief is now multiplied by 1.6: the drawings, effects, crescent,
their placement, his rise and the crescents' speed and size. Numbers below are after the fix.

## Slowed 30% (same day)

Jay: "a bit too fast, slow it down about 30%". Each brief tick now lasts 1.3 game frames (tick t starts on frame
round((t - 1) x 1.3)): the move is 21 frames (was 16), the crescents come out on frames 11 and 21, his drawings hold
8 / 4 / 5 / 4, every effect starts and holds on the stretched ticks, and his rise is spread over the longer time (same
height). The hold hangs 5 frames and takes a button after 8. The crescents' own flight, spin and speed are not slowed.
The tool's `SLOW` sets it.

## Values I chose

- **Pops:** his height follows the preview's `hip_dy_preview` exactly, as a fresh vertical speed each tick (gravity off
  through the 16 ticks), so he sinks 4 px in the coil, rises 37 px by tick 11 and 69 px by tick 17, whether he was
  rising or falling when he started. The brief suggested two single pops tuned by hand; following the preview tick
  by tick matches it exactly instead. Say if you want it as two plain kicks of speed.
- **The hold:** he hangs at the top for 4 ticks (as in the preview), then falls with normal gravity. A button counts
  from 6 ticks in; pressed earlier, it is kept and comes out then (tick 18 press = tick 23, tested). Attack buttons
  give that air normal; jump and air dash work if he has them. Landing ends it in his normal landing.
- **Crescents:** each 280 damage, 16 hitstun, 10 blockstun, hit pause 7 (the normal Twin Crescents' numbers), hitbox
  about 46 game px round the centre (the brief's 105 px x 1.6).
- **Range:** the normal one's (630 px of travel = 59 frames at the faster speed), though at its angle a crescent usually reaches the floor
  first.

## The three open design calls

1. **The swipes have no hitbox:** done; only the crescents hit.
2. **A crescent hit pops the opponent up** (launch / air hit 7 px a frame straight up, 30 frames before they can tech):
   done, flagged. They rise about as high as he does.
3. **Once per jump:** done, flagged. It keeps the normal j.236's once-per-jump rule.

## Tests

- `npm test`: 789 pass (5 new). `npm run build` passes, and the drawing check runs every character clean.
- Filmed with `node scripts/shots.mjs <folder> rwc-` (`rwc-right`, `rwc-left`, `rwc-hit`, a still every tick). Facing
  left, both crescents fly forward and down from him and spin the other way. No video tool on this machine, so the
  stills were checked against the JSON, not the preview video.

## To play-test

1. Rite Cancel, jump, j.236: does it match the preview, rising and falling?
2. Is the hold right? Does a button come out when you expect?
3. Do the crescents leave the opponent at a good height for the follow-up?
4. Damage, hitstun, range, hitbox size: all first guesses.

## Known gaps (from the brief, not fixed)

- The blade changes hands between drawings; the coil cuts straight to the up-swipe.
- No hit burst for the crescents (the usual projectile spark plays, then the fade), no sound.
- The crescent's fade is short.
