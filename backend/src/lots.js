/* بهای تمام‌شده به روش FIFO (اولین ورود، اولین فروش). همهٔ توابع داخل تراکنش (c) صدا زده می‌شوند. مقدارها بر حسب «واحد پایه». */
const r3 = n => Math.round(n * 1000) / 1000, R = n => Math.round(n);

const addLot = (c, pid, qty, unitCost, source, ref) =>
  c.query('INSERT INTO stock_lots(product_id,source,ref,qty_in,qty_left,unit_cost) VALUES($1,$2,$3,$4,$4,$5)', [pid, source, ref || null, r3(qty), R(unitCost)]);

/* قیمت فعلی کالا = میانگین موزون «لایه‌های باقی‌مانده» (ارزش موجودی = تعداد × همین قیمت)؛ اگر موجودی صفر شد آخرین مقدار می‌ماند */
async function recost(c, pid) {
  const r = (await c.query('SELECT COALESCE(SUM(qty_left),0) q, COALESCE(SUM(qty_left*unit_cost),0) v FROM stock_lots WHERE product_id=$1 AND qty_left>0', [pid])).rows[0];
  if (+r.q > 0) await c.query('UPDATE products SET cost=$1 WHERE id=$2', [R(r.v / r.q), pid]);
}

/* مصرف FIFO؛ اگر lineId داده شود، مصرف هر لایه ثبت می‌شود (برای مرجوعی دقیق). برمی‌گرداند: بهای تمام‌شدهٔ کل (تومان) */
async function consume(c, pid, qty, lineId) {
  let need = r3(qty), cogs = 0;
  const lots = (await c.query('SELECT id,qty_left,unit_cost FROM stock_lots WHERE product_id=$1 AND qty_left>0 ORDER BY ts,id FOR UPDATE', [pid])).rows;
  for (const l of lots) {
    if (need <= 0) break;
    const take = Math.min(need, +l.qty_left);
    await c.query('UPDATE stock_lots SET qty_left = qty_left - $1 WHERE id=$2', [take, l.id]);
    if (lineId) await c.query('INSERT INTO lot_consumptions(line_id,lot_id,qty,unit_cost) VALUES($1,$2,$3,$4)', [lineId, l.id, take, l.unit_cost]);
    cogs += take * l.unit_cost; need = r3(need - take);
  }
  if (need > 0.0005) {                                   // لایه‌ها کم بودند (ناهماهنگی قدیمی): با بهای فعلی کالا حساب و بدون لایه ثبت می‌شود
    const p = (await c.query('SELECT cost FROM products WHERE id=$1', [pid])).rows[0];
    if (lineId) await c.query('INSERT INTO lot_consumptions(line_id,lot_id,qty,unit_cost) VALUES($1,NULL,$2,$3)', [lineId, need, p.cost]);
    cogs += need * p.cost;
  }
  return R(cogs);
}

/* برگشت کالا به لایه‌هایی که از آن‌ها فروخته شده؛ آخرین لایهٔ مصرف‌شده اول (LIFO در برگشت). برمی‌گرداند: بهای تمام‌شدهٔ برگشتی */
async function restoreLine(c, lineId, backQty) {
  let rem = r3(backQty), back = 0;
  const cons = (await c.query('SELECT id,lot_id,qty,unit_cost FROM lot_consumptions WHERE line_id=$1 ORDER BY id DESC', [lineId])).rows;
  let pid = null;
  for (const k of cons) {
    if (rem <= 0) break;
    const r = Math.min(rem, +k.qty);
    if (k.lot_id) await c.query('UPDATE stock_lots SET qty_left = qty_left + $1 WHERE id=$2', [r, k.lot_id]);
    else {                                               // مصرف بدون لایه: برگشت به‌صورت لایهٔ تازه با همان بها
      pid = pid || (await c.query('SELECT product_id FROM invoice_lines WHERE id=$1', [lineId])).rows[0].product_id;
      await addLot(c, pid, r, k.unit_cost, 'return', 'برگشت');
    }
    if (r >= +k.qty - 0.0005) await c.query('DELETE FROM lot_consumptions WHERE id=$1', [k.id]); else await c.query('UPDATE lot_consumptions SET qty = qty - $1 WHERE id=$2', [r, k.id]);
    back += r * k.unit_cost; rem = r3(rem - r);
  }
  return R(back);
}

/* تطبیق: جمع لایه‌ها باید با موجودی کالا برابر باشد (ورود داده/بازیابی پشتیبان قدیمی/ناهماهنگی). کمبود لایه → لایهٔ جدید؛ اضافه → کسر FIFO */
async function reconcile(c) {
  const rows = (await c.query('SELECT p.id, p.stock, p.cost, COALESCE((SELECT SUM(qty_left) FROM stock_lots l WHERE l.product_id=p.id),0) lots FROM products p')).rows;
  for (const p of rows) {
    const diff = r3(+p.stock - +p.lots);
    if (diff > 0.0005) await addLot(c, p.id, diff, p.cost, 'reconcile', 'تطبیق موجودی');
    else if (diff < -0.0005) await consume(c, p.id, -diff, null);
    if (Math.abs(diff) > 0.0005) await recost(c, p.id);
  }
}
module.exports = { addLot, recost, consume, restoreLine, reconcile };
