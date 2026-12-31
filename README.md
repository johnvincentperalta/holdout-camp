# Holdout Camp

**Play:** https://johnvincentperalta.github.io/holdout-camp/ · **New here?** Read [HANDOVER.md](HANDOVER.md).

Low-poly zombie survival colony builder. This repository holds the asset generators and a playable browser prototype.

## Build and test
    pip install -r requirements.txt
    python -m playwright install chromium
    bash build_all.sh

Needs Python 3.13 and Node 22. GitHub runs the same script on every push (`.github/workflows/build.yml`).
From a finished run, download `holdout-camp` (the game, open the HTML file in a browser), `asset-packs` and `screenshots`.

## Layout
| Path | What it is |
|---|---|
| `source/` | Python scripts that generate every GLB model |
| `proto/sim.js` | Game rules, no graphics (the part to port to an engine) |
| `proto/life.js` | Seasons, weather, fire, soil, wildlife and people; see `docs/world.md` |
| `proto/camp.js` | Camp buildings with effects and further rules; see `docs/realism.md` |
| `proto/extra.js`, `proto/gfx.js` | Traits, events, orders, research, new buildings and zombies, small effects; see `docs/camp-life.md` |
| `proto/fx.js` | Light, particles and other purely visual effects |
| `proto/test.js` | Rule tests and scripted play-throughs |
| `proto/balance.js` | Balance report: 30 games per scripted player, shown on each GitHub run. `--save` updates the baseline |
| `proto/app.js`, `view.js`, `anim.js`, `page.html` | Browser interface and renderer |
| `proto/browser_test.py` | Plays the built page on a phone-sized touch screen |
| `docs/` | Asset conventions and what has not been checked |

Generated files (`out/`, `characters_out/`, `proto/holdout.html`) are not committed.

## Not done yet
Sound, tutorial, further balance tuning, real-phone testing, engine import, native Android and iOS builds.

- [Rework: map generation, shadows, physics, structures, flocking, animation](docs/rework.md)
