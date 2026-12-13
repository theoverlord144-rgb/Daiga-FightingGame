# Mission mode (Dec 11)

Jay asked for a basic mission mode that walks a player through the game's basic mechanics, to refine later.

## What it is

**MISSIONS** on the title menu (between TRAINING and SETTINGS). Pick your fighter and the dummy on character
select; missions skip stage select and use the default stage. Then 13 lessons, in order, against the training dummy:

1. Walking: walk forward a second, walk back a second
2. Jumping: a neutral, a forward and a back jump
3. Dashing: dash and back dash
4. Super jump and air dash
5. Attacks: hit the dummy with L, with M, with H
6. Chain combo: a 3-hit combo
7. Launch and air combo: hit them in the air after a launch
8. Special moves: hit with any special
9. Blocking: the dummy (the CPU) attacks; block 3 hits
10. Throws: forward + H up close, against a dummy that blocks everything
11. Rite Cancel: R+S on a hit (Rite bars kept full)
12. Parry: M+H as the CPU's attack lands
13. Supers: do a super (Devotion kept full)

A card under the health bars shows the lesson number and name, what to do, the controls, and each goal with its
count. When every goal is met: a CLEAR banner for 1.5 seconds naming the next lesson, then a fresh start for it.
Enter pauses: resume, retry the lesson, skip it, the command list, character select, main menu. After the last
lesson: ALL MISSIONS CLEAR, with play again, character select, main menu. Health refills between exchanges, as in
training.

## How it is built

- `data/system/missions.json`: every lesson (name, text, controls, the dummy's training settings, resources kept
  full, goals). Reword, reorder, add or remove lessons there; no code change needed. Goal types: time spent in a
  state, entering a state, a jump in a direction, your hits (filtered by normal / special / super, button, combo
  hit count, you in the air, throw), and events by you or the dummy (block, Rite Cancel, parry, super flash).
- `src/ui/missions.js`: the goal checker. Reads the game after each frame; never changes it.
- `src/ui/screens/mission-screen.js`: the screen. Runs the training dummy (`training.js`) with each lesson's settings.
- Wired in `app.js`, `title.js`, `select.js` (mission mode goes straight to the fight), `music.json` (its own
  song, `MissionMode_Song.mp3`, Jay's, added the same day; not offered on stage select), `main.js` (big-moment slow motion plays, as in training). The title menu items after TRAINING moved
  down one, so Settings and the box editor return to their new places.
- Nothing in `src/core/` changed.

## Decisions I made

- The blocking and parry lessons use the CPU as the attacker: it is the only dummy that attacks without a recording.
  It also walks and blocks, so those lessons can take a little while.
- "Supers" counts doing a super (the super flash), not landing it: some supers' hits come from follow-up states the
  checker can't tell apart from normals yet.
- Toyle has no specials, throws or supers yet, so his lessons 8, 10 and 13 can't be cleared. Skip them.
- No saved progress and no lesson list yet (both easy to add).

## Tests

`tests/missions.test.js` (9 tests): every lesson's data is valid against the training menu and every cast member;
walking, jumping (directions told apart), dashing, the three attack buttons (a whiff counts nothing) and a throw,
played with real inputs; the hit and event filters. Full suite: 789 pass. `npm run build` passes. The screen was also
run through Vite on a stand-in canvas (every lesson, skip, finish, back to the title) with no crash; it has not been
looked at on a real screen.

## To play-test

- Does the card sit well under the health bars, and is it readable over the fight?
- Lesson wording and order; whether the walking time (1 s each way) and the block count (3) feel right.
- Blocking and parry against the CPU: does it attack often enough?
