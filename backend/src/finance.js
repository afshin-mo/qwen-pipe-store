/* مالی: دستهٔ هزینهٔ قابل‌ویرایش، حذف هزینه، برداشت مدیر/مالک (جدا از هزینه) */
module.exports = (app, { q, tx, can, wrap, Err, uid, audit }) => {
  const DEFAULT_CATS = ['اجاره', 'حقوق', 'حمل و باربری', 'انرژی و قبوض', 'تعمیرات', 'سایر'];
  const ensureCats = async () => { if (!(await q('SELECT 1 FROM expense_categories LIMIT 1')).rowCount) for (const [i, n] of DEFAULT_CATS.entries()) await q('INSERT INTO expense_categories(id,name,sort) VALUES($1,$2,$3) ON CONFLICT DO NOTHING', ['xc-' + (i + 1), n, i + 1]); };
  module.exports.ensureCats = ensureCats;
  const name = v => String(v || '').replace(/\s+/g, ' ').trim();

  app.get('/api/expense-categories', can('reports'), wrap(async (req, res) => { await ensureCats(); res.json((await q('SELECT id,name FROM expense_categories ORDER BY sort,name')).rows); }));
  app.put('/api/expense-categories/:id', can('reports'), wrap(async (req, res) => {
    const n = name(req.body.name); if (!n || n.length > 40) throw new Err('نام دسته (حداکثر ۴۰ نویسه) الزامی است.');
    await tx(async c => {
      const old = (await c.query('SELECT name FROM expense_categories WHERE id=$1', [req.params.id])).rows[0];
      if ((await c.query('SELECT 1 FROM expense_categories WHERE name=$1 AND id<>$2', [n, req.params.id])).rowCount) throw new Err('این دسته قبلاً وجود دارد.', 409);
      if (old) { await c.query('UPDATE expense_categories SET name=$1 WHERE id=$2', [n, req.params.id]); if (old.name !== n) await c.query('UPDATE expenses SET cat=$1 WHERE cat=$2', [n, old.name]); }     // هزینه‌های قبلی هم‌نام می‌شوند
      else await c.query('INSERT INTO expense_categories(id,name,sort) VALUES($1,$2,(SELECT COALESCE(MAX(sort),0)+1 FROM expense_categories))', [req.params.id, n]);
      await audit(c, req.user, 'expcat.save', 'expense_category', req.params.id, { name: n, from: old ? old.name : null });
    });
    res.json({ ok: true });
  }));
  app.delete('/api/expense-categories/:id', can('reports'), wrap(async (req, res) => {
    await tx(async c => {
      const old = (await c.query('SELECT name FROM expense_categories WHERE id=$1', [req.params.id])).rows[0]; if (!old) return;
      if ((await c.query('SELECT 1 FROM expenses WHERE cat=$1 LIMIT 1', [old.name])).rowCount) throw new Err('برای این دسته هزینه ثبت شده؛ ابتدا نام آن را تغییر دهید یا هزینه‌ها را حذف کنید.', 409);
      await c.query('DELETE FROM expense_categories WHERE id=$1', [req.params.id]); await audit(c, req.user, 'expcat.delete', 'expense_category', req.params.id, { name: old.name });
    });
    res.json({ ok: true });
  }));
  /* ثبت هزینه (دستهٔ آزاد قبلی هم پذیرفته می‌شود؛ دستهٔ نامعتبر خودکار ساخته می‌شود) و حذف */
  app.delete('/api/expenses/:id', can('reports'), wrap(async (req, res) => {
    await tx(async c => { const e = (await c.query('DELETE FROM expenses WHERE id=$1 RETURNING cat,amount', [req.params.id])).rows[0]; if (e) await audit(c, req.user, 'expense.delete', 'expense', req.params.id, { cat: e.cat, amount: +e.amount }); });
    res.json({ ok: true });
  }));

  /* برداشت مالک: از سود نمی‌کاهد (هزینه نیست)؛ نقدینگی و «سود پس از برداشت» را کم می‌کند. فقط مدیر */
  app.get('/api/owner-draws', can('admin'), wrap(async (req, res) => res.json((await q('SELECT * FROM owner_draws ORDER BY ts DESC')).rows)));
  app.post('/api/owner-draws', can('admin'), wrap(async (req, res) => {
    const amount = Math.round(+req.body.amount), note = String(req.body.note || '').slice(0, 200), id = req.body.id && /^[\w-]{1,40}$/.test(req.body.id) ? req.body.id : uid('dr');
    if (!(amount > 0)) throw new Err('مبلغ برداشت نامعتبر است.');
    await tx(async c => { await c.query('INSERT INTO owner_draws(id,amount,note,user_id) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING', [id, amount, note, req.user.id]); await audit(c, req.user, 'draw.create', 'owner_draw', id, { amount, note }); });
    res.status(201).json({ id });
  }));
  app.delete('/api/owner-draws/:id', can('admin'), wrap(async (req, res) => {
    await tx(async c => { const d = (await c.query('DELETE FROM owner_draws WHERE id=$1 RETURNING amount', [req.params.id])).rows[0]; if (d) await audit(c, req.user, 'draw.delete', 'owner_draw', req.params.id, { amount: +d.amount }); });
    res.json({ ok: true });
  }));
};
