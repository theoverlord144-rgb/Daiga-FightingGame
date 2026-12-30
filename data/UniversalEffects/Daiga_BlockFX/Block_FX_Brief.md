# Daiga block effect — Brief for Claude Code

One universal block effect cut from a video, as a frame sequence on black: a spinning blue disc that opens from the centre outward into a thin ring and fades. Play it at the contact point when an attack is blocked.

Watch `previews/block_fx_preview.mp4` first (real speed three times, then 3x slow, next to Avner's idle for scale).

## How to read the data

- `block/01.png … 18.png`, each 428 × 428.
- **Black is transparent.** Draw every cell with additive blending. Do not key the black out.
- **Anchor:** the centre of the cell goes on the contact point, in front of the blocking character.
- **Timing:** 60 fps. `block_fx.json` lists each cell with `hold_ticks`. Total 22 ticks.
- Cells 1–4 are the full spinning disc; 5–14 open the hole from the centre; 15–18 are the thinning ring.
- The disc is about 330 px across for a 700 px tall character. Scale it in the engine if needed: smaller for light attacks, larger for heavy.
- It is round and faces the camera, so no flip is needed for either side.
- The effect keeps playing through block-stop; it does not freeze with the characters.

## Known gaps

- Source was 480p, so the cells are slightly soft.
- One effect for every strength. No guard-break or parry version here.

Report what you added and anything Yahushua should check in play.
