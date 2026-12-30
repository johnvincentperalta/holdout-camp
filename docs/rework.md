# Rework: six systems

| System | Where | What it does |
|---|---|---|
| Procedural map generation | `proto/mapgen.js` | A new valley for every seed: river with fords, pond, forests, rock fields, roads to ruins, zombie nests in three directions. Resources near camp are guaranteed and everything is reachable. |
| Cascaded shadow maps | `proto/view.js` | Three shadow distances with soft edges, lighter in bad weather and at night. Can be switched off in the menu. |
| Rigid body physics | `proto/physics.js` | Wrecked and demolished buildings break into tumbling pieces, felled trees topple, the dead drop scraps. |
| Hard-surface modelling | `source/lowpoly.py` (`box`, `hard`) | Bevelled edges on structures; capstones, bolts, ribs, vents and armour plates on the main defences and machines. |
| Flocking | `proto/flock.js` | Zombies separate, match pace and draw together; wolves bunch tighter. |
| Procedural animation | `proto/app.js`, `proto/anim.js` | Steps matched to distance walked, blends between actions, leaning, head turns, recoil and flinches, breathing. |

Limits: the physics is visual only (debris does not block or hurt anyone). Frame speed has only been measured on a software renderer, not on a phone.
