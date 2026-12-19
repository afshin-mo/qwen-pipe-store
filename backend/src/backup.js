/* پشتیبان‌گیری و بازیابی کامل دیتابیس به‌صورت JSON + نسخه‌های خودکار روی دیسک */
const fs = require('fs'), path = require('path');
const { q, tx, withTenant, asSystem, currentTenant } = require('./db');
const TABLES = ['users', 'categories', 'settings', 'counters', 'customers', 'suppliers', 'products', 'invoices', 'invoice_lines', 'stock_lots', 'lot_consumptions', 'stock_movements', 'purchases', 'purchase_lines', 'checks', 'payments', 'expenses', 'expense_categories', 'owner_draws', 'sms_log', 'branding', 'audit_log'];
const SERIAL = ['invoice_lines', 'stock_lots', 'lot_consumptions', 'stock_movements', 'purchase_lines', 'sms_log', 'audit_log'];
const BASE = () => (process.env.BACKUP_DIR === undefined ? path.join(__dirname, '..', 'backups') : process.env.BACKUP_DIR);
const DIR = () => (BASE() ? path.join(BASE(), currentTenant() || 'none') : '');          // هر فروشگاه پوشهٔ جدا
const KEEP = () => +(process.env.BACKUP_KEEP || 14);
const NAME = /^backup-[\w.-]+\.json$/;

async function dump() {
  const tables = {};
  for (const t of TABLES) tables[t] = (await q(`SELECT * FROM ${t}` + (SERIAL.includes(t) ? ' ORDER BY id' : ''))).rows.map(({ tenant_id, ...r }) => r);     // RLS فقط ردیف‌های همین فروشگاه را می‌دهد
  return { format: 'tasisatyar-backup', version: 1, createdAt: new Date().toISOString(), tables };
}

async function restore(data) {
  if (!data || data.format !== 'tasisatyar-backup' || data.version !== 1 || !data.tables) throw Object.assign(new Error('فایل پشتیبان معتبر نیست.'), { status: 400 });
  for (const t of ['users', 'products', 'invoices']) if (!Array.isArray(data.tables[t])) throw Object.assign(new Error('جدول «' + t + '» در فایل نیست.'), { status: 400 });
  if (!data.tables.users.some(u => u.role === 'admin')) throw Object.assign(new Error('فایل پشتیبان مدیر ندارد؛ بازیابی بعدش دسترسی را قفل می‌کرد.'), { status: 400 });
  await tx(async c => {
    for (const t of [...TABLES].reverse()) await c.query(`DELETE FROM ${t}`);
    const idmap = {};                                                      // شناسهٔ جدید جدول‌های شمارنده‌دار (مصرف لایه‌ها به ردیف فاکتور و لایه ارجاع دارد)
    for (const t of TABLES) {
      for (const r of data.tables[t] || []) {
        const row = { ...r };
        if (t === 'lot_consumptions') {
          row.line_id = (idmap.invoice_lines || {})[r.line_id]; row.lot_id = r.lot_id == null ? null : (idmap.stock_lots || {})[r.lot_id];
          if (!row.line_id) continue;
        }
        const serial = SERIAL.includes(t), cols = Object.keys(row).filter(k => k !== 'tenant_id' && !(serial && k === 'id'));     // tenant_id را دیتابیس می‌گذارد؛ شناسهٔ شمارنده‌دار را هم دیتابیس
        if (!cols.length) continue;
        if (cols.some(k => !/^[a-z_]+$/.test(k))) throw Object.assign(new Error('ساختار فایل نامعتبر است.'), { status: 400 });
        const res = await c.query(`INSERT INTO ${t}(${cols.join(',')}) VALUES(${cols.map((k, i) => '$' + (i + 1)).join(',')})${serial ? ' RETURNING id' : ''}`, cols.map(k => row[k]));
        if (serial) (idmap[t] = idmap[t] || {})[r.id] = res.rows[0].id;
      }
    }
    await c.query('UPDATE invoice_lines SET cogs = ROUND(cost * base_qty) WHERE cogs = 0');      // پشتیبان‌های قدیمی cogs ندارند
    await require('./lots').reconcile(c);                                    // پشتیبان‌های قبل از FIFO لایه ندارند؛ موجودی کالا به لایه تبدیل می‌شود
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
function schedule() {                                                      // هر ساعت بررسی؛ برای هر فروشگاه فعال اگر آخرین نسخه قدیمی‌تر از ۲۴ ساعت بود نسخهٔ جدید
  if (!BASE()) return;
  const tick = () => asSystem(async () => (await q("SELECT id FROM tenants WHERE status='active'")).rows.map(r => r.id)).then(ids => Promise.all(ids.map(id => withTenant(id, async () => {
    const l = list()[0]; if (!l || Date.now() - l.mtime > 864e5) console.log('backup', id, await save('auto'));
  }).catch(e => console.error('backup failed', id, e.message))))).catch(e => console.error('backup tick failed', e.message));
  tick(); setInterval(tick, 36e5).unref();
}
module.exports = { dump, restore, save, list, file, schedule };
