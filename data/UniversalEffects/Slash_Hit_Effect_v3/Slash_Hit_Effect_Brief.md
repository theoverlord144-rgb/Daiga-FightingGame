# Slash Hit Effect: how it's built and how to apply it

A universal sword-hit effect for Daiga, built after Melty Blood's slash hits. It's three layers that play together on the point of contact. The beam turns to follow **the direction the blade is travelling on each hit**.

Read this whole brief, then check your result against the three reference files at the end. `reference_impl.py` is the exact code that made the previews. Port its maths; don't guess.

---

## 1. What's in the zip

| Path | What it is |
|---|---|
| `vfx/slashhit_sphere_1–6.png` | Layer 1: the impact sphere (906×768 per cell) |
| `vfx/slashhit_star_1–6.png` | Layer 2: the star glint (906×768 per cell) |
| `vfx/slashhit_beam_1–8.png` | Layer 3: the slash beam and leftover line (1360×384 per cell) |
| `reference_impl.py` | Reference implementation: the transform, timing and growth maths |
| `Avner_slashhit_60fps.mp4`, `_slow.mp4` | The effect on Avner's 5S hit (grey target is a stand-in) |
| `slashhit_frames.jpg` | Stills from that preview, numbered |
| `slashhit_directions.jpg` | The effect at six cut directions, plus one facing left |

**The cells are already finished.** Every cell is on black and already has its edge fades baked in:
- the sphere and star are faded round, so no square edge ever shows;
- the beam is laid flat (horizontal) and its ends and edges are faded.

**Don't add masks. Don't re-crop.** Just place them.

## 2. How each cell is drawn

- **Blend:** additive (`dst + src × gain`), clamped to 255. Black adds nothing.
- **Gain:** sphere 0.9, star 0.9, beam 0.75.
- **Draw order:**
  1. Stage background.
  2. **Sphere** (behind both fighters).
  3. Both fighters.
  4. **Beam**.
  5. **Star** (on top of everything).

## 3. Timing (60 fps)

`j` = the effect frame. `j = 0` on the hit frame.

**Hit-stop:** `j` does not advance during hit-stop. Every layer stays paused on its current cell (cell 1) until hit-stop ends, then `j` counts up 1 per frame.

| Layer | Holds per cell | Total frames |
|---|---|---|
| Sphere | 1, 1, 2, 2, 2, 2 | 10 |
| Star | 1, 1, 1, 1, 2, 2 | 8 |
| Beam | 1, 2, 2, 2, 2, 2, 3, 3 | 17 |

All three start at `j = 0`. To find the cell: expand the holds into a list (sphere → `[0,1,2,2,3,3,4,4,5,5]`) and index it with `j`. Past the end, the layer is finished.

## 4. Placing a layer

Each layer has a **pivot** inside its cell. The pivot goes on the **contact point**, which is where the attack's hitbox overlaps the target's hurtbox (the middle of the overlap is fine).

| Layer | Pivot in cell | Scale (x, y) | Turns with the cut? |
|---|---|---|---|
| Sphere | (453, 384) | 0.52, 0.52, **× growth** (see 5) | No |
| Star | (453, 384) | 0.60, 0.60 | No |
| Beam | (680, 192) | 1.60 along, 0.50 across | **Yes** |

A cell pixel `p` maps to the screen like this:

```
screen = contact + F · R(θ) · S · (p − pivot)

S    = scale  [[sx, 0], [0, sy]]                 (multiply both by the move's size, see 7)
R(θ) = rotate [[cos θ,  sin θ], [−sin θ, cos θ]]  (screen y points DOWN, so positive θ turns up)
F    = facing [[facing, 0], [0, 1]]              (facing = +1 right, −1 left)
θ    = cutAngle for the beam, 0 for the sphere and star
```

The order matters: scale first, then rotate, then mirror for facing, then move to the contact point. Scaling after rotating squashes the beam into the wrong angle.

**For a sprite renderer that takes position, rotation, scale and flip:**
- origin = the pivot;
- position = the contact point;
- scale = (sx, sy);
- rotation = cutAngle, counter-clockwise on screen, for the beam (0 for the others);
- facing left: flip x **after** rotating, which is the same as rotation = 180° − cutAngle with the sprite flipped vertically.

Check the facing-left panel in `slashhit_directions.jpg` to make sure you got it right.

## 5. The sphere grows as it fades

Work this out **every frame**, not once per cell. It's what makes the ring spread out like a shockwave.

```
growth(j) = 1 + 0.7 × max(0, (j − 3) / 6) ^ 0.8
```

It stays at 1× for `j` 0–3, then grows smoothly to 1.7× at `j = 9`, its last frame. Multiply the sphere's scale by it. The sphere still never rotates.

## 6. Directions: a cut angle on every hit

Every slashing attack gets a **`cutAngle`** in its move data: **the direction the blade is travelling at the moment it connects**, in degrees, written as if the attacker faces right.

| cutAngle | Meaning | Example |
|---|---|---|
| 0 | straight forward | horizontal slash |
| 30 | forward and a bit up | low-to-mid swing |
| 60 | rising | Avner's 5S |
| 90 | straight up | launcher / upward cut |
| −45 | forward and down | overhead chop |
| −90 | straight down | air downward slash |
| 150 | backward and up | backhand rising cut |
| 180 | straight backward | spinning backhand |
| −135 | backward and down | backhand downward |

**Where the angle comes from:**
- Set `cutAngle` in each move's data file, next to its other hit properties. This is the default and the one to use.
- A move that hits more than once can give each hit its own angle: `cutAngle: [60, −30, 0]`.
- Optional, later: work it out automatically from the blade tip's movement over the last 2 frames, `atan2(−dy, dx × facing)`. Fall back to the data value if the tip hardly moved.

The angle is **written for facing right**. Mirroring for facing left (`F` in section 4) is automatic, so never write a separate left-facing angle.

**The beam has a front and a back.** Its brighter, longer end points the way the blade travels. That's why 60 and −120 look different even though they're the same line. Use the true direction, not just the line.

## 7. Size per strength (suggested; tune to taste)

Multiply every layer's scale by `size`:

| Hit | size | Notes |
|---|---|---|
| Light | 0.6 | Optional: beam only, skip the sphere and star, so lights stay clean |
| Medium | 0.85 | |
| Heavy | 1.0 | What the previews show |
| Counter hit / special | 1.15 | |

## 8. Things that are easy to get wrong

1. **Additive, not alpha.** On black, alpha blending shows dark boxes.
2. **Never re-mask or re-crop the cells.** The fades are baked in.
3. **The beam cells are already flat.** Don't add any extra tilt; the beam's angle is exactly `cutAngle`.
4. **Pause during hit-stop.** Freeze `j`; don't skip cells to catch up.
5. **Sphere growth is per frame,** using `j`, not per cell.
6. **The sphere and star never rotate.** Only the beam does.
7. **Draw order:** sphere behind the fighters, beam and star in front.
8. **Facing left = mirror x after rotating.** Don't negate the angle and leave it.

## 9. Check your result

- **Directions:** render effect frame `j = 4`, size 0.5, at cut angles 0, 60, −45, 90 and 150 facing right, and 60 facing left. It should match `slashhit_directions.jpg`, where the cyan arrow shows the blade's travel.
- **Timing and stacking:** play Avner's 5S with an 8-frame hit-stop, contact point (1030, 500) on the 1400×990 canvas, cut angle 60. It should match `Avner_slashhit_60fps.mp4` and the numbered stills in `slashhit_frames.jpg` (frames 17, 25, 27, 29, 32, 36, 40, 45).

If yours differs, compare your transform against `draw_layer()` in `reference_impl.py`.
