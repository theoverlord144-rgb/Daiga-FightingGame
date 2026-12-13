# Character voices: Avner's lines (Dec 11)

## What changed

The game has character voices now. These are the first sounds in a fight; before this it only had music and menu sounds. Avner says:

| Line | When |
| --- | --- |
| Character Selected | You pick him on character select |
| Intro | Round 1 starts, against anyone but Toyle |
| Intro_Vs_Toyle | Round 1 starts against Toyle (in place of Intro) |
| Dashing | He starts a forward dash |
| HeavyHit | He starts an H attack: 5H, 2H, j.H, j.2H or 4H (Back Heavy). The throws on 6H / 4H don't count |
| Rite_1 | The quick Rite 1 swings (R let go) |
| Rite_1_Charged | The charged Rite 1 swings (R held) |
| Rite_2 / Rite_3 | He presses R for Rite 2 or 3 |
| SpecialMove_Wanning / _2Option | Waning (214 + L, M or H): one of the two, at random |

## Decisions and why

- **He says one line at a time.** A new line cuts off the one before, so dashing over and over doesn't stack voices. Each player has their own voice, so both fighters can talk at once.
- **Voice volume follows the Sound volume setting.**
- **A trigger can list several takes,** and one is picked at random each time (Waning's two). This is presentation only; the rules never see it.
- **Rite 1 speaks on the swing, not the press** (added later the same night), so the quick and charged versions can each have their own line.
- **Training and mission mode have no round intro,** so the intro lines only play in Versus and Versus CPU.
- **Online play and replays are silent** for now.
- **The lines live in his character file** (`art.voice`), next to his art, and the game's rules never read them. To give another character voices: drop their files into `data/characters/<id>/VoiceLines/` and list them.

## Known

- The round intro is 1.7 seconds, and his intro lines are 3.2 s and 4.8 s long. They keep talking into the first seconds of the fight.

## Tests

- `tests/voice.test.js`, 7 tests (Rite 1 quick / charged and Waning's random pick added later; 803 in all):
  - every file exists
  - a dash says Dashing once
  - H attacks say HeavyHit and throws / L / M don't
  - each Rite says its own line
  - the intro picks the Toyle line against Toyle and nothing in training
- All 801 tests pass, the build passes (the 8 files ship) and the drawing smoke test passes.

## What to play-test

- Volume balance against the music.
- Whether HeavyHit on every H attack gets old.
- The Toyle intro.
