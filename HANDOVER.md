# Holdout Camp: handover for a new development session

State as of 1 January 2027. Start here, then `docs/brief.md`.

## 1. What this is
A low-poly zombie colony builder, aimed at Android and iOS. Today it is a **browser prototype** (one HTML file, own WebGL renderer, no engine) plus **Python generators** that produce every 3D model.

- Public play link (after GitHub Pages is on): https://johnvincentperalta.github.io/holdout-camp/
- All generated models as one download: https://johnvincentperalta.github.io/holdout-camp/assets.zip
- Earlier private preview on claude.ai, owner's account only: https://claude.ai/artifact/2FDZK92FWUkQaXrN4mECZq
- Ignore the stray duplicate artifact `U3z7wcSJYHzX8bH86tSGvS`; delete it only if asked.

## 2. Working with the owner
- Plays on a phone, in portrait or landscape. Reports problems with screenshots.
- Gives short, broad requests ("rework X", "add 100 more features") and expects them carried through to a playable update.
- Standing request: **always suggest what to do next**, with a view to automating game development.
- Wants real, usable assets and mechanics over concept art.
- Explain results in plain language and say what was not checked.

## 3. History
1. Asset packs from the four reference sheets (environment, base building, survival equipment, characters).
2. Playable prototype "Holdout Camp", then build and test automation on GitHub Actions and a balance report.
3. 100 realism features (`docs/realism.md`).
4. Rework: procedural map, cascaded shadows, rigid-body debris, hard-surface models, zombie flocking, procedural animation (`docs/rework.md`).
5. Free building on a half-metre grid, repeat-pattern placing, simulated movement (planted feet, springs, ragdolls), portrait layout.
6. 100 camp-life features (`docs/camp-life.md`).
7. Publishing to GitHub Pages and this handover.
8. Looks, movement and interface pass: baked ambient occlusion and edge smoothing, new lighting, rigged animals (`source/animals.py`), new character clips, compact icon interface that also works held upright.

## 4. Build, test, publish
    pip install -r requirements.txt && python -m playwright install chromium
    bash build_all.sh          # models, rule tests, balance report, game, browser test

Python 3.13 and Node 22. Steps can be run one by one:

| Command | Does | Rough time |
|---|---|---|
| `python3 source/build.py out` | building, prop and environment GLBs | under a minute |
| `python3 source/characters.py characters_out` | rigged survivors and zombies | under a minute |
| `node proto/test.js` | rules and scripted play-throughs | about a minute |
| `node proto/test_extra.js` | one check per camp-life mechanic | seconds |
| `node proto/balance.js` (`--save` sets the baseline) | difficulty report | about 12 minutes |
| `python3 proto/build.py` | writes `proto/holdout.html` | under a minute |
| `python3 proto/browser_test.py` | plays it on a simulated phone | about 6 minutes |

A push to `main` runs all of it (about 16 minutes), then the `publish` job force-pushes the game and `assets.zip` to `gh-pages`. In repository Settings, Pages must be set to "Deploy from a branch", `gh-pages`, `/ (root)`.

## 5. Code map
| File | Role |
|---|---|
| `proto/sim.js` | Core rules and data: buildings (`DEFS`), research (`TECH`), jobs, zombies, expeditions, pathfinding, save and load |
| `proto/life.js` | Seasons, weather, fire, soil, wildlife, people (`docs/world.md`) |
| `proto/camp.js` | First set of camp buildings and rules (`docs/realism.md`) |
| `proto/mapgen.js`, `flock.js` | Map generation (roads, neighbourhoods, wrecks, river, forest); zombie flocking |
| `proto/forest.js` | Draws standing trees merged into one mesh per 16 m square, plus roadside and border scenery |
| `proto/extra.js` | Traits, events, orders, research, 20 buildings, 6 zombie kinds |
| `proto/app.js`, `page.html` | Interface, placing, input, scene |
| `proto/view.js`, `fx.js`, `gfx.js` | Renderer, weather and light, small effects |
| `proto/anim.js`, `motion.js`, `physics.js` | Poses and foot planting; springs and ragdolls; debris |
| `source/lowpoly.py` | Mesh tools, palette, GLB writer, preview renderer |
| `source/environment.py`, `basebuilding.py`, `survival.py`, `extras.py`, `realism.py`, `camplife.py` | Model generators |
| `source/characters.py` | 17-bone skeleton, characters, clips, tools |
| `source/animals.py` | Animals as rigged parts; `Anim.beast` in `anim.js` moves them |

## 6. How the pieces fit
- `sim.js` defines `Game`; the other rule files each export `install(S)` and extend it by wrapping methods. Order matters: life, camp, mapgen, flock, extra.
- Under Node the modules are `require`d at the end of `sim.js`. In the browser `proto/build.py` concatenates them.
- The map is 80 x 80 tiles of 2 m, camp in the middle (`H = N/2 - 20` is the old camp offset). Positions and pathfinding use a fine grid of 0.5 m (320 x 320). Building `i, j` may be any quarter tile; `w, d` are in tiles. Rocks and similar occupy 1 m; a tree blocks only a 0.5 m trunk so woods can be walked through. Cars are 2 x 1 tiles, houses 4 x 4.
- Zombies still appear 39.5 m out (`EDGE` in `sim.js`), not at the map edge, so nights play at the same pace as on the small map.
- Each tree node is one harvestable tree; `forest.js` adds a second, decorative one beside it in thick woods.
- Saves are version 5, kept in the browser's local storage. Saves from the 40-tile map (2 to 4) are refused.
- Characters: facing +Z, yaw is `atan2(dx, dz)`, one bone per vertex.
- Packed models are 23 bytes a triangle, the last three being baked occlusion per corner (`occlusion` in `proto/build.py`). `view.js` rounds off soft edges at load.
- Which clip plays is chosen in `clipFor` and `zombieClip` in `app.js`. A clip that covers ground also needs a `STRIDE` entry or its feet slide.
- Animal legs exist only in the game. Their exported GLBs are still static meshes.

**Adding a building:** define it (`add(...)` in `extra.js`), model it with `@asset` in `source/camplife.py`, map it in `MODEL` in `app.js` (name it literally, or it is not packed), give it an effect and a check in `test_extra.js`. A new model file must be imported in both `proto/build.py` and `source/build.py`.

## 7. Traps already hit
- Always check the exit status before committing; a failed build was once pushed.
- `build_all.sh` and the balance report run longer than ten minutes. Run them in the background where commands are time-limited.
- The browser test runs on a software GPU: frames are slow. Pause the game before changing its state from the test, and do not rely on fixed waits or on two taps being close together.
- A shader precision mismatch once blanked the whole world. Shadows must be drawn before the ground.
- Panels update in place. Rebuilding their buttons makes taps get lost.
- A person can be inside a building's footprint when it is finished; `goTo` lets them walk out.
- Tree meshes come in three weights: as modelled, `far_` (LOD1) and `tiny_` (built in `build.py`, used far off and for every tree shadow). Without the tiny shadow meshes the forest doubled the frame time.
- Anything drawn per tree or per node each frame now matters: there are about 2,300 trees.
- Survivor traits come from the map seed and person id, not the random stream, so seeded runs stay repeatable.

## 8. Where it stands
- Balance, 30 games of 15 days: a player who does nothing loses the camp in 73% of games (was 37%); a defending player in 3%. The camp-life features do not change the idle figure; the free-building update does. The cause within it is not known.
- Those balance figures are from the 40-tile map and have not been re-established since the map grew.
- Never tried by us on a real phone; frame rate on real hardware is unmeasured.
- On the software GPU used for tests, the big forest map costs about 20% more time per frame than the small one at normal zoom, and about twice as much fully zoomed out.

## 9. Not done
Sound, tutorial, balance tuning with real players, engine import (GLBs are not run through the Khronos validator or imported into Unity or Godot), native Android and iOS builds. Small items: the next-placement outline does not skip past a blocked spot; the browser test does not cover the upright layout.

## 10. Suggested next steps
1. Try it on a real phone and fix what stutters or is hard to tap.
2. Make it installable from the web page (icon, offline, full screen).
3. Have the balance report fail the build when difficulty moves past set limits.
4. Choose an engine, validate the GLBs automatically, then port `sim.js` first.
