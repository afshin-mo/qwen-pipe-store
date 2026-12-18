/* فروشگاه‌ها (tenant): قابلیت‌ها، پلن‌ها، کش کوتاه‌مدت وضعیت */
const { q, asSystem } = require('./db');
/* هر قابلیت قابل فعال/غیرفعال است. قابلیت جدید = یک خط اینجا + gate در بک‌اند (feat) + data-feature در رابط */
const FEATURES = { audit: 'گزارش فعالیت', excel: 'ورود و خروج اکسل', club: 'باشگاه تاسیسات‌کاران (گزارش ریز)', sms: 'پیامک', branding: 'لوگو و سربرگ', reports_pro: 'گزارش‌های پیشرفتهٔ فاکتور' };
const PLANS = { starter: ['audit'], pro: ['audit', 'excel', 'club', 'reports_pro'], business: Object.keys(FEATURES) };
const normFeatures = f => Object.fromEntries(Object.keys(FEATURES).map(k => [k, !!(f && f[k])]));
const parse = r => r && { id: r.id, slug: r.slug, name: r.name, status: r.status, plan: r.plan, expires_at: r.expires_at, created_at: r.created_at, features: normFeatures((() => { try { return JSON.parse(r.features); } catch { return {}; } })()) };
const active = t => !!t && t.status === 'active' && (!t.expires_at || new Date(t.expires_at) > new Date());

const cache = new Map();                            // tid → { t, ts }  (۱۰ ثانیه؛ با هر تغییر پلتفرم پاک می‌شود)
let multiC = { v: false, ts: 0 };
const invalidate = tid => { multiC = { v: false, ts: 0 }; return tid ? cache.delete(tid) : cache.clear(); };
const get = tid => asSystem(async () => {
  const hit = cache.get(tid); if (hit && Date.now() - hit.ts < 1e4) return hit.t;
  const t = parse((await q('SELECT * FROM tenants WHERE id=$1', [tid])).rows[0]); cache.set(tid, { t, ts: Date.now() }); return t;
});
const bySlug = slug => asSystem(async () => parse((await q('SELECT * FROM tenants WHERE slug=$1', [String(slug).toLowerCase()])).rows[0]));
/* ورود بدون کد فروشگاه فقط وقتی مجاز است که دقیقاً یک فروشگاه وجود دارد */
const resolve = slug => asSystem(async () => {
  if (slug) return bySlug(slug);
  const rows = (await q('SELECT * FROM tenants LIMIT 2')).rows; return rows.length === 1 ? parse(rows[0]) : null;
});
/* آیا بیش از یک فروشگاه هست؟ (فرم ورود «کد فروشگاه» بخواهد) — با هر تغییر پلتفرم باطل می‌شود */
const multi = async () => { if (Date.now() - multiC.ts > 1e4) multiC = { v: (await count()) > 1, ts: Date.now() }; return multiC.v; };
const count = () => asSystem(async () => +(await q('SELECT COUNT(*) n FROM tenants')).rows[0].n);
module.exports = { FEATURES, PLANS, normFeatures, parse, active, get, bySlug, resolve, count, multi, invalidate };
