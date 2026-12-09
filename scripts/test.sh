#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
find extension -name '*.js' -print0 | xargs -0 -n1 node --check
find server tests -name '*.php' -print0 | xargs -0 -n1 php -l
node tests/core.test.cjs
node tests/policy.test.cjs
node tests/path-policy.test.cjs
node tests/public-policy.test.cjs
node tests/diagnostics.test.cjs
node tests/content-recovery.test.cjs
python3 tests/ui.test.py
python3 tests/benchmark.test.py
php tests/server.test.php "$@"
python3 tests/rate.test.py
