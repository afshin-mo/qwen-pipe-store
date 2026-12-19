/* پیامک: آداپتور مشترک کاوه‌نگار و sms.ir، کلید API رمزنگاری‌شده per-tenant، قالب پیام، ثبت وضعیت ارسال */
const C = require('./crypto'), IMP = require('../../js/importer.js');
const TPL = {
  debt: '{name} عزیز، مانده حساب شما نزد {store}: {amount} تومان است. لطفاً نسبت به تسویه اقدام فرمایید.',
  check: '{name} عزیز، یادآوری: چک {bank} به مبلغ {amount} تومان سررسید {due} دارد. {store}',
  sale: '{name} عزیز، فاکتور {no} به مبلغ {amount} تومان در {store} ثبت شد. سپاس از خرید شما.',
  purchase: '{name} عزیز، فاکتور خرید به مبلغ {amount} تومان از شما در {store} ثبت شد.'
};
const KINDS = Object.keys(TPL);
const PROVIDERS = { kavenegar: 'کاوه‌نگار', smsir: 'sms.ir' };
let fetcher = (...a) => fetch(...a);                           // در تست جایگزین می‌شود
const setFetch = f => { fetcher = f || ((...a) => fetch(...a)); };

/* هر آداپتور: (apiKey, sender, to, text) → { ok, error } ؛ خطا هرگز کلید را نشان نمی‌دهد */
async function call(url, opt) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 10000);
  try { const r = await fetcher(url, { ...opt, signal: ac.signal }); const j = await r.json().catch(() => ({})); return { http: r.status, j }; }
  catch { return { http: 0, j: {} }; } finally { clearTimeout(t); }
}
const ADAPTERS = {
  async kavenegar(key, sender, to, text) {
    const body = new URLSearchParams({ receptor: to, message: text }); if (sender) body.set('sender', sender);
    const { http, j } = await call(`https://api.kavenegar.com/v1/${encodeURIComponent(key)}/sms/send.json`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body });
    if (!http) return { ok: false, error: 'ارتباط با کاوه‌نگار برقرار نشد' };
    const st = j && j.return && j.return.status; return st === 200 ? { ok: true } : { ok: false, error: 'کاوه‌نگار: ' + ((j.return && j.return.message) || 'خطا ' + http) };
  },
  async smsir(key, sender, to, text) {
    const { http, j } = await call('https://api.sms.ir/v1/send/bulk', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json', 'x-api-key': key }, body: JSON.stringify({ lineNumber: sender ? +sender : undefined, messageText: text, mobiles: [to] }) });
    if (!http) return { ok: false, error: 'ارتباط با sms.ir برقرار نشد' };
    return j && j.status === 1 ? { ok: true } : { ok: false, error: 'sms.ir: ' + ((j && j.message) || 'خطا ' + http) };
  }
};
const fill = (tpl, v) => String(tpl).replace(/\{(\w+)\}/g, (m, k) => (v[k] == null ? '' : v[k]));
const money = n => Math.round(+n).toLocaleString('en-US');
const jdate = ms => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US-u-ca-persian', { year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(+ms)).map(x => [x.type, x.value])); return `${p.relatedYear || p.year}/${p.month}/${p.day}`; };

module.exports = (app, { q, tx, can, canAny, feat, wrap, Err, audit }) => {
  const readCfg = async tid => {
    const st = (await q('SELECT data FROM settings WHERE id=1')).rows[0], s = (st ? JSON.parse(st.data) : {}), sms = s.sms || {};
    const k = (await q("SELECT value FROM tenant_secrets WHERE key='sms_api_key'")).rows[0];
    return { provider: PROVIDERS[sms.provider] ? sms.provider : '', sender: sms.sender || '', tpl: { ...TPL, ...(sms.tpl || {}) }, store: s.storeName || 'فروشگاه', apiKey: k ? C.open(tid, k.value) : null };
  };
  const writeSms = async (c, patch) => {
    const cur = (await c.query('SELECT data FROM settings WHERE id=1')).rows[0], s = cur ? JSON.parse(cur.data) : {};
    s.sms = { ...(s.sms || {}), ...patch };
    if (cur) await c.query('UPDATE settings SET data=$1 WHERE id=1', [JSON.stringify(s)]); else await c.query('INSERT INTO settings(id,data) VALUES(1,$1)', [JSON.stringify(s)]);
  };
  module.exports.TPL = TPL;

  app.get('/api/sms/config', can('admin'), feat('sms'), wrap(async (req, res) => { const c = await readCfg(req.tenant.id); res.json({ provider: c.provider, sender: c.sender, tpl: c.tpl, keySet: !!c.apiKey, providers: PROVIDERS, defaults: TPL }); }));
  app.put('/api/sms/config', can('admin'), feat('sms'), wrap(async (req, res) => {
    const b = req.body, patch = {};
    if ('provider' in b) { if (b.provider && !PROVIDERS[b.provider]) throw new Err('سرویس پیامک نامعتبر است.'); patch.provider = b.provider || ''; }
    if ('sender' in b) { const s = String(b.sender || '').trim(); if (!/^[\w.-]{0,20}$/.test(s)) throw new Err('شمارهٔ خط ارسال نامعتبر است.'); patch.sender = s; }
    if (b.tpl) { patch.tpl = {}; for (const k of KINDS) if (typeof b.tpl[k] === 'string' && b.tpl[k].trim()) patch.tpl[k] = b.tpl[k].trim().slice(0, 300); }
    await tx(async c => {
      await writeSms(c, patch);
      if (b.clearKey) await c.query("DELETE FROM tenant_secrets WHERE key='sms_api_key'");
      else if (typeof b.apiKey === 'string' && b.apiKey.trim()) await c.query("INSERT INTO tenant_secrets(key,value) VALUES('sms_api_key',$1) ON CONFLICT (tenant_id,key) DO UPDATE SET value=EXCLUDED.value, updated_at=now()", [C.seal(req.tenant.id, b.apiKey.trim())]);
      await audit(c, req.user, 'sms.config', 'sms', null, { provider: patch.provider, keyChanged: !!(b.clearKey || (typeof b.apiKey === 'string' && b.apiKey.trim())) });    // خود کلید هرگز ثبت نمی‌شود
    });
    res.json({ ok: true });
  }));

  const sendOne = async (cfg, kind, ref, to, text, user, c) => {
    let st = 'sent', error = null;
    if (!cfg.provider || !cfg.apiKey) { st = 'failed'; error = 'سرویس پیامک یا کلید API تنظیم نشده است'; }
    else if (!/^09\d{9}$/.test(to)) { st = 'failed'; error = 'شمارهٔ همراه معتبر نیست'; }
    else { const r = await ADAPTERS[cfg.provider](cfg.apiKey, cfg.sender, to, text); if (!r.ok) { st = 'failed'; error = r.error; } }
    await q('INSERT INTO sms_log(kind,recipient,body,status,provider,error,ref,user_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8)', [kind, to || '', text, st, cfg.provider || null, error, ref, user.id]);
    return { ref, to, status: st, error };
  };
  /* ساخت پیام از روی موجودیت (سرور متن را می‌سازد، نه کلاینت) */
  const build = async (cfg, kind, id) => {
    const v = { store: cfg.store };
    if (kind === 'debt') { const x = (await q('SELECT * FROM customers WHERE id=$1', [id])).rows[0]; if (!x) return null; if (!(+x.debt > 0)) return { skip: 'بدهی ندارد', name: x.name }; return { to: IMP.phone(x.phone), vars: { ...v, name: x.name, amount: money(x.debt) }, label: x.name }; }
    if (kind === 'check') { const k = (await q('SELECT * FROM checks WHERE id=$1', [id])).rows[0]; if (!k) return null; const p = k.direction === 'in' ? (k.customer_id && (await q('SELECT phone FROM customers WHERE id=$1', [k.customer_id])).rows[0]) : (k.supplier_id && (await q('SELECT phone FROM suppliers WHERE id=$1', [k.supplier_id])).rows[0]); return { to: IMP.phone(p && p.phone), vars: { ...v, name: k.party, amount: money(k.amount), bank: k.bank || '', due: jdate(k.due) }, label: k.party }; }
    if (kind === 'sale') { const i = (await q('SELECT * FROM invoices WHERE id=$1', [id])).rows[0]; if (!i) return null; const p = i.customer_id && (await q('SELECT phone FROM customers WHERE id=$1', [i.customer_id])).rows[0]; return { to: IMP.phone(p && p.phone), vars: { ...v, name: i.customer_name, amount: money(i.total), no: i.no }, label: i.customer_name }; }
    if (kind === 'purchase') { const u = (await q('SELECT * FROM purchases WHERE id=$1', [id])).rows[0]; if (!u) return null; const s = (await q('SELECT name,phone FROM suppliers WHERE id=$1', [u.supplier_id])).rows[0] || {}; return { to: IMP.phone(s.phone), vars: { ...v, name: s.name || '', amount: money(u.total) }, label: s.name || '' }; }
    return null;
  };
  const NEED = { debt: ['checks', 'reports'], check: ['checks'], sale: ['pos', 'reports'], purchase: ['stock', 'checks'] };
  const perm = (req, res, next) => { const n = NEED[req.body.kind]; if (!n) return next(new Err('نوع پیام نامعتبر است.')); return require('./perm').hasAny(req.user, ...n) ? next() : next(new Err('دسترسی ندارید.', 403)); };
  app.post('/api/sms/send', feat('sms'), perm, wrap(async (req, res) => {
    const { kind, force } = req.body, ids = [...new Set(req.body.ids || [])].slice(0, 100); if (!ids.length) throw new Err('گیرنده‌ای انتخاب نشده است.');
    const cfg = await readCfg(req.tenant.id), out = [];
    for (const id of ids) {
      const b = await build(cfg, kind, id);
      if (!b) { out.push({ ref: id, status: 'failed', error: 'یافت نشد' }); continue; }
      if (b.skip) { out.push({ ref: id, name: b.name, status: 'skipped', error: b.skip }); continue; }
      if (!force && (await q("SELECT 1 FROM sms_log WHERE kind=$1 AND ref=$2 AND status='sent' AND ts > now() - interval '1 hour'", [kind, String(id)])).rowCount) { out.push({ ref: id, name: b.label, status: 'skipped', error: 'کمتر از یک ساعت پیش ارسال شده' }); continue; }
      const r = await sendOne(cfg, kind, String(id), b.to, fill(cfg.tpl[kind], b.vars), req.user); r.name = b.label; out.push(r);
    }
    await audit({ query: q }, req.user, 'sms.send', 'sms', null, { kind, sent: out.filter(x => x.status === 'sent').length, failed: out.filter(x => x.status === 'failed').length });
    res.json({ results: out, sent: out.filter(x => x.status === 'sent').length });
  }));
  app.post('/api/sms/test', can('admin'), feat('sms'), wrap(async (req, res) => {
    const cfg = await readCfg(req.tenant.id), to = IMP.phone(req.body.to);
    res.json(await sendOne(cfg, 'test', null, to, 'پیامک آزمایشی تاسیسات‌یار — ' + cfg.store, req.user));
  }));
  app.get('/api/sms/log', canAny('admin', 'checks'), feat('sms'), wrap(async (req, res) => {
    const size = Math.min(200, +req.query.size || 30), page = Math.max(1, +req.query.page || 1);
    const total = +(await q('SELECT COUNT(*) n FROM sms_log')).rows[0].n;
    res.json({ total, rows: (await q('SELECT id,ts,kind,recipient,body,status,provider,error FROM sms_log ORDER BY ts DESC, id DESC LIMIT $1 OFFSET $2', [size, (page - 1) * size])).rows });
  }));
};
module.exports.setFetch = setFetch; module.exports.fill = fill; module.exports.TPL = TPL;
