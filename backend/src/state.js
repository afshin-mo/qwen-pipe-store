/* پل بین رابط (که یک «state» واحد دارد) و دیتابیس رابطه‌ای: خواندن کل state و وارد کردن داده‌های اولیه */
module.exports = (app, { q, tx, can, wrap, Err, bcrypt, audit , P }) => {
  const ms = t => (t ? new Date(t).getTime() : null), N = v => (v == null ? v : +v), J = t => { try { return JSON.parse(t) || []; } catch { return []; } };

  app.get('/api/state', wrap(async (req, res) => {
    const all = async (t, extra = '') => (await q(`SELECT * FROM ${t} ${extra}`)).rows;
    const prods = await all('products', 'WHERE active ORDER BY code'), pm = Object.fromEntries(prods.map(p => [p.id, p]));
    const lines = await all('invoice_lines', 'ORDER BY id'), by = {};
    lines.forEach(l => { const p = pm[l.product_id] || {}; (by[l.invoice_id] = by[l.invoice_id] || []).push({ sid: l.id, pid: l.product_id, catId: p.cat_id, name: l.name, size: p.size, unit: l.unit, qty: N(l.qty), baseQty: N(l.base_qty), price: N(l.price), cost: N(l.cost) }); });
    const st = (await all('settings'))[0];
    const full = {
      version: req.query.v ? +req.query.v : undefined,
      products: prods.map(p => ({ id: p.id, code: p.code, name: p.name, brand: p.brand, size: p.size, cat: p.cat_id, unit: p.unit, branch: N(p.branch), stock: N(p.stock), min: N(p.min_stock), cost: N(p.cost), trade: N(p.trade), retail: N(p.retail), loc: p.location })),
      categories: (await all('categories')).map(c => ({ id: c.id, name: c.name, tone: c.tone })),
      customers: (await all('customers', 'ORDER BY name')).map(c => ({ id: c.id, name: c.name, trade: c.trade, phone: c.phone, disc: N(c.disc_pct), limit: N(c.debt_limit), debt: N(c.debt) })),
      suppliers: (await all('suppliers', 'ORDER BY name')).map(s => ({ id: s.id, name: s.name, group: s.kind, phone: s.phone || '', total: N(s.total), balance: N(s.balance) })),
      users: (await all('users')).map(u => ({ id: u.id, name: u.name, username: u.username, role: u.role, perms: u.perms ? u.perms.split(',') : [], lastLogin: ms(u.last_login) })),
      invoices: (await all('invoices', 'ORDER BY ts DESC LIMIT 5000')).map(i => ({ id: i.id, no: i.no, ts: ms(i.ts), customerId: i.customer_id || 'walkin', customerName: i.customer_name, tier: i.tier, lines: by[i.id] || [], sub: N(i.sub), autoDisc: N(i.auto_disc), disc: N(i.disc), vat: N(i.vat), total: N(i.total), profit: N(i.profit), payment: i.payment, status: i.status, checkId: i.check_id, vatRate: N(i.vat_rate), prints: i.prints, note: i.note || '', history: J(i.history) })).reverse(),
      checks: (await all('checks', 'ORDER BY due')).map(c => ({ id: c.id, sayadi: c.sayadi, direction: c.direction, customerId: c.customer_id, party: c.party, bank: c.bank, due: N(c.due), amount: N(c.amount), status: c.status, invoiceNo: c.invoice_no, supplierId: c.supplier_id, note: c.note || '', history: J(c.history) })),
      movements: (await all('stock_movements', 'ORDER BY ts DESC, id DESC LIMIT 600')).map(m => ({ id: 'mv-' + m.id, ts: ms(m.ts), pid: m.product_id, type: m.type, qty: N(m.qty), ref: m.ref, note: m.note })).reverse(),
      payments: (await all('payments')).map(p => ({ id: p.id, ts: ms(p.ts), kind: p.kind, customerId: p.customer_id, supplierId: p.supplier_id, amount: N(p.amount), note: p.note })),
      expenses: (await all('expenses')).map(e => ({ id: e.id, ts: ms(e.ts), cat: e.cat, amount: N(e.amount), note: e.note })),
      expenseCats: ((await require('./finance').ensureCats()), (await all('expense_categories', 'ORDER BY sort,name')).map(x => ({ id: x.id, name: x.name }))),
      ownerDraws: (await all('owner_draws', 'ORDER BY ts')).map(d => ({ id: d.id, ts: ms(d.ts), amount: N(d.amount), note: d.note })),
      logo: req.tenant.features.branding ? await require('./branding').get() : null,
      smsReady: !!(st && JSON.parse(st.data).sms && JSON.parse(st.data).sms.provider && (await q("SELECT 1 FROM tenant_secrets WHERE key='sms_api_key'")).rowCount),
      settings: { ...require('./master').DEFAULTS, ...(st ? JSON.parse(st.data) : {}) },
      seq: +(await q("SELECT val FROM counters WHERE name='invoice'")).rows[0].val + 1,
      features: req.tenant.features, tenantName: req.tenant.name
    };
    res.json(P.filterState(full, req.user));
  }));

  /* وارد کردن داده‌های فعلی رابط (localStorage) به دیتابیس؛ فقط مدیر؛ همه‌چیز را جایگزین می‌کند */
  app.post('/api/admin/import', can('admin'), wrap(async (req, res) => {
    const d = req.body; if (!d || !Array.isArray(d.products) || !Array.isArray(d.users)) throw new Err('ساختار داده نامعتبر است.');
    const T = t => (t ? new Date(t) : new Date()), cid = v => (v && v !== 'walkin' ? v : null);
    await tx(async c => {
      const tvs = Object.fromEntries((await c.query('SELECT id,tv FROM users')).rows.map(u => [u.id, u.tv]));   // نسخهٔ توکن کاربران موجود حفظ شود تا نشست‌ها نپرند
      for (const t of ['lot_consumptions', 'stock_lots', 'invoice_lines', 'purchase_lines', 'purchases', 'invoices', 'stock_movements', 'checks', 'payments', 'expenses', 'products', 'categories', 'customers', 'suppliers', 'users', 'settings', 'counters']) await c.query(`DELETE FROM ${t}`);
      const ins = (sql, p) => c.query(sql, p);
      for (const x of d.categories || []) await ins('INSERT INTO categories(id,name,tone) VALUES($1,$2,$3)', [x.id, x.name, x.tone || 0]);
      for (const u of d.users) await ins('INSERT INTO users(id,name,username,pass_hash,role,perms,tv) VALUES($1,$2,$3,$4,$5,$6,$7)', [u.id, u.name, u.username, bcrypt.hashSync(String(u.pass || '1234'), 10), u.role === 'admin' ? 'admin' : u.role, (u.perms || []).join(','), tvs[u.id] || 0]);
      for (const p of d.products) await ins('INSERT INTO products(id,code,name,brand,size,cat_id,unit,branch,stock,min_stock,cost,trade,retail,location) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)', [p.id, p.code, p.name, p.brand, p.size, p.cat, p.unit, p.branch || 0, p.stock, p.min || 0, p.cost, p.trade, p.retail, p.loc]);
      for (const p of d.products) if (+p.stock > 0) await require('./lots').addLot(c, p.id, +p.stock, +p.cost || 0, 'import', 'ورود داده');   // موجودی واردشده = یک لایه با بهای کالا
      for (const x of d.customers || []) await ins('INSERT INTO customers(id,name,trade,phone,disc_pct,debt_limit,debt) VALUES($1,$2,$3,$4,$5,$6,$7)', [x.id, x.name, x.trade, x.phone, x.disc || 0, x.limit || 0, x.debt || 0]);
      for (const x of d.suppliers || []) await ins('INSERT INTO suppliers(id,name,kind,total,balance) VALUES($1,$2,$3,$4,$5)', [x.id, x.name, x.group, x.total || 0, x.balance || 0]);
      for (const i of d.invoices || []) {
        await ins('INSERT INTO invoices(id,no,ts,customer_id,customer_name,tier,payment,status,sub,auto_disc,disc,vat,total,profit,vat_rate,prints,check_id,note,history) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)', [i.id, i.no, T(i.ts), cid(i.customerId), i.customerName, i.tier, i.payment, i.status, i.sub, i.autoDisc || 0, i.disc || 0, i.vat || 0, i.total, i.profit || 0, i.vatRate || 0, i.prints || 0, i.checkId || null, i.note || '', JSON.stringify(i.history || [])]);
        for (const l of i.lines) await ins('INSERT INTO invoice_lines(invoice_id,product_id,name,unit,qty,base_qty,price,cost,cogs) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)', [i.id, l.pid, l.name, l.unit, l.qty, l.baseQty, l.price, l.cost, Math.round((l.cost || 0) * (l.baseQty || 0))]);
      }
      for (const k of d.checks || []) await ins('INSERT INTO checks(id,direction,party,customer_id,supplier_id,bank,sayadi,amount,due,status,invoice_no,note,history) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)', [k.id, k.direction, k.party, cid(k.customerId), k.supplierId || null, k.bank, k.sayadi, k.amount, Math.round(k.due), k.status, k.invoiceNo, k.note || '', JSON.stringify(k.history || [])]);
      for (const m of d.movements || []) await ins('INSERT INTO stock_movements(ts,product_id,type,qty,ref,note) VALUES($1,$2,$3,$4,$5,$6)', [T(m.ts), m.pid, m.type, m.qty, m.ref, m.note]);
      for (const p of d.payments || []) await ins('INSERT INTO payments(id,ts,kind,customer_id,supplier_id,amount,note) VALUES($1,$2,$3,$4,$5,$6,$7)', [p.id, T(p.ts), p.kind, p.customerId || null, p.supplierId || null, p.amount, p.note]);
      for (const e of d.expenses || []) await ins('INSERT INTO expenses(id,ts,cat,amount,note) VALUES($1,$2,$3,$4,$5)', [e.id, T(e.ts), e.cat, e.amount, e.note]);
      await ins('INSERT INTO settings(id,data) VALUES(1,$1)', [JSON.stringify(d.settings || {})]);
      await ins('INSERT INTO counters(name,val) VALUES($1,$2)', ['invoice', Math.max(0, (d.seq || 1) - 1)]);
      await audit(c, req.user, 'admin.import', 'import', null, { products: d.products.length, invoices: (d.invoices || []).length });
    });
    res.json({ ok: true, products: d.products.length, invoices: (d.invoices || []).length });
  }));
};
