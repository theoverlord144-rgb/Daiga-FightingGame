# The Absolve effect (Jay, Jan 1)

Jay added `data/UniversalEffects/Absolve_FX.zip` (version 2 of his Absolve burst: bubble, pop, burst, rings, with a
brief). It is unpacked beside the zip and built as the brief says.

## What changed in the rules

The brief says the fight freezes when Absolve is pressed and the burst hits on tick 24. Absolve used to hit 7 frames
after the press with no freeze. Now:

- **A 17-frame freeze on the press.** The whole game stops, like a super's flash, then Absolve runs exactly as before,
  so the burst hits 24 frames after the press. Its invincibility, knockback, cost and the 40-frame recovery when it
  is blocked are unchanged. Presses made during the freeze are kept, as in a super's freeze.
- **What that means in play:** the attacker sees the Absolve coming for 17 frames but cannot act during them, and
  has the same 7 frames as before once the game moves again.
- **A fix found on the way:** Augustus's Absolve had no invincibility. His own drawings' timing had replaced the
  shared move's timeline, which is where the invincibility lives. A character's own entry over a shared move now
  keeps the shared timeline and adds its own. He is invincible for the 20 frames everyone else is.

## What is drawn

- Frames 0 to 15: the bubble around the fighter, its three blades running off the screen. The stage and the other
  fighter are drawn at 40% brightness until the burst.
- Frame 18: the pop on the chest. Frame 24: the burst (the X), on the hit. Frame 28: the rings. Over by frame 50.
- All four are added as light over both fighters, anchored 55% of the way up the fighter. The bubble is sized to the
  screen (1.3 times its height); the other three are game size and move with the camera.
- The old burst sheet and the blue ABSOLVE spark no longer show. The super look (dark screen, gold glow, speed
  lines) is not used for this freeze.
- Augustus holds his curl drawing through the freeze and bursts on the hit, as the brief's note asks.

## Tests

Two new tests (the freeze, the hit on frame 24, no super cue; Augustus keeps his invincibility and the freeze). Four
older Absolve tests waited a fixed 20 frames for the hit; their waits are now 30 or 37, because the rule changed, and
they check the same things. Results of the full run are in the chat report.

## Seen

On the real screen in a hidden browser, frame by frame (Augustus absolving Avner's 5L on Sheol Circuit): bubble and
blades, dimmed stage and attacker, pop, the burst on the hit with Avner flung, rings. No page errors.

Not seen: the air version, Player 1 absolving, the HUD flame at the burst, the whole thing at full speed by eye.

## Things to know

- **Reach.** Absolve still only reaches 110 px each way. In my first take Avner's 5L hit from its tip (about 165 px
  apart) and the Absolve missed him. That was true before today; it shows more now that the effect is big. A wider
  hitbox is a one-number change if Jay wants it.
- **Loading.** The four sheets start loading when a fight starts. On this machine, short of memory, they took a few
  seconds; an Absolve in the first seconds of the first fight could show without them.
- The brief's "HUD Absolve flame plays its scatter" is left to the HUD's own flame code, which reacts when the
  gauge empties (on the press, not on frame 24).
- The hit sparks (the universal spark and the attacker's own) still play on the burst's hit, under the X.
