Read `HANDOVER.md` before doing anything. It has the project brief, the current state, how to build and test, and the traps already hit.

- `proto/sim.js` and the modules it loads hold the rules and never touch graphics. Keep it that way.
- After a change run `node proto/test.js && node proto/test_extra.js`, then `python3 proto/build.py && python3 proto/browser_test.py`.
- Do not commit generated files (`out/`, `characters_out/`, `proto/holdout.html`).
- Every push to `main` is built, tested and, if it passes, published to the public web page.
- End each update to the owner with one suggestion for what to do next, leaning towards automating game development.
