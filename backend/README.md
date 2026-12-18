# API تاسیسات‌یار پرو (نسخهٔ ۰.۱)
Node.js + Express + PostgreSQL

## اجرا
1. `cp .env.example .env` و مقادیر را پر کنید (`DATABASE_URL` و `JWT_SECRET`).
2. `npm install` سپس `npm start` (جدول‌ها و کاربر مدیر خودکار ساخته می‌شوند؛ ورود اولیه admin/1234 → حتماً `ADMIN_PASS` بگذارید).
3. `npm test` تست دودی کامل را روی دیتابیس درون‌حافظه‌ای اجرا می‌کند.

## مسیرها (همه به‌جز login نیاز به Bearer token دارند)
| مسیر | دسترسی | کار |
|---|---|---|
| POST /api/auth/login | — | ورود و دریافت توکن |
| GET/POST /api/products، GET /api/products/low | catalog | کالا و کسری انبار |
| POST /api/invoices، GET /api/invoices، POST /api/invoices/:id/cancel | pos / reports | فروش (قیمت و موجودی در سرور)، لغو |
| POST /api/purchases | stock | ورود کالا + میانگین موزون + بدهی تأمین‌کننده |
| POST /api/stocktake، GET /api/movements | stock | انبارگردانی و کاردکس |
| POST /api/expenses، GET /api/reports/summary | reports | هزینه و سود خالص |

## قواعد مهم
- مبلغ‌ها BIGINT (تومان)؛ مقدار کالا NUMERIC و بر حسب واحد پایه (شاخه).
- هر عملیات چندمرحله‌ای در یک تراکنش است و کسر موجودی اتمی است (موجودی منفی نمی‌شود).
- ماندهٔ کار: اتصال رابط به API (فعلاً localStorage)، صفحه‌بندی لیست‌ها، پشتیبان‌گیری.

## اتصال رابط (حالت سرور)
1. `npm start` ← رابط هم از همان سرور سرو می‌شود: `http://localhost:3000/?api=1` (غیرفعال: `?api=off`).
2. اولین بار با `admin` و رمز `ADMIN_PASS` (پیش‌فرض 1234) وارد شوید.
3. داده‌ی نمایشی: بعد از ورود در کنسول `await TY.api.importDemo()` (فقط مدیر فعلی می‌ماند). انتقال داده‌ی واقعی مرورگر: `await TY.api.importLocal()`. هر دو همه‌ی داده‌های سرور را جایگزین می‌کنند.
4. همهٔ بخش‌ها وصل است: ورود، فروش، لغو/برگشت/مرجوعی جزئی، چک، تسویه، خرید، انبارگردانی، هزینه، و اطلاعات پایه (کالا، دسته‌بندی، مشتری، تأمین‌کننده، کاربران، تنظیمات).
   ویرایش‌های پایه با مقایسهٔ قبل/بعد تشخیص داده می‌شوند و با `PUT/DELETE /api/<مجموعه>/:id` ارسال می‌شوند. حذف کالا «غیرفعال‌سازی» است؛ حذف مشتری/تأمین‌کننده/دسته‌ای که سابقه دارد رد می‌شود و رابط به حالت سرور برمی‌گردد.
   تنظیمات کامل فقط برای مدیر است؛ سایر کاربران فقط ترجیحات (تم، صدا، میانبر، کاغذ، چاپ خودکار).

## رمز و گزارش فعالیت
- `POST /api/auth/password` `{current,next}` — تغییر رمز خود (حداقل ۸ نویسه)؛ همهٔ نشست‌های دیگر باطل می‌شود و توکن تازه برمی‌گردد.
- هر درخواست، کاربر را از دیتابیس می‌خواند؛ حذف کاربر یا تغییر نقش/دسترسی فوراً اثر می‌کند.
- `GET /api/admin/audit?page&size&action&user&q&from&to` (فقط مدیر) — رویدادهای ثبت‌شده: ورود، فاکتور/لغو/مرجوعی، قیمت و ویرایش کالا، انبارگردانی، خرید، پرداخت‌ها، چک‌ها، کاربران، تنظیمات، پشتیبان/بازیابی/ورود داده.

## دسترسی‌ها
دسترسی‌های پایه: `pos discount stock catalog checks reports admin`؛ مشتق‌ها: `cost` (قیمت خرید: catalog/reports)، `profit` (reports)، `trade` (نرخ همکار: discount/catalog/reports)، `sales`، `customers`، `suppliers`، `moves`. فقط نقش `admin` همه‌کاره است. `GET /api/state` و `GET /api/products` داده‌ی بدون دسترسی را **اصلاً نمی‌فرستند**. جدول مسیر↔دسترسی در `src/smoke.js` (ROUTES) مرجع تست است.

## چندمستاجری
`POST /api/auth/login` بدنهٔ `{tenant, username, password}` (tenant فقط وقتی لازم است که بیش از یک فروشگاه باشد). `GET /api/health` → `{ok, multi}`. پنل پلتفرم: `/platform` و `/api/platform/{login,meta,tenants,tenants/:id,tenants/:id/admin-password,password,audit}` (JWT جدا؛ فقط با `PLATFORM_ADMIN_USER/PASS`). جزئیات معماری: `docs/ARCHITECTURE.md`.

## FIFO و گزارش‌ها
`GET /api/reports/pnl?from&to` (reports) — خلاصهٔ مرحله‌ای + daily/byProduct/byCategory/byCustomer/bySeller · `GET /api/reports/invoices?...&page&size&sort&dir&export=1` (reports + قابلیت reports_pro؛ فیلترها: q,status,payment,customer,user,product,category,min,max,from,to؛ `to` انتهای بازه است) · `GET /api/invoices/:id/detail` (ریز اقلام؛ بها و لایه‌ها فقط با دسترسی سود).
