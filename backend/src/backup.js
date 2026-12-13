/* پشتیبان‌گیری و بازیابی کامل دیتابیس به‌صورت JSON + نسخه‌های خودکار روی دیسک */
const fs = require('fs'), path = require('path');
const { q, tx } = require('./db');
const TABLES = ['users', 'categories', 'settings', 'counters', 'customers', 'suppliers', 'products', 'invoices', 'invoice_lines', 'stock_movements', 'purchases', 'purchase_lines', 'checks', 'payments', 'expenses', 'audit_log'];
const SERIAL = ['invoice_lines', 'stock_movements', 'purchase_lines', 'audit_log'];
const DIR = () => (process.env.BACKUP_DIR === undefined ? path.join(__dirname, '..', 'backups') : process.env.BACKUP_DIR);
const KEEP = () => +(process.env.BACKUP_KEEP || 14);
const NAME = /^backup-[\w.-]+\.json$/;

async function dump() {
  const tables = {};
  for (const t of TABLES) tables[t] = (await q(`SELECT * FROM ${t}`)).rows;
  return { format: 'tasisatyar-backup', version: 1, createdAt: new Date().toISOString(), tables };
}

async function restore(data) {
  if (!data || data.format !== 'tasisatyar-backup' || data.version !== 1 || !data.tables) throw Object.assign(new Error('فایل پشتیبان معتبر نیست.'), { status: 400 });
  for (const t of ['users', 'products', 'invoices']) if (!Array.isArray(data.tables[t])) throw Object.assign(new Error('جدول «' + t + '» در فایل نیست.'), { status: 400 });
  if (!data.tables.users.some(u => u.role === 'admin')) throw Object.assign(new Error('فایل پشتیبان مدیر ندارد؛ بازیابی بعدش دسترسی را قفل می‌کرد.'), { status: 400 });
  await tx(async c => {
    for (const t of [...TABLES].reverse()) await c.query(`DELETE FROM ${t}`);
    const counts = {};
    for (const t of TABLES) {
      const rows = data.tables[t] || []; counts[t] = rows.length;
      for (const r of rows) {
        const cols = Object.keys(r); if (!cols.length) continue;
        if (cols.some(k => !/^[a-z_]+$/.test(k))) throw Object.assign(new Error('ساختار فایل نامعتبر است.'), { status: 400 });
        await c.query(`INSERT INTO ${t}(${cols.join(',')}) VALUES(${cols.map((k, i) => '$' + (i + 1)).join(',')})`, cols.map(k => r[k]));
      }
    }
    for (const t of SERIAL) {                                              // شمارندهٔ شناسه‌های خودکار بعد از بازیابی
      try { await c.query(`SELECT setval(pg_get_serial_sequence('${t}','id'), COALESCE((SELECT MAX(id) FROM ${t}), 0) + 1, false)`); } catch (e) { /* محیط تست بدون sequence */ }
    }
  });
}

/* ---- نسخه‌های خودکار روی دیسک ---- */
const list = () => { const d = DIR(); if (!d || !fs.existsSync(d)) return []; return fs.readdirSync(d).filter(f => NAME.test(f)).map(f => ({ name: f, size: fs.statSync(path.join(d, f)).size, mtime: fs.statSync(path.join(d, f)).mtimeMs })).sort((a, b) => b.mtime - a.mtime); };
async function save(tag = '') {
  const d = DIR(); if (!d) return null;
  fs.mkdirSync(d, { recursive: true });
  const name = `backup-${new Date().toISOString().replace(/[:.]/g, '-')}${tag ? '-' + tag : ''}.json`;
  fs.writeFileSync(path.join(d, name), JSON.stringify(await dump()));
  list().slice(KEEP()).forEach(f => fs.unlinkSync(path.join(d, f.name)));      // فقط آخرین N نسخه
  return name;
}
const file = name => { if (!NAME.test(name)) return null; const f = path.join(DIR(), name); return fs.existsSync(f) ? f : null; };
function schedule() {                                                      // هر ساعت بررسی؛ اگر آخرین نسخه قدیمی‌تر از ۲۴ ساعت بود نسخهٔ جدید
  if (!DIR()) return;
  const tick = () => { const l = list()[0]; if (!l || Date.now() - l.mtime > 864e5) save('auto').then(n => console.log('backup', n)).catch(e => console.error('backup failed', e.message)); };
  tick(); setInterval(tick, 36e5).unref();
}
module.exports = { dump, restore, save, list, file, schedule };
