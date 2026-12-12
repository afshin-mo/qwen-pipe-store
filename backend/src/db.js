const fs = require('fs'), path = require('path');
let pool;
if (process.env.PG_MEM) {                       // فقط برای تست سریع بدون نصب PostgreSQL
  const { newDb } = require('pg-mem'); pool = new (newDb().adapters.createPg().Pool)();
} else {
  const { Pool } = require('pg'); pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.PGSSL === '1' ? { rejectUnauthorized: false } : undefined, max: +(process.env.PG_POOL || 10) });
}
const q = (t, p) => pool.query(t, p);
async function tx(fn) {                          // تراکنش: یا همه‌چیز ثبت می‌شود یا هیچ‌چیز
  const c = await pool.connect();
  try { await c.query('BEGIN'); const r = await fn(c); await c.query('COMMIT'); return r; }
  catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; } finally { c.release(); }
}
const migrate = () => q(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
module.exports = { q, tx, migrate };
