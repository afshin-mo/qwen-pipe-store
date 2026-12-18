process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || 'postgres://ty:ty@127.0.0.1:5432/tytest';   // PostgreSQL واقعی (RLS با pg-mem ممکن نیست). این دیتابیس هر بار پاک می‌شود!
const { app, bcrypt } = require('./app'), { q: q0, migrate, withTenant, asSystem, resetForTests, pool } = require('./db'), assert = require('assert');
const q = (sql, p) => withTenant('t-default', () => q0(sql, p));       // SQL خام تست‌ها در فروشگاه پیش‌فرض اجرا می‌شود
(async () => {
  await resetForTests();
  await migrate();
  await q("INSERT INTO counters VALUES('invoice',100)");
  await q("INSERT INTO users(id,name,username,pass_hash,role) VALUES('u1','مدیر','admin',$1,'admin')", [bcrypt.hashSync('1234', 4)]);
  await q("INSERT INTO products(id,code,name,unit,branch,stock,min_stock,cost,trade,retail) VALUES('p1','PP-1','لوله ۲۵','شاخه',4,10,3,400,500,600)");
  await q("INSERT INTO stock_lots(product_id,source,qty_in,qty_left,unit_cost) VALUES('p1','initial',10,10,400)");     // موجودی اولیه = یک لایه (FIFO)
  await q("INSERT INTO customers(id,name,disc_pct,debt_limit) VALUES('c1','کریمی',10,100000)");
  await q("INSERT INTO suppliers(id,name) VALUES('s1','آذین')");
  const srv = app.listen(0), base = 'http://localhost:' + srv.address().port;
  const call = async (m, p, b, t) => { const r = await fetch(base + p, { method: m, headers: { 'content-type': 'application/json', ...(t ? { authorization: 'Bearer ' + t } : {}) }, body: b && JSON.stringify(b) }); return { s: r.status, j: await r.json() }; };
  assert.equal((await call('GET', '/api/products')).s, 401);
  const { j: { token } } = await call('POST', '/api/auth/login', { username: 'admin', password: '1234' });
  let r = await call('POST', '/api/invoices', { customerId: 'c1', payment: 'cash', lines: [{ productId: 'p1', qty: 2 }] }, token);
  console.log('sale', r.s, r.j); assert.equal(r.s, 201);
  r = await call('POST', '/api/invoices', { payment: 'cash', lines: [{ productId: 'p1', qty: 99 }] }, token); assert.equal(r.s, 409);
  r = await call('POST', '/api/purchases', { supplierId: 's1', pay: 'credit', lines: [{ productId: 'p1', qty: 10, cost: 500 }] }, token); assert.equal(r.s, 201);
  console.log('stock', (await q("SELECT stock,cost FROM products WHERE id='p1'")).rows[0], 'bal', (await q("SELECT balance FROM suppliers")).rows[0]);
  r = await call('POST', '/api/stocktake', { counts: [{ productId: 'p1', counted: 15 }] }, token); console.log('stocktake', r.j);
  r = await call('POST', '/api/expenses', { cat: 'اجاره', amount: 100 }, token);
  console.log('summary', (await call('GET', '/api/reports/summary', null, token)).j, 'moves', (await call('GET', '/api/movements?size=2&page=2', null, token)).j.rows.length);
  const id = (await q('SELECT id FROM invoices')).rows[0].id; r = await call('POST', `/api/invoices/${id}/cancel`, {}, token); assert.equal(r.s, 200);
  console.log('after cancel stock', (await q("SELECT stock FROM products")).rows[0]); 
  // ---- موارد تکمیلی ----
  const adm = token, ok = async (m, p, b, code = 200, t = adm) => { const r = await call(m, p, b, t); assert.equal(r.s, code, m + ' ' + p + ' -> ' + JSON.stringify(r.j)); return r.j; };
  const sale = await ok('POST', '/api/invoices', { customerId: 'c1', payment: 'credit', lines: [{ productId: 'p1', qty: 4 }] }, 201);
  const sid = (await q('SELECT id FROM invoices WHERE no=$1', [sale.no])).rows[0].id, lid = (await q('SELECT id FROM invoice_lines WHERE invoice_id=$1', [sid])).rows[0].id;
  const debt0 = +(await q("SELECT debt FROM customers")).rows[0].debt;
  const pr = await ok('POST', `/api/invoices/${sid}/partial-return`, { picks: [{ lineId: lid, qty: 1 }] });
  console.log('partial', pr, 'debt', debt0, '->', (await q("SELECT debt FROM customers")).rows[0].debt);
  await ok('POST', `/api/invoices/${sid}/partial-return`, { picks: [{ lineId: lid, qty: 9 }] }, 400);
  await ok('POST', `/api/invoices/${sid}/return`, {});
  assert.equal(+(await q("SELECT debt FROM customers")).rows[0].debt, 0);
  await ok('POST', '/api/customers/c1/settle', { amount: 5 }, 409);
  const sale2 = await ok('POST', '/api/invoices', { customerId: 'c1', payment: 'credit', lines: [{ productId: 'p1', qty: 2 }] }, 201);
  await ok('POST', '/api/customers/c1/settle', { amount: 400 });
  console.log('debt after settle', (await q("SELECT debt FROM customers")).rows[0].debt);
  await ok('POST', '/api/suppliers/s1/pay', { amount: 1000 });
  const ck = await ok('POST', '/api/checks', { direction: 'in', party: 'کریمی', customerId: 'c1', amount: 300, due: 1798000000000 }, 201);
  await ok('POST', `/api/checks/${ck.id}/act`, { act: 'bounce' });
  await ok('POST', `/api/checks/${ck.id}/act`, { act: 'clear' }, 409);
  const ck2 = await ok('POST', '/api/checks', { direction: 'out', party: 'آذین', supplierId: 's1', amount: 500, due: 1798000000000 }, 201);
  await ok('POST', `/api/checks/${ck2.id}/act`, { act: 'clear' }, 400);
  await ok('POST', `/api/checks/${ck2.id}/act`, { act: 'pay' });
  console.log('supplier balance', (await q("SELECT balance FROM suppliers")).rows[0].balance);
  const nu = await ok('POST', '/api/users', { name: 'صندوقدار', username: 'Cash', password: '1234', perms: ['pos'] }, 201);
  const ct = (await call('POST', '/api/auth/login', { username: 'cash', password: '1234' })).j.token;
  await ok('GET', '/api/users', null, 403, ct); await ok('GET', '/api/reports/summary', null, 403, ct);
  await ok('DELETE', '/api/users/u1', null, 409); await ok('PATCH', '/api/users/u1', { role: 'cashier' }, 409);
  await ok('DELETE', `/api/users/${nu.id}`, null);
  const pg1 = (await call('GET', '/api/invoices?size=2&page=1', null, token)).j, pg2 = (await call('GET', '/api/invoices?size=2&page=2', null, token)).j;
  assert.equal(pg1.rows.length, 2); assert.ok(pg1.total >= 3); assert.notEqual(pg1.rows[0].id, pg2.rows[0].id);
  assert.ok((await call('GET', '/api/invoices?q=' + encodeURIComponent('کریمی'), null, token)).j.total >= 1);
  assert.equal((await call('GET', '/api/invoices?q=zzzz', null, token)).j.total, 0);
  assert.ok((await call('GET', '/api/invoices?status=cancelled', null, token)).j.total >= 1);
  const mv = (await call('GET', '/api/movements?productId=p1&type=sale&size=1', null, token)).j; assert.equal(mv.rows.length, 1); assert.ok(mv.total >= 2);
  console.log('paging ok', pg1.total, mv.total);
  // ---- پشتیبان‌گیری و بازیابی ----
  process.env.BACKUP_DIR = require('os').tmpdir() + '/ty-bk-' + Date.now();
  const bkp = (await call('GET', '/api/admin/backup', null, token)).j; assert.equal(bkp.format, 'tasisatyar-backup');
  const before = { prod: (await q('SELECT stock FROM products')).rows[0].stock, inv: +(await q('SELECT COUNT(*) n FROM invoices')).rows[0].n, mov: +(await q('SELECT COUNT(*) n FROM stock_movements')).rows[0].n };
  await q('DELETE FROM expenses'); await q("UPDATE products SET stock=0"); await q("UPDATE customers SET debt=777");
  assert.equal((await call('POST', '/api/admin/restore', { format: 'x' }, token)).s, 400);
  assert.equal((await call('POST', '/api/admin/restore', { ...bkp, tables: { ...bkp.tables, users: bkp.tables.users.map(u => ({ ...u, role: 'cashier' })) } }, token)).s, 400);   // بدون مدیر رد می‌شود
  assert.equal((await call('POST', '/api/admin/restore', bkp, token)).s, 200);
  assert.equal((await q('SELECT stock FROM products')).rows[0].stock, before.prod); assert.equal(+(await q('SELECT COUNT(*) n FROM invoices')).rows[0].n, before.inv);
  assert.ok(+(await q('SELECT COUNT(*) n FROM expenses')).rows[0].n >= 1); assert.notEqual((await q('SELECT debt FROM customers')).rows[0].debt, '777');
  assert.equal((await call('GET', '/api/products', null, token)).s, 200);               // توکن قبلی بعد از بازیابی معتبر می‌ماند (مدیر هم‌شناسه است)
  const again = await call('POST', '/api/invoices', { customerId: 'c1', payment: 'cash', lines: [{ productId: 'p1', qty: 1 }] }, token); assert.equal(again.s, 201);   // فروش جدید بعد از بازیابی
  const nm = (await call('POST', '/api/admin/backups', {}, token)).j.name; assert.ok(nm);
  assert.equal((await call('GET', '/api/admin/backups', null, token)).j.length >= 2, true);   // pre-restore + manual
  assert.equal((await call('GET', '/api/admin/backups/..%2Fx', null, token)).s, 404);
  console.log('backup/restore ok', nm.slice(0, 30));
  for (let i = 0; i < 8; i++) await call('POST', '/api/auth/login', { username: 'victim', password: 'x' + i });
  assert.equal((await call('POST', '/api/auth/login', { username: 'victim', password: 'again' })).s, 429);      // محدودیت تلاش ورود
  assert.equal((await call('POST', '/api/auth/login', { username: 'admin', password: '1234' })).s, 200);        // کاربر دیگر تحت‌تأثیر نیست
  // ---- تغییر رمز، ابطال نشست‌ها، گزارش فعالیت ----
  const lg = async (u, p) => (await call('POST', '/api/auth/login', { username: u, password: p })).j.token;
  await ok('POST', '/api/users', { name: 'حسابدار', username: 'acc', password: 'oldpass99', perms: ['reports'] }, 201);
  const tA = await lg('acc', 'oldpass99'), tA2 = await lg('acc', 'oldpass99');
  await ok('GET', '/api/reports/summary', null, 200, tA);
  await ok('POST', '/api/auth/password', { current: 'wrong', next: 'newpass-123' }, 400, tA);            // رمز فعلی غلط
  await ok('POST', '/api/auth/password', { current: 'oldpass99', next: 'short' }, 400, tA);               // کوتاه
  await ok('POST', '/api/auth/password', { current: 'oldpass99', next: 'oldpass99' }, 400, tA);           // یکسان
  const np = await ok('POST', '/api/auth/password', { current: 'oldpass99', next: 'newpass-123' }, 200, tA);
  await ok('GET', '/api/reports/summary', null, 401, tA);                                                 // توکن قدیمی باطل
  await ok('GET', '/api/reports/summary', null, 401, tA2);                                                // نشست دیگر هم باطل
  await ok('GET', '/api/reports/summary', null, 200, np.token);                                           // توکن تازهٔ همین نشست معتبر
  assert.equal((await call('POST', '/api/auth/login', { username: 'acc', password: 'oldpass99' })).s, 401);
  const tN = await lg('acc', 'newpass-123'); assert.ok(tN);
  const accId = (await q("SELECT id FROM users WHERE username='acc'")).rows[0].id;
  await ok('PUT', `/api/users/${accId}`, { name: 'حسابدار', username: 'acc', role: 'cashier', perms: [] }, 200);   // مدیر دسترسی را برمی‌دارد
  await ok('GET', '/api/reports/summary', null, 403, tN);                                                 // بلافاصله اثر می‌کند (نیازی به ورود دوباره نیست)
  await ok('PUT', `/api/users/${accId}`, { name: 'حسابدار', username: 'acc', role: 'cashier', perms: [], pass: 'admin-reset-9' }, 200);
  await ok('GET', '/api/products', null, 401, tN);                                                         // ریست رمز توسط مدیر نشست را باطل می‌کند
  await ok('DELETE', `/api/users/${accId}`, null, 200); await ok('GET', '/api/products', null, 401, np.token);   // کاربر حذف‌شده
  const au = await ok('GET', '/api/admin/audit?size=200', null, 200);
  const acts = new Set(au.rows.map(r => r.action));
  for (const a of ['auth.login', 'invoice.create', 'invoice.cancel', 'invoice.return', 'invoice.partial_return', 'purchase.create', 'stock.adjust', 'expense.create', 'payment.receive', 'payment.pay', 'check.create', 'check.bounce', 'check.pay', 'user.create', 'user.update', 'user.delete', 'auth.password', 'admin.backup', 'admin.restore']) assert.ok(acts.has(a), 'audit missing ' + a);
  assert.ok(au.rows[0].user_name && au.rows.every(r => r.ts));
  assert.equal((await ok('GET', '/api/admin/audit?action=invoice.', null, 200)).rows.every(r => r.action.startsWith('invoice.')), true);
  assert.ok((await ok('GET', '/api/admin/audit?user=' + encodeURIComponent('مدیر'), null, 200)).total >= 1);
  await ok('PUT', '/api/products/p1', { code: 'PP-1', name: 'لوله ۲۵', unit: 'شاخه', branch: 4, min: 3, cost: 400, trade: 500, retail: 650 }, 200);    // فقط قیمت خرده عوض شد
  assert.ok((await ok('GET', '/api/admin/audit?action=product.price', null, 200)).rows.length >= 1);
  const cashT = await lg('cash', '1234').catch(() => null);
  await ok('GET', '/api/admin/audit', null, 403, await (async () => { await ok('POST', '/api/users', { name: 'x', username: 'plain', password: 'plainpass1', perms: ['pos'] }, 201); return lg('plain', 'plainpass1'); })());   // غیرمدیر دسترسی ندارد
  // ورود داده: نسخهٔ توکن کاربران حفظ شود (توکن مدیر بعد از import معتبر بماند) و رویداد ثبت شود
  const imp = await ok('POST', '/api/admin/import', { products: [{ id: 'ip1', code: 'IMP-1', name: 'کالای واردشده', unit: 'عدد', stock: 3, cost: 1, trade: 2, retail: 3 }], users: [{ id: 'u1', name: 'مدیر', username: 'admin', pass: 'imported-pass-1', role: 'admin', perms: [] }], seq: 5 }, 200);
  assert.equal(imp.products, 1);
  await ok('GET', '/api/products', null, 200);                                                           // توکن مدیر هنوز معتبر
  assert.ok((await ok('GET', '/api/admin/audit?action=admin.import', null, 200)).rows.length >= 1);
  console.log('audit/password ok', au.total);
  // داده برای ماتریس (import قبلی همه‌چیز را عوض کرده بود)
  const mc = await ok('POST', '/api/customers', { name: 'مشتری ماتریس', disc: 0, limit: 100000 }, 201);
  await ok('POST', '/api/invoices', { customerId: mc.id, payment: 'cash', lines: [{ productId: 'ip1', qty: 1 }] }, 201);
  await ok('POST', '/api/checks', { direction: 'in', party: 'ماتریس', amount: 100, due: 1798000000000 }, 201);
  await ok('POST', '/api/suppliers', { name: 'تأمین‌کنندهٔ ماتریس' }, 201);
  await ok('POST', '/api/expenses', { cat: 'اجاره', amount: 10 }, 201);
  // ---- ماتریس دسترسی: هر نقش در برابر هر مسیر + شکل خروجی state ----
  const ROLES = { posOnly: ['pos'], cashier: ['pos', 'discount', 'stock'], warehouse: ['stock', 'catalog'], accountant: ['checks', 'reports'], adminPermOnly: ['admin'], nobody: [] };
  const tk = {}, ids = {};
  for (const [r, perms] of Object.entries(ROLES)) {
    const c = await call('POST', '/api/users', { name: r, username: 'role_' + r, password: 'rolepass-' + r, perms, role: 'cashier' }, token); assert.equal(c.s, 201, 'create ' + r);
    ids[r] = c.j.id; tk[r] = await lg('role_' + r, 'rolepass-' + r);
  }
  const ROUTES = [  // [method, path, body, الزامی: یکی از]
    ['POST', '/api/invoices', {}, ['pos']], ['GET', '/api/invoices', null, ['reports']], ['POST', '/api/purchases', {}, ['stock']], ['POST', '/api/stocktake', {}, ['stock']],
    ['GET', '/api/movements', null, ['stock', 'catalog', 'reports']], ['POST', '/api/expenses', {}, ['reports']], ['GET', '/api/reports/summary', null, ['reports']],
    ['GET', '/api/customers', null, ['pos', 'discount', 'checks', 'reports']], ['GET', '/api/suppliers', null, ['checks']], ['GET', '/api/checks', null, ['checks']], ['POST', '/api/checks', {}, ['checks']],
    ['GET', '/api/users', null, ['admin']], ['GET', '/api/admin/audit', null, ['admin']], ['GET', '/api/admin/backup', null, ['admin']], ['POST', '/api/admin/import', {}, ['admin']],
    ['PUT', '/api/products/zz', {}, ['catalog']], ['PUT', '/api/categories/zz', {}, ['catalog']], ['PUT', '/api/customers/zz', {}, ['discount', 'catalog']],
    ['PUT', '/api/suppliers/zz', {}, ['stock', 'catalog', 'checks']], ['PUT', '/api/users/zz', {}, ['admin']], ['GET', '/api/products/low', null, ['stock', 'catalog', 'reports']],
    ['POST', '/api/customers', {}, ['discount']], ['POST', '/api/suppliers', {}, ['stock']], ['POST', '/api/invoices/zz/cancel', {}, ['pos']], ['POST', '/api/customers/zz/settle', {}, ['checks']],
    ['POST', '/api/suppliers/zz/pay', {}, ['checks']], ['POST', '/api/checks/zz/act', {}, ['checks']], ['DELETE', '/api/users/zz', null, ['admin']], ['DELETE', '/api/products/zz', null, ['catalog']]];
  let gated = 0;
  for (const [r, perms] of Object.entries(ROLES)) for (const [m, pth, body, need] of ROUTES) {
    const allowed = need.some(n => perms.includes(n)), s = (await call(m, pth, body, tk[r])).s;
    assert.equal(s === 403, !allowed, `${r} ${m} ${pth}: got ${s}, ${allowed ? 'must pass' : 'must be 403'}`); gated++;
  }
  const st = async r => (await call('GET', '/api/state', null, tk[r])).j;
  const sPos = await st('posOnly'), sAcc = await st('accountant'), sNone = await st('nobody'), sWh = await st('warehouse'), sAdm = (await call('GET', '/api/state', null, token)).j;
  assert.ok(sAdm.products[0].cost > 0 && sAdm.users.every(u => u.username), 'admin sees everything');
  assert.ok(sPos.products.every(p => p.cost === 0 && p.trade === 0), 'pos-only: no cost/trade');
  assert.ok(sPos.customers.length >= 1 && sPos.suppliers.length === 0 && sPos.checks.length === 0 && sPos.payments.length === 0 && sPos.expenses.length === 0 && sPos.movements.length === 0, 'pos-only collections');
  assert.ok(sPos.invoices.length >= 1 && sPos.invoices.every(i => i.profit === 0 && i.lines.every(l => l.cost === 0)), 'pos-only: invoices without profit/cost');
  assert.ok(sPos.users.find(u => u.id === ids.posOnly).perms.includes('pos') && sPos.users.filter(u => u.id !== ids.posOnly).every(u => !u.username && u.perms.length === 0), 'users stripped except self');
  assert.ok(sAcc.products.every(p => p.stock === undefined || true) && sAcc.products.some(p => p.cost > 0) && sAcc.invoices.some(i => i.profit !== 0) && sAcc.checks !== undefined && Array.isArray(sAcc.expenses), 'accountant sees cost/profit/checks');
  assert.ok(sWh.products.some(p => p.cost > 0) && sWh.invoices.length === 0 && sWh.checks.length === 0 && sWh.expenses.length === 0 && sWh.customers.length === 0, 'warehouse: cost yes, finance no');
  assert.ok(sNone.invoices.length === 0 && sNone.customers.length === 0 && sNone.movements.length === 0 && sNone.products.every(p => p.cost === 0), 'no-permission user sees only the catalog');
  const lowT = await call('GET', '/api/products', null, tk.posOnly); assert.ok(lowT.j.every(p => p.cost === 0 && p.trade === 0), 'GET /products strips cost');
  console.log('permission matrix ok:', gated, 'checks');
  for (const r of Object.keys(ROLES)) await ok('DELETE', `/api/users/${ids[r]}`, null, 200);

  // =====================  چندمستاجری (SaaS)  =====================
  await asSystem(() => q0("INSERT INTO super_admins(id,username,name,pass_hash) VALUES('sa-1','root','پلتفرم',$1)", [bcrypt.hashSync('platform-pass-123', 4)]));
  assert.equal((await call('POST', '/api/platform/login', { username: 'root', password: 'bad' })).s, 401);
  const pt = (await call('POST', '/api/platform/login', { username: 'root', password: 'platform-pass-123' })).j.token; assert.ok(pt);
  assert.equal((await call('GET', '/api/platform/tenants', null, token)).s, 401, 'tenant token must not work on platform');
  assert.equal((await call('GET', '/api/state', null, pt)).s, 401, 'platform token must not work on tenant API');
  assert.equal((await call('GET', '/api/platform/tenants', null)).s, 401);
  const mk = (slug, name, extra = {}) => call('POST', '/api/platform/tenants', { name, slug, plan: 'pro', adminPassword: 'tenant-pass-' + slug, ...extra }, pt);
  assert.equal((await mk('Bad Slug!', 'x')).s, 400); assert.equal((await call('POST', '/api/platform/tenants', { name: 'x', slug: 'okslug', adminPassword: 'short' }, pt)).s, 400);
  const A = (await mk('shop-a', 'فروشگاه الف')).j, B = (await mk('shop-b', 'فروشگاه ب')).j; assert.ok(A.id && B.id && A.id !== B.id);
  assert.equal((await mk('shop-a', 'تکراری')).s, 409);
  assert.equal((await call('GET', '/api/health')).j.multi, true, 'multi flag');
  const lgt = async (slug, u, p) => (await call('POST', '/api/auth/login', { tenant: slug, username: u, password: p }));
  assert.equal((await lgt('', 'admin', '1234')).s, 401, 'without code login is ambiguous when several tenants exist');
  assert.equal((await lgt('shop-a', 'admin', 'wrong')).s, 401); assert.equal((await lgt('nope', 'admin', 'x')).s, 401);
  assert.equal((await lgt('shop-a', 'admin', 'tenant-pass-shop-b')).s, 401, "B's password must not open A");
  const tkA = (await lgt('shop-a', 'admin', 'tenant-pass-shop-a')).j.token, tkB = (await lgt('shop-b', 'admin', 'tenant-pass-shop-b')).j.token; assert.ok(tkA && tkB);
  const tkD = (await lgt('default', 'admin', 'imported-pass-1')).j.token; assert.ok(tkD, 'default (pre-SaaS) store still works');
  // شناسه و کد یکسان در دو فروشگاه مجاز است (کلید ترکیبی)
  const prod = n => ({ code: 'PP-1', name: n, unit: 'عدد', branch: 0, min: 1, cost: 100, trade: 150, retail: 200, stock: 5 });
  assert.equal((await call('PUT', '/api/products/p1', prod('کالای الف'), tkA)).s, 200); assert.equal((await call('PUT', '/api/products/p1', prod('کالای ب'), tkB)).s, 200);
  const sa = (await call('GET', '/api/state', null, tkA)).j, sb = (await call('GET', '/api/state', null, tkB)).j, sd = (await call('GET', '/api/state', null, tkD)).j;
  assert.deepEqual(sa.products.map(p => p.name), ['کالای الف']); assert.deepEqual(sb.products.map(p => p.name), ['کالای ب']);
  assert.ok(sd.products.some(p => p.id === 'ip1') && !sd.products.some(p => ['کالای الف', 'کالای ب', 'هک شده'].includes(p.name)), 'default store untouched');
  assert.equal(sa.tenantName, 'فروشگاه الف'); assert.equal(sa.users.length, 1); assert.equal(sb.users.length, 1);
  // فروش در هر فروشگاه؛ شمارندهٔ فاکتور مستقل
  const ia = await call('POST', '/api/invoices', { payment: 'cash', lines: [{ productId: 'p1', qty: 1 }] }, tkA), ib = await call('POST', '/api/invoices', { payment: 'cash', lines: [{ productId: 'p1', qty: 2 }] }, tkB);
  assert.equal(ia.s, 201); assert.equal(ib.s, 201); assert.equal(ia.j.no.slice(-4), '0101'); assert.equal(ib.j.no.slice(-4), '0101');
  assert.equal((await call('GET', '/api/invoices', null, tkA)).j.total, 1); assert.equal((await call('GET', '/api/invoices', null, tkB)).j.total, 1);
  assert.equal((await call('POST', `/api/invoices/${ib.j.id}/cancel`, {}, tkA)).s, 409, "A cannot cancel B's invoice");        // فاکتور B برای A وجود ندارد
  assert.equal((await call('GET', '/api/state', null, tkB)).j.products[0].stock, 3);
  // ویرایش از A هرگز B را تغییر نمی‌دهد
  await call('PUT', '/api/products/p1', prod('هک شده'), tkA); assert.equal((await call('GET', '/api/state', null, tkB)).j.products[0].name, 'کالای ب');
  // --- RLS در سطح دیتابیس (حتی اگر کد برنامه اشتباه کند) ---
  const cnt = tid => withTenant(tid, async () => +(await q0('SELECT COUNT(*) n FROM products')).rows[0].n);
  assert.equal(await cnt(A.id), 1); assert.equal(await cnt(B.id), 1);
  assert.equal(await withTenant(A.id, async () => (await q0('SELECT * FROM products WHERE tenant_id=$1', [B.id])).rowCount), 0, 'RLS hides other tenants even when queried by id');
  await assert.rejects(withTenant(A.id, () => q0("INSERT INTO products(tenant_id,id,code,name,unit) VALUES($1,'evil','E-1','x','عدد')", [B.id])), /row-level security/, 'cannot write into another tenant');
  assert.equal(await withTenant(A.id, async () => (await q0("UPDATE products SET name='x' WHERE tenant_id=$1", [B.id])).rowCount), 0, 'cannot update other tenant rows');
  assert.equal(await withTenant(A.id, async () => (await q0("DELETE FROM invoices WHERE tenant_id=$1", [B.id])).rowCount), 0, 'cannot delete other tenant rows');
  await assert.rejects(withTenant(A.id, () => q0('SELECT * FROM tenants')), /permission denied/, 'tenant role cannot read platform tables');
  await assert.rejects(withTenant(A.id, () => q0('SELECT * FROM super_admins')), /permission denied/);
  await assert.rejects(q0('SELECT 1'), /context/, 'no context = no DB access');
  const raw = await pool.connect(); try { await raw.query('BEGIN; SET LOCAL ROLE ty_app'); assert.equal((await raw.query('SELECT COUNT(*) n FROM products')).rows[0].n, '0', 'no tenant set = no rows');
    await assert.rejects(raw.query("INSERT INTO products(id,code,name,unit) VALUES('x','x','x','x')"), /row-level security|tenant_id/, "insert without tenant fails closed"); } finally { await raw.query('ROLLBACK').catch(() => {}); raw.release(); }
  // --- تعلیق / انقضا / قابلیت‌ها ---
  await call('PATCH', `/api/platform/tenants/${A.id}`, { status: 'suspended' }, pt);
  assert.equal((await call('GET', '/api/state', null, tkA)).s, 403, 'suspended tenant is blocked immediately');
  assert.equal((await lgt('shop-a', 'admin', 'tenant-pass-shop-a')).s, 403); assert.equal((await lgt('shop-a', 'admin', 'wrong')).s, 401, 'wrong password stays 401 (no tenant enumeration)');
  assert.equal((await call('GET', '/api/state', null, tkB)).s, 200, 'other tenants unaffected');
  await call('PATCH', `/api/platform/tenants/${A.id}`, { status: 'active' }, pt); assert.equal((await call('GET', '/api/state', null, tkA)).s, 200);
  await call('PATCH', `/api/platform/tenants/${A.id}`, { expires_at: '2000-01-01' }, pt); assert.equal((await call('GET', '/api/state', null, tkA)).s, 403, 'expired tenant blocked');
  await call('PATCH', `/api/platform/tenants/${A.id}`, { expires_at: null }, pt);
  assert.equal((await call('GET', '/api/admin/audit', null, tkA)).s, 200);
  await call('PATCH', `/api/platform/tenants/${A.id}`, { features: { excel: true } }, pt);                      // audit خاموش می‌شود
  assert.equal((await call('GET', '/api/admin/audit', null, tkA)).s, 403, 'disabled feature is blocked in the backend'); assert.equal((await call('GET', '/api/state', null, tkA)).j.features.audit, false);
  assert.equal((await call('GET', '/api/admin/audit', null, tkB)).s, 200, 'other tenant keeps its feature');
  // --- پشتیبان هر فروشگاه جدا ---
  process.env.BACKUP_DIR = require('os').tmpdir() + '/ty-mt-' + Date.now();
  const nA = (await call('POST', '/api/admin/backups', {}, tkA)).j.name; assert.ok(nA);
  assert.equal((await call('GET', '/api/admin/backups', null, tkB)).j.some(f => f.name === nA), false, "B cannot see A's backups");
  assert.equal((await call('GET', `/api/admin/backups/${nA}`, null, tkB)).s, 404, "B cannot download A's backup");
  const bk = (await call('GET', '/api/admin/backup', null, tkB)).j; assert.ok(bk.tables.products.every(p => p.name === 'کالای ب') && bk.tables.products.length === 1, 'backup contains only own data');
  // --- پنل پلتفرم: رمز مدیر فروشگاه، لاگ ---
  assert.equal((await call('POST', `/api/platform/tenants/${B.id}/admin-password`, { password: 'new-tenant-pass-9' }, pt)).s, 200);
  assert.equal((await call('GET', '/api/state', null, tkB)).s, 401, 'old sessions revoked after platform password reset'); assert.ok((await lgt('shop-b', 'admin', 'new-tenant-pass-9')).j.token);
  const pa = (await call('GET', '/api/platform/audit', null, pt)).j.map(r => r.action); for (const a of ['platform.login', 'tenant.create', 'tenant.update', 'tenant.admin_password']) assert.ok(pa.includes(a), 'platform audit ' + a);
  const lst = (await call('GET', '/api/platform/tenants', null, pt)).j; assert.equal(lst.length, 3); assert.ok(lst.find(x => x.slug === 'shop-b').invoices === 1);
  console.log('multi-tenant ok: isolation, RLS, suspend/expire, features, backups');

  {                                                                       // بلوک مستقل برای جلوگیری از تداخل نام متغیرها
  // =====================  FIFO (اولین ورود، اولین فروش)  =====================
  const F = (await mk('fifo-shop', 'فروشگاه FIFO')).j, tf = (await lgt('fifo-shop', 'admin', 'tenant-pass-fifo-shop')).j.token; assert.ok(F.id && tf);
  const fcall = (m, p, b) => call(m, p, b, tf), fok = async (m, p, b, code = 200) => { const r = await fcall(m, p, b); assert.equal(r.s, code, m + ' ' + p + ' → ' + JSON.stringify(r.j)); return r.j; };
  const lots = () => withTenant(F.id, async () => (await q0("SELECT id,qty_left,unit_cost FROM stock_lots WHERE product_id='fp' ORDER BY ts,id")).rows.map(r => [+r.qty_left, +r.unit_cost]));
  const inv = async () => { const s = (await fcall('GET', '/api/state')).j, p = s.products.find(x => x.id === 'fp'); const l = await lots(); assert.equal(l.reduce((a, x) => a + x[0], 0), p.stock, 'Σ lots == stock'); return { p, s }; };
  await fok('PUT', '/api/products/fp', { code: 'FP-1', name: 'کالای FIFO', unit: 'عدد', branch: 0, min: 1, cost: 0, trade: 280, retail: 300, stock: 0 });
  await fok('POST', '/api/suppliers', { name: 'تأمین FIFO' }, 201); const sup = (await fcall('GET', '/api/suppliers')).j[0].id;
  for (const [qty, cost] of [[10, 100], [10, 150], [5, 200]]) await fok('POST', '/api/purchases', { supplierId: sup, pay: 'cash', lines: [{ productId: 'fp', qty, cost }] }, 201);
  assert.deepEqual(await lots(), [[10, 100], [10, 150], [5, 200]]); let { p } = await inv(); assert.equal(p.stock, 25); assert.equal(p.cost, 140, 'product cost = weighted average of remaining lots');
  const saleA = await fok('POST', '/api/invoices', { payment: 'cash', lines: [{ productId: 'fp', qty: 12 }] }, 201);       // ۱۰×۱۰۰ + ۲×۱۵۰ = ۱۳۰۰
  const dA = async no => (await withTenant(F.id, async () => (await q0("SELECT i.profit,i.sub,l.id lid,l.cogs,l.cost,l.base_qty FROM invoices i JOIN invoice_lines l ON l.invoice_id=i.id WHERE i.no=$1", [no])).rows[0]));
  let a = await dA(saleA.no); assert.equal(+a.cogs, 1300); assert.equal(+a.profit, 3600 - 1300); assert.equal(+a.cost, 108);
  assert.deepEqual(await lots(), [[0, 100], [8, 150], [5, 200]]); ({ p } = await inv()); assert.equal(p.cost, 169);
  const saleB = await fok('POST', '/api/invoices', { payment: 'cash', lines: [{ productId: 'fp', qty: 10 }] }, 201);       // ۸×۱۵۰ + ۲×۲۰۰ = ۱۶۰۰
  const b = await dA(saleB.no); assert.equal(+b.cogs, 1600); assert.equal(+b.profit, 3000 - 1600); assert.deepEqual(await lots(), [[0, 100], [0, 150], [3, 200]]);
  assert.equal((await fcall('POST', '/api/invoices', { payment: 'cash', lines: [{ productId: 'fp', qty: 4 }] })).s, 409, 'not enough stock');
  // مرجوعی جزئی ۳ عدد از فاکتور A: آخرین لایهٔ مصرف‌شده اول (۲ عدد @۱۵۰ و ۱ عدد @۱۰۰)
  const sidA = (await withTenant(F.id, async () => (await q0('SELECT id FROM invoices WHERE no=$1', [saleA.no])).rows[0].id));
  const prf = await fok('POST', `/api/invoices/${sidA}/partial-return`, { picks: [{ lineId: +a.lid, qty: 3 }] }); assert.equal(prf.refund, 3 * 300 + Math.round(3 * 300 * 0.1));
  assert.deepEqual(await lots(), [[1, 100], [2, 150], [3, 200]]); a = await dA(saleA.no); assert.equal(+a.cogs, 900); assert.equal(+a.profit, 9 * 300 - 900); assert.equal((await withTenant(F.id, async () => +(await q0('SELECT returned_amount FROM invoices WHERE id=$1', [sidA])).rows[0].returned_amount)), prf.refund);
  await inv();
  await fok('POST', `/api/invoices/${saleB.id}/cancel`, {}); assert.deepEqual(await lots(), [[1, 100], [10, 150], [5, 200]]); ({ p } = await inv()); assert.equal(p.stock, 16);
  // انبارگردانی: کسری ۲ → از قدیمی‌ترین لایه؛ اضافی → لایهٔ جدید با بهای فعلی
  await fok('POST', '/api/stocktake', { counts: [{ productId: 'fp', counted: 14 }] }); assert.deepEqual(await lots(), [[0, 100], [9, 150], [5, 200]]); await inv();
  await fok('POST', '/api/stocktake', { counts: [{ productId: 'fp', counted: 20 }] }); const l20 = await lots(); assert.equal(l20.length, 4); assert.equal(l20[3][0], 6); await inv();
  // ویرایش دستی بهای کالای دارای موجودی نادیده گرفته می‌شود (بها از لایه‌هاست)
  const before = (await inv()).p.cost; await fok('PUT', '/api/products/fp', { code: 'FP-1', name: 'کالای FIFO', unit: 'عدد', branch: 0, min: 1, cost: 99999, trade: 280, retail: 300 }); assert.equal((await inv()).p.cost, before, 'manual cost edit ignored while stock exists');
  // ثبات سود: جمع سود فاکتورها = جمع (فروش خالص − بهای تمام‌شده)
  const ch = await withTenant(F.id, async () => (await q0("SELECT COALESCE(SUM(profit),0) p, COALESCE(SUM(sub-auto_disc-disc),0) net, (SELECT COALESCE(SUM(l.cogs),0) FROM invoice_lines l JOIN invoices i2 ON i2.id=l.invoice_id WHERE i2.status='final') cogs FROM invoices WHERE status='final'")).rows[0]);
  assert.equal(+ch.p, +ch.net - +ch.cogs, 'Σ profit == Σ net sales − Σ cogs');
  // پشتیبان با لایه‌ها: بازیابی همه‌چیز (شناسه‌های لایه و مصرف دوباره نگاشت می‌شوند) و مرجوعی بعد از آن هنوز دقیق است
  const bkF = (await fcall('GET', '/api/admin/backup')).j; assert.ok(bkF.tables.stock_lots.length >= 4 && bkF.tables.lot_consumptions.length >= 1);
  const lotsBefore = JSON.stringify(await lots()), consBefore = await withTenant(F.id, async () => +(await q0('SELECT COUNT(*) n FROM lot_consumptions')).rows[0].n);
  await fok('POST', '/api/admin/restore', bkF); assert.equal(JSON.stringify(await lots()), lotsBefore); assert.equal(await withTenant(F.id, async () => +(await q0('SELECT COUNT(*) n FROM lot_consumptions')).rows[0].n), consBefore);
  await fok('POST', `/api/invoices/${sidA}/partial-return`, { picks: [{ lineId: +(await withTenant(F.id, async () => (await q0('SELECT id FROM invoice_lines WHERE invoice_id=$1', [sidA])).rows[0].id)), qty: 1 }] }); await inv();
  // پشتیبان قدیمی (قبل از FIFO: بدون لایه) → لایه‌ها از موجودی ساخته می‌شوند
  const old = JSON.parse(JSON.stringify(bkF)); delete old.tables.stock_lots; delete old.tables.lot_consumptions; old.tables.invoice_lines.forEach(r => { delete r.cogs; });
  await fok('POST', '/api/admin/restore', old); const rl = await lots(); assert.ok(rl.length >= 1); await inv();
  assert.ok(+(await withTenant(F.id, async () => (await q0('SELECT SUM(cogs) s FROM invoice_lines')).rows[0].s)) > 0, 'legacy cogs backfilled');
  // فروش همزمان: بیش از موجودی هرگز فروخته نمی‌شود و لایه‌ها منفی نمی‌شوند
  const st0 = (await inv()).p.stock, rs = await Promise.all(Array.from({ length: 12 }, () => fcall('POST', '/api/invoices', { payment: 'cash', lines: [{ productId: 'fp', qty: 3 }] })));
  const okN = rs.filter(r => r.s === 201).length; assert.equal(okN, Math.floor(st0 / 3), 'exactly as many sales as stock allows'); assert.ok(rs.every(r => r.s === 201 || r.s === 409));
  const pe = (await inv()).p; assert.equal(pe.stock, st0 - okN * 3); assert.ok((await lots()).every(x => x[0] >= 0));
  // جداسازی: لایه‌های FIFO فروشگاه دیگر دیده نمی‌شوند
  assert.equal(await withTenant(A.id, async () => +(await q0("SELECT COUNT(*) n FROM stock_lots WHERE product_id='fp'")).rows[0].n), 0, "lots of fifo-shop are invisible to shop-a");
  console.log('FIFO ok: lots, cogs, returns, cancel, stocktake, backup remap, concurrency');
  }
  {                                                                       // ===== گزارش‌ها: سود و زیان تفصیلی + گزارش جامع فاکتورها =====
    const R = (await mk('rep-shop', 'فروشگاه گزارش')).j, tr = (await lgt('rep-shop', 'admin', 'tenant-pass-rep-shop')).j.token;
    const rc = (m, p, b, tk = tr) => call(m, p, b, tk), rok = async (m, p, b, code = 200, tk = tr) => { const r = await rc(m, p, b, tk); assert.equal(r.s, code, m + ' ' + p + ' → ' + JSON.stringify(r.j)); return r.j; };
    await rok('PUT', '/api/categories/c1', { name: 'لوله', tone: 1 }); await rok('PUT', '/api/categories/c2', { name: 'اتصالات', tone: 2 });
    await rok('PUT', '/api/products/X', { code: 'X-1', name: 'لولهٔ X', unit: 'عدد', branch: 0, cat: 'c1', min: 1, cost: 0, trade: 300, retail: 300, stock: 0 });
    await rok('PUT', '/api/products/Y', { code: 'Y-1', name: 'زانوی Y', unit: 'عدد', branch: 0, cat: 'c2', min: 1, cost: 0, trade: 100, retail: 100, stock: 0 });
    await rok('POST', '/api/suppliers', { name: 'تأمین' }, 201); const rsup = (await rc('GET', '/api/suppliers')).j[0].id;
    for (const [pid, qty, cost] of [['X', 10, 100], ['X', 10, 200], ['Y', 5, 50]]) await rok('POST', '/api/purchases', { supplierId: rsup, pay: 'cash', lines: [{ productId: pid, qty, cost }] }, 201);
    await rok('POST', '/api/customers', { name: 'مشتری K', disc: 0, limit: 0 }, 201); const kid = (await rc('GET', '/api/customers')).j[0].id;
    await rok('POST', '/api/users', { name: 'فروشندهٔ دوم', username: 'sell2', password: 'sellpass-123', perms: ['pos'], role: 'cashier' }, 201);
    await rok('POST', '/api/users', { name: 'حسابدار', username: 'acc2', password: 'accpass-1234', perms: ['reports'], role: 'cashier' }, 201);
    const ts2 = (await lgt('rep-shop', 'sell2', 'sellpass-123')).j.token, tacc = (await lgt('rep-shop', 'acc2', 'accpass-1234')).j.token;
    const s1 = await rok('POST', '/api/invoices', { customerId: kid, payment: 'cash', lines: [{ productId: 'X', qty: 12 }, { productId: 'Y', qty: 2 }] }, 201, tr);
    const s2 = await rok('POST', '/api/invoices', { payment: 'card', lines: [{ productId: 'X', qty: 4 }] }, 201, ts2);
    const s3 = await rok('POST', '/api/invoices', { payment: 'cash', lines: [{ productId: 'X', qty: 1 }] }, 201, tr); await rok('POST', `/api/invoices/${s3.id}/cancel`, {}, 200, tr);
    await rok('POST', '/api/expenses', { cat: 'اجاره', amount: 500 }, 201); await rok('POST', '/api/expenses', { cat: 'حمل', amount: 200 }, 201);
    // --- سود و زیان ---
    const pl = await rok('GET', '/api/reports/pnl'), S = pl.summary;
    assert.deepEqual([S.invoices, S.gross, S.discounts, S.net, S.cogs, S.grossProfit, S.margin, S.expenses.total, S.netProfit], [2, 5000, 0, 5000, 2300, 2700, 54, 700, 2000], 'P&L summary: ' + JSON.stringify(S));
    assert.equal(S.vat, 380 + 120); assert.equal(S.total, 5500); assert.equal(S.cancelledInvoices.count, 1); assert.deepEqual(S.expenses.byCat.map(x => [x.cat, x.amount]), [['اجاره', 500], ['حمل', 200]]);
    assert.equal(pl.daily.length, 1); assert.deepEqual([pl.daily[0].net, pl.daily[0].cogs, pl.daily[0].profit], [5000, 2300, 2700]);
    const bp = Object.fromEntries(pl.byProduct.map(x => [x.id, x])); assert.deepEqual([bp.X.qty, bp.X.net, bp.X.cogs, bp.X.profit, bp.Y.net, bp.Y.cogs, bp.Y.profit], [16, 4800, 2200, 2600, 200, 100, 100]);
    assert.deepEqual(pl.byCategory.map(x => [x.name, x.net, x.profit]), [['لوله', 4800, 2600], ['اتصالات', 200, 100]]);
    assert.deepEqual(pl.byCustomer.map(x => [x.name, x.net, x.profit]).sort(), [['مشتری K', 3800, 2300], ['مشتری حضوری', 1200, 400]].sort());
    assert.deepEqual(pl.bySeller.map(x => [x.name, x.net, x.profit]).sort(), [['مدیر', 3800, 2300], ['فروشندهٔ دوم', 1200, 400]].sort());
    assert.equal(pl.byProduct.reduce((a, x) => a + x.net, 0), S.net, 'Σ by-product net == total net');
    const none = (await rok('GET', `/api/reports/pnl?from=${Date.now() + 864e5}&to=${Date.now() + 2 * 864e5}`)).summary; assert.deepEqual([none.invoices, none.net, none.expenses.total], [0, 0, 0], 'period filter');
    // --- گزارش جامع فاکتورها ---
    const ir = async qs => (await rok('GET', '/api/reports/invoices' + qs)).constructor ? (await rc('GET', '/api/reports/invoices' + qs)).j : null;
    let r = await ir('?size=10'); assert.equal(r.total, 3, 'all invoices incl. cancelled'); assert.deepEqual([r.totals.count], [3]);
    r = await ir('?status=final'); assert.deepEqual([r.total, r.totals.gross, r.totals.net, r.totals.cogs, r.totals.profit, r.totals.total], [2, 5000, 5000, 2300, 2700, 5500]);
    assert.equal((await ir('?status=final&payment=card')).total, 1); assert.equal((await ir('?status=final&product=Y')).total, 1); assert.equal((await ir('?status=final&category=c1')).total, 2);
    assert.equal((await ir('?status=final&customer=' + kid)).totals.profit, 2300); assert.equal((await ir('?status=final&q=' + encodeURIComponent('مشتری K'))).total, 1);
    assert.equal((await ir('?status=final&min=2000')).total, 1); assert.equal((await ir('?status=final&max=1500')).total, 1);
    r = await ir('?status=final&sort=profit&dir=desc&size=1&page=1'); assert.equal(r.rows.length, 1); assert.equal(r.rows[0].profit, 2300); assert.equal(r.total, 2);
    r = await ir('?status=final&export=1'); assert.equal(r.rows.length, 2); assert.ok(r.rows.every(x => typeof x.seller === 'string' && x.lines >= 1));
    // --- جزئیات فاکتور با لایه‌های FIFO ---
    const dt = await rok('GET', `/api/invoices/${s1.id}/detail`); const lx = dt.lines.find(l => l.name.includes('X'));
    assert.equal(dt.profit, 2300); assert.deepEqual(lx.lots.map(x => [x.qty, x.unitCost]), [[10, 100], [2, 200]]); assert.equal(lx.cogs, 1400);
    // --- دسترسی و قابلیت ---
    await rok('GET', '/api/reports/pnl', null, 200, tacc); await rok('GET', '/api/reports/invoices', null, 200, tacc);
    await rok('GET', '/api/reports/pnl', null, 403, ts2); await rok('GET', '/api/reports/invoices', null, 403, ts2);
    const dtPos = await rok('GET', `/api/invoices/${s2.id}/detail`, null, 200, ts2); assert.equal(dtPos.profit, null); assert.ok(dtPos.lines.every(l => l.cogs === null && l.lots.length === 0), 'cost hidden without profit permission');
    await rok('GET', '/api/reports/invoices', null, 401, 'bad');
    await call('PATCH', `/api/platform/tenants/${R.id}`, { features: { audit: true } }, pt);
    await rok('GET', '/api/reports/invoices', null, 403); await rok('GET', '/api/reports/pnl', null, 200);                   // reports_pro خاموش: فقط گزارش جامع بسته می‌شود
    const tkB2 = (await lgt('shop-b', 'admin', 'new-tenant-pass-9')).j.token, sumB = (await call('GET', '/api/reports/pnl', null, tkB2)).j.summary; assert.ok(sumB.net !== 5000 && sumB.invoices < 2, 'other tenants do not see these sales');
    console.log('reports ok: P&L reconciles, invoice report filters/totals/paging, FIFO detail, permissions, feature gate');
  }
  srv.close(); console.log('ALL OK');
})().catch(e => { console.error('FAIL', e); process.exit(1); });
