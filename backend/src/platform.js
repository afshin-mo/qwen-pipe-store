/* پنل پلتفرم (مدیر سامانه): ساخت/تعلیق فروشگاه، پلن و قابلیت‌ها. توکن و secret جدا از کاربران فروشگاه؛
   به داده‌ی مالی فروشگاه‌ها دسترسی ندارد (فقط جدول tenants و شمارنده‌ها). فقط وقتی فعال است که حداقل یک super_admin وجود داشته باشد. */
const crypto = require('crypto');
const { q, tx, withTenant, asSystem } = require('./db');
const T = require('./tenant');
module.exports = (app, { Err, wrap, bcrypt, jwt, SECRET }) => {
  const PSECRET = SECRET + '|platform', fails = new Map();
  const log = (actor, action, tid, detail) => q('INSERT INTO platform_audit(actor,action,tenant_id,detail) VALUES($1,$2,$3,$4)', [actor, action, tid || null, detail === undefined ? null : JSON.stringify(detail)]);
  const enabled = async () => +(await q('SELECT COUNT(*) n FROM super_admins')).rows[0].n > 0;

  app.post('/api/platform/login', wrap((req, res) => asSystem(async () => {
    if (!(await enabled())) throw new Err('یافت نشد.', 404);
    const { username = '', password = '' } = req.body, key = req.ip + '|' + String(username).toLowerCase(), f = fails.get(key);
    if (f && f.n >= 8 && Date.now() - f.t < 6e5) throw new Err('تلاش‌های ناموفق زیاد بود؛ ۱۰ دقیقه بعد دوباره امتحان کنید.', 429);
    const u = (await q('SELECT * FROM super_admins WHERE username=$1', [String(username).toLowerCase()])).rows[0];
    if (!u || !bcrypt.compareSync(String(password), u.pass_hash)) { fails.set(key, { n: (f ? f.n : 0) + 1, t: Date.now() }); throw new Err('نام کاربری یا رمز اشتباه است.', 401); }
    fails.delete(key); await log(u.username, 'platform.login');
    res.json({ token: jwt.sign({ sa: true, id: u.id, name: u.name, tv: +u.tv || 0 }, PSECRET, { expiresIn: '8h' }), name: u.name });
  })));

  const auth = (req, res, next) => asSystem(async () => {
    try {
      const t = jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), PSECRET);
      const u = t.sa && (await q('SELECT id,username,name,tv FROM super_admins WHERE id=$1', [t.id])).rows[0];
      if (!u || (+u.tv || 0) !== (+t.tv || 0)) throw new Error('x');
      req.sa = u;
    } catch { return next(new Err('ابتدا به عنوان مدیر پلتفرم وارد شوید.', 401)); }
    next();
  });
  const route = (method, path, h) => app[method](path, auth, wrap((req, res) => asSystem(() => h(req, res))));
  const SLUG = /^[a-z0-9][a-z0-9-]{1,30}$/;

  route('get', '/api/platform/meta', async (req, res) => res.json({ features: T.FEATURES, plans: T.PLANS }));
  route('get', '/api/platform/tenants', async (req, res) => {
    const rows = (await q('SELECT * FROM tenants ORDER BY created_at')).rows;
    const cnt = async t => Object.fromEntries((await q(`SELECT tenant_id, COUNT(*) n FROM ${t} GROUP BY tenant_id`)).rows.map(r => [r.tenant_id, +r.n]));
    const [users, invoices] = [await cnt('users'), await cnt('invoices')];
    res.json(rows.map(r => ({ ...T.parse(r), users: users[r.id] || 0, invoices: invoices[r.id] || 0 })));
  });
  route('post', '/api/platform/tenants', async (req, res) => {
    const b = req.body, slug = String(b.slug || '').toLowerCase(), plan = T.PLANS[b.plan] ? b.plan : 'starter';
    if (!b.name || !SLUG.test(slug)) throw new Err('نام و کد فروشگاه (حروف کوچک لاتین، عدد و خط تیره، ۲ تا ۳۱ نویسه) الزامی است.');
    if (String(b.adminPassword || '').length < 8) throw new Err('رمز مدیر فروشگاه حداقل ۸ نویسه باشد.');
    if ((await q('SELECT 1 FROM tenants WHERE slug=$1', [slug])).rowCount) throw new Err('این کد فروشگاه قبلاً ثبت شده است.', 409);
    const id = 't-' + crypto.randomBytes(6).toString('hex'), feats = T.normFeatures(b.features || Object.fromEntries(T.PLANS[plan].map(k => [k, true])));
    await q('INSERT INTO tenants(id,slug,name,plan,features,expires_at) VALUES($1,$2,$3,$4,$5,$6)', [id, slug, b.name, plan, JSON.stringify(feats), b.expires_at || null]);
    try {
      await withTenant(id, () => tx(async c => {
        await c.query('INSERT INTO settings(id,data) VALUES(1,$1)', [JSON.stringify({ ...require('./master').DEFAULTS, storeName: b.name })]);
        await c.query("INSERT INTO counters(name,val) VALUES('invoice',100)");
        await c.query("INSERT INTO users(id,name,username,pass_hash,role) VALUES('u-admin',$1,$2,$3,'admin')", [b.adminName || 'مدیر', String(b.adminUsername || 'admin').toLowerCase(), bcrypt.hashSync(String(b.adminPassword), 10)]);
      }));
    } catch (e) { await q('DELETE FROM tenants WHERE id=$1', [id]); throw e; }
    T.invalidate(id); await log(req.sa.username, 'tenant.create', id, { slug, plan }); res.status(201).json({ id, slug });
  });
  route('patch', '/api/platform/tenants/:id', async (req, res) => {
    const t = (await q('SELECT * FROM tenants WHERE id=$1', [req.params.id])).rows[0]; if (!t) throw new Err('یافت نشد.', 404);
    const b = req.body, cur = T.parse(t), plan = b.plan && T.PLANS[b.plan] ? b.plan : t.plan;
    const status = ['active', 'suspended'].includes(b.status) ? b.status : t.status, slug = b.slug ? String(b.slug).toLowerCase() : t.slug;
    if (!SLUG.test(slug)) throw new Err('کد فروشگاه نامعتبر است.');
    if (slug !== t.slug && (await q('SELECT 1 FROM tenants WHERE slug=$1', [slug])).rowCount) throw new Err('این کد فروشگاه قبلاً ثبت شده است.', 409);
    const feats = b.features ? T.normFeatures(b.features) : (b.plan && !b.features ? T.normFeatures(Object.fromEntries(T.PLANS[plan].map(k => [k, true]))) : cur.features);
    await q('UPDATE tenants SET name=$1, slug=$2, status=$3, plan=$4, features=$5, expires_at=$6 WHERE id=$7', [b.name || t.name, slug, status, plan, JSON.stringify(feats), 'expires_at' in b ? (b.expires_at || null) : t.expires_at, t.id]);
    T.invalidate(t.id); await log(req.sa.username, 'tenant.update', t.id, { status, plan, slug, features: feats }); res.json({ ok: true });
  });
  route('post', '/api/platform/tenants/:id/admin-password', async (req, res) => {
    const pw = String(req.body.password || ''), un = String(req.body.username || 'admin').toLowerCase(); if (pw.length < 8) throw new Err('رمز حداقل ۸ نویسه باشد.');
    const n = await withTenant(req.params.id, async () => (await q("UPDATE users SET pass_hash=$1, tv=tv+1 WHERE username=$2 AND role='admin'", [bcrypt.hashSync(pw, 10), un])).rowCount);
    if (!n) throw new Err('مدیری با این نام کاربری در این فروشگاه نیست.', 404);
    await log(req.sa.username, 'tenant.admin_password', req.params.id, { username: un }); res.json({ ok: true });
  });
  route('post', '/api/platform/password', async (req, res) => {
    const { current = '', next = '' } = req.body, u = (await q('SELECT * FROM super_admins WHERE id=$1', [req.sa.id])).rows[0];
    if (!bcrypt.compareSync(String(current), u.pass_hash)) throw new Err('رمز فعلی اشتباه است.', 400);
    if (String(next).length < 12) throw new Err('رمز جدید حداقل ۱۲ نویسه باشد.');
    const tv = (+u.tv || 0) + 1; await q('UPDATE super_admins SET pass_hash=$1, tv=$2 WHERE id=$3', [bcrypt.hashSync(String(next), 10), tv, u.id]);
    await log(u.username, 'platform.password'); res.json({ token: jwt.sign({ sa: true, id: u.id, name: u.name, tv }, PSECRET, { expiresIn: '8h' }) });
  });
  route('get', '/api/platform/audit', async (req, res) => res.json((await q('SELECT * FROM platform_audit ORDER BY id DESC LIMIT 200')).rows));
};
