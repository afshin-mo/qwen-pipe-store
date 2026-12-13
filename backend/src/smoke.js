process.env.PG_MEM = '1';
const { app, bcrypt } = require('./app'), { q, migrate } = require('./db'), assert = require('assert');
(async () => {
  await migrate();
  await q("INSERT INTO counters VALUES('invoice',100)");
  await q("INSERT INTO users(id,name,username,pass_hash,role) VALUES('u1','مدیر','admin',$1,'admin')", [bcrypt.hashSync('1234', 4)]);
  await q("INSERT INTO products(id,code,name,unit,branch,stock,min_stock,cost,trade,retail) VALUES('p1','PP-1','لوله ۲۵','شاخه',4,10,3,400,500,600)");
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
  srv.close(); console.log('ALL OK');
})().catch(e => { console.error('FAIL', e); process.exit(1); });
