# Universal effects: brief for Claude Code

Six effects every character uses. All are glow made on black: draw them with **additive blending**, in front of both characters, at scale 1. Each folder has numbered transparent PNG cells and a JSON with each cell's `hold_ticks` (60 ticks a second), `cell_size`, `anchor_in_cell` (the cell's centre) and what the anchor sits on. None of them flip with facing.

| Folder | Cells | Ticks | Cell size | Anchor goes on | Starts |
|---|---|---|---|---|---|
| parry | 14 | 20 | 524 x 404 | the point of contact | the tick a parry succeeds |
| throw_tech | 16 | 26 | 818 x 376 | the midpoint between the two characters, chest height | the tick a throw is broken |
| recovery_tech | 14 | 22 | 564 x 566 | the centre of the recovering character's body | the tick a character techs, on the ground or in the air |
| rite_cancel | 20 | 35 | 640 x 640 | the centre of the character's body | the tick a Rite Cancel is accepted (unchanged from `Rite_Cancel_FX.zip`) |

- **parry**: a white and gold four-point star flash, then two rings and short sparks that fade.
- **throw_tech**: a white diamond flash that splits into two bracket-shaped arcs pushing left and right, with thin streaks along the middle. Pale green edges.
- **recovery_tech**: a thick white ring that snaps outward into a thin hollow circle with tick marks, then breaks up. It follows the character while it plays.
- `universal_fx_preview.mp4` shows parry, throw tech and recovery tech in that order on Neta's idle (real speed twice, then 3x slow).

## Dash effects (added)

| Folder | Cells | Ticks | Cell size | Anchor in cell | Anchor goes on | Starts |
|---|---|---|---|---|---|---|
| ground_dash | 15 | 22 | 852 x 188 | 824, 90 (the right end of the lines) | where the character stood when the dash began, about 250 px above the ground | the tick a ground dash or backdash starts moving |
| air_dash | 16 | 27 | 488 x 448 | 346, 224 (the centre of the ring) | the centre of the character's body where the air dash began | the tick an air dash or air backdash starts moving |

- **ground_dash**: thin white-blue speed lines that streak backward and break into dashes.
- **air_dash**: a cyan ring seen edge-on that pops open, with a second ring and short streaks behind it.
- Unlike the other four, these two **do** flip: they are drawn for a dash to the right (the trail goes left). Flip horizontally about the anchor for a dash to the left.
- They are **left behind** at the start point and do not follow the character. Draw them **behind** the character, additive.
- Their anchors are not the cell centre; read `anchor_in_cell` from each JSON.
- `dash_fx_preview.mp4` shows both with Neta's idle sliding as a stand-in for the dash.
- The dirt kick-up for ground dashes is not made yet.

Sounds and screen freeze are not included; those are Yahushua's call.
