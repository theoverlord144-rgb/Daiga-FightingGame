# Combo trials (Jay, Dec 31)

"Lets work on some basic trial combos for Augustus and Neta."

## What it is

A new TRIALS entry on the title menu (under MISSIONS). Pick a fighter, and you get that fighter's combos one at a
time against a standing dummy. A card on the right lists the combo's steps; the one to do next is marked, the ones
landed are ticked. Land every step as one combo and it says CLEAR and moves to the next. Drop the combo, or land a
wrong hit, and it starts over; both fighters go back to their starting places a moment later. The pause menu
(Enter) has Retry, Skip and the Command List. A fighter with no trials yet shows NO TRIALS YET.

## The trials

Augustus
1. Light chain: 5L, 5L, 5L, 5M, 5S
2. Launch and air combo: 5M, 2H, jump up-forward, j.M, j.H
3. Ground Wire: 623L up close (his command grab)
4. Rod and pull: 5M, 5S, Plant (5R), Attract (236M), the shock, 5M
5. The core combo: 5M, 5S, Plant, Attract, the shock, 5M, 2H, jump, j.M, j.H, Drop (j.R)

Neta
1. Chain into the launcher: 5L, 5M, 5H, 5S
2. Launcher air combo: 5L, 5M, 5H, 5S, hold up-forward, j.M, j.S
3. Catalyst into Burial: 214L, Abide (5R), Burial (H)
4. Back Heavy air combo: 5L, 5M, 5H, 4H, jump up-forward, j.L, j.M, j.H
5. The full route: the same, ended with j.S

## Decisions

- Every trial is a combo the game's own rules allow: a test plays each one with real button presses against the
  same dummy the screen uses (which recovers in the air when it can), and fails if one can't be finished in one go.
  That caught one of mine: after Neta's launcher, straight up into j.M is not a true combo (the dummy recovers);
  up-forward is, so the trial says up-forward.
- Trials are data (`data/system/trials.json`): to add or change one, edit the list. Each step is a hit by a named
  move, or a move that doesn't hit by itself (Plant, the stance), or a note that is only shown (a jump).
- Trials 3 and up for Augustus and trial 3 for Neta keep the Rite bars full, so a retry never waits for a bar.
- Each trial starts the fighters at the distance the combo works from (70 to 110 px apart).
- Trials use the default stage and the mission song, like Missions.
- Neta's trial 4 and 5 need the jab right as he leaves the ground (the route that was already in his tests): they
  are the hard ones. Say if you want an easier fourth.
- Nothing in the rules changed. The checker only reads the game.

## Tests

`tests/trials.test.js` (4 tests): the data names real moves; every trial clears in one go; a drop, a wrong hit
and a combo that starts on the wrong move all start it over; a move that hits several times is one step.
All 1070 tests pass.

## Not done

- No saved progress, no trial list to jump to a chosen one (Skip steps through them).
- No demonstration that plays the combo for you.
- Inputs are shown as number notation (5L, 236M), not the arrow and button icons the Command List uses.
- Only Augustus and Neta have trials.
- The card and the CLEAR banner have been seen in a hidden browser, not played by hand.

## To play-test

Title → TRIALS → Augustus, then Neta. Are the five each the right combos, in the right order of difficulty? Is the
reset after a drop too quick or too slow (40 frames)? Is the card readable where it sits?
