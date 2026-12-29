# CharacterPack

39 rigged characters (27 survivors, 12 zombies), each with a LOD1, plus 4 hand tools.

- One 17-bone skeleton for everyone, bind pose is a T-pose. Metres, Y up, facing +Z.
- Rigid skinning (one bone per vertex).
- Survivor files contain: Idle Walk Run Carry Gather Build Farm Harvest Work Eat Rest Aim Fight Hit Die.
- Zombie files contain: Idle Wander Walk Run Chase Attack Hit Fall Crawl Die.
- Clips move in place. Your game code moves the character. Hip height is set per character so feet stay grounded.
- Tools: parent to the `hand_R` bone with zero position and rotation.
- Collision: use a capsule, height 1.8 m, radius 0.3 m (0.45 m for Heavy).
- Loop: Hit, Die and Fall play once. All other clips loop (set this in your engine on import).

Each file was read back and re-posed from its own data. Not yet run through the Khronos validator
or imported into Unity or Godot. Bone names are humanoid-style; retargeting is untested.
