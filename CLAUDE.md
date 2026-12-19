# تاسیسات‌یار پرو — راهنمای شروع (اول این را بخوان)

نرم‌افزار انبار، فروش (POS) و حسابداری فروشگاه لوله و اتصالات. رابط: HTML/CSS/JS ساده (فارسی، RTL، تاریخ شمسی). بک‌اند: Node.js + Express + PostgreSQL. استقرار: Railway.

## ترتیب مطالعه (برای صرفه‌جویی در توکن، فقط همین‌ها؛ بقیه را با grep پیدا کن)
1. `docs/STATUS.md` — وضعیت فعلی، استقرار، محدودیت‌ها.
2. `docs/ROADMAP.md` — کارهای بعدی با اولویت. **کار بعدی = اولین مورد بدون ✅.**
3. `docs/ARCHITECTURE.md` — نقشهٔ فایل‌ها، مدل داده، جریان همگام‌سازی، دام‌ها (Gotchas). **قبل از دست زدن به کد بخوان.**
4. `docs/TESTING.md` — اجرای تست‌ها. بعد از هر تغییر `bash tests/run-all.sh` باید سبز باشد.
5. `docs/CHANGELOG.md` — در پایان هر مرحله یک خط اضافه کن.

## قواعد کار
- فایل‌های بزرگ را کامل نخوان (`modals.js` 674 خط، `views-admin.js` 600): `grep -n` یا برش با Python/`sed -n a,bp`. متن فارسی دارند؛ `cut -c` و `head -c` بایتی‌اند و UTF-8 را می‌شکنند.
- هر تغییر: کد → تست (smoke + e2e مرتبط؛ تست جدید برای قابلیت جدید) → به‌روز کردن `docs/` → زیپ/پوش.
- رمز، توکن و `JWT_SECRET` را هرگز در مخزن یا مستندات ننویس (فقط در Variables ریلوِی).
- قابلیت جدید در حالت سرور باید هم‌زمان در رابط (optimistic) و در API (منبع حقیقت) پیاده شود؛ جزئیات در ARCHITECTURE بخش «همگام‌سازی».
- زبان رابط و پیام‌ها فارسی؛ شناسه‌های کد انگلیسی. مبلغ‌ها تومان (عدد صحیح).

## دستورهای رایج
```bash
# پیش‌نیاز تست و اجرا: PostgreSQL (pg-mem حذف شده؛ RLS لازم است). مثال: docker run -d -p 5432:5432 -e POSTGRES_USER=ty -e POSTGRES_PASSWORD=ty -e POSTGRES_DB=tytest postgres:16
cd backend && npm install && npm test                       # smoke چندمستاجری + مهاجرت قدیمی (TEST_DATABASE_URL؛ دیتابیس را پاک می‌کند)
bash tests/run-all.sh                                        # smoke + همهٔ e2e (Playwright + psql)
cd backend && DATABASE_URL=postgres://ty:ty@127.0.0.1:5432/tytest RESET_DB=1 PORT=3000 node src/server.js   # اجرای محلی؛ http://localhost:3000/?api=1 (admin / 1234)
```

## نکتهٔ نوبت چهارم
ماژول‌های جدید: `js/importer.js` (اعتبارسنجی اکسل — هم در مرورگر هم سرور require می‌شود؛ فقط مسیر نسبی `../../js/importer.js`)، `js/xl.js`، `js/club.js`، `js/sms.js`، `js/brand.js`، `js/sync.js`، `sw.js` (ریشه؛ در Dockerfile کپی می‌شود)، `backend/src/{excel,finance,sms,branding,idem,crypto}.js`، migration `004`. تست جدید: `backend/src/smoke2.js` و `tests/e2e/15–17`. جزئیات و محدودیت‌ها: `docs/STATUS.md`.
