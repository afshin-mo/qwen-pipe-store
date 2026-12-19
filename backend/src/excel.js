/* ورود اکسل: اعتبارسنجی ردیف‌به‌ردیف (js/importer.js، همان کد پیش‌نمایش رابط) و ثبت ردیف‌های معتبر در یک تراکنش.
   POST /api/import/:kind  { rows:[{سرستون: مقدار}], dry:true|false, mode:'update'|'skip' } */
module.exports = (app, { q, tx, can, canAny, feat, wrap, Err, uid, express, audit }) => {
  const IMP = require('../../js/importer.js'), L = require('./lots');
  const perms = { products: can('catalog'), opening: can('stock'), purchase: can('stock'), customers: canAny('discount', 'catalog'), suppliers: canAny('stock', 'catalog') };
  const MAX = 5000;
  const gate = (req, res, next) => (perms[req.params.kind] ? perms[req.params.kind](req, res, next) : next(new Err('نوع فایل نامعتبر است.', 404)));
  const mov = (c, pid, qty, ref, note, user) => c.query('INSERT INTO stock_movements(product_id,type,qty,ref,note,user_id) VALUES($1,$2,$3,$4,$5,$6)', [pid, 'in', qty, ref, note, user.id]);

  async function context(c) {
    const a = async (sql) => (await c.query(sql)).rows;
    return { products: await a('SELECT id,code,stock,cat_id cat FROM products WHERE active'), categories: await a('SELECT id,name FROM categories'), customers: await a('SELECT id,name,phone FROM customers'), suppliers: await a('SELECT id,name FROM suppliers') };
  }
  const apply = {
    async products(c, res, user) {
      const cats = new Map((await c.query('SELECT id,name FROM categories')).rows.map(x => [IMP.key(x.name), x.id]));
      let tone = cats.size;
      for (const r of res) {
        if (r.errors.length || r.action === 'skip') continue; const d = r.d;
        let cat = null; if (d.cat) { const k = IMP.key(d.cat); if (!cats.has(k)) { const id = uid('c'); await c.query('INSERT INTO categories(id,name,tone) VALUES($1,$2,$3)', [id, d.cat, tone++ % 8]); cats.set(k, id); } cat = cats.get(k); }
        const cols = [d.code, d.name, d.brand, d.size, cat, d.unit, d.branch, d.min, d.trade, d.retail, d.loc];
        if (r.action === 'update') {
          const old = (await c.query('SELECT stock,cost FROM products WHERE id=$1', [d.id])).rows[0], cost = +old.stock > 0 ? +old.cost : d.cost;     // با FIFO بهای کالای دارای موجودی از لایه‌هاست
          await c.query('UPDATE products SET code=$2,name=$3,brand=$4,size=$5,cat_id=$6,unit=$7,branch=$8,min_stock=$9,trade=$10,retail=$11,location=$12,cost=$13,active=TRUE WHERE id=$1', [d.id, ...cols, cost]);
        } else {
          const id = uid('p');
          await c.query('INSERT INTO products(id,code,name,brand,size,cat_id,unit,branch,min_stock,trade,retail,location,cost,stock) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)', [id, ...cols, d.cost, d.stock || 0]);
          if (d.stock > 0) { await L.addLot(c, id, d.stock, d.cost, 'initial', 'موجودی اولیه'); await mov(c, id, d.stock, 'موجودی اولیه', 'ورود از اکسل', user); }
        }
      }
    },
    async opening(c, res, user) {
      for (const r of res) {
        if (r.errors.length) continue; const d = r.d;
        await c.query('UPDATE products SET stock = stock + $1 WHERE id=$2', [d.qty, d.pid]);
        await L.addLot(c, d.pid, d.qty, d.cost, 'initial', 'موجودی اولیه'); await L.recost(c, d.pid); await mov(c, d.pid, d.qty, 'موجودی اولیه', 'ورود از اکسل', user);
      }
    },
    async purchase(c, res, user) {
      for (const g of IMP.groupPurchases(res)) {
        const id = uid('pu'); let sum = 0; await c.query('INSERT INTO purchases(id,supplier_id,pay,total) VALUES($1,$2,$3,0)', [id, g.supplierId, g.pay]);
        for (const l of g.lines) {
          await c.query('UPDATE products SET stock = stock + $1 WHERE id=$2', [l.qty, l.productId]);
          await L.addLot(c, l.productId, l.qty, l.cost, 'purchase', id); await L.recost(c, l.productId);
          await c.query('INSERT INTO purchase_lines(purchase_id,product_id,qty,cost) VALUES($1,$2,$3,$4)', [id, l.productId, l.qty, l.cost]);
          await mov(c, l.productId, l.qty, id, 'خرید از تأمین‌کننده (اکسل)', user); sum += l.qty * l.cost;
        }
        sum = Math.round(sum);
        await c.query('UPDATE purchases SET total=$1 WHERE id=$2', [sum, id]);
        await c.query('UPDATE suppliers SET total = total + $1::bigint, balance = balance + $2::bigint WHERE id=$3', [sum, g.pay === 'credit' ? sum : 0, g.supplierId]);
        await audit(c, user, 'purchase.create', 'purchase', id, { supplierId: g.supplierId, pay: g.pay, total: sum, lines: g.lines.length, source: 'excel' });
      }
    },
    async customers(c, res) {
      for (const r of res) {
        if (r.errors.length || r.action === 'skip') continue; const d = r.d;
        if (r.action === 'update') await c.query('UPDATE customers SET name=$2,trade=$3,phone=$4,disc_pct=$5,debt_limit=$6 WHERE id=$1', [d.id, d.name, d.trade, d.phone, d.disc, d.limit]);
        else await c.query('INSERT INTO customers(id,name,trade,phone,disc_pct,debt_limit,debt) VALUES($1,$2,$3,$4,$5,$6,$7)', [uid('cu'), d.name, d.trade, d.phone, d.disc, d.limit, d.debt]);
      }
    },
    async suppliers(c, res) {
      for (const r of res) {
        if (r.errors.length || r.action === 'skip') continue; const d = r.d;
        if (r.action === 'update') await c.query('UPDATE suppliers SET name=$2,kind=$3,phone=$4 WHERE id=$1', [d.id, d.name, d.group, d.phone]);
        else await c.query('INSERT INTO suppliers(id,name,kind,phone,balance) VALUES($1,$2,$3,$4,$5)', [uid('su'), d.name, d.group, d.phone, d.balance]);
      }
    }
  };
  app.post('/api/import/:kind', feat('excel'), express.json({ limit: '12mb' }), gate, wrap(async (req, res) => {
    const kind = req.params.kind, rows = req.body.rows;
    if (!Array.isArray(rows) || !rows.length) throw new Err('فایل ردیفی ندارد.');
    if (rows.length > MAX) throw new Err('حداکثر ' + MAX + ' ردیف در هر بار.');
    const head = new Set(); rows.slice(0, 50).forEach(r => Object.keys(r || {}).forEach(h => head.add(h)));
    const miss = IMP.missingCols(kind, [...head]); if (miss.length) throw new Err('ستون‌های الزامی در فایل نیست: ' + miss.join('، '));
    const out = await tx(async c => {
      const results = IMP.validate(kind, rows, { ...(await context(c)), mode: req.body.mode });
      if (!req.body.dry) {
        await apply[kind](c, results, req.user);
        const s = IMP.summary(results); await audit(c, req.user, 'import.' + kind, 'import', null, { created: s.created, updated: s.updated, skipped: s.skipped, errors: s.errors });
      }
      return results;
    });
    res.json({ dry: !!req.body.dry, summary: IMP.summary(out), results: out.map(r => ({ n: r.n, action: r.action, errors: r.errors, warns: r.warns, name: r.d.name || r.d.code || r.d.supplier || '' })) });
  }));
  /* خروجی فاکتورهای خرید (هم‌قالب فایل ورود تا دوباره قابل‌بارگذاری باشد) */
  app.get('/api/purchases', canAny('stock', 'reports', 'checks'), feat('excel'), wrap(async (req, res) => {
    const from = req.query.from ? new Date(+req.query.from || req.query.from) : new Date(0), to = req.query.to ? new Date(+req.query.to || req.query.to) : new Date(Date.now() + 864e5);
    res.json((await q(`SELECT u.id, u.ts, u.pay, s.name supplier, p.code, p.name product, l.qty, l.cost FROM purchases u JOIN purchase_lines l ON l.purchase_id=u.id JOIN suppliers s ON s.id=u.supplier_id JOIN products p ON p.id=l.product_id
      WHERE u.ts >= $1 AND u.ts < $2 ORDER BY u.ts DESC, u.id LIMIT 20000`, [from, to])).rows.map(r => ({ id: r.id, ts: new Date(r.ts).getTime(), pay: r.pay, supplier: r.supplier, code: r.code, product: r.product, qty: +r.qty, cost: +r.cost })));
  }));
};
