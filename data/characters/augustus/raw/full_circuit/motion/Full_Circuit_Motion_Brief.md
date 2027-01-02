# Augustus super: Full Circuit (body motion)

The body animation for Augustus's level 1 super, Full Circuit (236236 + S). This is the motion only. The lightning, rod columns and the cinematic cut-in come later as separate pieces.

Folder `super_full_circuit/` follows the same layout as his other moves: `frames/` (black and gold), `frames_key/` (key colours for the live palette swap, same file names) and `super_full_circuit.json`.

## Numbers
- 34 frames, 71 ticks at 60 ticks a second.
- Canvas 482 x 724, origin (265, 724) at his feet, same scale as his idle.
- He stays on one spot for the whole move. It starts from and returns to his idle.

## Beats
| Beat | Frames | Ticks | What happens |
|---|---|---|---|
| Gather | 1 to 5 | 0 to 9 | He draws both fists up into a wide, raised pose. **Frame 5 is the held pose: freeze the super flash on it.** |
| Drop | 6 to 8 | 10 to 15 | Coat flares, fists go overhead, he drops. |
| Slam | 9 to 15 | 16 to 30 | Both fists on the ground. **Frame 9 is the hit drawing; every rod fires on tick 16.** His coat settles over the following frames. |
| Surge | 16 to 20 | 31 to 45 | Fists stay planted, he lifts his head to look forward. Frame 20 can be held longer if the bursts need more time. |
| Recover | 21 to 34 | 46 to 70 | He rises, flexes his mechanical hand and returns to idle. |

Hold times per frame are in the json (`hold_ticks`).

## Where the fists land
On frame 9, in pixels from his origin, facing right (y is negative upward):
- Mechanical fist: x = 16
- Bare fist: x = 105
- Centre between them: x = 60, on the ground line. Put the fist burst here.

## Rules from the design, for wiring
- Invincible from tick 0 through the slam.
- Costs one bar of Devotion.
- With no rods out, the only hit is the burst around his fists.
- Every rod that fires is used up afterwards.

## Not in this package
- No effects are drawn into these frames.
- Still to come as separate layers: arm crackle for the gather, fist burst, rod column with floor ring, floor surge.
- The cinematic cut-in, which will start from frame 5.

## Preview
`full_circuit_motion_preview.mp4`: the move in black and gold and in crimson side by side, at real speed twice and then 3x slow. `contact_super_full_circuit.jpg` shows every frame with its hold.
