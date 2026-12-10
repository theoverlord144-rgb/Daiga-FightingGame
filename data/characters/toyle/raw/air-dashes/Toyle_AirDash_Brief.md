# Toyle: air dashes (forward and back)

Goes with `Toyle_Crouch_Jump` (uses its jump falling and landing frames). Transparent PNGs, facing right, already scaled to the standing idle's size.

**Canvas and anchor:** 2688×2200, the **same canvas and anchor as the jump frames**. Each air dash frame's body centre sits exactly where `jump_3_top`'s does, so the engine can switch from any jump frame to an air dash frame (and back to `jump_4_fall`) at the character's current position with no offset.

## Forward air dash (`airdash_forward/`): a short flying tackle

1. `1_KeyA_burst`: 3 frames. Nudge him forward 15 and up 3 source px per frame (or just hold position).
2. `2_KeyB_travel`: 12 frames. No gravity: he holds his height and moves forward **650** source px in total, at an even speed.
3. Then gravity returns: show `jump/jump_4_fall` until he lands, then `jump_1_prejump_land` for 4 frames, then idle.

## Back air dash (`airdash_back/`)

1. `1_KeyA_pullback`: 3 frames, nudging back 15 px per frame.
2. `2_KeyB_drift`: 10 frames, no gravity, moving back **520** source px in total. He still faces right.
3. Then `jump_4_fall` with gravity, and the landing frame, as above.

## Rules

- **Facing left:** mirror the frames and negate the x values.
- One air dash per jump (usual default), available once he's a little way off the ground; Yahushua tunes this.
- Distances and holds are first guesses; scale the travel to set the speed.
- The speed-line effect sheet plays during Key B: behind him on the forward dash, mirrored in front of him on the back dash.

Previews in `previews/` show the target result.
