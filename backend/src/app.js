const express = require('express'), cors = require('cors'), jwt = require('jsonwebtoken'), bcrypt = require('bcryptjs');
const { q, tx, withTenant, asSystem } = require('./db');
const T = require('./tenant'), L = require('./lots');
const SECRET = process.env.JWT_SECRET || 'dev-secret', VAT = +(process.env.VAT_RATE || 10);
const uid = p => p + '-' + Math.random().toString(36).slice(2, 10);
const jYear = () => { const x = new Intl.DateTimeFormat('en-US-u-ca-persian', { year: 'numeric' }).formatToParts(new Date()).find(p => p.type === 'year' || p.type === 'relatedYear'); return x.value; };
const r2 = n => Math.round(n * 100) / 100;
class Err extends Error { constructor(m, s = 400) { super(m); this.status = s; } }
/* ثبت گزارش فعالیت؛ c می‌تواند کلاینت تراکنش یا { query: q } باشد (داخل تراکنش = اتمی با خود عملیات) */
const audit = (c, user, action, entity, id, detail) => c.query('INSERT INTO audit_log(user_id,user_name,action,entity,entity_id,detail) VALUES($1,$2,$3,$4,$5,$6)',
  [user.id, user.name, action, entity || null, id == null ? null : String(id), detail === undefined ? null : JSON.stringify(detail)]);
const wrap = f => (req, res, next) => f(req, res).catch(next);

const app = express(), path = require('path');
app.set('trust proxy', 1);
app.use(process.env.CORS_ORIGIN ? cors({ origin: process.env.CORS_ORIGIN.split(',') }) : (req, res, next) => next());   // رابط از همین سرور سرو می‌شود؛ CORS فقط با تنظیم صریح
app.use((req, res, next) => { res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('X-Frame-Options', 'DENY'); res.setHeader('Referrer-Policy', 'same-origin'); if (req.secure) res.setHeader('Strict-Transport-Security', 'max-age=31536000'); next(); });
/* رابط کاربری از همین سرور سرو می‌شود؛ فقط این مسیرها (نه پوشهٔ backend و .env) */
const UI_ROOT = path.join(__dirname, '..', '..');
app.get('/', (req, res) => res.sendFile(path.join(UI_ROOT, 'index.html')));
app.get('/sw.js', (req, res) => { res.setHeader('Cache-Control', 'no-cache'); res.setHeader('Content-Type', 'application/javascript'); res.sendFile(path.join(UI_ROOT, 'sw.js')); });
app.get('/platform', (req, res) => { res.setHeader('Cache-Control', 'no-store'); res.sendFile(path.join(UI_ROOT, 'platform.html')); });   // کنسول مدیر پلتفرم (API فقط با super_admin فعال است)
app.use('/css', express.static(path.join(UI_ROOT, 'css'))); app.use('/js', express.static(path.join(UI_ROOT, 'js')));
 app.use((req, res, next) => (req.path === '/api/admin/restore' || req.path.startsWith('/api/import/') ? next() : express.json({ limit: '1mb' })(req, res, next)));  // مسیر بازیابی پارسر بزرگ‌تر خودش را دارد

const fails = new Map();                                    // tenant|ip|username → { n, t }  (حافظه‌ای؛ برای یک نمونهٔ سرور کافی است)
const throttle = key => { const f = fails.get(key); if (f && Date.now() - f.t > 6e5) fails.delete(key); return (fails.get(key) || { n: 0 }).n >= 8; };
const sys = f => wrap((req, res) => asSystem(() => f(req, res)));      // مسیرهای عمومی: context سیستم (بدون RLS) فقط برای تصمیم‌گیری اولیه
app.get('/api/health', sys(async (req, res) => res.json({ ok: true, multi: await T.multi() })));   // multi=true یعنی فرم ورود «کد فروشگاه» بخواهد
const tokenOf = (user, tv, t) => jwt.sign({ ...user, tv, tid: t.id }, SECRET, { expiresIn: '12h' });

app.post('/api/auth/login', sys(async (req, res) => {
  const { tenant: slug = '', username = '', password = '' } = req.body;
  const key = String(slug).toLowerCase() + '|' + req.ip + '|' + String(username).toLowerCase();
  if (throttle(key)) throw new Err('تلاش‌های ناموفق زیاد بود؛ ۱۰ دقیقه بعد دوباره امتحان کنید.', 429);
  const bad = () => { const f = fails.get(key) || { n: 0 }; fails.set(key, { n: f.n + 1, t: Date.now() }); return new Err('نام کاربری یا رمز اشتباه است.', 401); };
  const t = await T.resolve(String(slug).trim());
  if (!t) throw bad();                                                   // پیام یکسان برای کد فروشگاه/نام کاربری/رمز اشتباه (جلوگیری از شمارش فروشگاه‌ها)
  const out = await withTenant(t.id, async () => {
    const u = (await q('SELECT * FROM users WHERE username=$1', [String(username).toLowerCase()])).rows[0];
    if (!u || !bcrypt.compareSync(String(password), u.pass_hash)) throw bad();
    return u;
  });
  if (!T.active(t)) throw new Err('این فروشگاه غیرفعال است؛ با پشتیبانی تماس بگیرید.', 403);   // بعد از تأیید رمز، تا وجود فروشگاه لو نرود
  fails.delete(key);
  const user = { id: out.id, name: out.name, role: out.role, perms: out.perms ? out.perms.split(',') : [] };
  await withTenant(t.id, () => audit({ query: q }, user, 'auth.login', 'user', out.id));
  res.json({ token: tokenOf(user, +out.tv || 0, t), user, tenant: { name: t.name, slug: t.slug } });
}));

require('./platform')(app, { Err, wrap, bcrypt, jwt, SECRET });
app.use('/api', (req, res, next) => asSystem(async () => {              // همهٔ مسیرهای بعدی: ورود + فروشگاه فعال؛ سپس همه‌چیز داخل context همان فروشگاه
  try {
    const tk = jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), SECRET);
    if (!tk.tid) throw new Error('no tid');
    const t = await T.get(tk.tid);
    if (!t) throw new Error('no tenant');
    if (!T.active(t)) throw Object.assign(new Error('suspended'), { code: 403 });
    req.tenant = t;
    const u = await withTenant(t.id, async () => (await q('SELECT id,name,role,perms,tv FROM users WHERE id=$1', [tk.id])).rows[0]);
    if (!u || (+u.tv || 0) !== (+tk.tv || 0)) throw new Error('revoked');            // کاربر حذف شده یا رمزش عوض شده
    req.user = { id: u.id, name: u.name, role: u.role, perms: u.perms ? u.perms.split(',') : [] };   // نقش/دسترسی همیشه تازه از DB
  } catch (e) { return next(e.code === 403 ? new Err('این فروشگاه غیرفعال است؛ با پشتیبانی تماس بگیرید.', 403) : new Err('ابتدا وارد شوید.', 401)); }
  withTenant(req.tenant.id, () => next());
}));
const feat = name => (req, res, next) => (req.tenant && req.tenant.features[name]) ? next() : next(new Err('این قابلیت در پلن فروشگاه شما فعال نیست.', 403));
/* تغییر رمز خود کاربر؛ بعدش همهٔ نشست‌های دیگر باطل و توکن تازه برای همین نشست برمی‌گردد */
app.post('/api/auth/password', wrap(async (req, res) => {
  const { current = '', next = '' } = req.body, key = 'pw|' + req.user.id;
  if (throttle(key)) throw new Err('تلاش‌های ناموفق زیاد بود؛ ۱۰ دقیقه بعد دوباره امتحان کنید.', 429);
  const u = (await q('SELECT * FROM users WHERE id=$1', [req.user.id])).rows[0];
  if (!bcrypt.compareSync(String(current), u.pass_hash)) { const f = fails.get(key) || { n: 0 }; fails.set(key, { n: f.n + 1, t: Date.now() }); throw new Err('رمز فعلی اشتباه است.', 400); }
  if (String(next).length < 8) throw new Err('رمز جدید حداقل ۸ نویسه باشد.');
  if (next === current) throw new Err('رمز جدید باید با رمز فعلی فرق داشته باشد.');
  fails.delete(key);
  const tv = (+u.tv || 0) + 1;
  await tx(async c => { await c.query('UPDATE users SET pass_hash=$1, tv=$2 WHERE id=$3', [bcrypt.hashSync(String(next), 10), tv, u.id]); await audit(c, req.user, 'auth.password', 'user', u.id); });
  res.json({ token: tokenOf(req.user, tv, req.tenant) });
}));
const P = require('./perm');
const can = p => (req, res, next) => P.has(req.user, p) ? next() : next(new Err('دسترسی ندارید.', 403));
const canAny = (...ps) => (req, res, next) => P.hasAny(req.user, ...ps) ? next() : next(new Err('دسترسی ندارید.', 403));
require('./idem')(app, { q, wrap });                      // کلید یکتایی درخواست (صف آفلاین)

/* ---- کالا ---- */
app.get('/api/products', wrap(async (req, res) => res.json((await q('SELECT * FROM products WHERE active ORDER BY code')).rows.map(p => ({ ...p, cost: P.has(req.user, 'cost') ? p.cost : 0, trade: P.has(req.user, 'trade') ? p.trade : 0 })))));
app.post('/api/products', can('catalog'), wrap(async (req, res) => {
  const b = req.body; if (!b.code || !b.name || !b.unit) throw new Err('کد، نام و واحد الزامی است.');
  const id = uid('p');
  await q(`INSERT INTO products(id,code,name,brand,size,cat_id,unit,branch,min_stock,cost,trade,retail,location) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
    [id, b.code, b.name, b.brand, b.size, b.catId, b.unit, b.branch || 0, b.min || 0, b.cost || 0, b.trade || 0, b.retail || 0, b.location]);
  res.status(201).json({ id });
}));
app.get('/api/products/low', canAny('stock', 'catalog', 'reports'), wrap(async (req, res) => res.json((await q('SELECT * FROM products WHERE active AND stock < min_stock ORDER BY stock / GREATEST(min_stock,1)')).rows)));

/* ---- فروش: قیمت و موجودی همیشه در سرور محاسبه می‌شود ---- */
app.post('/api/invoices', can('pos'), wrap(async (req, res) => {
  const { customerId, payment, lines = [], disc = 0, note = '', check } = req.body;
  if (!lines.length) throw new Err('سبد خالی است.');
  if (!['cash', 'card', 'check', 'credit'].includes(payment)) throw new Err('نوع تسویه نامعتبر است.');
  const out = await tx(async c => {
    const cu = customerId ? (await c.query('SELECT * FROM customers WHERE id=$1', [customerId])).rows[0] : null;
    if (customerId && !cu) throw new Err('مشتری یافت نشد.', 404);
    const tier = cu ? 'trade' : 'retail', rows = [];
    for (const l of lines) {
      const p = (await c.query('SELECT * FROM products WHERE id=$1', [l.productId])).rows[0];
      if (!p) throw new Err('کالا یافت نشد.', 404);
      const qty = +l.qty, meter = l.unit === 'متر' && +p.branch > 0;
      if (!(qty > 0)) throw new Err('تعداد نامعتبر است.');
      const base = meter ? r2(qty / p.branch) : qty, unitPrice = +(tier === 'trade' ? p.trade : p.retail);
      const price = meter ? Math.round(unitPrice / p.branch) : unitPrice;
      const ok = await c.query('UPDATE products SET stock = stock - $1 WHERE id=$2 AND stock >= $1', [base, p.id]);  // کسر اتمی؛ موجودی منفی نمی‌شود
      if (!ok.rowCount) throw new Err('موجودی «' + p.name + '» کافی نیست.', 409);
      rows.push({ p, qty, base, price, unit: l.unit || p.unit });
    }
    const sub = rows.reduce((s, x) => s + x.price * x.qty, 0), auto = cu ? Math.round(sub * cu.disc_pct / 100) : 0;
    const d = Math.min(Math.round(+disc || 0), sub - auto), vat = Math.round((sub - auto - d) * VAT / 100), total = sub - auto - d + vat;
    const n = (await c.query('UPDATE counters SET val=val+1 WHERE name=$1 RETURNING val', ['invoice'])).rows[0].val;
    const no = `F-${jYear()}-${String(n).padStart(4, '0')}`, id = uid('inv');
    if (payment === 'credit') {
      if (!cu) throw new Err('فروش نسیه فقط برای مشتری ثبت‌شده ممکن است.');
      if (+cu.debt + total > +cu.debt_limit) throw new Err('سقف اعتبار مشتری تکمیل است.', 409);
      await c.query('UPDATE customers SET debt = debt + $1::bigint WHERE id=$2', [total, cu.id]);
    }
    await c.query(`INSERT INTO invoices(id,no,customer_id,customer_name,tier,payment,sub,auto_disc,disc,vat,total,profit,note,user_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
      [id, no, cu && cu.id, cu ? cu.name : 'مشتری حضوری', tier, payment, sub, auto, d, vat, total, 0, note, req.user.id]);
    let cogsTotal = 0;
    for (const x of rows) {
      const lid = (await c.query('INSERT INTO invoice_lines(invoice_id,product_id,name,unit,qty,base_qty,price,cost) VALUES($1,$2,$3,$4,$5,$6,$7,0) RETURNING id', [id, x.p.id, x.p.name, x.unit, x.qty, x.base, x.price])).rows[0].id;
      const cogs = await L.consume(c, x.p.id, x.base, lid);                                  // بهای تمام‌شده از قدیمی‌ترین لایه‌ها (FIFO)
      await c.query('UPDATE invoice_lines SET cost=$1, cogs=$2 WHERE id=$3', [Math.round(cogs / x.base), cogs, lid]); cogsTotal += cogs;
      await L.recost(c, x.p.id);
      await c.query('INSERT INTO stock_movements(product_id,type,qty,ref,note,user_id) VALUES($1,$2,$3,$4,$5,$6)', [x.p.id, 'sale', -x.base, no, 'فروش صندوق', req.user.id]);
    }
    await c.query('UPDATE invoices SET profit=$1 WHERE id=$2', [Math.round(sub - auto - d - cogsTotal), id]);   // سود ناخالص = فروش خالص (بدون مالیات) − بهای تمام‌شده
    if (payment === 'check') {
      if (!check || !check.due) throw new Err('مشخصات چک الزامی است.');
      await c.query('INSERT INTO checks(id,direction,party,customer_id,bank,sayadi,amount,due,invoice_no,note,history) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)', [uid('ch'), 'in', cu ? cu.name : 'مشتری حضوری', cu && cu.id, check.bank, check.sayadi, total, Math.round(+check.due), no, 'صاحب حساب: ' + (check.drawer || ''), JSON.stringify([{ ts: Date.now(), action: 'ثبت چک بابت فاکتور ' + no }])]);
    }
    await audit(c, req.user, 'invoice.create', 'invoice', no, { total, payment, customer: cu ? cu.name : null });
    return { id, no, total };
  });
  res.status(201).json(out);
}));
/* لیست‌های صفحه‌بندی‌شده: ?page=&size=&q=... → { rows, total } */
const pageOf = req => { const size = Math.min(200, Math.max(1, +req.query.size || 25)), page = Math.max(1, +req.query.page || 1); return { size, page, off: (page - 1) * size }; };
const paged = async (table, conds, params, order, pg) => {
  const where = conds.length ? 'WHERE ' + conds.join(' AND ') : '';
  const total = +(await q(`SELECT COUNT(*) n FROM ${table} ${where}`, params)).rows[0].n;
  const rows = (await q(`SELECT * FROM ${table} ${where} ORDER BY ${order} LIMIT ${pg.size} OFFSET ${pg.off}`, params)).rows;
  return { rows, total, page: pg.page, size: pg.size };
};
const like = s => '%' + String(s).toLowerCase().replace(/[%_]/g, '') + '%';
app.get('/api/invoices', can('reports'), wrap(async (req, res) => {
  const c = [], p = [], { q: s, status, from, to } = req.query;
  if (s) { p.push(like(s)); c.push(`(LOWER(customer_name) LIKE $${p.length} OR LOWER(no) LIKE $${p.length})`); }
  if (status) { p.push(status); c.push(`status=$${p.length}`); }
  if (from) { p.push(new Date(+from || from)); c.push(`ts>=$${p.length}`); }
  if (to) { p.push(new Date(+to || to)); c.push(`ts<$${p.length}`); }
  res.json(await paged('invoices', c, p, 'ts DESC', pageOf(req)));
}));
app.get('/api/admin/audit', can('admin'), feat('audit'), wrap(async (req, res) => {
  const c = [], p = [], { action, user, q: s, from, to } = req.query;
  if (action) { p.push(action + '%'); c.push(`action LIKE $${p.length}`); }
  if (user) { p.push(like(user)); c.push(`LOWER(COALESCE(user_name,'')) LIKE $${p.length}`); }
  if (s) { p.push(like(s)); c.push(`(LOWER(COALESCE(entity_id,'')) LIKE $${p.length} OR LOWER(COALESCE(detail,'')) LIKE $${p.length})`); }
  if (from) { p.push(new Date(+from || from)); c.push(`ts>=$${p.length}`); }
  if (to) { p.push(new Date(+to || to)); c.push(`ts<$${p.length}`); }
  res.json(await paged('audit_log', c, p, 'ts DESC, id DESC', pageOf(req)));
}));
app.post('/api/invoices/:id/cancel', can('pos'), wrap(async (req, res) => {
  await tx(async c => {
    const inv = (await c.query('SELECT * FROM invoices WHERE id=$1', [req.params.id])).rows[0];
    if (!inv || inv.status !== 'final') throw new Err('این فاکتور قابل لغو نیست.', 409);
    for (const l of (await c.query('SELECT * FROM invoice_lines WHERE invoice_id=$1', [inv.id])).rows) {
      await c.query('UPDATE products SET stock = stock + $1 WHERE id=$2', [l.base_qty, l.product_id]);
      await c.query('INSERT INTO stock_movements(product_id,type,qty,ref,note,user_id) VALUES($1,$2,$3,$4,$5,$6)', [l.product_id, 'return', l.base_qty, inv.no, 'لغو فاکتور', req.user.id]);
      await L.restoreLine(c, l.id, +l.base_qty); await L.recost(c, l.product_id);        // برگشت به همان لایه‌هایی که از آن‌ها فروخته شده
    }
    if (inv.payment === 'credit') await c.query('UPDATE customers SET debt = CASE WHEN debt > $1::bigint THEN debt - $1::bigint ELSE 0 END WHERE id=$2', [inv.total, inv.customer_id]);
    if (inv.payment === 'check') await c.query("UPDATE checks SET status='void' WHERE invoice_no=$1 AND status='pending'", [inv.no]);
    await c.query("UPDATE invoices SET status='cancelled' WHERE id=$1", [inv.id]);
    await audit(c, req.user, 'invoice.cancel', 'invoice', inv.no, { total: +inv.total, payment: inv.payment });
  });
  res.json({ ok: true });
}));

/* ---- انبار: خرید، انبارگردانی، کاردکس ---- */
app.post('/api/purchases', can('stock'), wrap(async (req, res) => {
  const { supplierId, pay = 'credit', lines = [] } = req.body;
  if (!lines.length) throw new Err('ردیفی وارد نشده است.');
  const id = uid('pu');
  const total = await tx(async c => {
    if (!(await c.query('SELECT 1 FROM suppliers WHERE id=$1', [supplierId])).rowCount) throw new Err('تأمین‌کننده یافت نشد.', 404);
    let sum = 0; await c.query('INSERT INTO purchases(id,supplier_id,pay,total) VALUES($1,$2,$3,0)', [id, supplierId, pay]);
    for (const l of lines) {
      const p = (await c.query('SELECT * FROM products WHERE id=$1', [l.productId])).rows[0], qty = +l.qty, cost = Math.round(+l.cost);
      if (!p || !(qty > 0) || !(cost > 0)) throw new Err('ردیف خرید نامعتبر است.');
      await c.query('UPDATE products SET stock = stock + $1 WHERE id=$2', [qty, p.id]);
      await L.addLot(c, p.id, qty, cost, 'purchase', id); await L.recost(c, p.id);      // هر خرید یک لایه با بهای خودش (FIFO)
      await c.query('INSERT INTO purchase_lines(purchase_id,product_id,qty,cost) VALUES($1,$2,$3,$4)', [id, p.id, qty, cost]);
      await c.query('INSERT INTO stock_movements(product_id,type,qty,ref,note,user_id) VALUES($1,$2,$3,$4,$5,$6)', [p.id, 'in', qty, id, 'خرید از تأمین‌کننده', req.user.id]);
      sum += qty * cost;
    }
    await c.query('UPDATE purchases SET total=$1 WHERE id=$2', [Math.round(sum), id]);
    await c.query('UPDATE suppliers SET total = total + $1::bigint, balance = balance + $2::bigint WHERE id=$3', [Math.round(sum), pay === 'credit' ? Math.round(sum) : 0, supplierId]);
    await audit(c, req.user, 'purchase.create', 'purchase', id, { supplierId, pay, total: Math.round(sum), lines: lines.length });
    return Math.round(sum);
  });
  res.status(201).json({ id, total });
}));
app.post('/api/stocktake', can('stock'), wrap(async (req, res) => {
  const counts = req.body.counts || [];                    // [{productId, counted}]
  const n = await tx(async c => {
    let changed = 0; const diffs = [];
    for (const x of counts) {
      const p = (await c.query('SELECT stock,cost FROM products WHERE id=$1', [x.productId])).rows[0];
      if (!p || !(+x.counted >= 0)) throw new Err('شمارش نامعتبر است.');
      const d = r2(+x.counted - p.stock);
      if (Math.abs(d) > .001) {
        await c.query('UPDATE products SET stock=$1 WHERE id=$2', [+x.counted, x.productId]);
        if (d < 0) await L.consume(c, x.productId, -d, null); else await L.addLot(c, x.productId, d, +p.cost, 'adjust', 'انبارگردانی');   // کسری از قدیمی‌ترین لایه؛ اضافی با بهای فعلی
        await L.recost(c, x.productId);
        await c.query('INSERT INTO stock_movements(product_id,type,qty,ref,note,user_id) VALUES($1,$2,$3,$4,$5,$6)', [x.productId, 'adjust', d, 'انبارگردانی', 'تعدیل مغایرت', req.user.id]); changed++; diffs.push({ productId: x.productId, from: +p.stock, to: +x.counted });
      }
    }
    if (changed) await audit(c, req.user, 'stock.adjust', 'stocktake', null, { changed, diffs: diffs.slice(0, 50) });
    return changed;
  });
  res.json({ changed: n });
}));
app.get('/api/movements', can('moves'), wrap(async (req, res) => {
  const c = [], p = [], { productId, type, q: s } = req.query;
  if (productId) { p.push(productId); c.push(`product_id=$${p.length}`); }
  if (type) { p.push(type); c.push(`type=$${p.length}`); }
  if (s) { p.push(like(s)); c.push(`(LOWER(COALESCE(ref,'')) LIKE $${p.length} OR LOWER(COALESCE(note,'')) LIKE $${p.length})`); }
  res.json(await paged('stock_movements', c, p, 'ts DESC, id DESC', pageOf(req)));
}));

/* ---- مالی: هزینه و گزارش ---- */
app.post('/api/expenses', can('reports'), wrap(async (req, res) => {
  const { cat, amount, note } = req.body; if (!cat || !(+amount > 0)) throw new Err('گروه و مبلغ الزامی است.');
  await q('INSERT INTO expenses(id,cat,amount,note) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING', [/^[\w-]{1,40}$/.test(req.body.id || '') ? req.body.id : uid('ex'), cat, Math.round(amount), note]); await audit({ query: q }, req.user, 'expense.create', 'expense', null, { cat, amount: Math.round(amount) }); res.status(201).json({ ok: true });
}));
app.get('/api/reports/summary', can('reports'), wrap(async (req, res) => {
  const from = req.query.from || '1970-01-01', to = req.query.to || '2999-01-01';
  const s = (await q("SELECT COALESCE(SUM(total),0) sales, COALESCE(SUM(profit),0) profit, COUNT(*) n FROM invoices WHERE status='final' AND ts>=$1 AND ts<$2", [from, to])).rows[0];
  const e = (await q('SELECT COALESCE(SUM(amount),0) v FROM expenses WHERE ts>=$1 AND ts<$2', [from, to])).rows[0].v;
  res.json({ sales: +s.sales, grossProfit: +s.profit, expenses: +e, netProfit: +s.profit - +e, invoices: +s.n });
}));

const bk = require('./backup');
app.get('/api/admin/backup', can('admin'), wrap(async (req, res) => { res.setHeader('content-disposition', 'attachment; filename="tasisatyar-backup.json"'); await audit({ query: q }, req.user, 'admin.backup', 'backup', null); res.json(await bk.dump()); }));
app.post('/api/admin/restore', can('admin'), express.json({ limit: '200mb' }), wrap(async (req, res) => { await bk.save('pre-restore').catch(() => {}); await bk.restore(req.body); await audit({ query: q }, req.user, 'admin.restore', 'backup', null, { createdAt: req.body.createdAt }); res.json({ ok: true }); }));
app.get('/api/admin/backups', can('admin'), wrap(async (req, res) => res.json(bk.list())));
app.post('/api/admin/backups', can('admin'), wrap(async (req, res) => { const n = await bk.save('manual'); if (!n) throw new Err('BACKUP_DIR تنظیم نشده است.', 409); res.json({ name: n }); }));
app.get('/api/admin/backups/:name', can('admin'), wrap(async (req, res) => { const f = bk.file(req.params.name); if (!f) throw new Err('یافت نشد.', 404); res.download(f); }));
require('./master')(app, { q, tx, wrap, Err, bcrypt, audit, P });
require('./reports')(app, { q, can, canAny, feat, wrap, Err, P });
require('./finance')(app, { q, tx, can, wrap, Err, uid, audit });
require('./excel')(app, { q, tx, can, canAny, feat, wrap, Err, uid, express, audit });
require('./sms')(app, { q, tx, can, canAny, feat, wrap, Err, audit });
require('./branding')(app, { q, tx, can, feat, wrap, Err, express, audit });
require('./more')(app, { q, tx, can, canAny, wrap, Err, uid, r2, bcrypt, audit, P });
require('./state')(app, { q, tx, can, wrap, Err, bcrypt, express, audit, P });

/* خطاهای غیرمنتظره (بدون status) در لاگ سرور ثبت می‌شوند؛ پیام داخلی هرگز به کلاینت نمی‌رسد */
app.use((e, req, res, next) => {
  if (!e.status) console.error('[500]', req.method, req.path, e);
  res.status(e.status || 500).json({ error: e.status ? e.message : 'خطای داخلی سرور' });
});
module.exports = { app, bcrypt };
