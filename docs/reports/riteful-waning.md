# Avner: Riteful Waning (Dec 12)

Jay's brief and art: `data/characters/avner/Avner_RitefulWaning/` (unpacked from `Avner_RitefulWaning.zip`;
`Riteful_Waning_Brief.md`, `riteful_waning.json`). Tests: `tests/riteful-waning.test.js`.

## What changed

- **214 + L, M or H while Riteful** plays the new move: he turns his back, coils with the blade overhead (the tell,
  ticks 1-14, untouched), drives the thrust forward into the deep lunge, holds it, and returns. A lance of moonlight,
  a spiral and a cone fire along the blade, and smoke kicks up at both feet. 31 frames, one hit, active on ticks
  15-20. When he is not Riteful, 214 plays the normal Waning exactly as before.
- **Placement is the brief's data, tick by tick.** `node scripts/riteful-waning-prep.mjs` reads `riteful_waning.json`
  and cuts one body sheet (`sheets/rw-body.png`) and eight effect sheets (`sheets/rw-*.png`), every cell already sitting
  where the JSON puts it relative to the move's start point, with the brightness baked in. The brief's start point
  (the ground under his idle hip) is exactly his position in the game: the brief's idle and the game's idle line up.
- **Movement:** he stays put during the move (the travel is in the drawings, as the brief asks) and steps 109 brief px
  (about 30 game px) forward on the last frame, so the game's idle picks up right where the return drawing ends.
- **Layering:** cone, lance and the back-foot smoke behind him; spiral, lance front and cone front in front. The
  front-foot smoke is in front through tick 28 and behind him from tick 29, and it keeps fading after the move ends.
  The smoke stays where it started. All the layers pause with him during the hit freeze.
- **Smoke blend:** the brief's `screen` blend is real: sprites can now say `"blend": "screen"` (drawing only).
- **Guard pierce** (new general rule: a frame's `tip` boxes and the move's `tipBreak`): the blade's last fifth is its
  own box. If the tip alone reaches a blocking opponent, the block breaks and the hit lands as a stagger. If the near
  part of the blade reaches them, it is blocked as normal. A parry still catches it at any range.

## Numbers I chose (all first guesses, to tune)

- Startup 15, active 6, recovery 11 (= the brief's 31 ticks). Damage, hitstun, blockstun, hitstop and pushback are the
  normal Waning's for each button (L 600, M 750, H 900; M and H keep their slide on hit).
- **Stagger** (the guard break): a normal standing or crouching hit with 30 frames of hitstun (a clean hit has 17-21).
  That leaves him clearly plus, so a fast normal combos after it.
- Hitbox ends at the **blade tip** (189 game px from his start point at the deep lunge), not at the effect's star
  point further out. Brief section 1 leaves this to Jay.
- The slash hit effect still plays on contact (the normal Waning has it).

## Tests

- `npm test`: 784 pass (4 new: Riteful vs not for L / M / H, the 30 px step, tip breaks a block while closer is
  blocked, parry beats it). `npm run build` passes.
- Filmed with `node scripts/shots.mjs <folder> rw-` (`rw-right`, `rw-left`, `rw-hit`: a still every tick). Facing
  left, the effects fire toward the opponent. I could not pull frames from the preview video (no video tool on this
  machine), so I checked the stills against the JSON's placement instead.
- The film tool was fixed on the way: it had been drawing placeholder boxes instead of art for everyone (Vite gives it
  full-path addresses when the folder's spelling differs in case), and it now knows the screen blend.

## To play-test

1. Rite Cancel something, then 214 + L / M / H: does it look like the preview video?
2. The guard break: have the dummy block, try it at the tip and a step closer. Does the tip range feel right?
3. Is 30 frames of stagger the right reward? What should follow it?
4. Reach: should the hitbox follow the effect's star point (much longer) instead of the blade?
5. If anything cancels out of it (a super on hit), he can visibly jump back up to about 60 px, because his real
   position only moves at the end. Tell me if you see it.

## Known gaps (from the brief, not fixed)

- Turn frames 1 and 2 draw the blade too long; new ones are coming. No in-between from the coil to the lunge.
- The smoke is Moon Cycle's dash smoke, reused.
- No guard-break burst (the engine has no generic one) and no sound.
- The engine's rule that dims an effect by 15% while it covers a fighter also applies to these layers.
