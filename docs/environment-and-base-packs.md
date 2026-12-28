# Low-Poly Zombie Survival: Asset Delivery 1

Contents: `EnvironmentPack/`, `BaseBuildingPack02/`, `previews/`, `manifest.csv`, `T_Palette.png`, `source/`.

## Files per asset
- `SM_Name.glb`: full model
- `SM_Name_LOD1.glb`: reduced version (some very simple assets are identical to LOD0)
- `SM_Name_COL.glb`: convex collision pieces (not present for walk-through items)

## Conventions
- Metres, Y up, origin on the ground. Front faces +Z (glTF axes; your importer may convert them).
- Grid is 2 m. Wall origin is the middle of the run. Corners have their origin where the two arms meet.
- Gates and doors have child nodes (`Leaf`, `Leaf_L`, `Leaf_R`) with the origin on the hinge. Rotate about Y.
- All models use one 128x128 palette texture. Materials: M_Palette, M_Water (transparent), M_Glow (emissive).
  Each GLB embeds its own copy of the texture, so remap to one shared material after import.

## Engine setup (not automatic)
- LODs: add the two files to an LOD group.
- Collision: use the `_COL` meshes as convex colliders, not as visible objects. Door and gate leaf
  pieces are named `..._Leaf...` and must be parented to the matching leaf so they swing with it.
- Unity needs a glTF importer package (for example glTFast). Unreal and Godot import GLB.
- Navigation: streams have no collision, so mark them as non-walkable. Pond collision is a rectangle
  around the water.
- Mobile: combine or GPU-instance repeated pieces. Chain-link, wire and foliage are real geometry.

## Not in this delivery
Survivor and zombie characters, rigs, animations, crafting/power/water/medical equipment (reference
sheet 3), NPC AI, simulation, and UI.

## Checks done
Each visual GLB was read back by our own reader (structure, bounds, normals, triangle counts, base at y=0).
It has NOT been run through the Khronos glTF Validator or imported into a game engine.
Previews come from a simple built-in renderer, so engine lighting will look different.

## Rebuild
`python3 source/build.py out` (needs numpy, scipy, Pillow).
