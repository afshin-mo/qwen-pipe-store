/* تست مرحله‌های ه تا ح: ورود اکسل، مالی، پیامک، لوگو، کلید یکتایی درخواست (صف آفلاین) */
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || 'postgres://ty:ty@127.0.0.1:5432/tytest';
const { app, bcrypt } = require('./app'), { q: q0, migrate, withTenant, asSystem, resetForTests } = require('./db'), assert = require('assert'), SMS = require('./sms'), T = require('./tenant');
const q = (sql, p) => withTenant('t-default', () => q0(sql, p));
(async () => {
  await resetForTests(); await migrate();
  await q("INSERT INTO counters VALUES('invoice',0)");
  const h = bcrypt.hashSync('1234', 4);
  await q("INSERT INTO users(id,name,username,pass_hash,role) VALUES('u1','مدیر','admin',$1,'admin')", [h]);
  await q("INSERT INTO users(id,name,username,pass_hash,role,perms) VALUES('u2','صندوقدار','cash',$1,'cashier','pos')", [h]);
  await q("INSERT INTO users(id,name,username,pass_hash,role,perms) VALUES('u3','انباردار','wh',$1,'cashier','stock,catalog')", [h]);
  await q("INSERT INTO suppliers(id,name) VALUES('s1','آذین لوله')");
  await q("INSERT INTO customers(id,name,phone,debt,debt_limit) VALUES('c1','کریمی','09121234567',250000,1000000)");
  await q("INSERT INTO customers(id,name,phone,debt) VALUES('c2','بدون‌تلفن','',1000)");
  const srv = app.listen(0), base = 'http://localhost:' + srv.address().port;
  const call = async (m, p, b, t, hd = {}) => { const r = await fetch(base + p, { method: m, headers: { 'content-type': 'application/json', ...hd, ...(t ? { authorization: 'Bearer ' + t } : {}) }, body: b && JSON.stringify(b) }); return { s: r.status, j: await r.json().catch(() => ({})), h: r.headers }; };
  const lg = async u => (await call('POST', '/api/auth/login', { username: u, password: '1234' })).j.token;
  const ad = await lg('admin'), cs = await lg('cash'), wh = await lg('wh');
  const ok = async (m, p, b, code = 200, t = ad, hd) => { const r = await call(m, p, b, t, hd); assert.equal(r.s, code, m + ' ' + p + ' -> ' + r.s + ' ' + JSON.stringify(r.j)); return r.j; };
  const inv = async () => { const r = (await q('SELECT p.id, p.stock, COALESCE((SELECT SUM(qty_left) FROM stock_lots l WHERE l.product_id=p.id),0) lots FROM products p')).rows; r.forEach(x => assert.equal(+x.stock, +x.lots, 'Σ لایه‌ها ≠ موجودی ' + x.id)); };

  /* ---------- ه: ورود اکسل ---------- */
  const P = [
    { 'کد کالا': 'PP-201', 'نام کالا': 'لوله سبز ۲۰', 'برند': 'آذین', 'دسته': 'پلیمری', 'واحد': 'شاخه', 'متر در هر شاخه': '۴', 'حداقل موجودی': 10, 'قیمت خرید': '۲۸۰٬۰۰۰', 'قیمت همکار': 358000, 'قیمت مصرف‌کننده': 395000, 'موجودی اولیه': 60 },
    { 'کد کالا': 'BR-301', 'نام کالا': 'زانو', 'واحد': 'عدد', 'قیمت همکار': 120000, 'قیمت مصرف‌کننده': 135000, 'دسته': 'پلیمری' },
    { 'کد کالا': 'PP-201', 'نام کالا': 'تکراری', 'واحد': 'عدد', 'قیمت همکار': 1, 'قیمت مصرف‌کننده': 2 },
    { 'کد کالا': '', 'نام کالا': 'بدون کد', 'واحد': 'عدد', 'قیمت همکار': 1, 'قیمت مصرف‌کننده': 2 },
    { 'کد کالا': 'X-1', 'نام کالا': 'قیمت بد', 'واحد': 'عدد', 'قیمت همکار': 'abc', 'قیمت مصرف‌کننده': -5 },
    { 'کد کالا': 'X-2', 'نام کالا': 'ارزان‌تر از همکار', 'واحد': 'عدد', 'قیمت همکار': 500, 'قیمت مصرف‌کننده': 400 },
    {}
  ];
  let r = await ok('POST', '/api/import/products', { rows: P, dry: true });
  assert.equal(r.dry, true); assert.equal(r.summary.errors, 3); assert.equal(r.summary.ok, 3);
  assert.equal((await q('SELECT COUNT(*) n FROM products')).rows[0].n, '0', 'dry-run نباید چیزی ثبت کند');
  assert.ok(r.results.find(x => x.n === 4).errors.some(e => e.includes('تکراری')), 'کد تکراری در فایل');
  assert.ok(r.results.find(x => x.n === 7).warns.length, 'هشدار قیمت');
  r = await ok('POST', '/api/import/products', { rows: P });
  assert.equal(r.summary.created, 3); assert.equal((await q('SELECT COUNT(*) n FROM products')).rows[0].n, '3'); assert.equal((await q('SELECT COUNT(*) n FROM categories')).rows[0].n, '1', 'دستهٔ جدید یک‌بار ساخته می‌شود');
  const pp = (await q("SELECT * FROM products WHERE code='PP-201'")).rows[0]; assert.equal(+pp.stock, 60); assert.equal(+pp.cost, 280000); assert.equal(+pp.branch, 4); await inv();
  assert.equal((await q('SELECT COUNT(*) n FROM stock_movements')).rows[0].n, '1');
  r = await ok('POST', '/api/import/products', { rows: [{ 'کد': 'pp-201', 'نام': 'لوله سبز ۲۰ (ویرایش)', 'واحد': 'شاخه', 'قیمت همکار': 360000, 'قیمت مصرف‌کننده': 400000, 'قیمت خرید': 1, 'موجودی': 999 }] });   // نام‌های جایگزین ستون، حروف کوچک
  assert.equal(r.summary.updated, 1); const pp2 = (await q("SELECT * FROM products WHERE code='PP-201'")).rows[0];
  assert.equal(+pp2.trade, 360000); assert.equal(+pp2.cost, 280000, 'بهای کالای دارای موجودی با ویرایش اکسل عوض نمی‌شود (FIFO)'); assert.equal(+pp2.stock, 60, 'موجودی با ویرایش اکسل عوض نمی‌شود'); await inv();
  r = await ok('POST', '/api/import/products', { rows: [P[0]], mode: 'skip', dry: true }); assert.equal(r.summary.skipped, 1);
  await ok('POST', '/api/import/products', { rows: [{ 'کد کالا': 'A' }] }, 400);                                        // ستون‌های الزامی ناقص
  await ok('POST', '/api/import/nothing', { rows: [{}] }, 404);

  const bz = (await q("SELECT id FROM products WHERE code='BR-301'")).rows[0].id;
  r = await ok('POST', '/api/import/opening', { rows: [{ 'کد کالا': 'BR-301', 'تعداد': 100, 'بهای واحد': 95000 }, { 'کد کالا': 'NOPE', 'تعداد': 5, 'بهای واحد': 1 }, { 'کد کالا': 'BR-301', 'تعداد': 0, 'بهای واحد': 5 }] });
  assert.equal(r.summary.created, 1); assert.equal(r.summary.errors, 2); assert.equal(+(await q('SELECT stock FROM products WHERE id=$1', [bz])).rows[0].stock, 100); await inv();
  r = await ok('POST', '/api/import/purchase', { rows: [
    { 'تأمین‌کننده': 'آذین لوله', 'کد کالا': 'BR-301', 'تعداد': 10, 'فی خرید': 100000, 'نحوه پرداخت': 'نسیه' },
    { 'تأمین‌کننده': 'آذین لوله', 'کد کالا': 'PP-201', 'تعداد': 5, 'فی خرید': 300000, 'نحوه پرداخت': 'نسیه' },
    { 'تأمین‌کننده': 'آذین لوله', 'کد کالا': 'PP-201', 'تعداد': 1, 'فی خرید': 300000, 'نحوه پرداخت': 'نقدی' },
    { 'تأمین‌کننده': 'ناموجود', 'کد کالا': 'PP-201', 'تعداد': 1, 'فی خرید': 1 }] });
  assert.equal(r.summary.errors, 1);
  assert.equal((await q('SELECT COUNT(*) n FROM purchases')).rows[0].n, '2', 'نسیه و نقدی دو فاکتور جدا');
  assert.equal(+(await q("SELECT balance FROM suppliers WHERE id='s1'")).rows[0].balance, 10 * 100000 + 5 * 300000); assert.equal(+(await q("SELECT total FROM suppliers WHERE id='s1'")).rows[0].total, 10 * 100000 + 6 * 300000); await inv();
  // FIFO پس از ورود: اول از لایهٔ اولیه (۹۵٬۰۰۰) فروخته می‌شود
  const s1 = await ok('POST', '/api/invoices', { payment: 'cash', lines: [{ productId: bz, qty: 5 }] }, 201);
  assert.equal(+(await q('SELECT cogs FROM invoice_lines LIMIT 1')).rows[0].cogs, 5 * 95000); await inv();
  r = await ok('POST', '/api/import/customers', { rows: [
    { 'نام مشتری': 'مهندس رضایی', 'تلفن همراه': '۰۹۱۲۱۱۱۲۲۲۲', 'درصد تخفیف': 5, 'سقف اعتبار': 5000000, 'بدهی اولیه': 40000 },
    { 'نام مشتری': 'تلفن بد', 'تلفن همراه': '12' },
    { 'نام مشتری': 'تخفیف بد', 'درصد تخفیف': 150 },
    { 'نام مشتری': 'کریمی', 'تلفن همراه': '09125550000', 'درصد تخفیف': 7 }] });
  assert.equal(r.summary.created, 1); assert.equal(r.summary.updated, 1); assert.equal(r.summary.errors, 2);
  const rz = (await q("SELECT * FROM customers WHERE name='مهندس رضایی'")).rows[0]; assert.equal(rz.phone, '09121112222'); assert.equal(+rz.debt, 40000);
  const kr = (await q("SELECT * FROM customers WHERE id='c1'")).rows[0]; assert.equal(+kr.disc_pct, 7); assert.equal(+kr.debt, 250000, 'بدهی با اکسل برای مشتری موجود عوض نمی‌شود');
  r = await ok('POST', '/api/import/suppliers', { rows: [{ 'نام تأمین‌کننده': 'فولاد ساوه', 'گروه': 'فولادی', 'تلفن همراه': '09131234567', 'بدهی اولیه': 12000000 }, { 'نام': 'آذین لوله', 'تلفن': '09135556666' }] });
  assert.equal(r.summary.created, 1); assert.equal(r.summary.updated, 1); assert.equal((await q("SELECT phone FROM suppliers WHERE id='s1'")).rows[0].phone, '09135556666');
  // دسترسی
  await ok('POST', '/api/import/products', { rows: P }, 403, cs); await ok('POST', '/api/import/customers', { rows: [{ 'نام': 'x' }] }, 403, cs);
  await ok('POST', '/api/import/products', { rows: [P[1]], dry: true }, 200, wh); await ok('POST', '/api/import/customers', { rows: [{ 'نام': 'x' }] }, 200, wh);   // catalog کافی است
  await ok('POST', '/api/import/products', { rows: P }, 401, 'bad');
  await asSystem(() => q0("UPDATE tenants SET features='{\"audit\":true}' WHERE id='t-default'")); T.invalidate();
  await ok('POST', '/api/import/products', { rows: P }, 403); await ok('POST', '/api/sms/config', {}, 404); await ok('PUT', '/api/branding/logo', { dataUrl: 'x' }, 403);
  await asSystem(() => q0("UPDATE tenants SET features='{\"audit\":true,\"excel\":true,\"club\":true,\"sms\":true,\"branding\":true,\"reports_pro\":true}' WHERE id='t-default'")); T.invalidate();
  console.log('excel ok: dry-run، اعتبارسنجی، به‌روزرسانی، FIFO، دسترسی، فلگ');

  /* ---------- و: مالی ---------- */
  let st = await ok('GET', '/api/state'); assert.deepEqual(st.expenseCats.map(x => x.name), ['اجاره', 'حقوق', 'حمل و باربری', 'انرژی و قبوض', 'تعمیرات', 'سایر']);
  await ok('PUT', '/api/expense-categories/xc-new', { name: 'بیمه' }); await ok('PUT', '/api/expense-categories/xc-new', { name: 'اجاره' }, 409);
  await ok('POST', '/api/expenses', { cat: 'بیمه', amount: 5000 }, 201);
  await ok('PUT', '/api/expense-categories/xc-new', { name: 'بیمه و مالیات' }); assert.equal((await q("SELECT cat FROM expenses")).rows[0].cat, 'بیمه و مالیات', 'تغییر نام دسته روی هزینه‌های قبلی اعمال شود');
  await ok('DELETE', '/api/expense-categories/xc-new', null, 409);
  const exId = (await q('SELECT id FROM expenses')).rows[0].id; await ok('DELETE', `/api/expenses/${exId}`); await ok('DELETE', '/api/expense-categories/xc-new');
  await ok('DELETE', `/api/expenses/${exId}`);                                                                          // حذف دوباره بی‌خطا
  await ok('POST', '/api/owner-draws', { amount: 0 }, 400); await ok('POST', '/api/owner-draws', { amount: 2500000, note: 'خرج شخصی', id: 'dr-test1' }, 201);
  await ok('POST', '/api/owner-draws', { amount: 1, note: 'x' }, 403, cs); await ok('GET', '/api/owner-draws', null, 403, wh);
  st = await ok('GET', '/api/state'); assert.equal(st.ownerDraws.length, 1); assert.equal(st.ownerDraws[0].amount, 2500000);
  assert.deepEqual((await ok('GET', '/api/state', null, 200, cs)).ownerDraws, [], 'کاربر غیرمدیر برداشت‌ها را نمی‌بیند'); assert.deepEqual((await ok('GET', '/api/state', null, 200, cs)).expenseCats, []);
  const pl = await ok('GET', '/api/reports/pnl'); assert.equal(pl.summary.ownerDraws, 2500000); assert.equal(pl.summary.retained, pl.summary.netProfit - 2500000, 'برداشت از سود خالص کم نمی‌شود؛ فقط «سود پس از برداشت»');
  await ok('DELETE', '/api/owner-draws/dr-test1');
  await ok('PUT', '/api/expense-categories/xc-z', { name: 'x' }, 403, cs);
  console.log('finance ok: دسته هزینه، حذف هزینه، برداشت مالک و دسترسی');

  /* ---------- ز: پیامک ---------- */
  const calls = []; let reply = () => ({ status: 200, json: { return: { status: 200 } } });
  SMS.setFetch(async (url, opt) => { calls.push({ url, opt }); const x = reply(); return { status: x.status, json: async () => x.json }; });
  let c = await ok('GET', '/api/sms/config'); assert.equal(c.keySet, false);
  let sr = await ok('POST', '/api/sms/send', { kind: 'debt', ids: ['c1'] }); assert.equal(sr.results[0].status, 'failed'); assert.match(sr.results[0].error, /تنظیم/);
  await ok('PUT', '/api/sms/config', { provider: 'bad' }, 400); await ok('PUT', '/api/sms/config', { provider: 'kavenegar', sender: '10004346', apiKey: 'SECRET-KEY-123', tpl: { debt: '{name} عزیز بدهی {amount} تومان — {store}' } });
  c = await ok('GET', '/api/sms/config'); assert.equal(c.keySet, true); assert.ok(!JSON.stringify(c).includes('SECRET-KEY-123'), 'کلید هرگز به کلاینت برنمی‌گردد');
  const raw = (await q("SELECT value FROM tenant_secrets WHERE key='sms_api_key'")).rows[0].value; assert.ok(!raw.includes('SECRET-KEY-123'), 'کلید رمزنگاری‌شده ذخیره می‌شود'); assert.ok(!JSON.stringify((await ok('GET', '/api/state'))).includes('SECRET'), 'کلید در state نیست');
  assert.ok(!JSON.stringify((await q('SELECT detail FROM audit_log')).rows).includes('SECRET'), 'کلید در audit نیست'); assert.equal((await ok('GET', '/api/state')).smsReady, true);
  sr = await ok('POST', '/api/sms/send', { kind: 'debt', ids: ['c1', 'c2', 'nope'] });
  assert.equal(sr.sent, 1); assert.equal(sr.results.find(x => x.ref === 'c1').status, 'sent'); assert.equal(sr.results.find(x => x.ref === 'c2').status, 'failed', 'مشتری بدون تلفن'); assert.equal(sr.results.find(x => x.ref === 'nope').error, 'یافت نشد');
  assert.equal(calls.length, 1); assert.ok(calls[0].url.startsWith('https://api.kavenegar.com/v1/SECRET-KEY-123/sms/send.json')); assert.equal(calls[0].opt.body.get('receptor'), '09125550000'); assert.match(calls[0].opt.body.get('message'), /کریمی عزیز بدهی 250,000 تومان/); assert.equal(calls[0].opt.body.get('sender'), '10004346');
  sr = await ok('POST', '/api/sms/send', { kind: 'debt', ids: ['c1'] }); assert.equal(sr.results[0].status, 'skipped', 'ارسال تکراری در یک ساعت'); assert.equal(calls.length, 1);
  sr = await ok('POST', '/api/sms/send', { kind: 'debt', ids: ['c1'], force: true }); assert.equal(sr.sent, 1);
  reply = () => ({ status: 200, json: { return: { status: 418, message: 'حساب غیرفعال' } } }); sr = await ok('POST', '/api/sms/send', { kind: 'debt', ids: ['c1'], force: true }); assert.equal(sr.results[0].status, 'failed'); assert.ok(!JSON.stringify(sr).includes('SECRET'), 'خطا کلید را فاش نکند');
  await ok('PUT', '/api/sms/config', { provider: 'smsir', sender: '3000', tpl: { sale: '{name}: {no} {amount}' } }); reply = () => ({ status: 200, json: { status: 1, message: 'موفق' } });
  const sale = await ok('POST', '/api/invoices', { customerId: 'c1', payment: 'cash', lines: [{ productId: bz, qty: 1 }] }, 201); const sid = (await q('SELECT id FROM invoices WHERE no=$1', [sale.no])).rows[0].id;
  sr = await ok('POST', '/api/sms/send', { kind: 'sale', ids: [sid] }); assert.equal(sr.sent, 1); const sc = calls[calls.length - 1]; assert.equal(sc.url, 'https://api.sms.ir/v1/send/bulk'); assert.equal(sc.opt.headers['x-api-key'], 'SECRET-KEY-123', 'کلید ذخیره‌شده با تغییر سرویس حفظ می‌شود'); assert.deepEqual(JSON.parse(sc.opt.body).mobiles, ['09125550000']); assert.match(JSON.parse(sc.opt.body).messageText, new RegExp(sale.no));
  assert.equal((await ok('POST', '/api/sms/test', { to: '123' })).status, 'failed'); assert.equal((await ok('POST', '/api/sms/test', { to: '09120000000' })).status, 'sent');
  const lgr = await ok('GET', '/api/sms/log'); assert.ok(lgr.total >= 6 && lgr.rows.every(x => !JSON.stringify(x).includes('SECRET')));
  await ok('POST', '/api/sms/send', { kind: 'debt', ids: ['c1'] }, 403, wh); await ok('POST', '/api/sms/send', { kind: 'sale', ids: [sid] }, 200, cs); await ok('POST', '/api/sms/send', { kind: 'evil', ids: ['c1'] }, 400); await ok('PUT', '/api/sms/config', { provider: 'smsir' }, 403, cs); await ok('GET', '/api/sms/log', null, 403, cs);
  await ok('PUT', '/api/sms/config', { clearKey: true }); assert.equal((await ok('GET', '/api/sms/config')).keySet, false);
  SMS.setFetch(null);
  console.log('sms ok: کاوه‌نگار و sms.ir، کلید رمزنگاری‌شده، قالب، لاگ، جلوگیری از ارسال تکراری، دسترسی');

  /* ---------- ح: لوگو ---------- */
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAX+XDSwAAAABJRU5ErkJggg==', 'base64'), du = 'data:image/png;base64,' + PNG.toString('base64');
  await ok('PUT', '/api/branding/logo', { dataUrl: du }); assert.equal((await ok('GET', '/api/state')).logo, du);
  await ok('PUT', '/api/branding/logo', { dataUrl: 'data:image/svg+xml;base64,' + Buffer.from('<svg onload=alert(1)/>').toString('base64') }, 400);
  await ok('PUT', '/api/branding/logo', { dataUrl: 'data:image/png;base64,' + Buffer.from('not a png at all').toString('base64') }, 400);
  await ok('PUT', '/api/branding/logo', { dataUrl: 'data:image/png;base64,' + Buffer.concat([PNG.slice(0, 8), Buffer.alloc(310 * 1024)]).toString('base64') }, 400);
  await ok('PUT', '/api/branding/logo', { dataUrl: du }, 403, cs); await ok('DELETE', '/api/branding/logo', null, 403, wh);
  const bk = await ok('GET', '/api/admin/backup'); assert.ok(bk.tables.branding.length === 1 && bk.tables.expense_categories.length >= 5 && !('tenant_secrets' in bk.tables), 'پشتیبان لوگو و دسته‌ها را دارد و کلیدهای مخفی را ندارد');
  await ok('DELETE', '/api/branding/logo'); assert.equal((await ok('GET', '/api/state')).logo, null);
  await ok('POST', '/api/admin/restore', bk); assert.equal((await ok('GET', '/api/state')).logo, du, 'بازیابی پشتیبان لوگو را برمی‌گرداند');
  console.log('branding ok: اعتبارسنجی نوع/حجم/امضا، دسترسی، پشتیبان');

  /* ---------- صف آفلاین: کلید یکتایی ---------- */
  const key = 'idem-' + Date.now(), body = { payment: 'cash', lines: [{ productId: bz, qty: 2 }] }, n0 = +(await q('SELECT COUNT(*) n FROM invoices')).rows[0].n, st0 = +(await q('SELECT stock FROM products WHERE id=$1', [bz])).rows[0].stock;
  const a = await call('POST', '/api/invoices', body, ad, { 'idempotency-key': key }), b = await call('POST', '/api/invoices', body, ad, { 'idempotency-key': key });
  assert.equal(a.s, 201); assert.equal(b.s, 201); assert.deepEqual(a.j, b.j, 'پاسخ ارسال دوباره عیناً همان است'); assert.equal(b.h.get('idempotent-replay'), 'true');
  assert.equal(+(await q('SELECT COUNT(*) n FROM invoices')).rows[0].n, n0 + 1, 'فاکتور فقط یک‌بار ثبت می‌شود'); assert.equal(+(await q('SELECT stock FROM products WHERE id=$1', [bz])).rows[0].stock, st0 - 2); await inv();
  const bad = { payment: 'cash', lines: [{ productId: bz, qty: 99999 }] }, k2 = 'idem-bad-' + Date.now();      // خطای قطعی ۴۰۹ هم ثبت می‌شود تا صف دوباره نکوبد
  assert.equal((await call('POST', '/api/invoices', bad, ad, { 'idempotency-key': k2 })).s, 409); await q('UPDATE products SET stock = stock + 100000 WHERE id=$1', [bz]); await q("INSERT INTO stock_lots(product_id,source,qty_in,qty_left,unit_cost) VALUES($1,'adjust',100000,100000,1)", [bz]);
  assert.equal((await call('POST', '/api/invoices', bad, ad, { 'idempotency-key': k2 })).s, 409, 'همان کلید = همان پاسخ قبلی');
  assert.equal((await call('POST', '/api/invoices', body, ad, { 'idempotency-key': 'short' })).s, 201, 'کلید نامعتبر نادیده گرفته می‌شود');
  // کلید یک فروشگاه برای فروشگاه دیگر اثر ندارد
  await asSystem(() => q0("INSERT INTO tenants(id,slug,name,plan,features) VALUES('t-b','shop-b','B','business','{}')"));
  await withTenant('t-b', () => q0("INSERT INTO idem_keys(key,status,body) VALUES($1,200,'{}')", [key])); assert.equal((await withTenant('t-default', () => q0('SELECT COUNT(*) n FROM idem_keys WHERE key=$1', [key]))).rows[0].n, '1');
  console.log('offline queue ok: ارسال دوباره بی‌اثر، خطای قطعی تکرار نمی‌شود، جداسازی فروشگاه‌ها');
  srv.close(); console.log('SMOKE2 OK'); process.exit(0);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
