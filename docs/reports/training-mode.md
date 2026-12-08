# Training mode (Dec 8)

Jay's brief: a full training lab. "Cut out what you think isn't needed, apply UI/UX principles, integrate it with
the style we have now, and we can refine it later." Pictures are in `docs/reports/training-mode/`.

## What you get

- **A TRAINING menu in the game's own look.** It replaces the old grey pop-up on F2. It has the same slanted bars as
  the other menus, over the paused fight.
  - Open it with F2, or from the pause menu (TRAINING SETTINGS).
  - Five pages: DUMMY, REVERSALS, RECORDING, RESOURCES, DISPLAY. Go up to the page row, then left / right to change page.
  - A card on the right says what the picked setting does and lists the hotkeys.
  - Every change works on the next frame. The settings are remembered.
- **Dummy:**
  - Stance: stand, crouch, jump, CPU, or a second player's controller.
  - Guard: none, all, after first hit, random. Guard height: correct, stand only, crouch only.
  - Hits land as normal, counter or Witness.
  - Air and ground tech on or off.
  - Throw tech: never, always, random.
  - Absolve: never, on the first hit, on the third hit, random.
  - Where R resets to, and who has their back to the wall in a corner reset.
- **Reversals:** what the dummy does on its first free frame after blocking, after hitstun, and on wake-up.
  - Choices: jump, back dash, forward dash, any ground move of its character by name (each L / M / H version), or a
    recording slot.
  - The dummy does it with **real inputs**: it plays the move's motion and presses the button on the exact frame, as
    a player with perfect timing would.
  - A **REVERSAL** tag shows when it came out on the very first frame.
- **Recording:** five slots.
  - F6 counts 3-2-1, then your controls drive the dummy. F6 again stops and saves the slot.
  - F7 plays back on a loop: the chosen slot, a random slot, or the slots in order. Each slot can be switched off.
  - Recordings flip when the dummy is on the other side.
  - They are kept in the browser per character, so they survive a restart.
- **Resources, per player:**
  - Health refill, and what it refills to (100 / 75 / 50 / 25 / 10%).
  - Devotion: normal, full, empty, or locked at 1-3 bars.
  - Rite: normal, full, empty. Riteful always on. Absolve gauge always full.
  - Every gauge a character's data shows on the HUD, picked up by itself: Avner's Moon (locked at 0-3), War'Teun's
    Resonance and Wiretap, Largos's cooldowns (empty = no cooldown), and so on.
- **Display:**
  - Hitboxes in the brief's colours: red hit, green hurt, blue invincible, yellow outline throw-invincible, orange
    armor, magenta throw, white throwable, grey push.
  - The frame data bar. Its startup, active, recovery and total now come with an **ON HIT / ON BLOCK +N** tag in green
    or red.
  - A red **GAP N** tag when a string leaves the dummy free to act between hits.
  - The **attack data card** on the attacker's side for each hit:
    - damage, with the raw number and the scaling it got;
    - guard; hitstun, untechable time or blockstun;
    - the Devotion both sides gained.
    - Under that, the combo: hits, damage, next hit's scaling, juggle and the decay timer. The last combo stays up until the next one.
  - Input history on / off, and game speed (1x, 1/2x, 1/4x).
- **Save and load states:** [ saves the whole game at that frame, ] loads it back exactly, \ switches between 3 save slots.
- **Quick resets:** R puts you back at the reset position. R with left or right held goes to that corner. R with down held swaps sides.

## What I cut, and why

- **Dizzy / stun gauge, tech rolls, the dummy's parry timing:** the engine has no dizzy, no rolls, and parry is a
  timing read the dummy can't fake honestly. "Air recovery" as a reversal trigger is cut too; air tech covers it.
- **Presets and rebindable hotkeys:** the settings are already remembered between sessions. The hotkeys live in
  `data/system/training.json`, so they can be changed there.
- **Persistent box trails, a raw every-frame input list, per-slot weights and start delays:** extra clutter for little
  gain. They're easy to add later if you miss them.
- **Swapping characters or stage inside the menu:** CHARACTER SELECT on the pause menu already does it.
- **Frame bar colours for hitstop and cancel windows:** the bar skips hitstop frames, as most training meters do, so
  advantage reads right. Invincible frames show as a purple top edge on the cell, and armor as an orange one.

## Where the brief and the engine differ

- The frame bar stays at the top under the health bars, not at the bottom: the Devotion meters and the help line live
  at the bottom.
- The dummy's "after first hit" guard holds down-back between hits instead of letting go of the stick. Letting go
  and pressing back again reads as a back dash (4, 5, 4).
- The engine's damage has guts, so "actual damage" is a little under raw × scaling late in a combo. The card shows the
  real number the game dealt.

## Tests

- New `tests/training-mode.test.js` (11 tests):
  - **Determinism:** 300 frames played 10 times from a loaded state end byte-identical; the three save slots keep
    their own states.
  - **Advantage:** 5L / 5M / 5H on the test fighter and 5L / 2M / 5H on the sparring dummy, on hit and block, match the
    numbers worked out by hand from the move data.
  - **Gap:** a 5L > 5L link one frame too late shows GAP 1 and gets blocked under "after first hit"; the frame-tight
    link before it hits and shows no gap.
  - **Reversals:** a jab comes out on the first free frame after blockstun, hitstun and wake-up (checked against a run
    with no reversal). Avner's 214L and a back dash come out on the first free frame after blockstun.
  - **Recording:** five slots; random and in-order playback skip switched-off slots. A forward dash recorded facing
    right still dashes toward the opponent facing left.
  - **Resources:** every mode of every resource on all five characters, both sides.
  - **Attack data:** raw damage, scaling, damage, stun, guard and the combo total match the game.
  - **Escapes:** throw tech and Absolve on / off.
- Rewritten:
  - The old "always full meter" test now uses the per-player switches.
  - The recording test waits through the new countdown.
- Full run: **773 tests pass**. `npm run build` passes, and the drawing smoke test passes.

## Speed

Measured on the real screen (Edge on this laptop, 960x540) with **everything on**: hitboxes, frame bar, attack data
and input history, mid-combo. Drawing took **1.6 ms a frame (2.6 ms worst)** and the game step about **0.7 ms**. A
60 fps frame has 16.7 ms.

## Files

- `data/system/training.json`: every setting, value, help line, hotkey, and the box / frame-bar colours.
- `src/ui/training/`:
  - `training.js` (the dummy, slots, resources, save states, resets)
  - `reversal.js` (reversal inputs and timing)
  - `frame-meter.js` (gap added)
  - `systems-readout.js` (attack data added)
  - `overlay.js` (redrawn)
- `src/ui/screens/`:
  - `training-menu.js` (new menu)
  - `training-screen.js` (wired up)
- `src/core/combat.js`: hit and block notices now also carry raw damage, the scaling applied, the stun and the guard.
  They are read only by the attack data; no rule changed.
- The renderer's box view uses the new colours.
- `src/ui/training/training-panel.js` (the old pop-up) is deleted.
- Pictures: `node scripts/training-shots.mjs <folder>` with the dev server running (set `CHROME` to Edge on this machine).

## To play-test

1. F2: page through the menu with a pad and with the keyboard. Does it feel quick? Is anything hard to find?
2. Set REVERSALS > AFTER BLOCKING to a jab, then hit the dummy with a blockstring. Does REVERSAL show, and does it
   find the holes you expect?
3. GUARD "after first hit": try your combos. Does a dropped link get blocked, and does GAP show the frames?
4. Record two slots, set PLAYBACK to random, and check that it switches between them, and flips when you swap sides (R + down).
5. Save a state mid-combo with [, then load it with ] several times. Does it repeat exactly?
6. RESOURCES: lock Avner's Moon at 3 and use Lunar's Advent again and again.
7. The attack card sits over the fighter in the corner. Tell me if you'd rather have it smaller, or somewhere else.
