# Toyle: new idle and walks (Dec 10)

**What changed.** Toyle stands and walks in the restyled drawings from `Toyle_Base_Movement_Restyled.zip` (unpacked
into `data/characters/toyle/raw/base-movement-restyled/`, zip beside it). They replaced the first set the same day;
the first set's raw files were removed (still in git history).

- **Idle:** your five breath drawings played 1 2 3 4 5 4 3 2 with your holds (8 5 5 4 8 4 5 5 = 44 frames).
- **Walk forward:** F1, FN, F2, F3, then idle 1, 6 frames each (30 a loop; owner, later Dec 10: was 4 each).
- **Walk back:** B1, BX, B2, B3, then idle 1, holds 6 5 6 6 5 (28 a loop).

**How the feet stay planted.** Your brief says he moves in steps, not at a steady speed. Each drawing keeps its
place on your canvas, and on the first frame of each drawing he steps by exactly the brief's x_offset (one frame of
movement, then still). His hurtbox and pushbox move with him, as the brief asks. One scale for everything: his top
of the breath is 185 game px tall (owner, later Dec 10: 205 was too big; Avner is 190), so 1 drawn px = 0.135 game
px. His 5H and 6H sheets were recut at the same size, and their hit / hurt boxes, reach and 6H's forward step shrunk
with him (x 185 / 205). His walk is about 42 px a loop forward (1.4 px a frame) and about 55 px a loop back (2.0).

**Two small engine rules (general, any character can use them):**
- `stopAt` on a state: letting go of the stick only drops to idle as a new drawing would start, so the drawing on
  screen finishes first (your "let the current frame finish"). Anything else (crouch, jump, attacks, walking the
  other way) still comes out at once.
- `when: { looped: true }` on a timeline event: it only fires once a looping state has come round. The step from the
  loop's last drawing back to its first uses it, so starting a walk from idle starts on F1 / B1 with no jump.

**My calls.** The anchor is the idle's middle on the floor. Stopping mid-loop shows the idle where he stands, so
stopping on F2 / F3 or B2 / B3 can shift the picture a few px (the brief only promises a seamless stop on the idle
drawing). The old sheets (`idle.png`, `walk.png`, `walk-back.png`) stay on disk, unused.

**Tests.** `tests/toyle.test.js`: every drawing shows, the idle holds, his position on every frame of two loops of
each walk matches the brief's offsets, and stopping finishes the drawing without moving. All 775 tests pass;
`npm run build` passes.

**To play-test.** Walk forward and back and watch the planted boot: it should not slide. Tap forward briefly (he
plays F1 for 4 frames and stands). Check the walk speeds feel right; they come straight from the drawings, so a
faster walk means bigger steps in the drawings or shorter holds.

Cut again with `node scripts/avner-canvas-prep.mjs toyle`.

## Dashes (later Dec 10)

From `Toyle_Dashes.zip` (unpacked into `raw/dashes/`), cut by `node scripts/avner-canvas-prep.mjs toyle-dash` at the
same size as the idle.

- **Forward dash** (the low shoot): drop 2, launch 2, shoot 8, pull-up 4, recover 4 = 20 frames, then one frame of
  idle as he steps to the brief's end point. He moves by the brief's offset on every frame, so his boxes follow the
  drawing; at the pull-up he moves back about 12 px, as drawn. About 70 px in all.
- **Back dash** (the hop): push-off 2, air 6 (raised by the brief's lift in the drawings themselves), touchdown 2,
  land 5 = 15 frames, then one frame of idle. About 62 px back.
- **Your suggested defaults, used as they are:** the forward dash cancels into attacks and jumps from the pull-up
  (frame 12). The back dash is invulnerable on its first 6 frames, then can't be thrown on frames 7-8 (the rules keep
  him on the ground during the hop, so lows still hit him there).
- **No dash skid** for Toyle: the shared rule that slides a dash on a bit after it ends would add distance the
  drawings don't show.

To play-test: dash both ways next to Avner, check the boots don't skate, and try a 5H out of the forward dash's
pull-up.

**Later Dec 10 (owner):** the forward dash goes 3 times as far (about 210 px; Avner's is 197) and the back dash twice
as far (about 124 px), every offset scaled together as the brief allows. The drawings were spaced for the shorter
distances, so the boots now slide a little, and the forward dash's launch covers about 100 px in one frame. The forward
dash draws three warm afterimages behind him from its launch on (`art.afterimages.dashF`, the same system as Avner's
j.S). Film: `node scripts/shots.mjs <folder> ty-dash`.

**Later again (owner: one afterimage; the camera jerked when he dashed):** the camera follows the fighters, and the
brief's per-frame steps (100 px in one frame at the launch, 35 px back at the pull-up) made it jump. Both dashes now
glide on a smooth curve instead: fast out of the drop, easing to a stop, never stepping back, same totals (about 210 px
forward, 124 back), at most 27 px a frame. The drawings showed no visible pops when filmed. One afterimage, 4 frames
behind him.

## Crouch and jump (Dec 10)

From `Toyle_Crouch_Jump.zip` (unpacked into `raw/crouch-jump/`), cut by `node scripts/avner-canvas-prep.mjs toyle-cj`
at his one size (the jump on its taller canvas, lined up on its own ground line).

- **Crouch:** the going-down drawing for 3 frames, then the breathing loop 1 2 3 4 5 4 3 2 with your holds. Standing
  up shows the going-down drawing for 3 frames over idle (drawing only: he can act at once, as before). Releasing down
  during the going-down frames shows the same 3 standing-up frames (close to "straight back up from it").
- **Jump:** the pre-jump drawing on the 3 pre-jump frames. In the air the drawing is picked by his vertical speed
  (the brief's other option, so forward, back, super and air jumps all work): rising faster than 6 px a frame = rise,
  down to -4 = top, else fall. On a plain jump that is the brief's 0.33 / 0.62 of the air time.
- **Landing:** the landing drawing for the 3 landing frames plus 1 more over idle (your 4) without making his landing
  a frame longer.
- **In your drawings (not changed):** the rise drawing has dark specks around it and the fall drawing a red fringe at
  the hair and the front hand. They didn't show at game size in my pictures; say if they should be cleaned.

Film: `node scripts/shots.mjs <folder> ty-cj`.

## Air dashes, and the camera during his walk (Dec 10)

**Air dashes** (`Toyle_AirDashes.zip` in `raw/air-dashes/`, cut by `node scripts/avner-canvas-prep.mjs toyle-air` on
the jump canvas):
- **Forward:** the burst for 3 frames (nudging forward and up), then the tackle for 12 frames at an even speed with no
  gravity (your 650 drawn px, about 88 game px; about 92 px with the burst). 15 frames in all.
- **Back:** the pull-back for 3 frames, then the drift for 10 (your 520, about 70 px back). 13 frames.
- Then gravity returns and he shows the fall drawing until he lands (the landing drawing as usual). The shared air
  dash rules are unchanged: one per jump, available a few frames after leaving the ground, attacks from frame 5, and
  30% of the dash speed carried into the fall.
- These distances are shorter than the shared air dash (about 210 px), as your brief gives them.
- Effects: every character's air dash already plays the game's air dash burst and speed trail, so his does too. Your
  brief's own speed-line sheet was not in the zip; when it comes it can replace those for him.

**Camera:** his walk moves in sudden steps (so the boots stay planted), and the camera snapped to every step. The
camera now glides sideways toward the fighters' midpoint (30% of the way each game frame; `camera.json` `follow`,
1 = the old snap) and still snaps for anything over 200 px (a reset, a new round). This is drawing only and applies to
everyone; smooth movers barely notice it.

Film: `node scripts/shots.mjs <folder> ty-air`.

**Later (owner):** both air dashes go 40% further (every sideways speed x1.4, same timing): about 129 px forward and
98 px back.

## Standing normals (Dec 10)

`Toyle_Standing_Normals.zip`, unpacked into `raw/standing-normals/`, cut by `node scripts/avner-canvas-prep.mjs toyle-normals`.
The drawings carried a faint haze of specks around him, which the cutter now clears (`speck`). The effects are whole canvases
on black, cut on the same anchor (`canvasFx`).

| Move | Drawings (holds) | Hits | Notes |
|---|---|---|---|
| 5L Knife Flurry | chamber 2, forehand 3, backhand 3, chamber 3 | forehand (frames 2-4), backhand (5-7) | Pressing L again late in the backhand (frames 6-8) plays the forehand and backhand again as one more hit (`5L2`). Pressing earlier would cut the backhand's own hit, so the window opens after it. |
| 5M Cord Knife | 5 / 2 / 4 / 3 / 4 / 3 | thrown knife (7-10, reaches 277 px), swipe down (14-17, about 105-155 px) | The two hits can't both reach the same spot, so the knife yanks them in to 130 px on hit (as the yank drawing shows), and the swipe follows. On block, or up close, only one lands. |
| 5H Lunging Thrust | 8 / 5 / 4 / 6 | thrust (8-12, reaches 224 px) | Replaces the High Side Kick. |

The effects are the streak and the rope trail and impact for 5M, and the streak for 5H. They are additive, play their holds 1/1/2/2/3/3, follow him and freeze in hit-stop.
The hit sparks are the game's own. Gatlings: 5L > 5M / 5H, 5M > 5H, 5H > 6H. Damage, stun, pushback and boxes are my
first guesses. Film: `node scripts/shots.mjs <folder> ty-5` (ty-5L, ty-5M, ty-5H).

**Later (owner):** every knife hit shows the slash hit (cut directions by eye: forehand slightly down, backhand slightly up, throw and thrust level, the swipe straight down). Your editor change to 5M (the throw box reaching back along the rope) is kept, so both 5M hits now land at mid range too.
