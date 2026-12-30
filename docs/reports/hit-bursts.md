# New light and medium hit effects (Dec 24)

**What changed.** Light and medium hits by every character now show the new orange bursts from Daiga_HitFX.zip. Medium has the ring.

**Decisions**
- Size and timing are the brief's. They keep playing through the hit pause, and each hit is turned a little so repeats differ.
- Light or medium is picked by damage, as before: under 500 is light, under 800 is medium.
- Sword hits marked as slashes keep the slash effect. Counter hits and projectile hits keep their own too.
- Heavy hits are unchanged: the zip has no heavy effect.

**Tests.** One new check that the bursts keep the brief's drawings and timing.

**To play-test.** Avner's 2L and j.L (light), 2M, j.M and 6M (medium); whether the light burst reads big enough.

# New block effect (Dec 24)

**What changed.** Every character's block now shows the blue disc from Daiga_BlockFX.zip: it spins, opens into a ring and fades.
It replaces the Dec 4 shield.

**Decisions**
- It plays at the point of contact with the brief's timing (22 frames), and keeps playing through the pause.
- It plays once. The old shield stayed up for as long as the block lasted.
- Light blocks draw it a little smaller, heavy blocks a little bigger.
- It is drawn behind the attacker, like the old one.

**Tests.** The block effect check now matches the new disc and the brief's timing. Air blocks were not pictured.

**To play-test.** Whether the attacker covers too much of the disc up close; an air block.
