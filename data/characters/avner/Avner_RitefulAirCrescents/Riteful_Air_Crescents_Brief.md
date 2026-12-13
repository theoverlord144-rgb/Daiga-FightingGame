# Avner: Riteful Air Crescents (j.236, Riteful version) — Brief for Claude Code

Add the Riteful version of Avner's air crescents to the Toska Engine. This zip has every body frame, every effect cell, the placement data and two preview videos. `riteful_air_crescents.json` is the source of truth for placement; this brief explains how to read it and what the move does.

Watch `previews/avner_aircrescent_fx5_slow.mp4` first. The finished move must match it.

---

## 1. What the move is

In the air, Avner coils, swipes his blade upward, holds it high for a beat, then slashes downward. Each swipe throws one spinning crescent forward and downward, and each swipe pops him upward so he can keep the combo going afterwards. After the down-slash he holds his follow-through pose until the player presses something.

- **Input:** j.236 + the existing button, only while Avner is Riteful. When he is not Riteful, the normal j.236 plays as it does now. Do not change the normal version.
- **Air only.** The first frame already has him in the air.
- **Fixed part:** 16 game frames at 60 fps. Then the hold.

### The pops

- **Tick 7** (first up-swipe frame) and **tick 14** (first down-slash frame): each sets his upward speed fresh, whatever it was before. He must gain height from each one whether he was rising or falling when the move started.
- In the preview he rises about **86 px** from the first pop and about **72 px** more from the second (game pixels; his standing height is 700). Between them, on ticks 10 to 13, he floats near the top. These are the JSON's `hip_dy_preview` values. They are a starting point for tuning, not exact physics: implement the pops as velocity, then tune until the height matches the preview.
- During the coil (ticks 1 to 6) he sinks about 10 px, so the first pop reads as a launch.
- No horizontal movement is added by the move.

### The hold

- From tick 17 he shows `frames/05_hold.png` and falls under normal gravity. In the preview he hangs for about 4 ticks at the top first.
- **He stays in this pose until the player presses a button or he lands.** There is no automatic return to his air pose.
- **Any attack button** cancels into that air normal. Jump and air dash work if he still has them.
- **Minimum hold: 6 ticks** (ticks 17 to 22) before a button counts. Buffer inputs pressed during those ticks.
- **Landing** ends the hold into his normal landing frames.

### Open design calls (flagged, use these defaults)

- **The swipes themselves have no hitbox.** The two thrown crescents are the hits. Yahushua has not said otherwise.
- **Each crescent's hit should pop the opponent upward** by roughly the same amount Avner rises, so they stay level with him for the follow-up. This is a suggestion he has not confirmed. Implement it and flag it.
- **Once per jump.** Also a suggestion: without it he could climb forever. Implement it and flag it.
- Damage, hitstun and meter: start from the normal j.236's values per crescent and flag them for tuning.

---

## 2. Rules for reading the data

This move is anchored differently from the grounded ones, because he is in the air and moving.

- **Timing.** 60 fps. One "tick" is one game frame.
- **Scale.** Game scale: Avner's standing idle is 700 px tall. Body frames are already this size. Effect cells in `flare`, `air_burst` and `crescent` are NOT pre-scaled; each entry gives the scale. Cells in `swipe_up` and `swipe_down` ARE pre-scaled and pre-rotated; draw them at scale 1.
- **Facing.** All data faces RIGHT. For a left-facing Avner, mirror every x offset and flip every image, effects included, and reverse the crescents' spin.
- **Anchor: his hip, not the ground.** Every entry has `topleft_from_hip`: where the image's top-left corner goes relative to his hip point. y is down.
  - In `frames/air_pose_reference.png` the hip is at (179, 219) from the image's top-left. Find the same body point in the engine's own air pose and use that as the anchor.
  - For effects, apply `scale` to the image first, with the top-left corner as the scaling anchor.
- **`attach`.**
  - `body`: measure from his hip on the current tick. The image moves with him.
  - `world`: measure from where his hip was on tick `hip_of_tick`. The effect is left behind at that spot and does not follow him.
- **Draw order.** Inside each tick, draw the entries in the order listed. Effects listed before the body are behind him; effects listed after are in front.
- **Blend.** Every effect is additive (black disappears). Multiply by `brightness` first.
- **`hip_dy_preview`** is how far his hip sat above (negative) or below its starting height in the preview on that tick. It is there for tuning the pops and for the checks in section 6. Do not use it to move him.

---

## 3. Body frames (`frames/`)

| # | File | Ticks | Hold | What it is |
|---|---|---|---|---|
| 1 | `01_coil.png` | 1–6 | 6 | Curled over his knees, blade low behind him. The tell |
| 2 | `02_up_swipe.png` | 7–9 | 3 | Blade ripped up overhead. White smear painted in. **Pop 1 on tick 7** |
| 3 | `03_blade_high.png` | 10–13 | 4 | Same pose, no smear, mouth closed. The beat before the chop |
| 4 | `04_down_slash.png` | 14–16 | 3 | Folded over the cut, back leg kicked up. White smear painted in. **Pop 2 on tick 14** |
| 5 | `05_hold.png` | 17 onward | until a button or landing | Follow-through, blade low. See "The hold" |

`air_pose_reference.png` is his air pose at the same scale, for checking size and finding the hip. Use the engine's real air pose in game.

The white blade smears in frames 2 and 4 are part of the sprite, not an effect.

---

## 4. Effects on him (`fx/`)

| Layer | Folder | Ticks | Where | Follows him? | Order |
|---|---|---|---|---|---|
| Body flare | `flare` | 1–11 | Centred on his chest | Yes | In front. 60% for cells 1–3, 85% after |
| Air burst | `air_burst` | 7–15 and 14–22 | A ring below his feet | No. Left where his hip was on tick 6, then on tick 13 | Behind, 90% |
| Up swipe | `swipe_up` | 7–15 | Glint on the blade tip, lying along the painted smear | Ticks 7–9 yes; from tick 10 left where he was on tick 9 | In front |
| Down swipe | `swipe_down` | 14–22 | Same idea on the down-slash smear | Ticks 14–16 yes; from tick 17 left where he was on tick 16 | In front |

- **Flare timing:** cells 1, 1, 2, 2, 3, 3 across the coil (power gathers in), cell 4 on the first up-swipe tick (the burst), then 5, 5, 6, 6.
- **Air burst timing:** cells 1, 2, 3, 4, 4, 5, 5, 6, 6. It plays twice, once per pop.
- **Swipe timing:** files `_1`, `_2`, `_2`, `_3`, `_3`, `_4`, `_4`, `_5`, `_5`. These are cells 2 to 6 of the original sheet; its first cell was dropped on purpose.
- The swipe cells are already rotated and sized to sit on each smear, at 70% of the smear's length. Do not rotate or rescale them.

---

## 5. The thrown crescents (`fx/crescent/`)

Two projectiles. Everything here is under `crescents` in the JSON.

- **Spawn:** one on **tick 9** (last up-swipe frame), one on **tick 16** (last down-slash frame). Each spawns with its pivot at (219, −35) from his hip on that tick. Because he has popped up by tick 16, the second starts higher than the first.
- **Direction:** both go **forward and downward**, 35° below level, at **24.5 px per tick**. They travel as a close pair, the second just behind and above the first.
- **Spin:** the engine rotates the sprite: **22.5° per tick** (one turn every 16 ticks), clockwise on screen when facing right. Rotate about the pivot pixel given for each cell in `pivot_in_cell`. The pivot is the centre of the blur ring, and it is slightly different in each cell.
- **Loop:** `crescent_1`, `_2`, `_3` at 2 ticks each while flying.
- **Size:** scale 0.7438. On the spawn tick draw it at 45% of that, the next tick at 72%, then full, so it grows off the blade.
- **End of range or leaving the screen:** `crescent_4` then `crescent_5`, 3 ticks each, still spinning, then remove it. Range is not set here; use the normal j.236's range and flag it.
- **On hit:** there is no hit-burst art yet. Use the engine's existing hit spark, then play the two fade cells.
- **Hitbox:** a circle on the pivot, about 105 px radius at full size. Flag for tuning.
- Additive blend, full brightness.

---

## 6. Checks

1. Draw ticks 4, 8, 11, 15, 18 and 22 from the JSON, placing his hip `hip_dy_preview` px from a fixed start height, and compare with the same frames of `previews/avner_aircrescent_fx5_slow.mp4` (each game frame shows for 3 video frames; tick 1 is video frame 43). They should match.
2. His head must be the same size in every frame as in the engine's air pose.
3. Use the move while rising and while falling. He gains height from both pops each time.
4. After the down-slash, press nothing: he stays in the hold pose all the way to the ground. Press an attack on tick 18: it comes out on tick 23, not before.
5. Mirror test: facing left, both crescents fly away from him, forward and down, and spin the other way.
6. Not Riteful: j.236 still plays the normal version with none of this.

---

## 7. Known gaps (do not fix by inventing art)

- **The blade changes hands.** It is in his near hand in the coil and the hold, and in the other hand in frames 2, 3 and 4. Leave it; redrawn frames may come later.
- **Coil to up-swipe is a hard cut,** from a tight ball to fully stretched. Leave it as a cut.
- **No hit burst for the crescents, no sound, no voice.**
- **The crescent's fade is short:** one clear cell, then scraps.

When you are done, report: what you added, the values you chose for the pops, damage, hitstun and range, how you handled the three open design calls, and anything Yahushua should play-test.
