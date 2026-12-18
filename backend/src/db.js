/* لایهٔ دیتابیس چندمستاجری.
   هر query در یک context اجرا می‌شود (AsyncLocalStorage):
   • withTenant(id, fn): تراکنش با SET LOCAL ROLE ty_app و app.tenant_id → RLS خود PostgreSQL فقط ردیف‌های همین فروشگاه را می‌دهد
   • asSystem(fn): بدون RLS (فقط برای ورود، پنل پلتفرم، مهاجرت، زمان‌بند پشتیبان)
   بدون context هر query خطا می‌دهد (پیش‌فرض بسته) تا فراموش شدن فیلتر فروشگاه ممکن نباشد. */
const fs = require('fs'), path = require('path');
const { AsyncLocalStorage } = require('async_hooks');
const { Pool } = require('pg');
const als = new AsyncLocalStorage();
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.PGSSL === '1' ? { rejectUnauthorized: false } : undefined, max: +(process.env.PG_POOL || 10) });
const TID = /^t-[a-z0-9_-]{1,40}$/;

const ctx = () => { const c = als.getStore(); if (!c) throw new Error('دسترسی به دیتابیس بدون context فروشگاه/سیستم'); return c; };
const scopeSql = tid => { if (!TID.test(String(tid))) throw new Error('شناسهٔ فروشگاه نامعتبر'); return `BEGIN; SET LOCAL ROLE ty_app; SELECT set_config('app.tenant_id', '${tid}', true)`; };

async function q(text, params) {
  const c = ctx(); if (c.system) return pool.query(text, params);
  const cl = await pool.connect();
  try { await cl.query(scopeSql(c.tid)); const r = await cl.query(text, params); await cl.query('COMMIT'); return r; }
  catch (e) { await cl.query('ROLLBACK').catch(() => {}); throw e; } finally { cl.release(); }
}
async function tx(fn) {                          // تراکنش: یا همه‌چیز ثبت می‌شود یا هیچ‌چیز
  const c = ctx(), cl = await pool.connect();
  try {
    await cl.query(c.system ? 'BEGIN' : scopeSql(c.tid)); const r = await fn(cl);
    const done = await cl.query('COMMIT');
    if (done.command === 'ROLLBACK') throw new Error('تراکنش به‌دلیل خطای قبلی (که گرفته شده بود) برگشت خورد');   // COMMIT روی تراکنش خراب بی‌صدا ROLLBACK می‌شود
    return r;
  }
  catch (e) { await cl.query('ROLLBACK').catch(() => {}); throw e; } finally { cl.release(); }
}
const withTenant = (tid, fn) => { if (!TID.test(String(tid))) throw new Error('شناسهٔ فروشگاه نامعتبر'); return als.run({ tid }, fn); };
const asSystem = fn => als.run({ system: true }, fn);
const currentTenant = () => { const c = als.getStore(); return c && c.tid; };

/* مهاجرت‌های نسخه‌دار (هر کدام یک‌بار، داخل تراکنش، با قفل مشورتی برای چند نمونه) */
async function migrate() {
  const dir = path.join(__dirname, 'migrations'), cl = await pool.connect();
  try {
    await cl.query('SELECT pg_advisory_lock(727274)');
    await cl.query('CREATE TABLE IF NOT EXISTS schema_migrations (version INT PRIMARY KEY, name TEXT, applied_at TIMESTAMP NOT NULL DEFAULT now())');
    const done = new Set((await cl.query('SELECT version FROM schema_migrations')).rows.map(r => r.version));
    for (const f of fs.readdirSync(dir).filter(x => /^\d+_.*\.sql$/.test(x)).sort()) {
      const v = +f.split('_')[0]; if (done.has(v)) continue;
      try { await cl.query('BEGIN'); await cl.query(fs.readFileSync(path.join(dir, f), 'utf8')); await cl.query('INSERT INTO schema_migrations(version,name) VALUES($1,$2)', [v, f]); await cl.query('COMMIT'); console.log('migration applied:', f); }
      catch (e) { await cl.query('ROLLBACK').catch(() => {}); throw new Error('مهاجرت ' + f + ' ناموفق: ' + e.message); }
    }
  } finally { await cl.query('SELECT pg_advisory_unlock(727274)').catch(() => {}); cl.release(); }
}
const resetForTests = async () => { if (process.env.NODE_ENV === 'production') throw new Error('RESET در production ممنوع است'); await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;'); };
module.exports = { q, tx, migrate, withTenant, asSystem, currentTenant, resetForTests, pool };
