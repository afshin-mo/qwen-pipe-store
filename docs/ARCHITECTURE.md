# معماری

## ساختار پوشه
```
index.html            ← ترتیب بارگذاری اسکریپت‌ها مهم است (api.js قبل از app.js!)
css/  base shell ui print        ← متغیرهای تم در base.css؛ پوستهٔ سایدبار در shell.css؛ مودال/فرم/جدول در ui.css
js/   (همه روی شیء سراسری TY)
  utils.js (U)  تاریخ شمسی، قالب‌بندی، DOM ($,$$), icon, esc, norm, download …
  data.js       TY.seed() داده‌ی نمایشی، TY.VER (نسخهٔ ساختار state)
  store.js (S)  state محلی + عملیات مالی (apply/revert/partial/chAct/settle/paySup) + commit
  ui.js (UI)    modal/drawer/sheet/confirm/toast/لایه‌ها        pager.js (TY.pg)  صفحه‌بندی
  help.js print.js charts.js art.js
  modals.js (TY.md)   همهٔ فرم‌ها/مودال‌ها: invoice, product, customer, check, user, printCenter, …
  views-shop.js  (TY.v)  dashboard, pos, warehouse
  views-admin.js (TY.v)  accounting, installers, reports, settings, users, categories
  ops.js         (TY.v.ops)  خرید، انبارگردانی، کاردکس، هزینه/سود خالص
  audit.js       (TY.v.audit + TY.md.password)  گزارش فعالیت و تغییر رمز
  jdate.js       (TY.jd)  تبدیل شمسی/میلادی + انتخابگر تاریخ خودکار روی input[type=date] (value همچنان ISO میلادی)
  api.js (TY.api) حالت سرور؛ فقط وقتی فعال است که localStorage.ty_api ست باشد (?api=1)
  app.js (TY.app) PAGES، سایدبار، مسیریابی hash، کیبورد، ورود
backend/src
  migrations/NNN_*.sql (نسخه‌دار؛ هر کدام یک‌بار)  db.js(q,tx,withTenant,asSystem,migrate)  tenant.js(قابلیت/پلن/کش)  platform.js(پنل پلتفرم)  perm.js  app.js(ورود، میدلور، فروش، خرید، گزارش، سرو رابط)
  more.js(مرجوعی، چک، مشتری/تأمین‌کننده، تسویه، کاربران) master.js(PUT/DELETE اطلاعات پایه، تنظیمات)
  state.js(GET /api/state، POST /api/admin/import) backup.js server.js smoke.js
tests/  run-all.sh  e2e/*.py        docs/  این مستندات        Dockerfile railway.json DEPLOY.md
```

## مدل داده
- **State رابط** (`S.state`): `products, categories, customers, suppliers, users, invoices(lines), checks, movements, payments, expenses, settings, seq, parked, views, version`. `parked`/`views` فقط محلی‌اند.
- **جدول‌های DB** (schema.sql): users, categories, settings(JSON), counters, customers, suppliers, products, invoices, invoice_lines, stock_movements, purchases, purchase_lines, checks, payments, expenses.
- مبلغ: تومان، `BIGINT` (در JS عدد صحیح). مقدار کالا: `NUMERIC` بر حسب **واحد پایه** (شاخه/عدد). اگر `product.branch>0` و واحد فروش «متر» باشد: `baseQty = qty / branch`، قیمت هر متر = قیمت شاخه / branch.
- نرخ: `tier` = `trade` (مشتری ثبت‌شده/همکار) یا `retail`. تخفیف خودکار = `customer.disc` درصد. مالیات = `VAT_RATE`.
- نگاشت نام‌ها (state ↔ DB): `cat↔cat_id, min↔min_stock, loc↔location, disc↔disc_pct, limit↔debt_limit, group↔kind, pid↔product_id, customerId↔customer_id`. نگاشت در `state.js` (خواندن) و `master.js`/`state.js import` (نوشتن).
- زمان‌ها در رابط ms، در DB `TIMESTAMP`؛ `checks.due` به‌صورت ms (`BIGINT`).
- دسترسی‌ها: `pos discount stock catalog checks reports admin`؛ نقش `admin` همه را دارد. JWT شامل `{id,name,role,perms,tv}` است؛ **middleware در هر درخواست کاربر را از DB می‌خواند**: نقش/دسترسی تازه از DB می‌آید و اگر کاربر حذف شده یا `tv` توکن ≠ `users.tv` باشد ۴۰۱ می‌شود. هر تغییر رمز (خود کاربر یا ریست مدیر) `tv` را +۱ می‌کند. `import` نسخهٔ `tv` کاربران موجود را حفظ می‌کند.
- **دسترسی (قانون):** منبع حقیقت `backend/src/perm.js` (`has/hasAny/filterState`)؛ `js/store.js` (`S.VIRT`, `S.can`) آینهٔ آن برای نمایش است. هر endpoint جدید **باید** `can(...)`/`canAny(...)` صریح داشته باشد و در ماتریس `smoke.js` (آرایهٔ `ROUTES`) اضافه شود؛ هر collection جدید در `state.js` باید در `filterState` محدود شود. در رابط، چیزی که کاربر نباید ببیند با `data-perm="cost"` یا `"a|b"` علامت می‌خورد (`js/guard.js` آن را `hidden` می‌کند) یا اصلاً رندر نمی‌شود؛ **هرگز `disabled`**. دسترسی مشتق جدید = یک خط در هر دو `VIRTUAL`/`S.VIRT`.
- **Audit:** `audit(c, user, action, entity, id, detail)` در `app.js` تعریف و به ماژول‌ها تزریق می‌شود؛ داخل تراکنش صدا بزن تا با خود عملیات اتمی باشد. کلیدهای `action` به‌صورت `گروه.عمل` (`invoice.cancel`, `product.price`, …) و برچسب فارسی در `js/audit.js` (`LBL`)؛ رویداد جدید = یک خط audit + یک برچسب.

## جریان همگام‌سازی (حالت سرور) — مهم‌ترین بخش
1. ورود: `A.login` → توکن در sessionStorage → `A.pull()` (`GET /api/state`) جایگزین `S.state` می‌شود و `A.mark()` پایهٔ مقایسه را می‌گیرد.
2. **عملیات مالی** (`S.apply/revert/partial/chAct/settle/paySup` و خرید/انبارگردانی/هزینه در ops.js): تغییر محلی فوراً (خوش‌بینانه) + `A.job(...)` درخواست به سرور. هر قلاب `A.mark()` می‌زند تا اثر جانبی (مثل موجودی/بدهی) «ویرایش پایه» حساب نشود. سرور **قیمت و موجودی را دوباره حساب می‌کند**؛ بعد از پایان صف `A.pull()` رابط را با حقیقت سرور یکی می‌کند؛ رد شدن → toast + برگشت خودکار.
3. **اطلاعات پایه** (کالا، دسته، مشتری، تأمین‌کننده، کاربر، تنظیمات): بعد از هر `refresh` تابع `A.sync()` با مقایسهٔ snapshot (فقط فیلدهای `MASTER` در api.js؛ نه موجودی/بدهی/مانده) `PUT/DELETE /api/<مجموعه>/:id` می‌فرستد.
4. صف `A.job` سریالی است؛ ۴۰۱ → خروج.
5. عملیات تراکنشی که کالا/مشتری را عوض می‌کنند ولی «ویرایش پایه» نیستند، باید با `A.tx(fn)` یا قلاب `hook` محافظت شوند (مثلاً خرید که `cost` را عوض می‌کند).

### افزودن قابلیت جدید (الگو)
- فقط خواندنی/گزارش: endpoint در `app.js`/`more.js` + نمایش در view.
- ثبت/تغییر مالی: ① تابع در `store.js` (محلی) ② endpoint تراکنشی ③ `hook('نام', (st,...a)=>()=>A.req(...))` در api.js ④ تست در smoke + e2e.
- جدول جدید: به `schema.sql` (فقط `CREATE IF NOT EXISTS`/ستون جدید با مهاجرت افزایشی)، به `backup.js TABLES` (ترتیب وابستگی!)، به `state.js` اگر رابط لازم دارد، به `import` اگر دمو دارد.

## API (همه به‌جز health/login نیاز به Bearer)
`/api/auth/login` · `POST /api/auth/password` · `GET /api/admin/audit` · `GET /api/state` · `products(+low)` · `invoices` (POST فروش، GET صفحه‌بندی، `/:id/cancel|return|partial-return`) · `purchases` · `stocktake` · `movements`(صفحه‌بندی) · `expenses` · `reports/summary` · `customers(+/:id/settle)` · `suppliers(+/:id/pay)` · `checks(+/:id/act)` · `users` · `PUT/DELETE /api/{products,categories,customers,suppliers,users}/:id` · `PUT /api/settings` · `admin/{backup,restore,backups,import}` · `health`. جزئیات و دسترسی هر مسیر: `backend/README.md`.

## دام‌ها (Gotchas) — اشتباه‌های قبلی
1. **تداخل نام کلاس CSS (دوبار اتفاق افتاده):** `.mb` (بدنهٔ مودال ↔ نشان موبایل → `.mbadge`) و `.ta` (textarea ↔ نوار بالا → `.tbact`). قبل از ساختن کلاس جدید در `css/*.css` با grep چک کن که قبلاً تعریف نشده؛ کلاس‌های `ov md mh mb mf ta in sel fld btn ib bg tb tw` رزرو سیستم فرم/مودال‌اند.
2. `UI.modal({mount})` سه آرگومان می‌گیرد: `(کل لایه، close، layer)` نه فقط بدنه (دکمه‌های فوتر `data-ok/data-go` داخل لایه‌اند). `layer.onClose` برای تشخیص بستن با Esc.
3. ترتیب اسکریپت: `api.js` **قبل** از `app.js` اجرا می‌شود؛ هر چیزی که به `TY.app` نیاز دارد باید بعد از `DOMContentLoaded` نصب شود.
4. `U.jp(t)` باید `y/m/d` بدهد (فرمت شمسی `relatedYear` یا `year` برمی‌گرداند)؛ فیلترهای «این ماه/سال» به آن وابسته‌اند.
5. **pg-mem** (تست): `bigint_col - $1` بدون cast نتیجهٔ برعکس می‌دهد → `$1::bigint`؛ `GREATEST` غلط است → `CASE WHEN`. در PostgreSQL واقعی هر دو درست‌اند، ولی cast بی‌ضرر است.
6. `express.json` سراسری ۱MB است؛ فقط مسیر restore پارسر بزرگ دارد.
7. `importLocal` کاربران و رمزها را با داده‌ی محلی جایگزین می‌کند؛ برای دمو `importDemo` (فقط مدیر فعلی).
8. Railway: برای نوشتن روی Volume با `USER node` لازم است `RAILWAY_RUN_UID=0` باشد. سرور در production بدون `JWT_SECRET` قوی/`ADMIN_PASS` غیر 1234/`DATABASE_URL` بالا نمی‌آید.
9. فروش نسیه فقط برای مشتری ثبت‌شده؛ فروش بیش از موجودی با ۴۰۹ رد می‌شود (UPDATE اتمی `stock >= qty`).
10. حذف کالا = `active=false`؛ در `GET /api/state` فقط فعال‌ها می‌آیند.
11. **موبایل (≤۹۰۰px):** عنصر `fixed` بیرون از لبه (مثل سایدبار بسته) باید `visibility:hidden` باشد وگرنه عرض layout viewport بزرگ می‌شود و کل صفحه کج می‌شود. گرید داخل مودال باید `minmax(0,1fr)` و `min-width:0` داشته باشد. ورود باید در `100dvh` جا شود (تست 09).
12. مهاجرت‌ها فقط افزایشی‌اند: ستون جدید = `ALTER TABLE … ADD COLUMN IF NOT EXISTS` در انتهای `schema.sql` (دیتابیس مستقرشده با `CREATE IF NOT EXISTS` ستون جدید نمی‌گیرد).
13. **ویژگی‌های `data-*` هم می‌توانند تداخل کنند:** `data-p` هم برای بازهٔ گزارش و هم چاپ فاکتور استفاده شده بود و کلیک بازه چاپ را باز می‌کرد. هر دکمه/گروه دکمه نام یکتا بگیرد (`data-pi` چاپ فاکتور). selectorها را به کانتینر خودشان محدود کن (`#rP [data-p]`).
14. **جستجو:** همیشه `U.match(متن, عبارت)` (نه `includes`) تا ارقام فارسی/لاتین و ترتیب کلمات مهم نباشد.
15. در shell: متن فارسی را با `cut/head -c` نبر؛ با Python یا `sed -n` بخوان.

## استقرار
Docker (`Dockerfile`): فقط `index.html css js backend/src` در تصویر است؛ سرور رابط را سرو می‌کند (`/`, `/css`, `/js`). مهاجرت جدول‌ها هنگام شروع سرور (افزایشی). جزئیات: `DEPLOY.md`.


## چندمستاجری (SaaS) — قواعد
**مدل:** یک دیتابیس؛ همهٔ جدول‌های فروشگاهی ستون `tenant_id` دارند و کلیدهای اصلی/یکتا/خارجی **ترکیبی** (`(tenant_id,id)`، `(tenant_id,code)` …) — دو فروشگاه می‌توانند `p-1` و کد کالای یکسان داشته باشند. جدول‌های پلتفرم (`tenants`, `super_admins`, `platform_audit`, `schema_migrations`) برای نقش فروشگاه **بسته‌اند**.
**جداسازی دو لایه:**
1. `db.js`: هر query در context اجرا می‌شود (`AsyncLocalStorage`): `withTenant(tid, fn)` → تراکنش با `SET LOCAL ROLE ty_app` + `set_config('app.tenant_id')`؛ `asSystem(fn)` → بدون RLS (فقط ورود/تصمیم اولیه، پلتفرم، مهاجرت، زمان‌بند پشتیبان). **بدون context، `q/tx` خطا می‌دهند.**
2. PostgreSQL RLS روی همهٔ جدول‌ها (`FORCE`): policy بر پایهٔ `NULLIF(current_setting('app.tenant_id',true),'')`؛ `tenant_id` پیش‌فرض همین مقدار است، پس SQLهای برنامه تغییری نکرده‌اند و حتی اگر فیلتر فراموش شود داده‌ی فروشگاه دیگر دیده یا نوشته نمی‌شود. (superuser همیشه RLS را دور می‌زند؛ برای همین `SET ROLE ty_app`.)
**جریان درخواست:** ورود `{tenant(slug), username, password}` (بدون slug فقط اگر یک فروشگاه باشد) → JWT با `tid` → میدلور: `asSystem` فروشگاه را از کش `T.get` می‌خواند (فعال؟ منقضی؟)، کاربر را داخل tenant چک می‌کند، سپس `withTenant(tid, next)` — handlerها بدون تغییر `q/tx` را صدا می‌زنند.
**پلتفرم:** `/api/platform/*` با JWT جدا (`SECRET|platform`) و جدول `super_admins`؛ فعال فقط وقتی `PLATFORM_ADMIN_USER/PASS` ست شده. توکن‌ها قابل‌تبدیل به هم نیستند (تست شده).
**قابلیت‌ها:** `tenant.js` → `FEATURES`/`PLANS`. قابلیت جدید = یک خط در `FEATURES` + `feat('نام')` روی routeها + `data-feature="نام"` یا `feat:` در PAGES رابط + یک تست «خاموش = ۴۰۳». `GET /api/state` فلگ‌ها را در `features` می‌دهد؛ `S.feat(name)` در رابط.
**جدول جدید:** فایل مهاجرت جدید (`003_...sql`) → `CREATE TABLE ...` سپس `SELECT ty_enable_tenant_table('نام')` (ستون، پیش‌فرض، RLS، GRANT، ایندکس)؛ کلید اصلی/خارجی را **ترکیبی با tenant_id** بساز؛ به `backup.js TABLES` (به ترتیب وابستگی) و تست جداسازی اضافه کن. مهاجرت‌ها فقط افزایشی‌اند و داخل تراکنش اجرا می‌شوند.
**دام‌ها:** (الف) `COMMIT` روی تراکنش خراب بی‌صدا `ROLLBACK` می‌شود — خطای SQL را داخل تراکنش نبلع (در `tx` شناسایی و پرتاب می‌شود). (ب) `setval` روی sequenceهای مشترک ممنوع (فروشگاه‌ها را به‌هم می‌ریزد)؛ بازیابی شناسهٔ جدول‌های `SERIAL` را از DB می‌گیرد. (ج) در تست، سرور HTTP را بیرون از هر `withTenant/asSystem` بساز وگرنه context به handlerها نشت می‌کند و خطای «بدون context» را می‌پوشاند. (د) هیچ کد ماژول‌سطحی (top-level) نباید `q` صدا بزند. (ه) مقدار خالی `app.tenant_id` در اتصال استفاده‌شده باقی می‌ماند → همیشه `NULLIF` (در `ty_enable_tenant_table`).


## FIFO (بهای تمام‌شده)
- `stock_lots` (لایه: `qty_left`, `unit_cost` به ازای **واحد پایه**) و `lot_consumptions` (هر ردیف فاکتور از کدام لایه چه مقدار مصرف کرد). `invoice_lines.cogs` = جمع مصرف، `cost` = cogs/baseQty. `invoices.profit` = فروش خالص (بدون مالیات) − جمع cogs.
- **قانون:** هر تغییر موجودی در سرور باید لایه را هم تغییر دهد (`lots.js`)؛ ثابت‌قانون: **Σ qty_left هر کالا == products.stock** (تست‌ها بعد از هر مرحله می‌سنجند؛ `reconcile` ناهماهنگی را اصلاح می‌کند). نقاط: خرید (`addLot`)، فروش (`consume` با lineId)، لغو/برگشت/مرجوعی (`restoreLine`، آخرین لایهٔ مصرف‌شده اول)، انبارگردانی (کسری=`consume` بدون lineId، اضافی=`addLot` با بهای فعلی)، ثبت کالای جدید با موجودی (`initial`)، ورود داده (`import`)، بازیابی پشتیبان (`reconcile`).
- `products.cost` مشتق است (میانگین لایه‌های باقی‌مانده) و برای کالای دارای موجودی دستی ویرایش نمی‌شود؛ برای تغییر بها خرید جدید ثبت کن.
- سقف/دام‌ها: `consume` با `FOR UPDATE` لایه‌ها را قفل می‌کند (فروش همزمان تست شده)؛ اگر لایه کم بود با بهای فعلی کالا و `lot_id NULL` حساب می‌شود؛ شناسه‌های `SERIAL` لایه/مصرف/ردیف فاکتور هنگام بازیابی دوباره نگاشت می‌شوند (`idmap`).
- گزارش‌ها (`reports.js`): فقط فاکتور `final`؛ فروش خالص ردیف = `price×qty×(sub−تخفیف)/sub` تا مجموع‌ها با فاکتور بخواند؛ روزانه از سرور، ماهانهٔ شمسی در کلاینت گروه می‌شود.

## قاعدهٔ کاری مهم: یک منبع برای backend
`backend/src` داخل پروژه تنها نسخهٔ واقعی است. هرگز نسخهٔ دیگری از آن را کپی/جایگزین نکن؛ لینک نمادین به پوشهٔ دیگر هم `__dirname` را عوض می‌کند و سرور فایل‌های رابط را پیدا نمی‌کند. تست‌ها قبل از اجرا سرورهای رهاشده را می‌بندند.
