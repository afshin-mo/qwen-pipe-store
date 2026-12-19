/* گزارش‌های تفصیلی: سود و زیان (FIFO) و گزارش جامع فاکتورها. همه داخل context فروشگاه اجرا می‌شوند (RLS).
   تعریف‌ها: فروش ناخالص = جمع ردیف‌ها · تخفیف = خودکار + نقدی · فروش خالص = ناخالص − تخفیف (بدون مالیات) · بهای تمام‌شده = جمع cogs ردیف‌ها (FIFO)
   سود ناخالص = فروش خالص − بهای تمام‌شده · سود خالص = سود ناخالص − هزینه‌ها. فقط فاکتورهای «نهایی»؛ لغو/برگشتی جدا نمایش داده می‌شود. */
module.exports = (app, { q, can, canAny, feat, wrap, Err, P }) => {
  const N = v => +v || 0, range = req => {
    const from = req.query.from ? new Date(+req.query.from || req.query.from) : new Date(0), to = req.query.to ? new Date(+req.query.to || req.query.to) : new Date('2999-01-01');
    if (isNaN(from) || isNaN(to)) throw new Err('بازهٔ زمانی نامعتبر است.'); return [from, to];            // to انتهای بازه (خودش شامل نیست)
  };
  const NET = '(i.sub - i.auto_disc - i.disc)';
  const group = async (sql, p) => (await q(sql, p)).rows.map(r => {
    const net = Math.round(N(r.net)), cogs = N(r.cogs), profit = net - cogs;
    return { id: r.id, name: r.name, code: r.code, invoices: N(r.invoices), qty: N(r.qty), gross: Math.round(N(r.gross)), net, cogs, profit, margin: net ? Math.round(profit * 1000 / net) / 10 : 0 };
  });
  const lineBase = `FROM invoice_lines l JOIN invoices i ON i.id = l.invoice_id LEFT JOIN products p ON p.id = l.product_id WHERE i.status='final' AND i.ts >= $1 AND i.ts < $2`;
  const netLine = `l.price * l.qty * ${NET}::numeric / NULLIF(i.sub, 0)`;

  app.get('/api/reports/pnl', can('reports'), wrap(async (req, res) => {
    const [from, to] = range(req), p = [from, to];
    const s = (await q(`SELECT COUNT(*) n, COALESCE(SUM(i.sub),0) gross, COALESCE(SUM(i.auto_disc),0) auto, COALESCE(SUM(i.disc),0) manual, COALESCE(SUM(i.vat),0) vat, COALESCE(SUM(i.total),0) total, COALESCE(SUM(i.returned_amount),0) partial,
      COALESCE(SUM((SELECT SUM(l.cogs) FROM invoice_lines l WHERE l.invoice_id = i.id)),0) cogs FROM invoices i WHERE i.status='final' AND i.ts >= $1 AND i.ts < $2`, p)).rows[0];
    const other = (await q(`SELECT status, COUNT(*) n, COALESCE(SUM(total),0) total FROM invoices i WHERE i.status IN ('cancelled','returned') AND i.ts >= $1 AND i.ts < $2 GROUP BY status`, p)).rows;
    const exp = (await q('SELECT cat, COALESCE(SUM(amount),0) amount, COUNT(*) n FROM expenses WHERE ts >= $1 AND ts < $2 GROUP BY cat ORDER BY SUM(amount) DESC', p)).rows.map(r => ({ cat: r.cat, amount: N(r.amount), count: N(r.n) }));
    const dr = P.has(req.user, 'admin') ? (await q('SELECT COALESCE(SUM(amount),0) v, COUNT(*) n FROM owner_draws WHERE ts >= $1 AND ts < $2', p)).rows[0] : { v: 0, n: 0 };   // برداشت مالک هزینه نیست؛ فقط به «سود پس از برداشت» اثر دارد
    const gross = N(s.gross), discounts = N(s.auto) + N(s.manual), net = gross - discounts, cogs = N(s.cogs), gp = net - cogs, expTotal = exp.reduce((a, x) => a + x.amount, 0);
    const info = st => { const r = other.find(x => x.status === st); return { count: r ? N(r.n) : 0, total: r ? N(r.total) : 0 }; };
    const daily = (await q(`SELECT to_char(i.ts, 'YYYY-MM-DD') AS day, COUNT(*) invoices, SUM(${NET}) net, SUM((SELECT SUM(l.cogs) FROM invoice_lines l WHERE l.invoice_id = i.id)) cogs FROM invoices i WHERE i.status='final' AND i.ts >= $1 AND i.ts < $2 GROUP BY 1 ORDER BY 1`, p)).rows
      .map(r => ({ day: r.day, invoices: N(r.invoices), net: N(r.net), cogs: N(r.cogs), profit: N(r.net) - N(r.cogs) }));
    res.json({
      period: { from, to },
      summary: { invoices: N(s.n), gross, autoDiscount: N(s.auto), manualDiscount: N(s.manual), discounts, net, vat: N(s.vat), total: N(s.total), cogs, grossProfit: gp, margin: net ? Math.round(gp * 1000 / net) / 10 : 0,
        partialReturns: N(s.partial), returnedInvoices: info('returned'), cancelledInvoices: info('cancelled'), expenses: { total: expTotal, byCat: exp }, netProfit: gp - expTotal, ownerDraws: N(dr.v), drawCount: N(dr.n), retained: gp - expTotal - N(dr.v) },
      daily,
      byProduct: await group(`SELECT l.product_id id, MAX(p.code) code, MAX(l.name) name, COUNT(DISTINCT i.id) invoices, SUM(l.qty) qty, SUM(l.price*l.qty) gross, SUM(${netLine}) net, SUM(l.cogs) cogs ${lineBase} GROUP BY l.product_id ORDER BY SUM(${netLine}) DESC LIMIT 300`, p),
      byCategory: await group(`SELECT COALESCE(c.id,'-') id, COALESCE(MAX(c.name),'بدون دسته') name, COUNT(DISTINCT i.id) invoices, SUM(l.qty) qty, SUM(l.price*l.qty) gross, SUM(${netLine}) net, SUM(l.cogs) cogs FROM invoice_lines l JOIN invoices i ON i.id = l.invoice_id LEFT JOIN products p ON p.id = l.product_id LEFT JOIN categories c ON c.id = p.cat_id WHERE i.status='final' AND i.ts >= $1 AND i.ts < $2 GROUP BY c.id ORDER BY SUM(${netLine}) DESC`, p),
      byCustomer: await group(`SELECT COALESCE(i.customer_id,'-') id, MAX(i.customer_name) name, COUNT(DISTINCT i.id) invoices, SUM(l.qty) qty, SUM(l.price*l.qty) gross, SUM(${netLine}) net, SUM(l.cogs) cogs ${lineBase} GROUP BY i.customer_id ORDER BY SUM(${netLine}) DESC LIMIT 200`, p),
      bySeller: await group(`SELECT COALESCE(i.user_id,'-') id, COALESCE(MAX(u.name),'نامشخص') name, COUNT(DISTINCT i.id) invoices, SUM(l.qty) qty, SUM(l.price*l.qty) gross, SUM(${netLine}) net, SUM(l.cogs) cogs FROM invoice_lines l JOIN invoices i ON i.id = l.invoice_id LEFT JOIN users u ON u.id = i.user_id WHERE i.status='final' AND i.ts >= $1 AND i.ts < $2 GROUP BY i.user_id ORDER BY SUM(${netLine}) DESC`, p)
    });
  }));

  /* گزارش جامع فاکتورها (قابلیت reports_pro) */
  app.get('/api/reports/invoices', can('reports'), feat('reports_pro'), wrap(async (req, res) => {
    const [from, to] = range(req), p = [from, to], c = ['i.ts >= $1', 'i.ts < $2'], Q = req.query;
    const add = (sql, v) => { p.push(v); c.push(sql.replace('?', '$' + p.length)); };
    if (Q.q) add("(LOWER(i.customer_name) LIKE ? OR LOWER(i.no) LIKE ? OR LOWER(COALESCE(i.note,'')) LIKE ?)".replace(/\?/g, '$' + (p.length + 1)), '%' + String(Q.q).toLowerCase().replace(/[%_]/g, '') + '%');
    if (Q.status) add('i.status = ?', Q.status); if (Q.payment) add('i.payment = ?', Q.payment); if (Q.customer) add('i.customer_id = ?', Q.customer); if (Q.user) add('i.user_id = ?', Q.user);
    if (Q.product) add('EXISTS (SELECT 1 FROM invoice_lines l WHERE l.invoice_id = i.id AND l.product_id = ?)', Q.product);
    if (Q.category) add('EXISTS (SELECT 1 FROM invoice_lines l JOIN products pr ON pr.id = l.product_id WHERE l.invoice_id = i.id AND pr.cat_id = ?)', Q.category);
    if (Q.min !== undefined && Q.min !== '') add('i.total >= ?', Math.round(+Q.min || 0)); if (Q.max !== undefined && Q.max !== '') add('i.total <= ?', Math.round(+Q.max || 0));
    const where = 'WHERE ' + c.join(' AND '), cogsSql = '(SELECT COALESCE(SUM(l.cogs),0) FROM invoice_lines l WHERE l.invoice_id = i.id)';
    const t = (await q(`SELECT COUNT(*) n, COALESCE(SUM(i.sub),0) sub, COALESCE(SUM(i.auto_disc + i.disc),0) disc, COALESCE(SUM(i.vat),0) vat, COALESCE(SUM(i.total),0) total, COALESCE(SUM(${cogsSql}),0) cogs, COALESCE(SUM(i.profit),0) profit FROM invoices i ${where}`, p)).rows[0];
    const totals = { count: N(t.n), gross: N(t.sub), discounts: N(t.disc), net: N(t.sub) - N(t.disc), vat: N(t.vat), total: N(t.total), cogs: N(t.cogs), profit: N(t.profit) };
    const sort = { ts: 'i.ts', total: 'i.total', profit: 'i.profit', customer: 'i.customer_name', no: 'i.no' }[Q.sort] || 'i.ts', dir = Q.dir === 'asc' ? 'ASC' : 'DESC';
    const exportAll = Q.export === '1', size = exportAll ? 5000 : Math.min(200, Math.max(1, +Q.size || 25)), page = Math.max(1, +Q.page || 1);
    const rows = (await q(`SELECT i.id, i.no, i.ts, i.customer_id, i.customer_name, i.payment, i.status, i.sub, i.auto_disc, i.disc, i.vat, i.total, i.profit, i.returned_amount, i.partial, i.note, u.name seller, ${cogsSql} cogs,
      (SELECT COUNT(*) FROM invoice_lines l WHERE l.invoice_id = i.id) lines FROM invoices i LEFT JOIN users u ON u.id = i.user_id ${where} ORDER BY ${sort} ${dir}, i.id LIMIT ${size} OFFSET ${exportAll ? 0 : (page - 1) * size}`, p)).rows
      .map(r => ({ ...r, ts: new Date(r.ts).getTime(), sub: N(r.sub), auto_disc: N(r.auto_disc), disc: N(r.disc), vat: N(r.vat), total: N(r.total), profit: N(r.profit), cogs: N(r.cogs), lines: N(r.lines), returned_amount: N(r.returned_amount) }));
    res.json({ rows, total: totals.count, page, size, totals });
  }));

  /* جزئیات یک فاکتور: ردیف‌ها، و (با دسترسی سود) بهای تمام‌شده و لایه‌های FIFO مصرف‌شده */
  app.get('/api/invoices/:id/detail', canAny('reports', 'pos'), wrap(async (req, res) => {
    const i = (await q('SELECT i.*, u.name seller FROM invoices i LEFT JOIN users u ON u.id = i.user_id WHERE i.id=$1', [req.params.id])).rows[0]; if (!i) throw new Err('فاکتور یافت نشد.', 404);
    const prof = P.has(req.user, 'profit');
    const lines = (await q('SELECT l.*, p.code FROM invoice_lines l LEFT JOIN products p ON p.id = l.product_id WHERE l.invoice_id=$1 ORDER BY l.id', [i.id])).rows;
    const cons = prof ? (await q('SELECT k.line_id, k.qty, k.unit_cost, s.source, s.ref, s.ts FROM lot_consumptions k LEFT JOIN stock_lots s ON s.id = k.lot_id WHERE k.line_id = ANY($1::int[]) ORDER BY k.id', [lines.map(l => l.id)])).rows : [];
    res.json({ id: i.id, no: i.no, ts: new Date(i.ts).getTime(), customer: i.customer_name, seller: i.seller, payment: i.payment, status: i.status, sub: N(i.sub), autoDisc: N(i.auto_disc), disc: N(i.disc), vat: N(i.vat), total: N(i.total), profit: prof ? N(i.profit) : null, returned: N(i.returned_amount), note: i.note || '',
      lines: lines.map(l => ({ id: l.id, code: l.code, name: l.name, unit: l.unit, qty: N(l.qty), baseQty: N(l.base_qty), price: N(l.price), amount: Math.round(N(l.price) * N(l.qty)),
        cogs: prof ? N(l.cogs) : null, lots: cons.filter(k => k.line_id === l.id).map(k => ({ qty: N(k.qty), unitCost: N(k.unit_cost), source: k.source || 'بدون لایه', ref: k.ref, ts: k.ts ? new Date(k.ts).getTime() : null })) })) });
  }));
};
