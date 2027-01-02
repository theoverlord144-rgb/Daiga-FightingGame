# Input buffers: "it's not doing what I pressed" (Jay, Dec 31)

## What was wrong

- **Dashes had no buffer at all.** The second tap of a dash (forward-forward or back-back) had to land on the exact
  frame the fighter could act. Tapped during a landing, the end of a move, the end of another dash, or a moment too
  early for an air dash (too low, or under 6 frames after leaving the ground), it was thrown away.
- **Buttons were remembered for only 4 frames.** Pressed a little earlier than that before the fighter was free, the
  press was dropped.
- **The dash stop only let attacks out.** No jump and no second dash until its 3 frames were over.
- **A super jump (down, then up)** only counted if the up landed on the exact free frame.

## What changed

- `data/system/input.json`: `pressBuffer` 4 → 8, and a new `dirBuffer` 8: a dash double tap, or the down-up of a super
  jump, done up to 8 frames before the fighter is free still comes out on the first frame it can. One double tap gives
  one dash (the fighter remembers which tap it used).
- An air dash tapped right after jumping now comes out as soon as the height and time rules allow it.
- The shared dash stop can be cancelled into specials, supers, a jump or another dash (Augustus and Neta have their
  own dash stops, which already allowed everything but another dash; those are unchanged).
- **Newest press wins among plain normals.** With a longer memory, an older press that could not come out (a third
  light in a string, say) could have beaten the button pressed right now. It can't: the newest press is the one used.
- Jump cancels out of a move keep the old exact rule, so 2H then up is still a plain jump, not a super jump.

## Decisions

- 8 frames for both is a first guess: long enough to forgive early presses, short enough that a stray tap is
  forgotten. Both are single numbers in `input.json`.
- A back dash tapped during blockstun now comes out when the block ends. That is normal for this kind of game, but it
  is new here.

## Tests

`npm test`: 1,077 pass, 0 fail. New file `tests/input-buffer.test.js` (5 tests). Two older tests that had the number 4
written into them now follow the value in the data. `npm run build` passes.

## To play-test

- Dash right as you land from a jump, and right as an attack ends.
- Jump and tap forward-forward at once for an instant air dash.
- Dash, then jump or dash again without waiting.
- Mash buttons during a landing and check nothing unwanted comes out.
