#!/usr/bin/env bash
# اجرای همهٔ تست‌ها: bash tests/run-all.sh
# پیش‌نیاز: (cd backend && npm install) ؛ pip install playwright && playwright install chromium
set -u; cd "$(dirname "$0")/.."; fail=0
echo "== backend smoke"; (cd backend && npm test 2>&1 | tail -1 | grep -q "ALL OK") && echo ok || { echo FAIL; fail=1; }
for f in tests/e2e/*.py; do
  printf "== %s: " "$(basename "$f")"; out=$(python3 "$f" 2>&1)
  if echo "$out" | grep -qE "Traceback|AssertionError|errors: \\[[^]]"; then echo FAIL; echo "$out" | tail -6; fail=1; else echo ok; fi
done
exit $fail
