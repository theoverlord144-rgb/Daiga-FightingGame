# The thinking CPU (Dec 31)

Jay asked for a CPU that gives a real challenge, so he can play-test against it. This is the first pass.

## What changed

- Two new CPU levels in Settings, above Hard: **Expert** and **Master**. Easy, Normal and Hard are exactly as they
  were.
- In training mode, the dummy's "CPU" stance now uses whatever CPU level is set in Settings (it was always Normal).
- New file `src/ui/cpu-brain.js`. The rules of the game (`src/core/`) were not touched.

## How it works, in plain words

The game can be copied and run ahead very cheaply. Before the new CPU presses anything, it tries the idea on a private
copy of the fight: "if I press this now, and the other player carries on as they are, what happens?" Then it reads the
answer: did the move come out, did it hit, was it guarded, did I get hit, can I carry on after.

Nothing about any character is written into it. It reads each character's own command list and tries it against the
real rules, so a new character, a retuned move or a new special works with no extra work.

- **Guarding.** Every frame it asks "if I stand still, am I hit soon?" If so it finds the guard that takes no damage
  (crouching, standing, or in the air), and if nothing guards it (a throw, a grab) it jumps or back dashes out.
- **Combos.** When its move hits, it tries every move its cancel windows allow. It carries on with the gentlest move
  that still connects and can itself be cancelled (light, medium, heavy, launcher, jump, air normals), and finishes
  with the most damaging ender when nothing carries on. It uses a Rite Cancel to extend when it has a bar to spare,
  and supers as enders when it has the Devotion.
- **Punishes and anti-airs.** When the opponent is stuck (recovering, in the air), it picks the best starter that
  lands before they can act again.
- **Starting something.** Against a free opponent it only uses moves that still touch and stay safe if they guard. A
  throw is preferred when they are holding guard.
- **Moving.** Walks in, dashes from far, sometimes jumps in, sometimes sits on guard inside the opponent's reach.

## The two levels

| | Expert | Master |
| --- | --- | --- |
| Guards a new attack | 90% | always |
| Reaction time | 4 frames | 2 frames |
| Breaks throws | half | 90% |
| Takes a punish | 92% | always |
| Each step of a combo comes out | 95% | always |
| How often it starts something | less | more |

All of these are numbers in one table (`CPU_LEVELS` in `src/ui/cpu.js`), easy to change.

## Measured

CPU against CPU, every cast member, real match rules (my scratch runs, not part of the test suite):

- Master against the old Hard: **31 rounds to 1.**
- Expert against the old Hard: 27 to 8.
- Longest combos seen by character: Khai'ro 32 hits, Avner 17, War'Teun 17, Largos 13, Augustus 11, Neta 9.
- Thinking time: 0.17 ms a frame on average, 5 ms at the very worst, of the 16.7 ms a frame has. It is capped: what
  it can't finish in one frame it carries on with the next.

## Tests

`tests/cpu-brain.test.js` (8 tests, on the frozen test fighter): it never changes the game; guards lows crouching and
a late jump-in standing; takes no damage from 108 different jump-in timings; guards an unsafe move and punishes it;
doesn't swing at someone out of reach; finds the launcher route (launcher, super jump, air hits); stays inside its
thinking budget and plays the same match from the same seed; Master beats the old Hard. `npm test`: 1063 pass.
`npm run build` passes.

## What it does not do yet

- **It has not been seen on the real screen.** Everything above is from matches run without drawing.
- **Set-up moves.** It only values a move by what it does right away. Moves that pay off later (Augustus planting a
  rod, Neta's stance, Largos's vials, Avner charging the Moon) come out only when they happen to hit.
- **Best route.** It builds combos one step at a time, so it finds long combos but not always the most damaging one.
- **Charge moves, Absolve, parry:** not used.
- **Mix-ups** are only "throw if they guard": it doesn't yet deliberately alternate low and overhead.
- Master against Expert is close to even, because both guard nearly everything; the difference shows against a
  person.

## To play-test

Settings, CPU level, Expert or Master, then Versus CPU.

- Does Master feel like a real fight, or cheap? Which part: its guarding, its punishes, its combos?
- Is Expert the right step between Hard and Master?
- Any stutter during its combos? (That would be its thinking time.)
- Does anything it does look wrong for a character (a move used where it makes no sense)?
