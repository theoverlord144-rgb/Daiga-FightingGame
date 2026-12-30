# Combo test rules (Jay, Dec 26)

Jay: "lets go do them all, but as a test meaning we can revert back if needed."

## What this is

The twelve tuning changes from the research report (`reports/Anime fighter combo systems compared.md`) are in the game
as **one switch**. Nothing in the normal rule files or the character files was changed: the test is a separate file,
`data/system/combo-test.json`, laid over them while the switch is on.

## How to switch it

- In training: **F2 → last page, TEST RULES → COMBO TEST RULES on / off**. The fight on screen carries on with the new
  rules at once. The browser remembers the choice, and Versus and Missions use it too.
- It starts **on** (the file's `on`). To make off the default, set `on` to false in the file.
- To throw the whole test away: switch it off, or delete the file and its lines in `src/ui/boot.js`. The few new rules
  in the core do nothing without the file's numbers.
- Netplay and the sync test never use it. A saved replay remembers whether it was on.

## The twelve changes, as built

| # | Change | Built |
| --- | --- | --- |
| 1 | Avner's hit freeze: 5H and 5S 25 → 14, j.H (first hit) and j.S 20 → 13; charged 5H stays 24 | yes |
| 2 | Juggle limit 10 → 16, soft launch cost 3 → 2, stun fades faster with combo time (ground 100 / 85 / 65 / 45%, air 100 / 80 / 55 / 35%), forced tech still at 480 frames | yes |
| 3 | Scaling by button: each later hit keeps 85% after a light, 89% after a medium, 92% after anything else. Starters: lights 80%, air normals 80%, a low or overhead that is not a light 90%, Avner's 5M 100% | yes (see note) |
| 4 | A repeated move keeps its full hitstun (still half damage) | yes |
| 5 | Counter hit: +10% damage on that hit; extra freeze on the fighter who was hit only: light +1, medium +3, heavy / S +8, anything else +5 | yes |
| 6 | Corner: the attacker slides back the full pushback, so the gap is the same as mid-screen | yes |
| 7 | Throws 1,000 → 1,400 | yes, for every throw that did 1,000. **Neta's throw is not built: it needs drawings.** |
| 8 | Chip: a blocked special or super takes 5% of its damage, never the last point of health | yes (projectiles from specials and supers too) |
| 9 | +2 frames of hitstun on a crouching fighter | yes |
| 10 | Absolve 200 → 100 Devotion (300 → 200 against a Witness combo) | yes |
| 11 | Ground hits push further the longer the combo runs | built, **left off** (it was only wanted if ground loops show up); `pushbackGrowth.on` in the file |
| 12 | Guarding in place: holding back while the opponent is attacking within 250 px does not walk away; back dash still works | yes |

Notes, where I made the call:

- Row 3: Avner's 2M is a low medium, so the "lows 90%" rule keeps it at 90%; only his 5M went to 100%.
- Row 3: "anything else 92%" covers heavies, S, specials, supers and projectiles.
- Row 5: the +5 for a special's counter hit is mine (the list only named normals).
- Row 12 counts only the opponent's own body attacks that can be blocked, in their startup and active frames.
  Projectiles do not hold you in place. The guard drawing shows where the character has one (Avner).

## What was checked

- `npm test`: 949 of 949 pass on the normal rules (nothing was weakened; they never see the test).
- `tests/combo-test.test.js`: 12 new tests run every row above with the test on.
- One trial run of the whole test set on the test rules: every combo test still passes (Jay's 17-hit Avner route,
  Neta's routes, Largos's 5L > 5M > 5H > 4H > 5S). The only tests that differ are the ones that pin the numbers the
  test changes on purpose (Absolve's cost, counter-hit freeze).
- `npm run build` passes.
- **Not seen on the real screen**, and combo damage with the test on has not been measured.

## What to play-test

1. Avner 5H / 5S / j.H / j.S: does the shorter freeze still feel heavy? Are the links after them harder?
2. Long juggles: do they go on longer but end by themselves (stun running out) rather than by dropping out?
3. Starting a combo from a light or a jump-in against starting from a medium or heavy: is the damage gap right?
4. Counter hits with a heavy: is the long freeze on the victim enough time to see it and pick a bigger combo?
5. Corner pressure: after a blocked string you now end further out. Too far?
6. Blocking near an attack: does standing still feel right, or does it stop you walking away when you wanted to?
7. Throws at 1,400 and chip on blocked specials: noticeable, not oppressive?
