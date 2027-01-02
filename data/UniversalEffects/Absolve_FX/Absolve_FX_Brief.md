# Absolve burst effect (universal) - version 2

Four additive layers played in sequence when a fighter uses Absolve. All are in `absolve_fx/`, listed in `absolve_fx.json`. Blend additive, alpha = brightness, 2 ticks per frame. Every cell is anchored at its centre; put the anchor on the bursting fighter's chest (about 55% of their height above the floor).

Changed from version 1: the full-screen `blast` and `cross` layers are removed. Delete them. Their place is taken by `burst`, a circle and X around the fighter that never fills the screen.

| Tick | Effect | Frames | Layer | Draw size |
|---|---|---|---|---|
| 0 | `bubble` | 8 (16 ticks) | screen | cell scaled to 1.3x the screen height; the three blades run off screen on purpose |
| 18 | `pop` | 4 (8 ticks) | fighter | game pixels, scale 1.0 (disc about 400 px) |
| 24 | `burst` | 13 (26 ticks) | fighter | game pixels, scale 1.0 (about 1300 px wide, 700 px tall) |
| 28 | `rings` | 11 (22 ticks) | fighter | game pixels, scale 1.0 (outer ring about 1080 px) |

"Fighter" layers scale with the camera like the fighters and draw above both fighters. The "screen" layer draws above the fighters and below the HUD.

## Sequence
- Tick 0: Absolve pressed. The fight freezes. Dim the stage and the attacker to 40% brightness. Bubble plays around the fighter, who holds their Absolve curl pose.
- Ticks 16-17: nothing but the dimmed stage.
- Tick 18: pop at the chest.
- Tick 24: burst. This is the hit: the attacker is flung, the fighter plays their burst frame, the stage returns to full brightness, the HUD Absolve flame plays its scatter.
- Tick 28: rings, over the burst.
- Tick 50: done. Whole sequence 0.83 seconds.

## Notes
- Augustus's Absolve animation bursts on its own tick 7. For this sequence hold his curl frames (02-04) through tick 23 and play frame 05 on tick 24.
- Colours are fixed violet and blue. To recolour per fighter, tint in the engine.
