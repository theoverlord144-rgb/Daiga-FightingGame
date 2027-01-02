# Parry effects (universal) - replaces the earlier parry effect

Two additive effects in `parry_fx/`, listed in `parry_fx.json`. Blend additive, alpha = brightness, 2 ticks per frame, sizes already in game pixels. Drawn for a fighter facing right; flip for facing left.

The anchor of both is the middle of the shield's outer (front) edge. Place it about 240 px in front of the fighter's origin and 400 px above the floor, so the shield stands in front of the body, not on it.

## `parry_shield` - plays on every parry press
- cell 524x624, anchor (438,312). The shield is about 600 px tall.
- `start` 4 frames (8 ticks): snaps on. `loop` 6 frames (12 ticks): holds. `end` 6 frames (12 ticks): thins and vanishes.
- Play start, then loop for as long as the parry window is open, then end. For a short window skip the loop: start + end = 20 ticks, the length of Augustus's parry animation.

## `parry_success` - plays when an attack hits the shield
- cell 1002x636, anchor (530,318). `play` 19 frames (38 ticks), once.
- On the tick the attack connects: stop `parry_shield` and start `parry_success` at the same anchor. Its first frames are the same shield flaring white, so the swap does not show.
- Draw it above both fighters. Its rings and sparks travel about 470 px toward the attacker.
- Suggested with it: freeze both fighters for 8-10 ticks on the flare (frames 03-04).

Remove the old universal parry effect. The throw tech and combo tech effects are unchanged.
