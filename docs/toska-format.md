# The Toska character format

A character is one JSON file: `data/characters/<id>/<id>.toska.json`. The Toska editor exports it; the engine
imports it (`src/core/character.js`). Units in the file are **pixels** and **frames** (1/60 s). The engine converts
pixels to its integer units (1 px = 100).

## Versions

| Version | What it is |
| --- | --- |
| 1 | The editor's export: `{ engine: "Toska", version: 1, character, moves[] }`. Moves carry frame data, boxes and a sprite sheet. Always loads. |
| 2 | Version 1 plus everything the engine adds: `character.stats`, explicit `timeline` events per move, `cancels`, `states` (overrides for system states; e.g. `{ "jump": { "loopFrom": 59 } }` makes a looping state restart from that frame instead of 0). Version 1 files are upgraded to 2 on load. |

Every later version must keep loading every earlier one (`tests/character.test.js` checks version 1).

**Assumption (Phase 2):** no real editor export existed yet, so version 1 is defined here from the brief. When the
real export arrives, the importer maps its fields; any field this page doesn't know is kept and ignored.

## `character`

```json
{ "id": "avner", "name": "Avner", "stats": { ... } }
```
Jumps, pre-jump and air dashes (Dec 25): the shared numbers are `data/system/movement.json` (named settings, in px of a
700 px character); a character overrides one with `stats.movement: { "jump_height": 600 }`, or with the older stats
(`jumpUp`, `superJumpUp`, `airJumpUp`, `jumpForward`, `airdashSpeed`, `airdashFrames` ...), which win. A character with its
own `gravity`, or its own up speed for a jump, falls at `gravity` in it. `launchJumpUp`: the super jump after a launcher.

`stats` (version 2; every other value has a default in `data/system/fighter-defaults.json`): health, movement speeds,
gravity, jump, landing, standing/crouching/air hurtboxes and pushboxes. A value in a timeline can name a stat with
`"@statName"`. The dash jump (Dec 26): `dashJumpBoost` (px/frame, default 1) is added to the forward speed of a
jump or super jump started out of a forward dash; 0 = none. The dash skid (Nov 29): `dashSkid` (px/frame, default 4) is the speed a forward dash keeps when it
ends, or when a ground normal is cancelled out of it; `dashSkidKeep` (out of 10000, default 8000) is how much of it
is left each frame. It carries through `dashStop` (where normals can now be pressed) into idle, crouch and ground
normals; a state with its own `vel` / `addVel` (walking, a move with a step) or anything else ends it. 0 = the old
dead stop. A teleporting dash (no velocity) has none.

## `moves[]`

| Field | Meaning |
| --- | --- |
| `id` | Unique name, also the state name (`"5L"`, `"236H"`). Defaults to `input`. |
| `name` | Display name. |
| `input` | Command in numpad notation: `5L`, `2M`, `6H`, `j.H`, `236L`, `j.214S`, `[4]6H`, `5R`, `22HS` (two buttons = a chord: pressed together, up to `chordWindow` frames apart in either order). Buttons: `L`, `M`, `H` (the attack buttons), `S`, `R` (Rite). `5` = any non-down direction, `2` = any down direction, other single digits are exact. `j.` = in the air. |
| `kind` | `normal`, `special` or `super`. Inferred from `input` if missing (a motion = special, a double motion like `236236` = super). A special with a two-button input is written by hand. |
| `riteful` | `{ ...overrides }` on a special: its **Riteful version** (the Rite meter, Dec 4). The engine builds a second move, `<id>_rf`, from this move with the overrides laid over it (a field named here replaces the move's own whole; `"hitboxes": null` drops them), kind `special`, no input of its own, the move's stance unless it names one. It comes out in the move's place when the move starts while the fighter is Riteful (after a Rite Cancel); it costs nothing more. With no `sprite` of its own it is drawn with the move's. An older file's `ex` object is read as `riteful`. |
| `cashout` | `true`: a **Cashout** move (the Rite meter). Only with every Rite bar full and a max of at least `cashout.cost`; it spends that many bars and lowers the fighter's max by `cashout.maxLoss` until the next round (the lost bars show cracked). |
| `startup` | Frames until the first active frame, counting it (a 4-frame move hits on its 4th frame). |
| `active` | Frames the hitbox is out. |
| `recovery` | Frames after the last active frame. Total length = startup − 1 + active + recovery. |
| `damage` | Base damage. |
| `hitstun`, `blockstun`, `hitstop` | Frames. |
| `pushbackHit`, `pushbackBlock` | How far the defender slides (px). |
| `selfPushback` | How far the attacker slides back when the defender is cornered (px). |
| `recoil` | How far the attacker slides back every time the move touches, on hit or block (px, default 0). Adds to the corner slide. Not for projectiles. |
| `recoilBlock` | More recoil, only when the move is blocked (px, default 0): Augustus's 5S is shoved far back off a guard. |
| `pushbackFrames` | How many frames the hit's pushback slide lasts, instead of the shared `pushbackFrames` of `battle.json` (hit only): a long standing skid (Augustus's 5S, 40). |
| `stayAtWall` | `true`: the hit's pushback just stops at the wall; the attacker is not pushed back off a cornered defender, at the wall or on the way to it (Augustus's 5S). |
| `hitstunByUse` | `[first, second, …]`: the hitstun of a grounded hit for each use of the move (or projectile) in one combo, the last entry repeating; it replaces the repeat penalty on hitstun (the rod shock: 36, 26, 10). Combo time still shortens it. |
| `cancelByName` | `true`: out of a cancel window only when the window names the move, never through its `#kind` (Augustus's Plant is a special by kind, but a normal's "specials" do not include it). |
| `guard` | `high` (blocked standing only), `mid` (either), `low` (crouching only), `unblockable`. |
| `reach` | How far forward the move reaches (px). Informational: the CPU and the frame readout use it. |
| `hitboxes` | `[[x, y, w, h], ...]` during active frames. `x` is forward from the fighter's feet, `y` is up. |
| `hurtboxes` | Hurtboxes for the whole move (default: the stance's hurtbox). |
| `counterHit` | `"all"` (default: the whole move is in counter-hit state), `"startup+active"`, or `"none"`. |
| `negativeEdge` | `true` lets releasing the button fire the move. |
| `sprite` | `{ image, columns, rows, count, holds, frameW, frameH, originX, originY, scale }`. `image` is a path inside the character's folder, and only `sheets/` is shipped with the game (raw art can sit anywhere else in the folder). `holds[i]` = game frames sprite `i` shows; missing = spread evenly; a move lasts startup − 1 + active + recovery frames (startup counts the first active frame). `scale`: sheets stored larger than game size are drawn at this scale (0.5 = stored at 2×). Make sheets with `node scripts/sprite-prep.mjs` (below). |
| `chip` | Damage dealt through a block (default 0). |
| `blockHitstop` | Hitstop on block (default: `hitstop`). |
| `airBlockable` | `false` = can't be blocked in the air (default `true`). |
| `knockdown` | `true` = knocks a standing opponent down (the hard knockdown). The older way to write `hitReaction: "hardKD"`. |
| `hitReaction` | The hit state the defender goes into: `normal` (default), `slide`, `spin`, `tumble`, `backflip` (Jan 1: flipping backward end over end, floaty; state `hitBackflip`), `airSpin` (Jan 1: laid flat and rolling; state `hitAirSpin`), `crumple`, `softKD`, `hardKD`. A character draws the two newer ones with `art.hit.backflip` / `art.hit.airSpin` (`{ states, start, loop }`, like `art.hit.spin`); without them the tumble / spin drawings show. Each one's numbers are in `data/system/combo.json` under `hitStates` (a move's own `launch`, `airHit` and `untech` win). `spin` and `tumble` on a move with no `launch` pop a grounded defender up as a soft launch. `crumple` and `slide` are limited per combo; past the juggle limit every reaction is plain hitstun. |
| `airReaction` | The reaction when the defender is already in the air (default: the same as `hitReaction`). A jumping slam: `airReaction: "hardKD"`. |
| `inZone` | `{ hitReaction, airReaction, juggleCost }`: what the hit does instead while the fighter it lands on is standing in a zone of the attacker's (a projectile with `zone`, like Avner's moonlight). Anything left out stays the move's own. Works on moves and projectiles. A counter-hit reaction still comes first. |
| `moonTrace` | `{ after, at: [forward, up] }` (a character with a `moon` block): when this move hits, with no Moon out, no Moon cooldown and none traced yet in the combo, a Moon Trace starts once the move is past frame `after` (the end of its smear drawing), at `at` px from his feet, and plays the `moon` block's `traceFrames`; then a Crescent appears there (spawn key `trace`). Rules in `src/core/moon.js`. |
| `counterReaction` | The reaction when the hit is a counter hit or a Witness counter (default: the usual one). |
| `heavyHit` | A heavy hit: a standing fighter whose file has a `hitStandHeavy` state (under `states`, with its own sprite) plays it instead of `hitStand`; same hitstun. Default: true for H normals, false otherwise. Also works inside a hit's `hitProps`. |
| `chase` | A state's name: when this move is cancelled into from a move that HIT, that state starts instead (War'Teun's 236 M / H skip their tell in a combo; cancelled from a blocked move the move itself plays). |
| `slideEnds` | `"hardKD"` or `"softKD"`: the knockdown this move's slide ends in (default: the system's, `hitStates.slide.endsIn`). A hard one can be picked up by an `otg` move. |
| `whileVar` | `{ var, hitReaction, airReaction, juggleCost, slideEnds, launch: "none", airHit: { x, y } }`: what the hit does instead while that var of the attacker's is above 0 (a short hidden timer another move sets with `onHit.vars`). Anything left out stays the move's own; `launch: "none"` leaves the move's launch out; it wins over `inZone`. Works on projectiles too (War'Teun's vacuum after Silent Drop hit). |
| `otg` | `true` = it can hit a defender lying in a hard knockdown: a share of its damage, a small lift into air hitstun, once per combo (`hitStates.otg`). After the OTG every later knockdown in that combo is the soft one. |
| `launch` | Sends the defender into the air. `"hard"` (the S launchers: high, super-jump cancel on hit, one per combo: another acts as a soft launch) or `"soft"` (a short pop, jump cancel on hit unless `jumpCancel` says otherwise; costs juggle), at the speeds in `data/system/combo.json`; or `{ type, x, y }` with its own speeds in px/frame (x = away from the attacker; no `type` = soft). |
| `juggleCost` | What this move adds to the combo's juggle total when it hits an airborne fighter, or soft-launches a grounded one. Default in `data/system/combo.json` (`juggleCost` 1, `softLaunchCost` 3). Past `juggleLimit` the fighter falls out: damage, but no untechable time, launch or bounce. |
| `airHit` | `{ x, y }`: how an airborne defender is knocked away (default in `battle.json`). |
| `airMomentum` | `{ push, lift }` px/frame (an air move; needs the top-level `airMomentum`): `push` is forward speed added on its first frame, hit or not; `lift` is his upward speed when it hits an airborne opponent (not a standing one, not on block or whiff), and the opponent takes his forward speed and the lift + `opponentExtraLift`. Rules: `enterState` / `move` / `land` in fighter.js, `applyStrike` in combat.js. |
| `throwboxes` | `[[x, y, w, h]]` during active frames: makes the move a throw (checked against the defender's throw-hurtbox). A throw only comes out when its box would reach an opponent who can be thrown right now; otherwise the input falls through to the next move it matches. So a strike can share a throw's input (Avner's `4H`: back throw up close, Back Heavy from farther; list the throw first), and `6H` out of range gives `5H`. |
| `throwDistance` | px between the fighters while the throw holds (default 70). |
| `throwSwap` | `true` = a back throw: the defender lands on the other side. |
| `throwHit` | Frames after the hold ends before the throw's damage and knockdown: the frame of the hit drawing in the thrower's finish (default 0 = when the hold ends). |
| `throwFx` | `[px forward, px up]` from the thrower: where the throw's hit spark shows (default: at his feet). |
| `pull` | `{ to, frames, push }` (`push: true`: a defender nearer than `to` is pushed out to it as well, so they always end on that spot; Neta's 214 bolt): on hit (not block) the defender slides toward the attacker, ending `to` px in front of them, over `frames` frames, from any range and in the air too. Replaces pushback. |
| `perCombo` | `n`: the move can be used at most `n` times in one combo (it won't come out again until the combo ends). Stops loops. With `perComboOf: [names]` it counts those moves' / projectiles' hits together instead (a move whose hits are all projectiles, or L / M / H as one group). |
| `hitRequires` | A condition on the attacker (same shape as `requires`), read when the hitbox touches: unmet, it touches nothing at all (Anchor only hits a branded opponent). |
| `stagger` | `{ when, hitstun }`: extra hitstun when the attacker meets `when` at the moment of the hit (read before the hit's own `onHit`). |
| `onHitState` | On hit (not block) the attacker switches to this state: an animation branch (a catch). |
| `carry` | A state name. A hit on an airborne opponent sends the attacker to this state instead of `onHitState`, and the opponent is carried: kept where that state's timeline `hold` says (x forward, y up from the attacker's feet), moving at the attacker's speed, until they reach the floor (their own landing takes over: a slam's slide, a knockdown) or the attacker's frames stop holding. Hits on a grounded opponent still use `onHitState`. |
| `remote` | `true`: the hit lands wherever the opponent is, with no box check (it still respects invincibility and `guard`). |
| `oneAtATime` | A projectile name: the move can't start while the fighter has one of those out. |
| `anyDir` | `true`: a plain-button input (`"L"`) that works whatever direction is held (stance follow-ups; pair with `neutral: false`). |
| `nextIf` | `[{ when, to }]`: when the move ends, go to the first `to` whose condition holds, else `next`. |
| `art.aura` (character) | Drawing only. `{ states: [ids], layers: [effect names], fadeIn, fadeOut }`: named effects that loop on the fighter while they are in one of those states (each at its own `at`, behind the body when it says `behind`), fading in and out over that many frames (Neta's stance). |
| `art.hitPulse` (character) | Drawing only. `{ moves: { "<move or projectile>": effect }, other: effect, only }`: one of the character's named effects drawn at the hit point of each of their hits, under the hit spark; `only: true` = instead of any spark (Neta). `over: { "<that effect>": effect }` = a second named effect on top of it, starting on the same frame, on its own holds. |
| `chain` | Drawing only. `{ hand: [x, y], hands: { "<sprite frame>": [x, y] }, retract, headLength, segment: sprite, head: sprite }`: a chain drawn from the hand (px from the feet, x forward) to the far tip of the hitbox while it's out, reeling back in over `retract` frames; once the move hits, it runs to the opponent and stays attached while they're pulled in. `hands` (optional) gives the hand point per sprite frame index, for art where the hand moves; `hand` is the fallback. `segment` is tiled along it, `head` sits at the tip. |
| `sound` | Sound only (the core carries it, never reads it). `{ whiff, material, strength, layer }`: `whiff` names an entry of `music.json` `whiffs` (played on the move's first active frame, hit or not); `material` `"strike"` or `"blade"` and `strength` `"light"` / `"medium"` / `"heavy"` pick its hit and block sounds (`mix.json` `strike`); `layer` names an entry of `fx` played with the hit (not on block). Anything left out is guessed: strength by base damage, material by `hitFx`. A name with no entry is silence, logged once. |
| `hitFx` | Drawing only. `{ sprite, hold }` (or `holds`, frames per drawing): an animation played where the move hits (each drawing held `hold` game frames; it plays through hitstop), instead of the generic spark. |

Version 2 adds per move:
- `timeline`: extra frame events (below), applied after the generated ones.
- `cancels`: `[{ from, to, into: [...], on: ["hit", "block", "whiff"] }]`. `into` holds move ids or groups:
  `#normal`, `#special`, `#super`, `#jump`. `from`/`to` are frame indexes (0 = first frame).
- `stance`: `stand`, `crouch`, `air`. Inferred from `input`.

### Combo fields (version 2)

| Field | Meaning |
| --- | --- |
| `starterProration` | Percent (out of 10000) applied once if this move starts the combo. Default in `data/system/combo.json`. |
| `comboProration` | Percent applied every time this move hits in a combo. |
| `untech` | Frames an airborne opponent can't air-tech after this hit (default: `hitstun`). |
| `launcher` | `true`: the older way to say `launch` type `hard` (on hit, pressing up goes straight into a super jump to follow). |
| `wallBounce` | `{ x, y }`: the opponent rebounds off the wall at this speed. Once per combo unless `bounceLimit` says more. |
| `groundBounce` | `{ y }`: the opponent bounces off the floor instead of being knocked down. |
| `bounceLimit` | How many bounces of each kind this move allows per combo. |
| `specialCancel`, `superCancel` | Normals can cancel into specials and supers on hit or block by default; `false` turns it off, `"hit"` means hit only. |
| `jumpCancel` | `"hit"`, `"block"`, `true` (both) or `false` (default). In the air it spends an air jump; an up pressed on the hit frame or during its hitstop comes out on the first frame after the freeze. |
| `cancelFrom`, `cancelTo` | Override the gatling window (default: first active frame to the end of the move). |

### Meter, specials and supers (version 2, Phase 8)

| Field | Meaning |
| --- | --- |
| `meter` | `{ hit, block }`: Devotion points this move builds on hit / when blocked, in place of the usual amount from its damage (still times the character's give). Leave it out for the usual rule (`data/system/systems.json`). A whiff builds nothing. |
| `cost` | `{ meter, gauge, vars: { name: n } }`: paid when the move starts; the move can't be done without it. `meter` is in Devotion points (a bar is 100). Default: by `level` for supers, nothing otherwise. `meterCost: n` is a short way to set just the Devotion cost. A special paid for with Devotion gives no special gain. |
| `level` | Supers only: `1` (costs 100 Devotion, the default) or `3` (costs 300). The costs are `superCost` in `data/system/systems.json`. |
| `requires` | `{ gauge: n, vars: { name: n or [min, max] } }`: must be true to start the move; nothing is spent. |
| `onHit`, `onBlock`, `onWhiff` | `{ meter, gauge, vars: { name: +n } }`: changes to the attacker's resources when the move hits, is blocked or whiffs (`meter` in Devotion points, added as written: no give multiplier). |
| `neutral` | `false`: the move only comes out from a cancel window that names it. For chain follow-ups ("214L, then L, then L"): the follow-up's input can be a plain button without taking that button over in neutral. |

**S next to an attack button** (`pickCommand` and `decide` in fighter.js): S pressed within `chordWindow` frames
of L, M or H, in either order, is never the S move. The attack button's own move comes out and that S press is used up. If the S move (a launcher) had already started when
the attack button arrived, it is swapped for what the attack button asks for, at no cost and with no whiff meter
(after a cancel only a special or super may take over, never a normal the chain didn't allow).

### `mechanic` (top level, version 2): the character-specific slot

```json
"mechanic": {
  "name": "Charge",
  "gauge": { "max": 5000, "start": 0, "perFrame": 0, "onHit": 0, "onBlock": 0, "onHurt": 0, "label": "Heat" },
  "vars": { "charge": { "start": 0, "min": 0, "max": 3, "perFrame": 0, "label": "Charge", "show": true } },
  "modifiers": [{ "when": { "vars": { "charge": [3, 3] }, "gauge": 0 }, "damagePct": 11000 }]
}
```
A **gauge** (one number with a max) and named **vars** (small counters, clamped to min/max, ticking by `perFrame`).
A var can also say how it's shown (drawing only): `"display": "timer"` shows frames as seconds in the HUD (and
nothing at 0), and `"mark"` puts a mark on the opponent while the var is above 0 (Avner's brand): a colour
(`"#rrggbb"`, a drawn ring), or `{ color, at, hold, sprite }` (an animation looping on the opponent `at` px up,
each drawing held `hold` frames). It fades out over the last second.
For an install (a timer on the fighter themself) a var takes two more drawing-only fields, both active while it is
above 0: `"aura": [{ effect, behind }]` loops named `effects` on the fighter (each drawing held the effect's `hold`
frames; an effect may add `alpha`, `bob: { px, period }` to float up and down, and `"additive": true` on its sprite (or `"blend": "screen"`, any canvas blend: light on black that should read as a cloud, Riteful Waning's smoke)
for light), and `"art": { "idle": "installIdle" }` draws one state with another state's drawings.
Moves use them through `cost`, `requires`, `onHit`/`onBlock`/`onWhiff` and the `addVar`/`setVar`/`gauge`
timeline events. **Modifiers** apply while their `when` holds; `damagePct` multiplies the damage dealt. A move or
event naming a var that isn't declared is an error when the file loads. The HUD shows the gauge and every var with
`show` (default true). A var's `"drain": { "after": frames, "by": n }` takes `by` off it each time `after` frames
pass without the var going up (War'Teun's Resonance). `"display": "pips"` with `"per": n` shows it as bars of `n`
beside the Devotion meter.

### `palettes` (top level, version 2): colour swaps

```json
"palettes": {
  "base": ["#d9534f", "#ff8a7a", "#7a2622"],
  "colors": [
    { "name": "Ember", "colors": ["#d9534f", "#ff8a7a", "#7a2622"] },
    { "name": "Tide", "colors": ["#3f7fcf", "#8ac2ff", "#1c3566"] }
  ]
}
```
Sprite sheets are drawn using **only the `base` colours** (plus transparency): an indexed palette. Each entry in
`colors` swaps base colour i for its colour i, pixel for pixel; the first entry is normally the original. Every set
needs exactly as many colours as `base`, all `#rrggbb` (checked when the file loads). Until a character has
sprites, its placeholder figure uses colours 1-3 (body, limbs, detail). Missing palettes = four default sets. A sheet
pixel that isn't a base colour stays as drawn (the browser console warns).

### `airMomentum` (top level): air normal momentum (Avner, Nov 29)

`{ "liftDecay": 0.85, "opponentExtraLift": 1.0, "maxAirForwardSpeed": 6.0, "attackGravityScale": 0.5, "landingKeep": 4 }`:
the shared rules for moves with an `airMomentum` field. Each earlier air-to-air hit in the combo multiplies the lift by
`liftDecay` (the count resets on landing or when the combo ends); his forward speed is capped at `maxAirForwardSpeed`;
he falls at `attackGravityScale` of his gravity during such a move's startup and active frames; landing out of a jump
in which one pushed him keeps his forward speed for `landingKeep` frames.

### `gatlings` (top level, version 2)

`{ "5L": ["5L", "2L", "5M"], ... }` — which moves each move chains into, on hit or block. Use
`{ "into": [...], "on": ["hit"] }` for hit-only routes.

`chainUses` (top level, optional): `{ "L": 3 }` = this character's own limit on how often one normal comes out in a
string, by its button, in place of `combo.json`'s `chainUses` (lights twice). Augustus: lights three times.

## Timeline events

`{ "at": frame, ...fields }`, or `{ "from": a, "to": b, ...fields }` / `{ "from": a, "for": n, ...fields }` for a range.
Frame numbers (`at`, `from`, `to`, `for`, a state's `duration`, cancel `from`/`to`) can name a stat: `"@dashFrames"`. Frames are 0-indexed. Lasting
fields (boxes, sprite, flags) hold until changed. One-shot fields fire once, on the frame they name.

| Field | Lasting / one-shot | Meaning |
| --- | --- | --- |
| `sprite` | lasting | `{ sheet, index }` or a number (index on the move's own sheet). |
| `hit` | lasting | Hitboxes `[[x,y,w,h]]`; `[]` removes them. Each new `hit` event is a new hit (multi-hit moves), unless it says `"sameHit": true`: then it only changes the shape of the hit already out (a longer reach on one drawing), and a fighter it already struck is not struck again. Optional `hitProps` overrides frame data for that hit (same fields and units as the move; only the ones named). |
| `tip` | lasting | Guard-pierce boxes `[[x,y,w,h]]` (Riteful Waning, Dec 12), listed in `hit` too. A blocked hit that reaches the defender with these boxes alone (the frame's other hit boxes touching nothing) breaks the block: it lands as a hit with the move's `tipBreak` fields on top (`tipBreak`: hit fields like `hitProps`, e.g. `{ "hitstun": 30 }`). A parry still catches it. The hit cue carries `guardBreak: 1`. `[]` removes them. |

**Riteful Air Crescents (Dec 12).** A state's `bufferAll: true`: a button pressed any time in the state still counts
when one of its cancel windows opens (the press buffer reaches back to the state's first frame). Its hold,
`twinRfHold`, opens a window into air normals, jump and dash from frame 6, so a press on frame 1 comes out on frame
6. Projectile drawing fields (drawing only): `spin` (degrees it turns a frame of its age; clockwise facing right,
mirrored facing left; its `anim.impact` cells keep turning from where it ended) and `grow` (its size share on its
first frames, e.g. `[0.45, 0.72]`).
| `hurt`, `push`, `throw`, `throwHurt` | lasting | Box sets. |
| `invuln` | lasting | `{ "strike": true, "throw": false }` |
| `armor` | lasting | Number of hits absorbed (0 = none). |
| `counter` | lasting | Counter-hit state on or off. |
| `gravity` | lasting | On or off. |
| `vel` | one-shot | Set velocity `{ x, y }` (px/frame; x is forward). Missing axis = unchanged. |
| `addVel` | one-shot | Add to velocity. |
| `velScale` | one-shot | Scale velocity by a percentage out of 10000 `{ x, y }` (an airdash keeping 30% of its speed). |
| `sound`, `fx` | one-shot | Cue names for the renderer and audio. An `fx` name listed in the file's top-level `effects` plays that sheet: `{ "haloArc": { hold, at: [x, y], sprite } }` (drawing only; `at` is px from the feet, x forward; `hold` = game frames per drawing). `onHit: true`: it plays only if the move that called it hits, from where and when it was called (dropped if the move ends without a hit; renderer `fxOnHit`; 214 Waning's crescent and shards). `over: { ...sprite }`: a second sheet drawn on top, drawing for drawing (Neta's lightning on his Daiga); it always takes the first sheet's timing, place and size (`src/render/over-sheet.js`). |
| `jump` | one-shot | Engine hook: launch a jump from the stats (`"normal"`). |
| `superFlash` | one-shot | Frames of super flash: the whole game freezes and the screen dims (presses made during it are kept). |
| `freeze` | one-shot | Frames the whole game freezes, like `superFlash` but not a super: cue `freeze`, no super look, sound duck or cut-in (Absolve, Jan 1). A character's own entry over a universal move keeps that move's timeline and adds its own after it. |
| `meter`, `gauge` | one-shot | Add Devotion (points) / mechanic gauge (negative to spend). |
| `addVar`, `setVar` | one-shot | `{ name: n }`: change a mechanic var. |
| `toOpponent` | one-shot | `{ to, frames }`: slide to the opponent, stopping `to` px in front of them, over `frames` frames (never past them; pushboxes still apply). |
| `sling` | one-shot | `{ near: [projectile names], range, x, y }`: with one of the fighter's listed projectiles standing within `range` px of him, his speed becomes `x` px a frame sideways, away from it, and `y` upward (Augustus's Repel beside a rod). With none near, nothing happens: list it after the move's own `vel` on the same frame. Cue `sling`. |
| `tug` | one-shot | `{ toward: [projectile names], dist, else, gap, frames }`: pull the opponent (not a hit; guarding does not stop it): they slide toward the nearest of the fighter's listed projectiles, at most `dist` px and never past it; with none out, toward the fighter by at most `else` px, stopping `gap` px in front. A held, thrown or lying opponent is not moved. `shock: { name, wait }` (Augustus's rod shock, Dec 28): when the pull will bring them all the way to that projectile, the fighter's projectile `name` is made there, `wait` frames ahead (give it `phases` so its box is only out once the wait is over); it faces away from the fighter, so holding back from him guards it. |
| `recall` | one-shot | `{ kinds: [projectile names], into, to: [forward, up], frames, count }`: the oldest of the fighter's listed projectiles still out is used up and becomes projectile `into` where it stood, flying straight to the point `to` px from the fighter, arriving in `frames` frames; `count` names a var of his that goes up by 1 for each one sent. Its end cue says `why: "taken"`. |
| `fire` | one-shot | `{ kinds: [projectile names], into, hot, link, linkMax }`: every one of the fighter's listed projectiles still out is used up and becomes his projectile `into` where it stood (Augustus's Full Circuit: every rod fires a column). `hot: true`: one that is overclocked (its `charge` is full) ends as its kind's `hotInto` instead. `link`: between each neighbouring pair no further apart than `linkMax` px his projectile of that name is made, as wide as the gap. Cue `fire { count }`. |
| `trace` | one-shot | `{ kinds: [projectile names], with, x }`: his projectile `with` is made `x` px ahead of him once for each of his listed projectiles still out, facing it, as wide as the gap to it (`span`). Drawn with sprite `line { once: true }` it is a bolt that runs from him to each one (Full Circuit's floor surge). |
| `spawn` | one-shot | A projectile name (top-level `projectiles`): one appears at its `spawn` offset, facing the way the fighter faces. |

`spawn` may also be `{ "name": ..., "x": px, "y": px, "under": "opponent" }`: this one appears `x` px in front (instead
of the projectile's own spawn offset), or directly under the opponent. `"wait": n` makes it now (placed now: a locked
spot) with its age starting at -n, so its phases, drawing and lifetime all come n frames later (Avner's 22R Moonrise:
the warning). `"byVar": { "var": name, "names": [...] }` in place of `name` picks the projectile by the owner's var
now (`names[value]`; a null entry makes nothing). `endProjectile` (one-shot): a projectile name;
the fighter's own projectiles of that kind end this frame.

Any event's one-shots can carry `"when": { "held": button, "vars": { name: [min, max] } }`: they run only if the
fighter meets it on that frame (the same test as a move's `requires`). It is judged once per event, before any of its
one-shots run, so an event's own `addVar` can't stop its `setVar`. Avner's Halved Moon: three checks during the blade
raise, each `{ "held": "S", "vars": { "moonStage": [1, 3], "moonSpent": [i, i] } }` spending one phase.

More move fields: `perJump` (a group name: one move of that group per jump, until the fighter lands), `oneAtATime` (a projectile name or a list: the move can't start while one is out), `needsOut` (a
`needsNear: { kinds, range }` (Dec 29): the move only starts while one of the fighter's own listed projectiles stands within `range` px of him (Augustus's Repel L beside a rod, listed before the plain one on the same input).
projectile name: the move only starts while one is out), `hitsAirborne: false` (the hit passes through a fighter in
the air), `noZoneMark: true` (this hit never adds a zone's mark), `pinFx: { effect, fromSprite }` (drawing only: a
named effect pinned to the lantern point of each drawing, from that drawing on).

**Warps, catches and bursts (War'Teun, Nov 26).** Three more timeline events, usable by any character:
- `"warp": { "x": px, "y": px }` (one frame): the fighter is somewhere else at once, that far forward (negative =
  back) and up (never below the floor). `"warp": { "behind": true, "gap": px }` puts them on the far side of the
  opponent, `gap` px past, facing them. `"behindIf": "<var>"` beside `x` does that only while the fighter's var is
  above 0 (else the plain `x`). `"warp": { "swap": true }` trades places with the opponent. `"stop": px` beside a
  forward `x`: the step never carries the fighter through a grounded opponent in front; it ends that far short of
  them (and does nothing if they are already nearer). `"face": true` beside `x`: if the step ends on the other
  side of the opponent, the fighter turns to face them (for air steps: nothing else turns a fighter in the air). Cue `warp`.
- `"detonate": "<projectile>"` or `{ "name", "collapse": frames }` (one frame): every burst projectile of that
  kind the fighter owns stops waiting and bursts after `collapse` frames (0 = now); ones within the projectile's
  `resonate.gap` of each other burst as one. Cue `detonate`.
- `"catch": { "to": "<state>", "hitstop": frames }` with `from` / `to` (lasting): a strike that touches the
  fighter in those frames does nothing to them and sends them to that state (a counter stance). Throws,
  supers and `pierce` moves are not caught; projectiles only with `"projectiles": true` (the projectile is used
  up). `"parry": true` marks the universal parry (it gives the parry's Devotion and cue `parry`). Cue `catch`.

**The parry (owner, Nov 28, an experiment).** `systems.json` `guardButton` picks what M+H is: `"parry"` (now) or
`"vow"`. With the parry, every character gets `parry_start` (kind `parry`, neutral only: never from a cancel) and
the free state `parry_success`; `vow_start` keeps its states and art but has no input. Numbers in `systems.json`
`parry`. A universal move or state with no drawings of its own borrows another's with `artFrom` (the parry shows
`vow_hold`, its success `vow_absorb`), the drawings spread evenly over the borrower's length. A character draws
its own by giving `parry_start` / `parry_success` a sprite.
A `spawn` may carry `fuse` and `collapse` to override a burst projectile's own.

## `art` (top level): a character's own drawing rules

Drawing only; the rules never read it. `byVy: { states, pick: [{ above, index }] }` picks an air drawing by vertical
speed (px a frame, up positive; the first row whose `above` the speed is over). `exit: [{ from, into, after, sprite,
frames, holds }]`: leaving `from` for one of `into` (after at least `after` frames there), those drawings play first.
`guard: { range, stand, crouch, air }` (each `{ sprite, index }`): shown while holding back with the opponent
attacking within `range` px. `lantern: { sprite, at }`: one drawing per full bar of Devotion, drawn at `at[sheet
image][drawing]` = [px forward, px up] from the fighter. `throws: { moveId: { throwHold: { sprite, holds }, throwFinish: { sprite, holds } } }`: that throw's own drawings for the
shared throw states. A mechanic var's `aura` entry may carry `swap: { state: effectName }`: in that state the aura is drawn as that effect instead, by its `holds`, in step with the state. `stats.throwHold`: how long a throw is held before it lands (frames; it can be longer than
`stats.throwBreak`, the break window, which is the first frames of the hold). An effect (`effects`, `hitFx`) may give `holds` (frames per
drawing) instead of one `hold`.

## `states` (top level): a character's own states

Overrides for system states (`"walkF": { "duration": 48 }`), and new states of the character's own: stances and
animation branches. A new state takes `duration`, `loop`, `loopFrom`, `next`, `nextIf`, `cancels`, `timeline`, a
`sprite` (like a move's), and:

| Field | Meaning |
| --- | --- |
| `timeout`, `timeoutTo` | Frames in the state, loops included, before it leaves by itself to `timeoutTo`. |
| `onBack` | Holding back leaves to this state (a follow-up pressed on the same frame wins). |
| `layers` | Drawing only: `[{ effect, behind }]`, named `effects` drawn with the state, one pass of the effect per pass of the state. |

## `projectiles` (top level)

`{ name: { speed, spawn: [x, y], hitbox: [x, y, w, h], lifetime, ...frame data, sprite, anim } }`. Pixels and frames.
A projectile is an object in the game state (`game.projectiles`: owner, kind, x, y, facing, age). Its position is
its leading edge; `hitbox` is measured from there (x forward). It flies `speed` px a frame, hits once with its own
frame data (the move fields: `damage`, `hitstun`, `blockstun`, `hitstop`, `guard`, pushbacks, `onHit`, `stagger`,
`hitFx`), and ends on hit, on block, on touching an opposing projectile (both end), past the stage wall, or after
`lifetime` frames. Its hit is its owner's hit (damage, meter, combo) but puts no hitstop or pushback on the owner.
Drawing only: `sprite` (with `additive: true` for light on black) and `anim: { release, loop, impact }`, hold lists
over the sheet's frames in that order; the impact frames play where it ended (cue `projectileEnd`).

A lobbed projectile (Khai'ro's bracelet) has `lob: { rise, hang, drop, land, apex, track, impact, back, margin }`: it rises for `rise` frames along an arc
(fast, then slowing) to `apex` px above the floor over the spot `land` px ahead of its owner (kept `margin` px inside the walls, default 40),
hangs `hang` frames (with `track` it slides toward the opponent, at most that many px a frame), drops straight down for `drop` frames
(speeding up), lies on the floor `impact` frames, and is gone `back` frames later (its way home; `oneAtATime` locks the move until then).
Its lifetime is the sum. Its hitboxes are its `phases` by age, so give it `persist: true`. Its drawing is `lobArt` (look only): `trail` (code-drawn) and `shake` (px), plus the sheet layers `ring` (the projectile itself, looping),
`flash`, `lock`, `marker`, `slam`, `dust`, `streak`. Each sheet layer is `{ fx: name, ...its timing }`, where `name` is one of the character's
`effects`: the sheet and its size, colour, place and opacity live there (so they are on the editor's FX page, once for every strength).

More projectile fields: `endsOnGround: true` (it ends when it reaches the floor), `endFx: { why: effect }` (drawing only: a
named effect played where it ended; why = `hit`, `block`, `ground`, `edge`, `clash`, `recall`), `phases: [[fromAge, toAge, box or null]]` (the hitbox is out only at those ages; null = its
`hitbox`), `persist: true` (it stays after its hit, hits once, never clashes), `noHit: true` (it never hits: a light,
a beam that is only seen), `zone: { box, gravityPct, markVar }` (an opponent inside falls at that share of their
gravity; a hit the owner lands on them there adds 1 to the owner's var), `onEnd: { setVar: { name: n } }` (set on the
owner when it ends, however it ends), `ownerOnBlock` (the same when it is blocked: a longer recovery), `ownerOnHit` (a state the owner switches to on hit, if still in the move that
made it), `hitsAirborne`, `pull`, `carry` (px, `true` = 30: once it hits, the opponent moves along x with it while in hitstun, until it is gone, and is drawn in at most 6 px a frame to stand that many px ahead of its leading edge, so its later hits keep landing; Avner's EX Crescent Throw carries them out and back on its boomerang `path`).
A `phases` entry may have a fourth item, `{ ...hit fields }`: that phase is its own hit, those fields laid over the
projectile's, hitting once however the other phases went, and the projectile stays for its later phases (Moonrise:
the rise, then the explosion; the second counts as the same use for the repeat penalty). `riseArt` (look only; renderer
`drawRise`): a moon rising out of the ground: `warning` (cell 1, cells 2-7 looped while it waits, cell 8; `every`),
`moon` (`rise` frames a cell for cells 1-4, cell 5 for `hold`, cells 6-8 looped at `loop` while it lifts `lift` px
over `liftFrames`), `eruption` (from the rise, `every`), `break` (after the lift, `every`, drawn `centre` + `lift` px
up); each layer's `sprite` carries its own scale and `opacity`.

**A burst projectile** (War'Teun's vacuum) waits, pulls, then bursts once:
`"burst": { "fuse": frames, "collapse": frames, "delay": frames, "active": frames, "linger": frames, "limit": n, "pull": { "range",
"reachY", "bodyY", "speed", "markVar", "markRangePct" }, "scale": { "var", "per", "sizePct", "damagePct" },
"resonate": { "gap", "pct" } }`. It waits `fuse` frames, then for `collapse` frames an opponent within `range` px
(and `reachY` up or down, measured from `bodyY` above their feet) slides `speed` px a frame toward its centre (not
while thrown or lying down); then the burst begins (cue `projBurst`), its hitbox comes out `delay` frames later for
`active` frames, and it stays `linger` more to be drawn.
More than `limit` of them waiting: the oldest starts its collapse at once. `scale`: at the burst, each `per` of the
owner's var makes the box `sizePct` bigger and the damage `damagePct` higher. `resonate`: when a `detonate` finds
several within `gap` px they become one burst at their middle, `pct` percent of the size and damage. While the
owner's `markVar` is above 0 the pull range is `markRangePct` percent. A burst is blocked holding either way, knocks
away from its own centre and never clashes. Cue `projBurst { name, x, y, lv, size, joined }`. Drawing only:
`"burstArt": { "scale": the burst layers' own size (drawing only, the hitbox is not touched), "start": holds, "fuseLoop": holds, "collapse": [drawings spread over the collapse], "burst": holds (the
sheet's remaining drawings, on top), "fire": { sprite, holds, opacity }, "smoke": { sprite, holds, opacity, delay,
rise } (under the fire, drifting up), "shake": { at, px, perLevel }, "ring": { "from": level, "set": "<shockwave
set>" } }`. All of it is drawn with normal blending and enlarged by the burst's size; the projectile's own sheet is
always solid (no effect-opacity rule touches it).

## Making a sprite sheet

All options are listed at the top of `scripts/sprite-prep.mjs`. Fighter strips:
`node scripts/sprite-prep.mjs <drawn strip.png> data/characters/<id>/sheets/<move>.png --frames N [--order 1,4,3,...] [--height 180] [--res 2] [--anchor front|rear|center|slot] [--floor frame|common|<y>] [--tilt 2:12,3:12]`
(`--anchor center --floor common` for moves that travel or leave the ground; `--scale k` to size a crouching
move like the standing ones: every run prints the scale it used; `--order` may list only some frames, e.g. `1,2,3,6`). Effects in a grid:
`--grid 4x2 [--count 7] --size 110 --key black` (glow drawn on black). Art that already has transparency keeps it.

Takes a strip of drawings on a flat background colour (read from the top-left pixel, e.g. magenta), drawn facing
right, left to right. It removes the background with soft edges (no coloured fringe), splits the strip into N
drawings (drawings may touch: each connected piece stays with the drawing it mostly belongs to), puts them in
`--order` (numbers as drawn), stands every frame on one floor line, keeps the planted foot (`--anchor`, front by
default) in the same place, and scales the last frame in the order to `--height` game px, stored at `--res`×. It
prints the `sprite` block to paste into the move (add `holds`).

## Stages (`data/stages/<id>.json`)

Drawing only: every stage plays the same (size and walls are in `battle.json`). `{ id, name, layers: [...] }`,
drawn first to last; each layer has a `type` and a `parallax` (0 = fixed to the screen, 1 = moves with the floor).
Heights are pixels above the ground line.

| Type | Fields |
| --- | --- |
| `sky` | `stops`: `[[0..1, colour], ...]` top to ground |
| `sun` | `x` (from centre), `height`, `radius`, `color`, `glow` |
| `ridge` | `height`, `variation`, `roughness` (bumps across), `seed`, `color` (a mountain line) |
| `haze` | `height`, `thickness`, `color`, `alpha` |
| `arches` | `spacing`, `width`, `height`, `thickness`, `broken` (0..1 share), `seed`, `color` |
| `railing` | `height`, `postSpacing`, `color` |
| `floor` | `top`, `bottom` (gradient), `line`, `tile` (seam spacing); always the last layer |

## Universal mechanics (system data)

- **Vow** (`vow` in `data/system/systems.json`: its numbers and the three strikes as ordinary moves). Move fields:
  `pierce: true` (the move hits through Vow's guard; supers and throws always do) and `crumple: true` (a grounded
  hit puts the opponent in the crumple). To give a character its own art or boxes for Vow, list a move with the id
  `vow_start`, `vow_strike_quick`, `vow_strike` or `vow_strike_full` (only the fields you write replace the
  universal ones), or a state `vow_hold` / `crumple` under `states`.
- **Art slots of the universal systems.** Every character has these states and moves whether it lists them or not:
  `vow_start`, `vow_hold`, `vow_absorb`, `vow_strike_quick`, `vow_strike`, `vow_strike_full`, `absolve`,
  `absolve_air`, `absolve_recovery`, `absolve_recovery_air`, `crumple`. To give one its art,
  list an entry in `moves` with that `id` and a `sprite` (nothing else is needed; the rules stay the universal ones).
  For a move, the sprite's `holds` must add up to the move's length. `scripts/make-slot-placeholders.mjs` fills
  every empty slot with a copy of one of the character's own sheets, named `sheets/<slot>-placeholder.png`.
  Effect slots are in `data/system/effects.json` under `slots`.
  A state's art-only entry goes with a `states` override when the drawings need a different length
  (for example `"vow_hold": { "duration": 36 }` for a loop, `"vow_absorb": { "duration": 14 }` for the absorb pose).
- **A projectile that erupts from the floor**: `"fromGround": true` on the projectile (a rule). Its `spawn` height
  is then measured from the floor, not from the fighter, so it starts in the same place however high they are
  (for example `"spawn": [110, -150]`, rising 14 px a frame, so it has no hitbox up in the air).
- **Where a projectile's sheet is drawn** (drawing only, inside its `sprite`): `"ground": true` stands the sheet on
  the floor under the projectile; `"rooted": true` keeps it where the projectile's path began (a hand growing
  out of the fighter's palm while the hitbox travels along it); `"angle": 45` tilts an upright sheet forward by
  that many degrees.
- **The Rite meter** (Jay, Dec 4; `rite` in `data/system/systems.json`: `bars` 3, `barFrames` 180, `cancel { cost 1,
  freeze 8, window 180 }`, `cashout { cost 3, maxLoss 1 }`, `parryCost` 1, `parryRefund` 0.5). Every character has Rite
  bars (`p.rite`, max `p.riteMax`), refilling one at a time all the time, even in hit freezes, except (`pauseInCombo` true; Jay, Dec 27) while the
  fighter's own combo on the opponent is running: the refill stands still and carries on where it was when the combo ends. Top level of the file:
  `"rite": { "gauge": { "charges": 5, "rechargeFrames": 180, "unlimitedWhile": "install" }, "moves": ["rite_5", ...] }`;
  a missing gauge (or `null`) gets the system's (3 bars, 180 frames). `moves` lists ids of moves whose input uses R;
  they count as specials unless they set `kind` and each costs one bar (`unlimitedWhile`: free while that var is above
  0). **Rite Cancel**: R+S (up to `chordWindow` frames apart, either order) out of a normal or special that has hit or
  been blocked (not a whiff), for `cancel.cost` bars: the fighter is free at once (idle on the ground, `fall` in the
  air, keeping speed), both fighters freeze `cancel.freeze` frames, and he is **Riteful** for `cancel.window` frames
  (`p.riteful`, which only runs while he is not frozen): his next special comes out as its `riteful` version, and any
  special uses the state up (Rite moves and normals don't). If the first of the two buttons already started a Rite
  move, that move is taken over and its bar given back. A state a move's `onHitState` / `onBlockState` leads to that
  has no move of its own (Avner's `crashFall`) can be Rite Cancelled too (compiled flag `handOff`). **Forward Rite
  Cancel** (Jay, Dec 13; `cancel.forward`, its fields explained in the file's notes; null = off): the same cancel with
  forward held out of `forward.move` (5S) that hit a fighter now airborne in hitstun, until `after` frames past the
  hit's freeze; he goes straight into his own `jump` state (no pre-jump) and is steered through them (fighter.js
  `forwardRite` / `startVault` / `steerVault`, fighter fields `vault*`, `hitFrame`; combat.js `separate` turns him as
  he passes and keeps pushboxes off until he arrives); its cue carries `forward` (the name), `arrive`, `rise`,
  `added` (hitstun given to the opponent). **Parry** (M+H)
  costs `parryCost` bars and is refused without them; a caught strike gives back `parryRefund` of a bar (time on the
  refilling one). Cues: `ritecancel { air, whiff, forward? }`, `riteful { move }`, `cashout { max }`. Projectiles take `speedY` (pixels per frame, up is positive) beside `speed`. `wake: { range, reachY, pull, delay, active, limit, endVar }` makes a trap: it waits with no hitbox until the opponent is that near, pulls them in at `pull` px a frame, hits `delay` frames after waking for `active` frames, then is gone; at most `limit` out (a new one ends the oldest); every waiting one wakes when the owner's var `endVar` runs out. A trap's `anim.wake` (holds) plays from the moment it woke, after `release` and `loop` and before `impact` (drawing only). Timeline `"wakeTraps": ["<projectile>", ...]` (one frame) wakes every waiting trap of those kinds the fighter owns. `minY` (px) keeps a projectile from going below that height: it dives, then skims along. A projectile's `hitbox` may be a list of boxes (a slanted beam as a staircase). `wakesTraps: { names, range }` wakes its owner's waiting traps of those kinds it passes within `range` px. The gauge's `fastWhile: { var, rechargeFrames }` refills a charge in that time instead while the var is above 0. A mechanic var's `mode: { states: { state: other }, noJump, pushbackPct, keepFooting }` changes the rules while the var is above 0. `track` (pixels per frame) makes one slide along x toward the opponent, at most that far a frame, until it has touched something (Malik's 2R seal).
- **Absolve** (`absolve` in `data/system/systems.json`; the Absolve move itself is in
  `data/system/burst.json`, whose notes explain it). Move field `onBlockState`: when the move is blocked the attacker
  switches to that state. State field `blocking: true`: the state counts as a block state. Like Vow, a character can
  lay its own art or boxes over `absolve`, `absolve_air`, or the state `absolve_recovery`. (Repel and Draw were removed
  Dec 4.)
- **Counters, Witness** (`counter`, `witness` in `data/system/systems.json`; the file's
  notes explain every number). A move's `counterHit: "none"` makes it immune to both kinds of counter;
  `"startup+active"` makes its recovery safe from Witness only.
- **Devotion** (the meter; `devotion` in `data/system/systems.json`, every field explained in that file's notes).
  Written in Devotion points: `barSize` 100, `superCost` by level `{ "1": 100, "3": 300 }`,
  `gain` (`hitPerPct` 3, `blockedPerPct` 1, `special` 5, `hurtPerPct` 2, `vowAbsorb` 0.5),
  `takeCapPerCombo` 150. The archetypes were removed Dec 4: every character builds the same way. `unit` (100) is how many game units a point is: the game keeps whole numbers only, so a bar
  is 10000 units in `p.meter`. Bars per character: `stats.meterBars` (default 4), `stats.meterStart` (points).
- **Burst** (`data/system/burst.json`): `enabled`, `buttons` (default `"HS"` pressed together), `gaugeMax`,
  `start`, `perFrame`, `hurtPct` (gauge from damage taken), `states` (where it's allowed: being comboed) and the
  `burst` / `burstAir` moves every character gets (invincible, knocks the attacker away, ends the combo).
- **Match** (`data/system/match.json`, versus only): `roundsToWin`, `timerSeconds` (0 = none; both also in the
  Settings menu), `introFrames`, `koFrames`, `timeupFrames`, `meterCarries`, `burstRefillsEachRound`,
  `koLaunch` `{ x, y }` (px/frame, how a standing fighter is knocked down by the final hit).

## System states

Every character gets the states in `data/system/common-states.json` (idle, crouch, walks, jump, landing, and the
hit, block and knockdown states). A character can override any of them under `states` (version 2), or by giving a
move in its version 1 export the same `id` (useful for sprites: a move with `"id": "idle"` gives idle its sheet).
Stun states (hit, block) last as long as the stun: their art plays once through its `holds`, then the last drawing
stays (a block: the pushed-back drawing, then the guard).

## Sheet settings any effect sprite can carry (drawing only)

On the `sprite` block of an `effects` entry, a projectile, or a burst layer: `"offset": [forward, up]` (px; the drawing
moved off its place, mirrored with facing; never the hitbox), `"scale"` (size), `"angle"` (degrees,
clockwise facing right, mirrored facing left), `"tint"` (`"#rrggbb"`: the drawing multiplied by that colour) and
`"opacity"` (0 to 1, multiplied in on top of any effect-opacity rule; this is where a burst projectile's own sheet
keeps it). A named effect's or projectile's opacity is normally `art.opacity["<name>"]`. The editor's FX page
(`?mode=editor&page=fx`) edits all four.

## Warp `above`, and a mark with a sheet (War'Teun, Nov 26)

Timeline `warp` with `behind: true` takes `above: px`: he also arrives that far above the opponent's feet, wherever
they are, with no speed (Wiretap Pursuit). `aboveAir: px` is the height used instead while the opponent is off the
ground (0 = level with them).

A mechanic var's `mark` may be an object (drawing only; the core never reads it):
`{ color, sprite, above, perHeight, intro: holds, loop: holds, fade: holds, live: { hold, gain }, flash: { sound, frames,
gain }, shatter: { sprite, holds, ring: { frame, set, scale } } }`. With `loop` it floats `above` px over the top of the
marked fighter's body (their hurtboxes now, eased), upright and never mirrored, sized by their standing height over
`perHeight`. The sheet's drawings are the intro, then the loop, then the fade, in that order; the fade plays over the
var's last frames. `live`: while the fighter who placed it could spend it now (on the ground, not stunned;
`src/render/mark-live.js`) the loop runs at `hold` frames a drawing and is drawn `gain` times as bright, and the HUD
icon lights up. `flash`: a timeline `sound` cue of that name from the marker brightens it for `frames`. `shatter`:
played in its place when the var drops to 0 before its fade (spent, not run out), with a shockwave ring of `set` at
`scale` on drawing `frame`. Its opacity is `art.opacity["mark:<var>"]`.

## Grabs that hold (Nov 26)

- Move `grab: true`: the hit takes hold instead of knocking away. Unblockable, passes through a fighter in blockstun, takes anyone else in the air (hitstun too). The fighter goes to the shared state `grabbed`.
- Move `hitsGrounded: false`: the hit passes through a fighter on the ground.
- Move `noFallOut: true`: the hit keeps its stun and reaction past the juggle limit.
- Timeline `hold: { x, y, rot }` (lasting; `null` lets go): where the held fighter is kept, in px from the holder's feet to theirs (x forward, y up); `rot` turns their drawing (degrees, drawing only). While a frame has a `hold`, the holder's hits only touch the held fighter and do damage and hitstop only. A frame without one lets go.
- State `gravityPct` (default 10000): the state's share of gravity.
- Move `lock: true` (Dec 7, Avner's Lunar's Advent): a hit (not a block) that takes hold like a grab, on the ground or in the air; blockable as usual, no pushback, never falls out. Pair it with `onHitState`: that state's `hold` keeps them.
- `hold.still: true`: the held fighter stays exactly where they are (`x` / `y` unused). `hold.pose: "<state>"` (drawing only): they show the first drawing of that state of theirs (default their air hit drawing).

## A set object: the relic (Avner's lantern, Nov 27)

Rules in `src/core/relic.js`; the state is `p.relic` (plain data, part of the game state, so rollback keeps it). A character has one only if its file has a top-level `relic`.

- `relic.vars: { state, flames, mark }`: the mechanic vars it keeps in step (`state` 0 in hand, 1 set, 2 coming home; `flames` its charges; `mark` the opponent's mark, in frames). All three must be declared in `mechanic.vars`.
- `flames`, `relight` (frames per flame, only in hand), `autoReturn` (frames set before it comes home), `darkFrames` (the trip home at 0 flames), `strikeLock` (frames after the opponent strikes it), `struckShow`, `returnSpeed` (px a frame), `margin` (px from the walls), `body` / `aim` (px up to a fighter's middle), `markFrames`, `heights: { low, high }` (px: below `low` is low, above `high` is high), `hurtbox` [x, y, w, h] (from its ring, px).
- `catch: { state, at, shift, during }`: the state he plays when it lands in his hand while he is free on the ground (or in a listed `during` state), its point, and how far back he moves (px).
- `toss: { … }`: the bounce off it when a move with `toRelic` throws someone at it.
- `actions: { name: { type, … } }`, fired by a timeline event `{ at, relic: "name" }`. Types: `place` (`from` [px forward, up] from his feet, `to` or `dist`, `frames`, `arc`, `floor`, `drop`), `slide` (along the floor, a hit from `hitFrom`; a sliding opponent is carried `sliding: { speed, frames }` and it stops `pastBy` beyond them; `trail`: effect names), `recall` (`hold`, `button`, `speed`, a hit on the way), `pendulum` (`frames`, `hitAt`, `half`, `box`), `pulse` (`near` px; far needs the mark; a block marks and costs nothing), `moon` (`cost` flames, `fx`, `box`), `fx` (drawing only: a named effect at it), `beckon` (owner, Nov 28: from wherever it is set it flies straight to where the opponent stands at `speed` px a frame, taking at most `frames`; one hit on the way from `box`; it stays set where it stops; struck on its way or its owner hit, the hit is lost; `countsAs`: the move id its hit counts as in the combo, so that move's `perCombo` sees it). Hits carry the usual hit fields; `repeatDamage` / `repeatHitstun` / `repeatLaunch` (out of 10000) apply from the second use in a combo.
- Move `requires.vars.lantern` picks the hand / set versions of a move. Move fields: `toRelic: { speed, maxUp, grace }` (an air hit throws them at it), `slideTo: "relic"` (a slide hit sends them toward it), `slideLimit: { perCombo, then, key }` (after that many, the hit uses `then` instead), `repeatDamage` / `repeatHitstun` / `repeatLaunch` (this move's own repeat penalty).
- Projectile `bend: { range, rangeY, pull, through, into, floorY }`: passing within range of a set relic pulls it toward it; touching it (its hurtbox grown by `through` px) spends a flame and turns it into the projectile `into`, re-aimed (low relic: along the floor at `floorY`; else at the opponent; a marked opponent: homing, `homeTurn`). Projectile `hits` / `rehit`: several hits, `rehit` frames apart.
- Drawing only, `art.relic`: `sprite` (6 drawings: front, 3/4, side, 3/4, dark, struck; origin = the ring), `spin`, `sway`, `swayFrames`, `swing`, `tilt`, `bob`, `light` (sheets for 1 / 2 / 3 flames, drawn over it as light), `lightAt` (px from the ring to the glass), `snuff`, `relight`, `pulse`. A mechanic var `display: "flames"` draws its count as flames under the health bar. A mark's `shatter.first` = the drawing its shatter starts at in the sheet.

- Drawing only, move or `hitProps` (Dec 7): `hitFx: "none"` = no spark (a string in `hitProps` names that hit's own spark: "slash", "none"); `slashSize` = the slash hit's size for that hit (default by damage); `sparkAt` = px above the feet of the fighter hit (at their x) where the hit cue goes, in place of the boxes' overlap.
- Named effects (drawing only, Dec 7): `onOpponent: true` = placed from the opponent's feet on the ground (`at[0]` still forward for the one who played it); `wash: { from, to, alpha }` = the whole fight washed white on those frames of the effect. `art.afterimages[state].ghosts: [{ drawing, from, alpha: [..] }]` = from the state's frame `from`, a copy of how he looked the last time that drawing of the state's sheet showed, drawn where he was then, one alpha per frame.
- Scripted moves (drawing only, Dec 11): `art.scripted[state] = { body, layers, frames }` draws a state from a per-frame list (Avner's Moon Cycle; written by `scripts/moon-cycle-prep.mjs` from the brief's `moon_cycle.json`, never by hand). `frames[f]` = `[layer, cell, forward, up, behind]` per effect cell: its top-left in game px from the fighter's position, mirrored with facing, `behind` 1 = drawn behind him; `layers[name]` = a sheet (origin = each cell's top-left); `body[f]` = `[forward, up]` px the body drawing is moved off his position that frame. Any sheet may carry `blend`, a canvas blend name (`'lighter'`, `'screen'`).
- Voices (presentation only, Dec 11; mix rules Dec 13): `art.voice = { select, intro: [{ vs?, play }], light, medium, heavy, super, hurtLight, hurtHeavy, block, win, lose, on: { <state>: file }, trims: { <file>: dB } }`, paths inside the character's folder (sound files under `VoiceLines/`). `select` plays on being picked; the first `intro` entry whose `vs` is the opponent's id (or has none) at round 1's intro; `light` / `medium` / `heavy` on starting an L / M / H-button normal that is not a throw; `super` on a super or cashout with no `on` line; `hurtLight` / `hurtHeavy` when hit (light / medium-or-heavy hit); `block` on blocking; `win` / `lose` when the match ends; `on[state]` on entering that state (it wins over the rest). How often each is said is `data/system/mix.json` `voice.chance`. Any line may be a list of files: one is picked at random each time, never the same twice running. `trims` lifts or lowers a file that is louder or quieter than the rest. Files may also sit in `Voices/`. Ranked lines (Dec 25, Neta): `say: [{ in: [states], at, play, rank, chance, cuts, endsWhenHit }]` plays when he reaches frame `at` (0) of a listed state; `rank` is normal < throw < stance < special < super < hurt < round, and a ranked line only comes out over silence or a lower rank (`cuts`: over its own rank too; `endsWhenHit`: silenced when he is hit); `chance` 0 to 1. `hurt: { light, heavy, launch }` (each `{ play, chance }`), `round: { start, win, lose, timeLoss, matchWin, matchLose }`, `noRepeat: true` = never the same line twice in a row. A list inside a list = takes of one line; `"file.mp3#t=1.2,1.8"` plays only those seconds.
- Names (Dec 25): a move's `listIn: "<title>"` puts it in that group of the command list (Neta's stance attacks: "From Abide"); a projectile's `moveName` is what training's attack data shows for its hits.
- `cutAngle` (move or `hitProps`, drawing only, Dec 7): the way the blade travels when the hit lands, degrees, written as if facing right (0 forward, 90 up, -90 down, 180 back). Turns the slash hit's beam (`hitFx: "slash"`, effects.json `slashHit`).
- `wake` (Dec 24, Neta's pool) also takes `arm` (its first frames, when it can't wake), `grounded: true` (only an opponent on the ground wakes it), `juggle: true` (an opponent in the air in hitstun wakes it at once, before `arm`, unless they would land before it could hit) and `linger` (frames it stays after its box is gone, for its drawing); with `persist` it hits once and stays to finish. Projectile `endsWhenHit: true`: it vanishes when its owner is hit or thrown (a trap only while it waits). `behind: true` (drawing only): drawn behind both fighters.
- Dec 26 (Neta's Riteful specials): `wake.auto` = the trap wakes by itself at that age and by nothing else; `wake.then` = the projectile it becomes, where it is, once its hit and linger are over; `wake.limitWith` = the kinds counted together for `limit`. `endsWhenHit: "always"` = a trap goes even once triggered; `"waiting"` = only while a spawn's `wait` runs. Spawn `reach` (px) = how far ahead of where it is made it strikes: that spot is kept inside the stage. `zone.juggled: true` = only an opponent in hitstun floats in it, until it has hit. Drawing only: `anim.from` = the sheet drawing it starts at, `anim.wakeCells` = which wake drawing each hold shows. A `riteful` with `listIn` gets its own row in the command list.
- Top-level `tuning: { title, settings: [{ key, label, value, min, max, step, unit, help, writes: [{ at, times, plus }] }] }` (Dec 26): named numbers with a page of their own in the TRAINING menu. Each write puts plus + times x value at the path `at` (keys, or `{ "field": value }` to pick a list entry).
- Voice `say` entries may carry `awaiting: true`: wired before their files exist (silent until then).
- Projectile `turnsInto: { at, name, aim }` (Dec 24, Neta's 2R): at that age it becomes the projectile `name` where it is, flying straight at the opponent as they stand then (`aim` = px above their feet, 80; it does not follow). `pops: true`: it never hits by itself; touching the opponent, the floor or the wall, or at the end of its `lifetime`, it becomes its `burstInto`, whose box is the hit. `faceFlight: true` (drawing only): a drawing that points right is turned the way it flies.
- Drawing only (Dec 25): a named effect's `cutBefore: frame`: if its fighter leaves the move before that frame (a cancel, or being hit), the effect goes at once; past it, it plays on (Neta's stance M: no spike if the burst is cancelled).
- Drawing only (Dec 24): a projectile may carry `over`, a second sheet drawn on top of its own, drawing for drawing, as a named effect can (Neta's 214 lightning).

## Combo test rules (system data, Dec 26)

`data/system/combo-test.json` is a trial set laid over the system files by the game while its switch is on (TRAINING
menu, TEST RULES). The fields it brings, each of which does nothing when absent:

| Where | Field | Meaning |
| --- | --- | --- |
| combo | `prorationBy: { L, M, H, S }` | Share of damage later hits keep after a normal of that button hits (out of 10000). A move's own `comboProration` wins; anything else uses `comboProration`. |
| combo | `starterBy: { air, lowHigh }` | The most a combo keeps when it starts with an air normal, or a low / overhead normal that is not a light. |
| combo | `crouchHitstun` | Extra hitstun frames on a crouching fighter. |
| combo | `pushbackGrowth: { on, per60, max }` | Ground hits push further as the combo runs: `per60` more per second (out of 10000), up to `max`. |
| systems.counter | `hitstopBy: { L, M, H, S, default }`, `victimOnly` | Extra counter-hit freeze by button; `victimOnly` = only the fighter who was hit gets it. |
| battle | `cornerPushback: "full"` | Against a cornered defender the attacker slides back the whole pushback, not the move's `selfPushback`. |
| battle | `chipPct: { special, super }` | Share of base damage a blocked move of that kind does (a move's own `chip` wins); never the last point of health. |
| battle | `proximityGuard` | px: holding back does not walk while the opponent is in the startup or active frames of a blockable attack of their own body within this distance. |
| file | `throwDamage: { from, to }`, `characters: { id: [{ at, value }] }` | Values written into character files (paths as in a `tuning` setting). |

## A throw's own art (drawing only, Dec 26)

`art.throws.<throw move>` (in the thrower's file) already names the drawings for `throwHold` and `throwFinish`. Two more
fields, read only by the renderer:

- `victim: { pose, path: [[frame, forward, up, turn]] }`: where the thrown fighter is drawn, in px from the thrower's
  feet, by frames since the grab (straight lines between entries), turned by `turn` degrees; `pose` = a state of the
  thrown fighter whose first drawing they show. The game itself keeps them on the floor at `throwDistance`.
- `fx: [{ play, at }]`: a named effect started that many frames after the grab.

The thrower is drawn in front for the whole throw.

## Block drawings (drawing only, Dec 26)

`art.block: { range, stand: { enter, loop, hit }, crouch: {...}, air: {...} }`, each part `{ sprite, holds }`, and
`hit.brace` = the drawing (from 0) that is held when the blockstun is longer than the clip.

- Holding back within `range` px while an attack or projectile is coming: `enter` once, then `loop`.
- A blocked hit: `hit` from its first drawing, fitted to that hit's blockstun; it stands still during the hit pause.
- Letting go: `enter` backwards.

## Hit reaction drawings (drawing only, Dec 26)

`art.hit: { split, stand: { high, low }, crouch: { high } }`, each clip `{ sprite, holds, hold, recover }` (drawings
counted from 0). A hit plays the clip from its start and holds drawing `hold` until the stun ends; then the drawings
from `recover` on finish over the free state. Standing, a hit that lands lower than `split` px above the feet plays
`low`.

- Dec 28 (Augustus's second effect set), drawing only: a projectile's `endFx.<why>` may be a list of effect names (all play); a rod-style sprite's `loopFx: "<effect>"` loops that named effect at its foot while it stands; `art.enterFx: { <state>: { play: "<effect>", only } }` plays one of the character's own named effects at his feet when he enters that state (`only`: the shared effect for that state is left out).
- Dec 28 (Augustus's rods): a rod-style projectile sprite (`rise` / `paletted`) takes `grounded: { oval: [half width, half height, alpha], cast: true, shade: { bottom, height, side, rim } }` (drawing only, real canvas): a soft contact shadow at its foot; its own shape laid on the floor like the fighters' cast shadow (same numbers and switch); and shading painted into the picture once: darker toward the floor over `height` of its length, darker on the side away from the stage's light, a thin light edge on the side facing it.
- Dec 28 (Augustus's Skyhook throw): one-shot timeline event `aim: { toward: [projectiles], min, max, shock: { name } }`: the opponent he has just thrown downward (in his combo, airborne, falling) is steered to land on the nearest of his listed projectiles ahead of him; their sideways speed is kept between `min` and `max` percent of their falling speed (27 / 373 = 30 degrees either side of a 45 degree throw); when they will reach it, his projectile `shock.name` is made there as they arrive. Cue `aim { on }`. A `hold`'s `front: true | false` (drawing only) draws the held fighter in front of or behind the holder on those frames.
- Dec 28 (Augustus's Overclock): `sling` gained `forward: true` (always thrown the way he faces), `setVar: { name: n }` (set only when he was thrown off one: with a move's `hitRequires` this gives a charged version its hit) and `heat: frames` (the projectile he pushed off starts counting down, `pr.hot`; at 0 it ends with reason `hot` and becomes its kind's `hotInto`). Drawing only: a rod-style sprite's `hot: { color, alpha, slow, fast, of }` flashes it that colour while it counts down, slowly at first (`slow` frames a flash), then faster (`fast`).
- Dec 28, evening (Augustus's Overclock gauge): projectile `charge: { full, hold, hot }` (it charges `full` frames, `pr.chg`; is overclocked `hold` frames, `pr.oc`; then counts down `hot` frames, `pr.hot`, and becomes its `hotInto`); `sling.overclock: true` charges the one he pushed off fully at once; a `tug` / `aim` `shock.over` names the projectile made instead of `shock.name` when that rod is overclocked. Projectile `link: { after, max, into, over }`: two of the owner's standing projectiles with a link, each at least `after` frames old and at most `max` px apart, make projectile `into` across the gap once (cue `link { level }`), and `over` once more when both are overclocked (`pr.lk` = the level each has fired at). Projectile `span: true`: its hitboxes are as wide as that gap (`pr.span`). Drawing only: sprite `charge: { color, dim, bright, pulse }` (the rod lights up as it charges, pulses once overclocked), sprite `line: { y, thick, from, to, hold, span }` (a bolt sheet stretched across the gap), `art.chargeGauge: { kind, slots, label }` (HUD: one upright bar per slot, filling, bright when overclocked, flashing red before the burst).
- Dec 28, night: a `tug`'s `through: true`: when the fighter stands between the opponent and where the pull ends, bodies do not collide while they slide (fighter field `noPush`, read in `separate`), so they pass him (Augustus's Attract onto a rod behind him).

Projectile sprite `overFx` (Dec 29, drawing only): a named effect looped at the projectile's foot, in front of it, from the moment it is overclocked (`pr.chg` at its `charge.full`) until it ends (Augustus's rod: smoke wisps and a glow).

Dec 29, for Augustus's Riteful specials (all general): `tug.lying: true` drags a fighter lying on the floor too. Timeline one-shot `steer { forward, back }`: while that direction is held on that frame, his sideways speed becomes that many px a frame, counted toward where he faces. Spawn option `charged: true`: the projectile starts fully charged (its kind's `charge.full`). `aim.heat: true`: the projectile they are thrown at blows as they arrive (its `hotInto`); `aim.elseSpawn { name }`: with none ahead, that projectile is made where they will come down. Move / `hitProps` field `setsDown: true`: the hit puts an airborne or held fighter on their feet in the standing stun (the end of a throw that leaves them standing).

## Awakenings

(Jay, Dec 30.) A character's top-level `awakenings` is a list of up to three; the player picks one after picking the
character. It switches on the first time their health is at or under the share in `data/system/awakening.json`
(`trigger.healthPct`, 30), once a round, and stays on (`stays`). `trigger.always: true` has it on from the start of
every round instead. Each entry: `{ id, name, text, effects: [...] }`. Effects:

| Effect | What it does while the Awakening is on |
| --- | --- |
| `{ type: "moves", ids: [..], change: { ... } }` | Starting one of those moves starts `<id>_aw<k>` instead (k = the Awakening's place in the list): the move with `change` laid over it. A changed move that should lead to another changed move names it (`onHitState: "groundWireThrow_aw1"`). A Riteful version wins over it. Drawn with the move's own art. |
| `{ type: "projectiles", change: { <name>: { limit, lives, as } } }` | His projectile of that name: `limit` = how many can be out, `lives` = how many combos or throws on its owner it outlives (for one with `endsWhenHit`), `as` = it is made as that other projectile (a bigger copy). |
| `{ type: "guard", var, gain: { L, M, H, S, special, projectile }, lossPct, discharge: { stun, push, fx } }` | Each blocked hit adds to the mechanic var by what was blocked; being hit takes `lossPct` % of it; when it is at its max the next strike he blocks (never a projectile) stuns the attacker `stun` frames, pushes them `push` px, empties the var and plays the effect `fx`. Cue `guardDischarge`. |

An entry's `demo` is what its card on character select plays (drawing only; `src/ui/awakening-demo.js`, the real game
against a copy of the fighter with the Awakening on from the start, looping): `{ gap, rest, view: { zoom, x }, steps }`,
each step `"<move>"` / `{ move, cancel: true }` (he starts it when free, or as a cancel once his move has touched),
`{ foe: "<move>" }`, `{ walk: "forward" | "back", frames }`, `{ wait }`, `{ set: { var: value } }`. `text` is the card's
explanation: keep it under 100 letters.

Fighter fields `awk` (the pick, -1 none) and `awake`; world `awakening` (rules) and `awk` (both picks); cue `awakening { p, name }`.
A var with `display: "charge"` is drawn as the bar under the Awakening's name. Drawing only: `art.awakening { colour,
sparks: { var, sheets: { crawl, knot, arc }, holds, phases: [{ from, every, count, scale, arcEvery }] } }` (the aura's
tint; sparks on the body by how full the var is). The aura itself, the body light and how the aura follows are in
`data/system/awakening.json`.

A throw's `throwHits` and `throwHit` are described under throws; Augustus's 6H / 4H use both (two shocks, then the kick).
