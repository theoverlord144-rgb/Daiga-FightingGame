# Forward Rite Cancel (5S side switch)

Jay's brief, Dec 13. "Forward Rite Cancel" is a working name. It is written in one place only:
`data/system/systems.json`, `rite.cancel.forward.name`.

## What it does

When your 5S hits, hold forward (forward, up-forward or down-forward) and Rite Cancel (R+S). In place of the
normal cancel, you jump straight through the launched opponent. You turn as you pass their centre, and you arrive
behind them, level with them, free to act.

- It costs the same as a normal Rite Cancel. It plays the same effect, has the same 8-frame freeze and also gives
  Riteful.
- It goes straight into your own jump, with no pre-jump crouch, using your own jump drawings.
- You can't act until you pass their centre. You are not invincible during that time.
- From the moment you pass, you can do anything a normal jump allows. The jump doesn't use up your air jump or air
  dash.
- Body collision is off from the cancel until you arrive behind them. The brief says to turn it back on as you pass
  the centre, but that shoved both fighters about 40 px apart in a single frame, so I moved it to the arrival.
  Arrival is about 5 to 10 frames after the pass. If you attack before arriving, collision comes back on at once.
- It works for every character with a 5S: Avner, Khai'ro, Largos and War'Teun. Toyle has no 5S yet.

**When it's a plain Rite Cancel instead:**
- the 5S was blocked;
- the cancel comes out of any other move;
- the opponent wasn't launched (armour, or a hit with no launch);
- the input came too late;
- no forward was held.

## The numbers (all in `systems.json`)

| Setting | Value | Meaning |
| --- | --- | --- |
| `after` | 6 | the input still counts up to 6 frames after the 5S hit freeze ends |
| `behind` | 0.5 | arrive half his body width past their centre (Avner: 38 px) |
| `level` | 0.25 | "level" = within a quarter of his body height (Avner: 43 px) |
| `maxSpeed` | 1.5 | forward speed at most 1.5x his normal forward jump speed |
| `rise` | 0.5 to 2 | how far the upward speed may be scaled from his normal jump's to arrive level |
| `minArrive` | 10 | the soonest frame he can count as arriving |
| `followUp` | 20 | hitstun the opponent must still have when he arrives (more is added if short) |

**How the arc is worked out.**
- **The upward speed** is set once, at the cancel. The engine predicts the opponent's flight, then picks the upward
  speed nearest his normal jump's that brings him level with them when he arrives. He arrives on the first frame
  from frame 10 on, still rising, that he is at or above them; if that never happens, at the top of his jump.
- **The forward speed** is worked out again every frame, so he reaches the spot behind them on the arrival frame. On
  that frame he takes on their sideways speed, so he stays behind them.

## What it came out as (against the dummy, from 100 px away)

5S launches very high in this engine: the opponent goes up about 320 px. To arrive level with them, every
character jumps higher than normal. That makes it taller and a little slower than the brief's preview.

| | Jump height vs normal | Passes their centre | Arrives | Where | Their hitstun left |
| --- | --- | --- | --- | --- | --- |
| Avner | 1.30x (282 px up) | 26 frames after the cancel | 33 | 40 px behind, 40 below | 24 |
| Khai'ro | ~1.33x | 24 | 34 | 45 behind, 27 below | 23 |
| Largos | ~1.38x | 23 | 32 | 56 behind, 56 below | 25 |
| War'Teun | 1.00x | 22 | 27 | 40 behind, 4 above | 30 |

These frame counts include the Rite Cancel's 8-frame freeze. Take that off and Avner passes them 18 frames after
moving, against the brief's 12 to 16.

**Float added to 5S launches: none.** Every character's launch already leaves 23 to 30 frames of hitstun when he
arrives, more than the 20 asked for. The rule is there and will add the difference for a launch that is ever
shorter.

## The corner

**Opponent in the corner.** You go through to the wall, turn, and take the wall: a corner steal. They are put in
front of you, and once you arrive the body collision pushes them out. In the test, Avner ends with his back against
the wall at 738 and the opponent 46 px in front of him; nobody overlaps.

**You in the corner.** It works the same way and is the escape.

## One thing that doesn't match the brief

The brief asks for presses from up to 4 frames **before** the hit to count. In this engine, R+S pressed before the
hit sets off the existing **whiff Rite Cancel** at once: 2 bars, green, no jump. 5S hasn't touched anything yet,
and that rule was already there. I left it alone, because the brief says the existing cancel must not change.
Presses during the hit freeze and up to 6 frames after it work.

## Tests

`tests/forward-rite.test.js`, 9 tests, cover:
- Avner crosses, turns on the pass frame, and arrives behind and level;
- the cost and Riteful;
- he can't act before the pass, then air dash and air jump both work;
- j.M after arriving continues the combo, with scaling carried on;
- blocked 5S, 5M, a late input, no forward, and a press before the hit;
- facing left;
- the opponent cornered, and the attacker cornered;
- all four characters.

`tests/rite-meter.test.js` checks the rules file value by value, so it now expects the new block too.
Results: full suite 812 / 812, build passes, drawing smoke test passes.

## Play-test

1. Avner 5S on hit, hold 6 and press R+S during the hit freeze. Does the height and timing feel right? The launch
   is high, so the vault is high.
2. Right after he passes: j.M, the air dash, the air jump.
3. In the corner, both ways.
4. Try R+S 7 or 8 frames late, and with the 5S blocked: you should get a plain cancel.
