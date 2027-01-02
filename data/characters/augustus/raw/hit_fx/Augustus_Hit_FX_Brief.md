# Augustus hit effects

Three yellow impact sparks for Augustus's strikes: light, medium and heavy. Each one bursts from a single point and fans out in one direction. Everything is described in `augustus_hit_fx.json`.

## Drawing them
- **Additive blend.** The PNGs hold colour with alpha = brightness.
- Each effect's **anchor** (`anchor_in_cell`) is the point of impact. Place it where the hit lands on the opponent.
- The effects **fan to the right**. That is the direction when Augustus faces right. Flip left to right when the hit travels left.
- Sizes are already at game scale (the same pixels as a 700 px idle). Draw at scale 1.

| Effect | Frames | Ticks per frame | Length | Size at game scale |
|---|---|---|---|---|
| `light/` | 14 | 2 | 28 ticks | 365 x 365 |
| `medium/` | 18 | 2 | 36 ticks | 515 x 538 |
| `heavy/` | 22 | 2 | 44 ticks | 931 x 585 |

- Play once, do not loop. Ticks are 60 per second.
- The last few frames of each are only scattered sparks. To shorten an effect, drop frames from the end.
- These sit alongside his existing yellow strike lightning; they do not replace it.

## Things to know
- The heavy effect ran off the top and bottom of the source clip. Its longest spikes fade out softly there instead of ending in points.
- The heavy is longer than it is tall. The light and medium are about as tall as they are long.

## Preview
`augustus_hit_fx_preview.mp4`: light, then medium, then heavy, landing on Neta in the Desert Market at the 60% camera. Real speed twice, then 3x slow.
