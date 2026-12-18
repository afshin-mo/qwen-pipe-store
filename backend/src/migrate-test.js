/* مهاجرت دیتابیس تک‌فروشگاهی قدیمی (همان وضعیت Railway قبل از SaaS) به چندمستاجری؛ داده‌ها باید کامل و قابل استفاده بمانند */
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || 'postgres://ty:ty@127.0.0.1:5432/tytest';
const fs = require('fs'), path = require('path'), assert = require('assert');
const { pool, migrate, resetForTests, asSystem, withTenant, q } = require('./db');
(async () => {
  await resetForTests();
  // ۱) وضعیت قدیمی: فقط مهاجرت ۱ (بدون tenant_id) + داده‌ی واقعی
  await pool.query('CREATE TABLE schema_migrations (version INT PRIMARY KEY, name TEXT, applied_at TIMESTAMP NOT NULL DEFAULT now())');
  await pool.query(fs.readFileSync(path.join(__dirname, 'migrations', '001_baseline.sql'), 'utf8')); await pool.query("INSERT INTO schema_migrations(version,name) VALUES(1,'001_baseline.sql')");
  const hash = require('bcryptjs').hashSync('legacy-pass-1', 4);
  await pool.query(`
    INSERT INTO users(id,name,username,pass_hash,role,tv) VALUES('u-admin','مدیر قدیمی','admin','${hash}','admin',3),('u-c','صندوقدار','cash','${hash}','cashier',0);
    INSERT INTO categories(id,name,tone) VALUES('c1','لوله',1);
    INSERT INTO products(id,code,name,cat_id,unit,stock,cost,trade,retail) VALUES('p1','A-1','لوله ۲۰','c1','شاخه',50,100,120,150),('p2','A-2','زانو','c1','عدد',10,10,12,15);
    INSERT INTO customers(id,name,disc_pct,debt_limit,debt) VALUES('cu1','مشتری',5,1000000,2500);
    INSERT INTO suppliers(id,name,total,balance) VALUES('s1','تأمین',900,900);
    INSERT INTO invoices(id,no,customer_id,customer_name,payment,sub,total,profit,user_id) VALUES('inv1','F-1405-0105','cu1','مشتری','cash',300,330,100,'u-c');
    INSERT INTO invoice_lines(invoice_id,product_id,name,unit,qty,base_qty,price,cost) VALUES('inv1','p1','لوله ۲۰','شاخه',2,2,150,100);
    INSERT INTO stock_movements(product_id,type,qty,ref) VALUES('p1','sale',-2,'F-1405-0105');
    INSERT INTO purchases(id,supplier_id,pay,total) VALUES('pu1','s1','credit',900); INSERT INTO purchase_lines(purchase_id,product_id,qty,cost) VALUES('pu1','p1',9,100);
    INSERT INTO checks(id,direction,party,amount,due) VALUES('ch1','in','مشتری',500,1798000000000);
    INSERT INTO payments(id,kind,customer_id,amount) VALUES('pay1','customer','cu1',100);
    INSERT INTO expenses(id,cat,amount) VALUES('ex1','اجاره',50);
    INSERT INTO settings(id,data) VALUES(1,'{"storeName":"فروشگاه قدیمی من","vat":10}');
    INSERT INTO counters(name,val) VALUES('invoice',105);
    INSERT INTO audit_log(user_id,user_name,action) VALUES('u-admin','مدیر قدیمی','auth.login');`);
  const before = {}; for (const t of ['users', 'categories', 'products', 'customers', 'suppliers', 'invoices', 'invoice_lines', 'stock_movements', 'purchases', 'purchase_lines', 'checks', 'payments', 'expenses', 'settings', 'counters', 'audit_log']) before[t] = +(await pool.query(`SELECT COUNT(*) n FROM ${t}`)).rows[0].n;
  // ۲) مهاجرت
  await migrate();
  const tn = (await pool.query("SELECT * FROM tenants")).rows; assert.equal(tn.length, 1); assert.equal(tn[0].id, 't-default'); assert.equal(tn[0].slug, 'default'); assert.equal(tn[0].name, 'فروشگاه قدیمی من', 'store name taken from settings'); assert.equal(JSON.parse(tn[0].features).excel, true);
  for (const [t, n] of Object.entries(before)) {
    const r = (await pool.query(`SELECT COUNT(*) n, COUNT(*) FILTER (WHERE tenant_id='t-default') d FROM ${t}`)).rows[0]; assert.equal(+r.n, n, t + ' row count'); assert.equal(+r.d, n, t + ' all rows belong to default tenant');
  }
  // لایه‌های FIFO از موجودی قبلی ساخته شده‌اند و cogs فاکتورهای قبلی از بهای ثبت‌شده پر شده است
  const lt = (await pool.query("SELECT product_id,qty_left,unit_cost,tenant_id,source FROM stock_lots ORDER BY product_id")).rows;
  assert.equal(lt.length, 2); assert.deepEqual(lt.map(r => [r.product_id, +r.qty_left, +r.unit_cost, r.tenant_id, r.source]), [['p1', 50, 100, 't-default', 'migration'], ['p2', 10, 10, 't-default', 'migration']]);
  assert.equal(+(await pool.query("SELECT cogs FROM invoice_lines WHERE invoice_id='inv1'")).rows[0].cogs, 200, 'legacy line cogs = cost × base qty');
  // ۳) برنامه روی داده‌ی مهاجرت‌شده کار می‌کند (ورود با رمز قدیمی، فروش، ادامهٔ شمارنده، بدون tenant code چون یک فروشگاه است)
  const { app } = require('./app'), srv = app.listen(0), base = 'http://localhost:' + srv.address().port;
  const call = async (m, p, b, t) => { const r = await fetch(base + p, { method: m, headers: { 'content-type': 'application/json', ...(t ? { authorization: 'Bearer ' + t } : {}) }, body: b && JSON.stringify(b) }); return { s: r.status, j: await r.json() }; };
  const lg = await call('POST', '/api/auth/login', { username: 'admin', password: 'legacy-pass-1' }); assert.equal(lg.s, 200, 'legacy admin can log in'); const tok = lg.j.token;
  assert.equal((await call('POST', '/api/auth/login', { username: 'admin', password: 'wrong' })).s, 401);
  const st = (await call('GET', '/api/state', null, tok)).j; assert.equal(st.products.length, 2); assert.equal(st.invoices.length, 1); assert.equal(st.invoices[0].lines.length, 1); assert.equal(st.customers[0].debt, 2500); assert.equal(st.checks.length, 1); assert.equal(st.settings.storeName, 'فروشگاه قدیمی من'); assert.equal(st.tenantName, 'فروشگاه قدیمی من'); assert.equal(st.features.audit, true);
  const sale = await call('POST', '/api/invoices', { customerId: 'cu1', payment: 'credit', lines: [{ productId: 'p1', qty: 1 }] }, tok); assert.equal(sale.s, 201); assert.ok(sale.j.no.endsWith('0106'), 'counter continues from legacy value: ' + sale.j.no);
  const stock = async () => +(await call('GET', '/api/products', null, tok)).j.find(p => p.id === 'p1').stock;
  assert.equal(await stock(), 49);
  assert.equal(+(await pool.query("SELECT qty_left FROM stock_lots WHERE product_id='p1'")).rows[0].qty_left, 49, 'sale consumed the migrated lot'); assert.equal(+(await pool.query("SELECT l.cogs FROM invoice_lines l JOIN invoices i ON i.id=l.invoice_id WHERE i.id=$1", [sale.j.id])).rows[0].cogs, 100);
  assert.equal((await call('POST', `/api/invoices/${sale.j.id}/cancel`, {}, tok)).s, 200); assert.equal(await stock(), 50); assert.equal(+(await pool.query("SELECT qty_left FROM stock_lots WHERE product_id='p1'")).rows[0].qty_left, 50, 'cancel restored the lot');
  // کلید ترکیبی: حذف کالای دارای فاکتور هنوز محافظت می‌شود و کد تکراری فقط داخل همین فروشگاه رد می‌شود
  await assert.rejects(withTenant('t-default', () => q("DELETE FROM products WHERE id='p1'")), /foreign key|violates/);
  await assert.rejects(withTenant('t-default', () => q("INSERT INTO products(id,code,name,unit) VALUES('p9','A-1','dup','x')")), /duplicate key/);
  // ۴) اجرای دوبارهٔ مهاجرت بی‌اثر است
  const v = (await pool.query('SELECT COUNT(*) n FROM schema_migrations')).rows[0].n; await migrate(); assert.equal((await pool.query('SELECT COUNT(*) n FROM schema_migrations')).rows[0].n, v);
  srv.close(); console.log('legacy migration ok:', Object.keys(before).length, 'tables, store name kept, counter continues'); process.exit(0);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
