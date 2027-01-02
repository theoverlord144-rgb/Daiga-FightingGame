# Augustus super: Full Circuit (236236 + S)

Everything for the move: body motion, cinematic cut-in and four effect layers.

## Folders
- `motion/super_full_circuit/` : 34 body frames (`frames` black and gold, `frames_key` key colours), `super_full_circuit.json`. 71 ticks, canvas 482x724, origin (265,724). Unchanged from the motion zip; see `motion/Full_Circuit_Motion_Brief.md`.
- `cinematic/` : full-screen cut-in, 1920x1080 JPG frames at 24 frames a second, `full_circuit_cinematic.json`, and an mp4 of each cut.
- `effects/` : four additive effects, `full_circuit_fx.json`.

## Order of play
1. Ticks 0-9 gather (motion frames 01-05). Arm crackle on both forearms.
2. On frame 05: freeze the fight, 3-tick white flash, play the cinematic full screen (`main` 2.9 s, or `short` 2.2 s), 3-tick white flash, resume on frame 06.
3. Ticks 10-15 drop. Tick 16 slam (motion frame 09, the hit frame): fist burst at his fists; one floor surge from his fists to every rod on the field.
4. Tick 31 surge: rod column on every rod (and the existing rod line between two rods, rod explosion for overclocked rods).
5. Ticks 46-70 recover.

## Cinematic
Play the frame list of the chosen cut from the json by time (24 a second), scaled to fill the screen, above the HUD. No text is in the clip; draw "FULL CIRCUIT" in the Daiga font over it. The white flashes hide the change of size, so he need not be at any set spot on screen.

## Effects (all: additive blend, alpha = brightness, 2 ticks per frame, sizes already in game pixels)
| Effect | Cell | Anchor in cell | Segments | Place the anchor at |
|---|---|---|---|---|
| `arm_crackle` | 130x242 | (62,239) bottom centre | start 6, loop 10, end 5 | the elbow, rotated to point along the forearm; scale about 0.6 (mechanical arm) and 0.45 (bare arm). Play start then loop until the slam. |
| `fist_burst` | 846x346 | (423,266) | start 6, loop 10, end 6 | the floor between his fists: origin + 60 px in front. start, loop once, end = 44 ticks. |
| `rod_column` | 1087x940 | (540,841) | start 6, loop 10, end 7 | the base of the rod. start, loop once, end = 46 ticks. Loop more to hold it longer. |
| `floor_surge` | 1055x175 | (5,134) | travel 7, fade 6 | his fists on the floor. Runs to the right for 1045 px; stretch its width by (distance to rod / 1045); flip for a rod on the left. Travel takes 14 ticks, so it arrives as the columns fire. |

The anchor of `fist_burst` and `rod_column` is the centre of the floor ring, so the front of the ring draws slightly below the floor line. The column is 840 px tall and fades out at its top; scale it to 1.25 if it should leave the top of the screen.

## Known limits
- The lightning flickers at random, so the loops have no exact seam; they do not need one.
- The arm crackle needs a position and angle per gather frame; only frame 05 was placed for the preview (elbows at canvas (112,190) tilt -21 degrees, and (383,172) tilt +30 degrees).
- The cinematic leaves out the bare fist shot (fingers misdrawn). In the pull back his coat shows blue lines on the chest for a few frames.
