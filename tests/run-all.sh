#!/usr/bin/env bash
# اجرای همهٔ تست‌ها (حدود ۴ تا ۵ دقیقه): bash tests/run-all.sh
# پیش‌نیاز: PostgreSQL بالا باشد، (cd backend && npm install)، pip install playwright && playwright install chromium، psql در PATH.
# هر تست حداکثر ۹۰ ثانیه؛ سرورهای رهاشدهٔ اجرای قبلی اول بسته می‌شوند (وگرنه روی پورت اشغال‌شده با کد قدیمی تست می‌شود).
set -u; cd "$(dirname "$0")/.."; fail=0
for pid in $(pgrep -f "node src/server.js" || true); do kill "$pid" 2>/dev/null || true; done
echo "== backend smoke + migration"; (cd backend && timeout 240 npm test 2>&1 | tail -1 | grep -q "legacy migration ok") && echo ok || { echo FAIL; fail=1; }
for f in tests/e2e/[0-9]*.py; do
  printf "== %s: " "$(basename "$f")"; out=$(timeout 90 python3 "$f" 2>&1)
  if echo "$out" | grep -qE "Traceback|AssertionError|errors: \\[[^]]"; then echo FAIL; echo "$out" | tail -6; fail=1; else echo ok; fi
done
exit $fail
