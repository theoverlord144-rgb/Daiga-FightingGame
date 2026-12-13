# Avner: Riteful Waning (214, Riteful version) — Brief for Claude Code

Add the Riteful version of Avner's Waning to the Toska Engine. This zip has every body frame, every effect cell, the per-frame placement data and two preview videos. `riteful_waning.json` is the source of truth for placement; this brief explains how to read it and what the move does.

Watch `previews/avner_waning_fx4_slow.mp4` first. The finished move must match it.

---

## 1. What the move is

Avner turns his back to the opponent, coils with the blade overhead, then drives a straight thrust forward in a deep bracing lunge. A lance of moonlight, a spiral and a piercing cone fire along the blade, and smoke kicks up at his feet.

- **Input:** 214 + the existing Waning button, only while Avner is Riteful. When he is not Riteful, the normal Waning plays as it does now. Do not change the normal version.
- **Side switch:** no. He ends about 109 px ahead of where he started.
- **Length:** 31 game frames at 60 fps, from the first turn frame to the last return frame. Then the engine's normal idle.
- **Single hit.**

### Guard pierce (the Riteful rule)

- The thrust's reach runs from Avner's hip to the blade tip on the deep lunge.
- **Tip zone** = the last fifth of that reach.
- If the tip zone touches a **blocking** opponent, the block breaks: the hit lands as a stagger, not as blocked.
- If only the closer four fifths touch a blocking opponent, it is blocked normally.
- A parry beats it at any range. Nothing else about parry changes.
- The long turn-and-coil (ticks 1 to 14) is the tell. Do not shorten it.

### Hitbox

- **Active:** ticks 15 to 20 (the two lunge frames and the first four frames of the deep lunge). Ticks 21 to 26 are the held pose with no hitbox; 27 to 31 are recovery.
- **Blade tip, from the origin:** ticks 15 and 16 at (570, -471) then (622, -471); ticks 17 onward at (697, -344). These are in the JSON as `blade_tip_from_origin`.
- **The hitbox ends at the blade tip, not at the effect.** The effect's star point sits further out, at (925, -344) (`effect_point_from_origin`). This is a decision Yahushua has not made yet: if he wants the reach to follow the effect, move the tip to that point. Until he says so, keep it on the blade.
- Damage, stagger length, startup invulnerability (none) and meter values are not set here. Use the normal Waning's values as the starting point and flag them for tuning.

---

## 2. Rules for reading the data

Same conventions as `Moon_Cycle_Brief.md`.

- **Timing.** 60 fps. One "tick" is one game frame.
- **Scale.** Everything is at game scale: Avner's idle is 700 px tall. Body frames are already this size. Effect cells are NOT pre-scaled; each draw entry gives the scale to draw them at.
- **Facing.** All data faces RIGHT. For a left-facing Avner, mirror every x offset and flip every image, effects included.
- **Origin.** The ground point directly under his idle hip at the moment the move starts. In `frames/idle_reference.png` that is x = 289 from the image's left edge, at its bottom edge. y is down, and origin y is the ground line.
- **Offsets.** Every draw entry has `topleft_from_origin`: where the image's top-left corner goes, relative to the origin. For effects, apply `scale` to the image first, with the top-left corner as the scaling anchor.
- **Draw order.** Inside each tick, draw the entries in the order listed. Effects listed before the body are behind him; effects listed after it are in front.
- **Blend.** `add` = additive (black disappears). `screen` = screen blend, used only for the smoke so it reads as a cloud. If the engine has no screen blend, additive at 70% brightness is an acceptable stand-in.
- **Brightness.** Multiply the effect's colour by this value before blending.
- **Movement is baked in.** His forward travel is already in the body offsets, tick by tick. Do not add separate velocity during the move. At the end, set his position to origin + 109 px.
- **`ENGINE_IDLE`** in the data means "draw the engine's own idle here", with its hip `offset_x_from_origin` px ahead of the origin. It appears on ticks 32 to 36, where the smoke is still fading after the move has ended. The player has control back on tick 32.

---

## 3. Body frames (`frames/`)

| # | File | Ticks | Hold | What it is |
|---|---|---|---|---|
| 1 | `01_turn_blade_up.png` | 1–3 | 3 | Starts turning away, blade raised |
| 2 | `02_turn_blade_low.png` | 4–6 | 3 | Mid-turn, blade swept low |
| 3 | `03_back_turned_coil.png` | 7–14 | 8 | Back to the opponent, blade overhead. The tell |
| 4 | `04_lunge.png` | 15–16 | 2 | Driving forward, blade straight ahead. Moves 52 px between the two ticks |
| 5 | `05_deep_lunge.png` | 17–26 | 10 | Deep bracing lunge, arm fully extended. **The hit** |
| 6 | `06_return.png` | 27–31 | 5 | Pulling back toward idle |

`idle_reference.png` is his idle at the same scale. It is there only so the origin and sizes can be checked. Use the engine's real idle in game.

---

## 4. Effects (`fx/`)

Six folders, six cells each, numbered in play order. The cells are already cleaned, feathered and fanned; draw them as they are.

| Layer | Folder | Ticks | Where | Layer order | Blend |
|---|---|---|---|---|---|
| Cone | `cone` | 15–26 | Star point ahead of the blade | Behind | add, 80% |
| Lance | `lance` | 15–26 | Star point ahead of the blade tip, beam fanning back past him | Behind | add |
| Spiral | `spiral` | 15–26 | Along his forearm and the blade | In front | add, 90% |
| Lance front | `lance_front` | 15–26 | Same placement as `lance`. Only the part past the blade tip, so it glows over the blade but not over his body | In front | add |
| Cone front | `cone_front` | 15–26 | Same placement as `cone`, same idea | In front | add, 50% |
| Smoke | `smoke` | 15–36 | Two clouds: back foot from tick 15, front foot from tick 17 at 70% size | See below | screen |

- **The effects ride the blade.** On ticks 15 and 16 they move with the lunge; from tick 17 they stay put. The JSON offsets already contain this.
- **Cell timing** for lance, cone and both front layers: two ticks per cell. The spiral grows one loop per cell, holds its full length for three ticks, then breaks up: cells 1, 2, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6.
- **Smoke does not follow him.** Each cloud stays at the ground point where it started. The back-foot cloud is always behind his body. The front-foot cloud is in front of his body through tick 28 and behind it from tick 29, so it never covers his idle.
- The `lance_front` and `cone_front` cells are the same art as `lance` and `cone` with a soft fade on their back part baked in. Do not rebuild them from the base cells.

---

## 5. Checks

1. Draw ticks 16, 19, 24, 30 and 34 from the JSON and compare them with the same frames of `previews/avner_waning_fx4_slow.mp4` (each game frame shows for 3 video frames; the move's tick 1 is video frame 73). They should match.
2. His head and feet must be the same size in the deep lunge as in the engine's idle.
3. Mirror test: do the move facing left. The effects must fire away from him, toward the opponent.
4. Guard pierce: a blocking dummy at the tip is staggered; the same dummy one body-width closer blocks it.
5. Not Riteful: 214 still plays the normal Waning with none of these effects.

---

## 6. Known gaps (do not fix by inventing art)

- **The blade in frames 1 and 2 is drawn longer than his real blade,** and it swings up, down, up across the three turn frames. New turn frames are coming.
- **There is no in-between from the back-turned coil (frame 3) to the lunge (frame 4).** It cuts. Leave it as a cut.
- **The smoke is the dash smoke from Moon Cycle,** reused. A dedicated sheet may replace it; keep the folder name so it can be swapped.
- **No guard-break burst or Riteful aura yet.** If the engine already has a generic guard-break spark, play it at the blade tip when the pierce breaks a block.
- **No sound or voice is included.**

When you are done, report: what you added, the values you chose for damage and stagger, and anything Yahushua should play-test.
