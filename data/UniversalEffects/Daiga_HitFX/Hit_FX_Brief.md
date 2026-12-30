# Daiga hit effects: light and medium — Brief for Claude Code

Two universal hit sparks cut from a video, as frame sequences on black. Play one at the contact point when an attack lands: `hit_light` for light attacks, `hit_medium` for medium attacks. There is no heavy hit effect in this package.

Watch `previews/hit_fx_preview.mp4` first (each effect at real speed three times, then 3x slow, next to Avner's idle for scale).

## How to read the data

- `hit_light/01.png … 12.png` (409 × 409) and `hit_medium/01.png … 14.png` (547 × 547).
- **Black is transparent.** Draw every cell with additive blending. Do not key the black out.
- **Anchor:** the centre of the cell goes on the contact point.
- **Timing:** 60 fps. `hit_fx.json` lists each cell with `hold_ticks`. Light lasts 15 ticks, medium 18.
- Cells are sized for a 700 px tall character: the light spark is about 230 px across at its peak, the medium about 470 px including its ring. Scale them in the engine if they read too big or small.
- The effect keeps playing through hit-stop; it does not freeze with the characters.
- The same cells work for either side: they are round, so no flip is needed. A small random rotation per hit will keep repeats from looking identical.

## Known gaps

- Source was 480p, so the cells are slightly soft. They are glows, so it reads as intended.
- No heavy, counter-hit or slash versions here.

Report what you added and anything Yahushua should check in play.
