/* مرجوعی، چک، تسویه حساب، مشتری/تأمین‌کننده و کاربران */
module.exports = (app, { q, tx, can, wrap, Err, uid, r2, bcrypt, audit }) => {
  const L = require('./lots');
  const mov = (c, pid, qty, ref, note, uidv) => c.query('INSERT INTO stock_movements(product_id,type,qty,ref,note,user_id) VALUES($1,$2,$3,$4,$5,$6)', [pid, 'return', qty, ref, note, uidv]);
  const needPos = can('pos');

  /* مرجوعی کامل: موجودی، بدهی و چک مرتبط برمی‌گردد */
  app.post('/api/invoices/:id/return', needPos, wrap(async (req, res) => {
    await tx(async c => {
      const inv = (await c.query('SELECT * FROM invoices WHERE id=$1', [req.params.id])).rows[0];
      if (!inv || inv.status !== 'final') throw new Err('این فاکتور قابل برگشت نیست.', 409);
      for (const l of (await c.query('SELECT * FROM invoice_lines WHERE invoice_id=$1', [inv.id])).rows) {
        await c.query('UPDATE products SET stock = stock + $1 WHERE id=$2', [l.base_qty, l.product_id]);
        await mov(c, l.product_id, l.base_qty, inv.no, 'برگشت از فروش', req.user.id);
        await L.restoreLine(c, l.id, +l.base_qty); await L.recost(c, l.product_id);
      }
      if (inv.payment === 'credit') await c.query('UPDATE customers SET debt = CASE WHEN debt > $1::bigint THEN debt - $1::bigint ELSE 0 END WHERE id=$2', [inv.total, inv.customer_id]);
      if (inv.payment === 'check') await c.query("UPDATE checks SET status='void' WHERE invoice_no=$1 AND status='pending'", [inv.no]);
      await c.query("UPDATE invoices SET status='returned' WHERE id=$1", [inv.id]);
      await audit(c, req.user, 'invoice.return', 'invoice', inv.no, { total: +inv.total, payment: inv.payment });
    });
    res.json({ ok: true });
  }));

  /* مرجوعی جزئی: picks = [{lineId, qty}] ؛ جمع‌ها متناسب بازمحاسبه می‌شوند */
  app.post('/api/invoices/:id/partial-return', needPos, wrap(async (req, res) => {
    const picks = (req.body.picks || []).filter(p => +p.qty > 0);
    if (!picks.length) throw new Err('مقداری برای مرجوعی وارد نشده است.');
    const out = await tx(async c => {
      const inv = (await c.query('SELECT * FROM invoices WHERE id=$1', [req.params.id])).rows[0];
      if (!inv || inv.status !== 'final') throw new Err('این فاکتور قابل مرجوعی نیست.', 409);
      const lines = (await c.query('SELECT * FROM invoice_lines WHERE invoice_id=$1 ORDER BY id', [inv.id])).rows;
      for (const p of picks) {
        const l = lines.find(x => String(x.id) === String(p.lineId));
        if (!l || +p.qty > +l.qty + .001) throw new Err('مقدار مرجوعی از مقدار فروش بیشتر است.');
        const back = r2(l.base_qty * p.qty / l.qty);
        await c.query('UPDATE products SET stock = stock + $1 WHERE id=$2', [back, l.product_id]);
        await mov(c, l.product_id, back, inv.no, 'مرجوعی جزئی', req.user.id);
        const cb = await L.restoreLine(c, l.id, back); await L.recost(c, l.product_id);           // برگشت به لایه‌های مصرف‌شده
        l.qty = r2(l.qty - p.qty); l.base_qty = r2(l.base_qty - back); l.cogs = Math.max(0, +l.cogs - cb);
        await c.query('UPDATE invoice_lines SET qty=$1, base_qty=$2, cogs=$3, cost=$4 WHERE id=$5', [l.qty, l.base_qty, l.cogs, l.base_qty > 0 ? Math.round(l.cogs / l.base_qty) : l.cost, l.id]);
      }
      const base = inv.sub - inv.auto_disc - inv.disc, rate = base > 0 ? (inv.total - base) / base : 0;
      const sub = Math.round(lines.reduce((s, l) => s + l.price * l.qty, 0)), f = inv.sub > 0 ? sub / inv.sub : 0;
      const auto = Math.round(inv.auto_disc * f), disc = Math.min(Math.round(inv.disc * f), Math.max(0, sub - auto));
      const vat = Math.round((sub - auto - disc) * rate), total = sub - auto - disc + vat, refund = inv.total - total;
      const profit = Math.round(lines.reduce((s, l) => s + l.price * l.qty - (+l.cogs), 0) - auto - disc);
      if (inv.payment === 'credit') await c.query('UPDATE customers SET debt = CASE WHEN debt > $1::bigint THEN debt - $1::bigint ELSE 0 END WHERE id=$2', [refund, inv.customer_id]);
      const empty = lines.every(l => +l.qty <= .001);
      await c.query('UPDATE invoices SET sub=$1,auto_disc=$2,disc=$3,vat=$4,total=$5,profit=$6,partial=TRUE,status=$7,returned_amount=returned_amount+$9 WHERE id=$8', [sub, auto, disc, vat, total, profit, empty ? 'returned' : 'final', inv.id, refund]);
      await audit(c, req.user, 'invoice.partial_return', 'invoice', inv.no, { refund, newTotal: total, picks });
      return { refund, total };
    });
    res.json(out);
  }));

  /* مشتری و تأمین‌کننده */
  app.get('/api/customers', can('customers'), wrap(async (req, res) => res.json((await q('SELECT * FROM customers ORDER BY name')).rows)));
  app.post('/api/customers', can('discount'), wrap(async (req, res) => {
    const b = req.body; if (!b.name) throw new Err('نام الزامی است.'); const id = uid('cu');
    await q('INSERT INTO customers(id,name,trade,phone,disc_pct,debt_limit) VALUES($1,$2,$3,$4,$5,$6)', [id, b.name, b.trade, b.phone, b.discPct || 0, b.debtLimit || 0]); res.status(201).json({ id });
  }));
  app.get('/api/suppliers', can('checks'), wrap(async (req, res) => res.json((await q('SELECT * FROM suppliers ORDER BY name')).rows)));
  app.post('/api/suppliers', can('stock'), wrap(async (req, res) => {
    if (!req.body.name) throw new Err('نام الزامی است.'); const id = uid('su');
    await q('INSERT INTO suppliers(id,name,kind) VALUES($1,$2,$3)', [id, req.body.name, req.body.kind]); res.status(201).json({ id });
  }));

  /* تسویهٔ بدهی: مشتری (دریافت) و تأمین‌کننده (پرداخت) */
  const settle = (table, col, kind, perm) => app.post(`/api/${table}/:id/${kind === 'customer' ? 'settle' : 'pay'}`, can(perm), wrap(async (req, res) => {
    const amt = Math.round(+req.body.amount), idc = kind === 'customer' ? 'customer_id' : 'supplier_id', field = kind === 'customer' ? 'debt' : 'balance';
    if (!(amt > 0)) throw new Err('مبلغ نامعتبر است.');
    await tx(async c => {
      const r = (await c.query(`SELECT ${field} v FROM ${table} WHERE id=$1`, [req.params.id])).rows[0];
      if (!r) throw new Err('یافت نشد.', 404);
      if (amt > +r.v) throw new Err('مبلغ از مانده بیشتر است.', 409);
      await c.query(`UPDATE ${table} SET ${field} = ${field} - $1::bigint WHERE id=$2`, [amt, req.params.id]);
      await c.query(`INSERT INTO payments(id,kind,${idc},amount,note) VALUES($1,$2,$3,$4,$5)`, [uid('pay'), kind, req.params.id, amt, req.body.note || '']);
      await audit(c, req.user, kind === 'customer' ? 'payment.receive' : 'payment.pay', table, req.params.id, { amount: amt, note: req.body.note || '' });
    });
    res.json({ ok: true });
  }));
  settle('customers', 'debt', 'customer', 'checks'); settle('suppliers', 'balance', 'supplier', 'checks');

  /* چک‌ها */
  app.get('/api/checks', can('checks'), wrap(async (req, res) => res.json((await q('SELECT * FROM checks ORDER BY due')).rows)));
  app.post('/api/checks', can('checks'), wrap(async (req, res) => {
    const b = req.body; if (!['in', 'out'].includes(b.direction) || !b.party || !(+b.amount > 0) || !b.due) throw new Err('مشخصات چک ناقص است.');
    const id = uid('ch');
    await q('INSERT INTO checks(id,direction,party,customer_id,supplier_id,bank,sayadi,amount,due,note) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)', [id, b.direction, b.party, b.customerId, b.supplierId, b.bank, b.sayadi, Math.round(b.amount), Math.round(+b.due), b.note]);
    await audit({ query: q }, req.user, 'check.create', 'check', id, { direction: b.direction, party: b.party, amount: Math.round(b.amount) });
    res.status(201).json({ id });
  }));
  /* act: clear (وصول دریافتی) | bounce (برگشت → بدهی مشتری) | pay (پاس پرداختی) | spend (خرج چک به تأمین‌کننده) | void */
  app.post('/api/checks/:id/act', can('checks'), wrap(async (req, res) => {
    const { act, supplierId } = req.body;
    await tx(async c => {
      const k = (await c.query('SELECT * FROM checks WHERE id=$1', [req.params.id])).rows[0];
      if (!k || k.status !== 'pending') throw new Err('این چک در جریان نیست.', 409);
      const st = { clear: 'cleared', bounce: 'bounced', pay: 'paid', spend: 'spent', void: 'void' }[act];
      if (!st) throw new Err('عملیات نامعتبر است.');
      if (['clear', 'bounce', 'spend'].includes(act) && k.direction !== 'in') throw new Err('این عملیات فقط برای چک دریافتی است.');
      if (act === 'pay' && k.direction !== 'out') throw new Err('این عملیات فقط برای چک پرداختی است.');
      if (act === 'bounce' && k.customer_id) await c.query('UPDATE customers SET debt = debt + $1::bigint WHERE id=$2', [k.amount, k.customer_id]);
      if (act === 'pay' && k.supplier_id) await c.query('UPDATE suppliers SET balance = CASE WHEN balance > $1::bigint THEN balance - $1::bigint ELSE 0 END WHERE id=$2', [k.amount, k.supplier_id]);
      if (act === 'spend') {
        if (!supplierId) throw new Err('تأمین‌کننده را مشخص کنید.');
        await c.query('UPDATE suppliers SET balance = CASE WHEN balance > $1::bigint THEN balance - $1::bigint ELSE 0 END WHERE id=$2', [k.amount, supplierId]);
      }
      await c.query('UPDATE checks SET status=$1 WHERE id=$2', [st, k.id]);
      await audit(c, req.user, 'check.' + act, 'check', k.id, { party: k.party, amount: +k.amount, direction: k.direction });
    });
    res.json({ ok: true });
  }));

  /* کاربران (فقط مدیر) */
  const admin = can('admin'), pub = u => ({ id: u.id, name: u.name, username: u.username, role: u.role, perms: u.perms ? u.perms.split(',') : [], lastLogin: u.last_login });
  app.get('/api/users', admin, wrap(async (req, res) => res.json((await q('SELECT * FROM users ORDER BY name')).rows.map(pub))));
  app.post('/api/users', admin, wrap(async (req, res) => {
    const b = req.body; if (!b.name || !b.username || String(b.password || '').length < 4) throw new Err('نام، نام کاربری و رمز (حداقل ۴ نویسه) الزامی است.');
    if ((await q('SELECT 1 FROM users WHERE username=$1', [b.username.toLowerCase()])).rowCount) throw new Err('این نام کاربری تکراری است.', 409);
    const id = uid('u');
    await q('INSERT INTO users(id,name,username,pass_hash,role,perms) VALUES($1,$2,$3,$4,$5,$6)', [id, b.name, b.username.toLowerCase(), bcrypt.hashSync(b.password, 10), b.role === 'admin' ? 'admin' : 'cashier', (b.perms || []).join(',')]);
    await audit({ query: q }, req.user, 'user.create', 'user', id, { username: b.username.toLowerCase(), role: b.role === 'admin' ? 'admin' : 'cashier' });
    res.status(201).json({ id });
  }));
  app.patch('/api/users/:id', admin, wrap(async (req, res) => {
    const b = req.body, u = (await q('SELECT * FROM users WHERE id=$1', [req.params.id])).rows[0]; if (!u) throw new Err('کاربر یافت نشد.', 404);
    const role = b.role ? (b.role === 'admin' ? 'admin' : 'cashier') : u.role;
    if (u.role === 'admin' && role !== 'admin' && +(await q("SELECT COUNT(*) n FROM users WHERE role='admin'")).rows[0].n < 2) throw new Err('حداقل یک مدیر باید بماند.', 409);
    await q('UPDATE users SET name=$1, role=$2, perms=$3, pass_hash=$4, tv=tv+$5 WHERE id=$6', [b.name || u.name, role, b.perms ? b.perms.join(',') : u.perms, b.password ? bcrypt.hashSync(b.password, 10) : u.pass_hash, b.password ? 1 : 0, u.id]);
    await audit({ query: q }, req.user, 'user.update', 'user', u.id, { passwordReset: !!b.password, role });
    res.json({ ok: true });
  }));
  app.delete('/api/users/:id', admin, wrap(async (req, res) => {
    if (req.params.id === req.user.id) throw new Err('نمی‌توانید حساب خودتان را حذف کنید.', 409);
    const u = (await q('SELECT role FROM users WHERE id=$1', [req.params.id])).rows[0]; if (!u) throw new Err('کاربر یافت نشد.', 404);
    if (u.role === 'admin' && +(await q("SELECT COUNT(*) n FROM users WHERE role='admin'")).rows[0].n < 2) throw new Err('حداقل یک مدیر باید بماند.', 409);
    await q('DELETE FROM users WHERE id=$1', [req.params.id]); res.json({ ok: true });
  }));
};
