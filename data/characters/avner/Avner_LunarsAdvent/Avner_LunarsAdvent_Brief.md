# Avner: Lunar's Advent (Super)

Avner dashes straight through the opponent and cuts them, skids out behind them, then spins back for a second cut. The Moonrite he spends decides the rest:

| Moonrite spent | What happens after the two slices |
|---|---|
| 0 | Nothing more: he lowers the blade and recovers |
| 1 | He raises the blade (Judgment) and **2 crescents** fall and impale the opponent |
| 2 | **4 crescents** (2 pairs) |
| 3 | **6 crescents** (3 pairs), then an **explosion** |

Watch `previews/LunarsAdvent_{0,1,2,3}moon_60fps.mp4` first. They are the target; everything below describes how to reproduce them. `previews/fx_build.py` is the exact script that made them, if you need to check a number.

---

## 1. Files

| Path | What it is |
|---|---|
| `frames/01–10_*.png` | Avner's 10 body frames, on a 2400×990 stage canvas, already scaled and placed |
| `vfx/crescent/cres_1–8.png` | Falling crescent cells, 680×768, on black |
| `vfx/explosion/boom_1–8.png` | Explosion cells, 680×768, on black (3 Moonrite only) |
| `vfx/slash_hit/` | The slash hit effect: cells plus `reference_impl.py`. Its own brief is the Slash Hit package, and the same rules apply here |
| `previews/` | The four level previews, a slow version of the full 3 Moonrite, stills, and the build scripts |

All effects are on black and blended **additively**.

## 2. Positions and the side switch

The body frames already include the travel. Every frame is on the **same 2400×990 canvas**, with the ground at y = 960.

- **Origin:** draw every frame with its canvas point **(700, 960)** on Avner's position (his root) when the super starts. Keep the root fixed for the whole super; the art itself moves across the canvas.
- **The dash:** Avner's feet go from x = 700 to x = **1860**, which is **+1160 px** (1 canvas px = 1 game px, the same scale as his other moves).
- **When the super ends:** move his root +1160 px forward and **flip his facing**. He finishes on the far side of the opponent, facing back at them; frames 06–10 are drawn facing left for that reason.
- **Facing left at the start:** mirror the whole canvas around the root and use −1160.
- **Opponent distance:** the art assumes the opponent's feet are **550 px** in front of Avner's start (x = 1250 on the canvas). The super should **pull the opponent to that spot** when it connects (or lock them there), so the cuts and crescents line up. Every effect below is placed relative to **the opponent's feet**, not to the canvas.
- **Corners:** if the opponent is in the corner and there's no room for +1160, clamp Avner's end position to the stage edge.

## 3. Body timeline (60 fps)

Frame 0 = the first frame of the super. The Judgment hold depends on the Moonrite spent.

| # | File | Frames held | Notes |
|---|---|---|---|
| 01 | into_freeze | 2 | |
| 02 | keyA_freeze | 30 | **Super freeze**: the game and the opponent pause, the background darkens (see section 5) |
| 03 | dash | 2 | **Hit 1** lands on the first frame of this. Afterimages, see section 5 |
| 04 | keyB_slice1 | 8 | Afterimages fading |
| 05 | spin | 3 | |
| 06 | keyC_slice2 | 10 | **Hit 2** lands on the first frame of this |
| 07 | raise | 4 | **Moonrite 1+ only** |
| 08 | keyD_judgment | 12 + 8 × Moonrite (+30 at 3) | **Moonrite 1+ only.** Crescents and explosion play during this hold |
| 09 | lower | 5 | |
| 10 | recovery | 30 | Then idle (facing the new way) |

**Frame numbers for each level** (frame 0 = 01's first frame):

| Moonrite | 01 | 02 | 03 | 04 | 05 | 06 | 07 | 08 | 09 | 10 | Total |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 0 | 0–1 | 2–31 | 32–33 | 34–41 | 42–44 | 45–54 | — | — | 55–59 | 60–89 | 90 |
| 1 | 0–1 | 2–31 | 32–33 | 34–41 | 42–44 | 45–54 | 55–58 | 59–78 | 79–83 | 84–113 | 114 |
| 2 | 0–1 | 2–31 | 32–33 | 34–41 | 42–44 | 45–54 | 55–58 | 59–86 | 87–91 | 92–121 | 122 |
| 3 | 0–1 | 2–31 | 32–33 | 34–41 | 42–44 | 45–54 | 55–58 | 59–124 | 125–129 | 130–159 | 160 |

## 4. Effects timeline

`OPP` = the opponent's feet on the ground. "Chest" = OPP raised 440 px (canvas y 520 with the ground at 960).

### Slash hits (all levels)

Use the Slash Hit effect exactly as in its own package (`vfx/slash_hit/reference_impl.py`, `draw_layer`), at **size 0.9**, with **no hit-stop** (`j` counts up from the hit frame).

| Hit | Frame | Contact point | cutAngle | facing |
|---|---|---|---|---|
| Hit 1 (dash) | 32 | chest | 0 | same as Avner's start |
| Hit 2 (backslash) | 45 | chest | 10 | the **opposite** of Avner's start (he has turned around) |

Draw order: the slash hit's sphere behind the opponent; its beam and star in front of everything.

### Crescents (Moonrite 1–3)

- **Pairs:** `pairs = Moonrite`. Pair `p` (0, 1, 2) starts at frame **65 + 8p**.
- **In each pair:** the left crescent starts at that frame, the right one 2 frames later.

| Crescent | Ground point | Rotation | Mirror |
|---|---|---|---|
| Left | OPP − 45 px | +16° (counter-clockwise) | no |
| Right | OPP + 45 px | −16° (clockwise) | no |

The x offsets are in screen space (−45 = toward the left of the screen). When Avner started facing left, mirror the whole effect: swap the ±45 and the ±16°.

- **Pivot in cell:** (338, 625), the tip where it hits the ground. Put it on the ground point, 2 px above the ground line.
- **Scale:** 1.3. **Gain:** 0.85.
- **Holds per cell:** 1, 1, 2, 2, 2, 3, 3, 3 (17 frames).
- **Impact:** the first frame of cell 3, which is the crescent's start + 2.
- **On every impact:** flash the opponent white (70% white over their sprite) for 2 frames, and **screen shake** x offsets **10, −7, 4, −2** px (y = half of x) over 4 frames.
- **Draw order:** in front of the opponent, behind Avner.

Impact frames: Moonrite 1 → 67, 69. Moonrite 2 → plus 75, 77. Moonrite 3 → plus 83, 85.

### Explosion (Moonrite 3 only)

- **Start:** frame **89** (last impact + 4).
- **Pivot in cell:** (338, 615), the centre of the ground ring. Put it on OPP, 2 px above the ground.
- **Scale:** 1.5. **Gain:** 0.9. It never rotates.
- **Holds per cell:** 2, 2, 3, 4, 4, 4, 5, 6 (30 frames).
- **On frames 91–93** (explosion frames 2–4): white wash over the whole screen, 20% (`colour × 0.8 + 255 × 0.2`).
- **Screen shake from frame 91:** 18, −14, 10, −7, 4, −2 px.
- **Opponent:** white flash on frames 91–92.
- **Draw order:** in front of the opponent and the crescents, behind Avner.

## 5. Freeze, afterimages, flashes

- **Super freeze (frames 2–31):** darken the stage background to about 45% (the preview uses (22, 22, 30) in place of (48, 50, 62)). Avner stays at full brightness. The opponent is frozen. This is where a cut-in portrait or super flash would go if you add one.
- **Afterimages:** copies of Avner's frames, tinted `colour × 0.3 + (170, 200, 255) × 0.7` and drawn under the current frame.
  - On frame 03 (dash): a copy of frame 02 at 30% opacity.
  - On the first 6 frames of 04: a copy of 02 and a copy of 03, fading out (02 from 18% to 0, 03 from 32% to 0).
- **Opponent white flash:** on hit 1 and hit 2, 2 frames each, the same as on a crescent impact.

## 6. Hits and damage

The art only sets **when** each hit lands. Damage, scaling and Moonrite cost come from the design data.

| Hit | Frame | Moonrite needed |
|---|---|---|
| Slash 1 | 32 | 0 |
| Slash 2 | 45 | 0 |
| Crescent impacts | 67, 69 / 75, 77 / 83, 85 | 1 / 2 / 3 |
| Explosion | 91 | 3 |

The opponent stays locked standing (hit-stun) until the last hit, then is knocked down. The preview keeps them standing. **The knockdown is the design's call:** a launch or a fall to the ground is up to you.

**Moonrite is spent when the super starts** (frame 0), and the level decides which branch plays. At 0 Moonrite, play 06 → 09 → 10 and skip 07 and 08.

## 7. Check your result

Play each level against a standing opponent 550 px away. It should match the matching `previews/LunarsAdvent_*moon_60fps.mp4` frame for frame. `previews/fx_strip.jpg` shows numbered stills from the 3 Moonrite version (frames 46, 61, 91, 95, 99, 105, 113, 119, 125, 136), numbered from 1 at the preview's start, which has **10 idle frames before the super**. Super frame = still number − 11 (so "frame 46" is super frame 35).
