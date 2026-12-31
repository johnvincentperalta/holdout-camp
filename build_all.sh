#!/usr/bin/env bash
# Rebuilds every asset and the prototype, then tests them. Stops at the first failure.
# Needs: python3 (numpy scipy Pillow playwright + Chromium) and node.
set -euo pipefail
cd "$(dirname "$0")"
python3 source/build.py out
python3 source/characters.py characters_out
node proto/test.js
node proto/test_extra.js
node proto/balance.js
python3 proto/build.py
python3 proto/browser_test.py
echo "ALL BUILDS AND TESTS PASSED"
