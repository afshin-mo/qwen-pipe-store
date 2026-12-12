/* اطلاعات پایه: کالا، دسته‌بندی، مشتری، تأمین‌کننده، کاربر، تنظیمات — ثبت/ویرایش (upsert) و حذف */
module.exports = (app, { q, tx, wrap, Err, bcrypt }) => {
  const isAdmin = u => u.role === 'admin' || u.perms.includes('admin');
  const need = (...ps) => (req, res, next) => (isAdmin(req.user) || ps.some(p => req.user.perms.includes(p))) ? next() : next(new Err('دسترسی ندارید.', 403));
  const DEFAULTS = { storeName: 'فروشگاه', phone: '', address: '', footer: '', vat: 10, shortcuts: true, theme: 'light', sound: true, autoPrint: false, paper: 'a4', openingCash: 0 };
  const upsert = async (c, table, id, cols, vals) => {                 // ابتدا UPDATE؛ اگر ردیفی نبود INSERT (سازگار با هر PostgreSQL)
    const set = cols.map((k, i) => `${k}=$${i + 2}`).join(',');
    if ((await c.query(`UPDATE ${table} SET ${set} WHERE id=$1`, [id, ...vals])).rowCount) return;
    await c.query(`INSERT INTO ${table}(id,${cols.join(',')}) VALUES($1,${cols.map((k, i) => '$' + (i + 2)).join(',')})`, [id, ...vals]);
  };
  const txr = f => wrap(async (req, res) => { await tx(c => f(c, req)); res.json({ ok: true }); });
  const n = (v, d = 0) => (Number.isFinite(+v) ? +v : d);

  app.put('/api/products/:id', need('catalog', 'stock'), txr(async (c, { params: { id }, body: b }) => {
    if (!b.code || !b.name || !b.unit) throw new Err('کد، نام و واحد الزامی است.');
    const exists = (await c.query('SELECT 1 FROM products WHERE id=$1', [id])).rowCount;
    await upsert(c, 'products', id, ['code', 'name', 'brand', 'size', 'cat_id', 'unit', 'branch', 'min_stock', 'cost', 'trade', 'retail', 'location', 'active'],
      [b.code, b.name, b.brand, b.size, b.cat || null, b.unit, n(b.branch), n(b.min), Math.round(n(b.cost)), Math.round(n(b.trade)), Math.round(n(b.retail)), b.loc, true]);
    if (!exists && n(b.stock) > 0) {                                     // موجودی اولیهٔ کالای جدید با ثبت در کاردکس
      await c.query('UPDATE products SET stock=$1 WHERE id=$2', [n(b.stock), id]);
      await c.query('INSERT INTO stock_movements(product_id,type,qty,ref,note) VALUES($1,$2,$3,$4,$5)', [id, 'in', n(b.stock), 'موجودی اولیه', 'ثبت کالای جدید']);
    }
  }));
  app.delete('/api/products/:id', need('catalog'), txr(async (c, { params: { id } }) => { await c.query('UPDATE products SET active=FALSE WHERE id=$1', [id]); }));

  app.put('/api/categories/:id', need('catalog'), txr(async (c, { params: { id }, body: b }) => { if (!b.name) throw new Err('نام الزامی است.'); await upsert(c, 'categories', id, ['name', 'tone'], [b.name, n(b.tone)]); }));
  app.delete('/api/categories/:id', need('catalog'), txr(async (c, { params: { id } }) => {
    if ((await c.query('SELECT 1 FROM products WHERE cat_id=$1 AND active', [id])).rowCount) throw new Err('این دسته کالا دارد و قابل حذف نیست.', 409);
    await c.query('DELETE FROM categories WHERE id=$1', [id]);
  }));

  app.put('/api/customers/:id', need('discount', 'catalog'), txr(async (c, { params: { id }, body: b }) => {
    if (!b.name) throw new Err('نام الزامی است.'); await upsert(c, 'customers', id, ['name', 'trade', 'phone', 'disc_pct', 'debt_limit'], [b.name, b.trade, b.phone, n(b.disc), Math.round(n(b.limit))]);
  }));
  app.delete('/api/customers/:id', need('discount', 'catalog'), txr(async (c, { params: { id } }) => {
    if ((await c.query('SELECT 1 FROM invoices WHERE customer_id=$1', [id])).rowCount) throw new Err('این مشتری سابقهٔ فاکتور دارد و قابل حذف نیست.', 409);
    await c.query('DELETE FROM customers WHERE id=$1', [id]);
  }));

  app.put('/api/suppliers/:id', need('stock', 'catalog', 'checks'), txr(async (c, { params: { id }, body: b }) => { if (!b.name) throw new Err('نام الزامی است.'); await upsert(c, 'suppliers', id, ['name', 'kind'], [b.name, b.group]); }));
  app.delete('/api/suppliers/:id', need('stock', 'catalog'), txr(async (c, { params: { id } }) => {
    if ((await c.query('SELECT 1 FROM purchases WHERE supplier_id=$1', [id])).rowCount) throw new Err('این تأمین‌کننده سابقهٔ خرید دارد و قابل حذف نیست.', 409);
    await c.query('DELETE FROM suppliers WHERE id=$1', [id]);
  }));

  const admins = async c => +(await c.query("SELECT COUNT(*) n FROM users WHERE role='admin'")).rows[0].n;
  app.put('/api/users/:id', need('admin'), txr(async (c, { params: { id }, body: b }) => {
    if (!b.name || !b.username) throw new Err('نام و نام کاربری الزامی است.');
    const role = ['admin', 'cashier', 'accountant'].includes(b.role) ? b.role : 'cashier', old = (await c.query('SELECT * FROM users WHERE id=$1', [id])).rows[0];
    if ((await c.query('SELECT 1 FROM users WHERE username=$1 AND id<>$2', [String(b.username).toLowerCase(), id])).rowCount) throw new Err('این نام کاربری تکراری است.', 409);
    if (old && old.role === 'admin' && role !== 'admin' && await admins(c) < 2) throw new Err('حداقل یک مدیر باید بماند.', 409);
    if (!old && String(b.pass || '').length < 4) throw new Err('رمز حداقل ۴ نویسه است.');
    const hash = b.pass ? bcrypt.hashSync(String(b.pass), 10) : old.pass_hash;
    await upsert(c, 'users', id, ['name', 'username', 'pass_hash', 'role', 'perms'], [b.name, String(b.username).toLowerCase(), hash, role, (b.perms || []).join(',')]);
  }));
  app.delete('/api/users/:id', need('admin'), txr(async (c, { params: { id }, user }) => {      // مسیر قدیمی‌تر دوباره تعریف نمی‌شود؛ این نسخه جایگزین است
    if (id === user.id) throw new Err('نمی‌توانید حساب خودتان را حذف کنید.', 409);
    const u = (await c.query('SELECT role FROM users WHERE id=$1', [id])).rows[0];
    if (u && u.role === 'admin' && await admins(c) < 2) throw new Err('حداقل یک مدیر باید بماند.', 409);
    await c.query('DELETE FROM users WHERE id=$1', [id]);
  }));

  /* تنظیمات: مدیر همه را می‌تواند؛ بقیه فقط ترجیحات ظاهری/صدا */
  const PREF = ['theme', 'sound', 'shortcuts', 'paper', 'autoPrint'];
  app.put('/api/settings', txr(async (c, { body: b, user }) => {
    const cur = (await c.query('SELECT data FROM settings WHERE id=1')).rows[0], base = { ...DEFAULTS, ...(cur ? JSON.parse(cur.data) : {}) };
    const next = isAdmin(user) ? { ...base, ...b } : { ...base, ...Object.fromEntries(PREF.filter(k => k in b).map(k => [k, b[k]])) };
    if (cur) await c.query('UPDATE settings SET data=$1 WHERE id=1', [JSON.stringify(next)]); else await c.query('INSERT INTO settings(id,data) VALUES(1,$1)', [JSON.stringify(next)]);
  }));
  module.exports.DEFAULTS = DEFAULTS;
};
