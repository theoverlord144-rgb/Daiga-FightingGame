# Universal effects: brief for Claude Code

Four effects every character uses. All are glow made on black: draw them with **additive blending**, in front of both characters, at scale 1. Each folder has numbered transparent PNG cells and a JSON with each cell's `hold_ticks` (60 ticks a second), `cell_size`, `anchor_in_cell` (the cell's centre) and what the anchor sits on. None of them flip with facing.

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

Sounds and screen freeze are not included; those are Yahushua's call.
