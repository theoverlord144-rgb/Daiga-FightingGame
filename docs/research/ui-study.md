# UI study: menus, select screens, trials (Jan 1, 2027)

Jay asked how the UI could be improved further, with research into fighting game UI/UX. This is findings and
recommendations only. Nothing in the game was changed.

How it was done: our own screens were read from the code (not looked at on the real screen this time: the game's
server was down for low memory), and two web research passes covered what published fighting games do and what
players and reviewers praise or complain about. Points marked (general knowledge) could not be tied to a source.
Game UI Database and Interface In Game were not reached, so no frame-level timings were measured.

## Where our screens stand

- **Two looks in one game.** Title, character select, the training menu and the command list use the slash-bar
  look with the hint bar. Side select, stage select, the versus splash, settings and the pause headings use the
  older plain text in gold and grey.
- **Fonts.** Brunson Rough loads only on character select. The display font named for menus (Anton) has no font
  file in the game, so menus fall back to Impact.
- **Hard cuts.** Every screen change is instant, with no transition.
- **Versus splash** shows the placeholder block figures, not the fighter art used on character select.
- **Results:** rematch / character select / main menu over the fight. No stats, win portrait, set score or stage
  re-pick.
- **Pause:** resume, command list, character select, main menu. No settings, no restart.
- **Character select:** no random, no ease-of-use or play-style line, the big art does not change with the colour
  picked, the command list cannot be opened from it. In trials and missions Player 1 still picks an opponent.
- **Stage select:** live full-screen preview and a song row (good). No random. The test stages are listed.
- **Trials:** Augustus and Neta only, five each. Text notation (2H, j.M), not the icons the command list already
  draws. No trial list, no completion marks, no saved progress, no demonstration, no one-button restart, no
  previous trial, nothing shown on a drop.
- **Missions:** 13 lessons, always starting at 1, no list or saved progress.
- **Hints** always show keyboard letters, do not follow rebinding, and have no gamepad glyphs. Rebinding is an
  HTML panel that needs a mouse; pad buttons read "Button N".
- **Remembered between sessions:** settings, bindings, Awakening, training settings. **Not remembered:** last
  fighters, colours, stage, song, trial and mission progress.
- **Accessibility:** effects opacity only. Much text is 10-14 px on the 540-high screen.
- **Leftovers:** the box editor is in the player's title menu; the browser tab says "Toska Engine"; a refused
  confirm on a locked fighter still plays the confirm sound.

## What the research found

### Menus, select screens, results

- A plain list menu that reaches any mode in one or two presses is what gets praised (Street Fighter 6's Fighting
  Ground: https://words.infil.net/w04-sf6review-p6.html). Avatar lobbies used as menus are disliked (Dragon Ball
  FighterZ: https://www.vice.com/en/article/the-menus-in-dragon-ball-fighterz-are-driving-me-nuts/).
- A menu needs its own finished look. Marvel vs. Capcom Infinite was panned for menus that read as placeholders
  and for white text with no backing (https://www.trustedreviews.com/marvel-vs-capcom-infinite-review,
  https://monstervine.com/?p=56846). Fatal Fury: City of the Wolves was praised for its comic-panel menu and
  criticised for small text and menu input delay
  (https://finalweapon.net/2025/02/26/fatal-fury-city-of-the-wolves-open-beta-impressions-fantastic-gameplay-but-questionable-design-decisions,
  https://www.techradar.com/gaming/fatal-fury-city-of-the-wolves-review).
- Character select: ease-of-use stars per fighter help newcomers (Guilty Gear Strive, Granblue Versus Rising:
  https://gamerant.com/guilty-gear-strive-easiest-characters-beginners/); colour is a second step after the
  fighter (BlazBlue manual: https://www.blazblue.jp/cf/manual-switch/en/select_screen/index.html); an announcer
  or the character speaks on pick (BlazBlue, Persona 4 Arena); the music carries energy (Street Fighter 6:
  https://www.engadget.com/street-fighter-6-gets-the-vibe-right-141559193.html). A random slot and a sound on
  every cursor move are standard (general knowledge).
- Wanted when missing: button setup and a button check from character select, and changing stage without going
  back through character select
  (https://toptier.gg/the-definitive-list-of-features-that-every-fighting-game-should-have).
- Versus screen: keep it short and skippable. Tekken 7's 20-second pre-match was a standing complaint
  (https://www.powerpyx.com/tekken-7-review/). Street Fighter 6 lets each player change their fighter's expression
  on the versus banner
  (https://pushsquare.com/news/2022/06/literally-face-off-against-opponents-in-street-fighter-6-with-interactive-versus-screen).
- Results: instant rematch is the single most praised thing, with rematch / character select / stage select /
  main menu offered (Infil and toptier.gg above). Games that shipped without it were patched after complaints
  (Strive: https://gamingbolt.com/?p=475105; Tekken 8:
  https://exputer.com/news/games/tekken-8-online-replay-feature-fixed/).
- Pause: hold-to-pause is expected, and required at tournaments
  (https://www.evo.gg/rules/mortal-kombat-1, https://seekingtech.com/how-to-prevent-accidental-pausing-in-street-fighter-6/).
- Accessibility: menu narration and audio cues (Street Fighter 6: https://automaton-media.com/en/news/20230502-18743/),
  screen reader and colour-blind modes (Mortal Kombat 1). Warning: Tekken 8's striped colour-blind filter made
  players ill and was changed
  (https://www.engadget.com/a-jarring-tekken-8-colorblind-filter-is-concerning-accessibility-experts-111534565.html).

### Trials, tutorials, training, command list, HUD

- Trials: a watchable demonstration is treated as a must
  (https://www.siliconera.com/street-fighter-iii-3rd-strike-online-edition-playtest-striking-down-the-barriers-to-entry/).
  The most praised trials teach combos that are useful in a real match, in tiers from beginner to advanced
  (Street Fighter 6, Infil above; Under Night II has 10 / 8 / 6 per fighter). The usual complaint is trials that
  are impractical, so players go to wikis instead
  (https://www.pcgamer.com/games/fighting/marvel-tokons-simple-but-effective-combo-trials-are-an-elegant-tutorial-solution-that-i-wish-more-fighting-games-had/).
- Timing feedback: a full-speed demo does not teach timing by itself. Street Fighter 6 has a bar over the fighter
  that turns green when a link is possible; Avatar Legends freezes at each step and scores the timing
  (https://comicbook.com/gaming/feature/avatar-legends-the-fighting-game-has-a-unique-system-that-all-fighting-games-should-include/).
- Trial screens: steps down one side with input icons and the move name, the current step lit, a one-button
  restart, a list with completion marks that are kept (general knowledge; every modern example does this).
- Tutorials: one idea per lesson, done hands-on at once, with the reason explained (Mortal Kombat 11:
  https://www.avclub.com/mortal-kombat-11-has-the-best-fighting-game-tutori; Skullgirls:
  https://www.gamedeveloper.com/design/celebrating-the-tutorial-design-of-skullgirls). Street Fighter 6's
  character guides loop the technique while you read, let you take over with any button, and end in a short game
  plan (Infil above). Complaints: too much text up front, and teaching the input without saying when to use it
  (https://toptier.gg/the-problem-with-most-fighting-game-tutorials).
- Training: one-button restart with a held direction for position, five recording slots, reversals per situation,
  user shortcuts (Fatal Fury manual: https://www.snk-corp.co.jp/webmanual/fatalfury-cotw/training/?lang=en-US).
  We already have most of this, on keyboard only.
- Command list: Mortal Kombat 11 shows frame data in the list and lets you pin up to ten moves on screen
  (https://twinfinite.net/features/5-tips-and-tricks-for-mortal-kombat-11-beginners/).
- HUD: big high-contrast shapes, little text
  (https://www.gamedeveloper.com/design/perceiving-without-looking-designing-huds-for-peripheral-vision).

## Recommendations, ranked

Ranked by what the research praises most against how far we are from it. Sizes are rough.

1. **One look on every screen.** Bring side select, stage select, the versus splash, settings and pause into the
   slash-bar look with the hint bar, and put the menu font file in the game. Medium. Drawing only.
2. **Trials worth playing.** A trial list with completion marks and saved progress; the steps as input icons with
   the move name; a "show me" demonstration; a one-button restart; next and previous; the step that dropped
   marked. Medium to large. The pieces exist: the command list draws icons and plays demonstrations, and every
   trial already has a worked answer in its test.
3. **Versus splash and results.** Real fighter art on the splash; results with the winner's art, max combo and
   damage, the set score, and a stage select option. Medium.
4. **Screen transitions and menu feedback.** A short slash wipe between screens (about 8 frames, skippable), a
   flash on confirm, a refusal sound on a locked pick. Small.
5. **Hints that match the device.** Gamepad glyphs when a pad is in use, keys that follow rebinding, rebinding
   inside the game (usable with a pad), and a button check from character select. Medium.
6. **Character select.** Random; ease-of-use stars and a one-line play style per fighter; the big art changing
   with the colour picked; the command list from this screen; no opponent pick in trials and missions. Small to
   medium (the stars and lines need your words).
7. **Remember the last picks.** Fighter, colour, stage and song between sessions. Small.
8. **Pause menu.** Settings and restart on it; hold-to-pause in versus. Small.
9. **Tidy the player's menus.** Box editor and test stages on the dev server only; random stage; the tab title.
   Small.
10. **Readability and comfort.** A minimum text size with backing behind small text; screen shake and flash
    switches in Settings. Small to medium. A colour-blind option needs care (see the Tekken 8 warning).
11. **Missions.** A lesson list with saved progress; each lesson saying why and when; later, a short guide per
    fighter ending in a game plan. Medium, mostly writing.
12. **Training on a pad.** Pad shortcuts for reset, record and save state; pin moves on screen. Small to medium.
13. **Timing help in trials.** An early / late note on a dropped step or a link-window bar. Large; after 2.

Not recommended now: online lobbies, player-made trials, replay takeover. They are praised, but they are big and
sit behind the basics above.
