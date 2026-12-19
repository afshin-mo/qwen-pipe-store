/* مدل دسترسی (تنها منبع حقیقت؛ رابط همین قواعد را در js/store.js تکرار می‌کند و سرور همیشه تصمیم‌گیرندهٔ نهایی است)
   دسترسی‌های پایه: pos discount stock catalog checks reports admin
   دسترسی‌های ترکیبی (مشتق): cost = دیدن قیمت خرید · profit = دیدن سود · trade = دیدن نرخ همکار */
const VIRTUAL = {
  cost: ['catalog', 'reports'],
  profit: ['reports'],
  trade: ['discount', 'catalog', 'reports'],
  sales: ['pos', 'reports', 'checks'],          // دیدن فاکتورها
  customers: ['pos', 'discount', 'checks', 'reports'],
  suppliers: ['stock', 'checks', 'reports'],
  moves: ['stock', 'catalog', 'reports']        // گردش انبار
};
/* فقط نقش admin «همه‌کاره» است؛ دسترسی admin در perms فقط کاربران/تنظیمات/پشتیبان را باز می‌کند */
const has = (u, p) => !!u && (u.role === 'admin' || (u.perms || []).includes(p) || (VIRTUAL[p] || []).some(x => (u.perms || []).includes(x)));
const hasAny = (u, ...ps) => ps.some(p => has(u, p));

/* خروجی GET /api/state را بر اساس دسترسی کاربر محدود می‌کند (پیش از ارسال به مرورگر) */
function filterState(s, u) {
  const c = p => has(u, p), o = { ...s };
  o.products = s.products.map(p => ({ ...p, cost: c('cost') ? p.cost : 0, trade: c('trade') ? p.trade : 0 }));
  o.customers = c('customers') ? s.customers : [];
  o.suppliers = c('suppliers') ? s.suppliers.map(x => (c('checks') || c('reports') ? x : { ...x, total: 0, balance: 0 })) : [];
  o.invoices = c('sales') ? s.invoices.map(i => (c('profit') ? i : { ...i, profit: 0, lines: i.lines.map(l => ({ ...l, cost: 0 })) })) : [];
  o.checks = c('checks') || c('reports') ? s.checks : [];
  o.payments = c('checks') || c('reports') ? s.payments : [];
  o.expenses = c('reports') ? s.expenses : [];
  o.expenseCats = c('reports') ? s.expenseCats : [];
  o.ownerDraws = c('admin') ? s.ownerDraws : [];
  o.smsReady = c('checks') || c('reports') ? s.smsReady : false;
  o.movements = c('moves') ? s.movements : [];
  o.users = c('admin') ? s.users : s.users.map(x => (x.id === u.id ? x : { id: x.id, name: x.name, username: '', role: '', perms: [], lastLogin: null }));
  return o;
}
module.exports = { has, hasAny, filterState, VIRTUAL };
