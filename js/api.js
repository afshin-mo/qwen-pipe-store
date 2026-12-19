/* اتصال رابط به API. فعال‌سازی: یک‌بار باز کردن صفحه با ?api=1 (همان سرور) یا ?api=https://host/api ؛ غیرفعال: ?api=off
   روش: تغییر فوراً روی state محلی اعمال می‌شود (سریع)، همزمان درخواست به سرور می‌رود و بعد state از سرور بازخوانی می‌شود؛
   اگر سرور رد کند، پیام خطا نمایش داده می‌شود و state به حالت سرور برمی‌گردد.
   صف آفلاین: اگر ارتباط قطع باشد، عملیات (فروش، خرید، هزینه …) در localStorage صف می‌شود و با کلید یکتا (Idempotency-Key)
   به‌ترتیب ارسال می‌شود؛ ارسال دوبارهٔ ناشی از گم‌شدن پاسخ، فاکتور تکراری نمی‌سازد. تا خالی‌شدن صف، state محلی از سرور بازنویسی نمی‌شود. */
(() => {
const U = TY.u, S = TY.s, UI = TY.ui, K = 'ty_api', T = 'ty_tok';
const qs = new URLSearchParams(location.search).get('api');
try { if (qs === 'off') localStorage.removeItem(K); else if (qs) localStorage.setItem(K, qs === '1' ? '/api' : qs); } catch (e) {}
const A = TY.api = { base: (() => { try { return localStorage.getItem(K) || ''; } catch (e) { return ''; } })() };
A.on = !!A.base;
if (!A.on) return;

const tok = { get: () => { try { return sessionStorage.getItem(T); } catch (e) { return null; } }, set: v => { try { v ? sessionStorage.setItem(T, v) : sessionStorage.removeItem(T); } catch (e) {} } };
const ten = () => { try { return localStorage.getItem('ty_tenant') || ''; } catch (e) { return ''; } };
const ls = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
let Q = ls.get('ty_q', []), F = ls.get('ty_qf', []), MAP = ls.get('ty_qm', []), flushing = false, timer = null;     // صف ارسال، ناموفق‌ها، نگاشت شمارهٔ موقت ← رسمی
const keep = () => { ls.set('ty_q', Q); ls.set('ty_qf', F); ls.set('ty_qm', MAP); };
const own = () => Q.filter(i => (i.ten || '') === ten());                       // صف فروشگاه فعلی؛ صف فروشگاه دیگر هرگز با این نشست ارسال نمی‌شود
const subs = [];
A.onSync = f => subs.push(f);
const emit = () => subs.forEach(f => { try { f(A.status()); } catch (e) {} });
A.status = () => ({ pending: own().length, failed: F.filter(i => (i.ten || '') === ten()).length, offline: !!A.down || navigator.onLine === false, flushing });
A.queue = () => ({ pending: own(), failed: F.filter(i => (i.ten || '') === ten()), map: MAP });
A.offline = () => !!A.down || navigator.onLine === false || own().length > 0;      // شمارهٔ فاکتور در این حالت موقت است
A.pend = id => Q.some(i => i.localId === id);                                       // فاکتوری که هنوز به سرور نرسیده
const NOQ = /^\/(admin|auth|sms|import|branding|platform)\b/;                       // این‌ها فقط آنلاین کار می‌کنند
const LBL = [[/^\/invoices$/, 'فاکتور فروش'], [/\/partial-return$/, 'مرجوعی جزئی'], [/\/cancel$/, 'لغو فاکتور'], [/\/return$/, 'برگشت فاکتور'], [/^\/purchases/, 'خرید از تأمین‌کننده'], [/^\/stocktake/, 'انبارگردانی'],
  [/^\/expenses/, 'هزینه'], [/^\/owner-draws/, 'برداشت مالک'], [/^\/expense-categories/, 'دستهٔ هزینه'], [/\/settle$/, 'تسویه حساب مشتری'], [/\/pay$/, 'پرداخت به تأمین‌کننده'], [/^\/checks/, 'عملیات چک'], [/^\/customers/, 'مشتری'], [/^\/suppliers/, 'تأمین‌کننده'], [/^\/products/, 'کالا'], [/^\/categories/, 'دسته‌بندی'], [/^\/users/, 'کاربر'], [/^\/settings/, 'تنظیمات']];
const labelOf = (m, path) => { const l = LBL.find(x => x[0].test(path)); return (l ? l[1] : path) + (m === 'DELETE' ? ' (حذف)' : ''); };
const net = (m) => { const e = new Error('ارتباط با سرور برقرار نیست'); e.network = true; return e; };
const raw = async (method, path, body, key) => {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), method === 'GET' ? 30000 : 20000);
  let r;
  try { r = await fetch(A.base + path, { method, headers: { 'content-type': 'application/json', ...(tok.get() ? { authorization: 'Bearer ' + tok.get() } : {}), ...(key ? { 'idempotency-key': key } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: ac.signal }); }
  catch (e) { A.down = true; emit(); throw net(); } finally { clearTimeout(t); }
  if ([502, 503, 504].includes(r.status)) { A.down = true; emit(); throw net(); }       // سرور در حال ری‌استارت/پشت پراکسی
  const j = await r.json().catch(() => ({}));
  if (A.down) { A.down = false; emit(); }
  if (!r.ok) { const e = new Error(j.error || 'خطای ارتباط با سرور'); e.status = r.status; throw e; }
  return j;
};
const schedule = () => { clearTimeout(timer); if (own().length) timer = setTimeout(() => A.flush(), 12000); };
A.req = async (method, path, body, meta) => {
  if (method === 'GET' || NOQ.test(path)) return raw(method, path, body);
  const it = { id: U.uid('q'), key: 'ty-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10), method, path, body, ts: Date.now(), ten: ten(), label: (meta && meta.label) || labelOf(method, path), local: meta && meta.local, localId: meta && meta.localId };
  const enqueue = () => { Q.push(it); keep(); emit(); schedule(); return { queued: true }; };
  if (own().length) { enqueue(); A.flush(); return { queued: true }; }                  // ترتیب عملیات حفظ شود
  try { return await raw(method, path, body, it.key); }
  catch (e) { if (e.network) return enqueue(); throw e; }
};
/* ارسال صف به‌ترتیب. خطای شبکه = توقف و تلاش بعدی؛ خطای قطعی سرور (۴۰۹ و …) = انتقال به «ناموفق‌ها» با دلیل */
A.flush = async () => {
  if (flushing || !own().length || !tok.get()) return;
  flushing = true; emit(); let did = false, bad = 0, stop = null;
  try {
    for (let it; (it = own()[0]);) {
      try {
        const r = await raw(it.method, it.path, it.body, it.key);
        Q.splice(Q.indexOf(it), 1); did = true;
        if (it.local && r && r.no) { MAP.unshift({ local: it.local, no: r.no, ts: Date.now() }); MAP = MAP.slice(0, 50); }
      } catch (e) {
        if (e.network) { stop = 'net'; break; }
        if (e.status === 401) { stop = 'auth'; break; }
        Q.splice(Q.indexOf(it), 1); F.push({ ...it, error: e.message, status: e.status, failedAt: Date.now() }); F = F.slice(-100); did = true; bad++;
      }
      keep(); emit();
    }
  } finally { flushing = false; keep(); emit(); }
  if (stop === 'auth') UI.toast('نشست منقضی شد؛ دوباره وارد شوید. عملیات در صف حفظ شده و پس از ورود ارسال می‌شود.', 'warn');
  if (stop === 'net' || own().length) { schedule(); return; }
  if (did) {
    try { await A.pull(); TY.app.refresh(); } catch (e) {}
    if (bad) { UI.toast(bad + ' عملیات آفلاین از سوی سرور پذیرفته نشد (مثلاً کمبود موجودی). جزئیات: نشان «همگام‌سازی» بالای صفحه.', 'error'); TY.snd.play('error'); }
    else UI.toast('عملیات آفلاین با موفقیت به سرور ارسال شد.', 'ok');
  }
};
A.retryFailed = id => { const i = F.findIndex(x => x.id === id); if (i < 0) return; const [it] = F.splice(i, 1); delete it.error; it.key = 'ty-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10); Q.push(it); keep(); emit(); A.flush(); };
A.dropFailed = id => { F = F.filter(x => x.id !== id); keep(); emit(); };
addEventListener('online', () => { A.down = false; emit(); A.flush(); });
addEventListener('offline', () => { A.down = true; emit(); });
A.pull = async (force) => {                                    // state سرور جایگزین می‌شود؛ فقط پیش‌نویس‌ها و نماهای محلی می‌مانند
  if (!force && own().length) return;                          // عملیات ارسال‌نشده در state محلی است؛ بازنویسی آن‌ها را از بین می‌برد
  const s = await A.req('GET', '/state'), old = S.state || {};
  S.state = { ...s, version: TY.VER, parked: old.parked || [], views: old.views || [] };
  S.save(); if (A.mark) A.mark();
};
/* انتقال داده‌های محلی مرورگر: تصویر state بعد از بارگذاری کامل صفحه (و قبل از ورود/همگام‌سازی) گرفته می‌شود */
let snap = null;
addEventListener('DOMContentLoaded', () => { try { snap = JSON.stringify(S.state); } catch (e) {} });
A.importLocal = async () => {
  if (!snap) throw new Error('داده‌ی محلی در دسترس نیست؛ صفحه را دوباره باز کنید.');
  const r = await A.req('POST', '/admin/import', JSON.parse(snap)); await A.pull(); TY.app.refresh(); return r;
};
/* بارگذاری داده‌ی نمایشی روی سرور. کاربران دمو (با رمز 1234) وارد نمی‌شوند؛ فقط همین مدیر با رمز فعلی‌اش می‌ماند.
   رمز قبل از هر تغییری با سرور راستی‌آزمایی می‌شود تا قفل شدن حساب ممکن نباشد. */
A.importDemo = async () => {
  const me = S.user(); if (!me || me.role !== 'admin') throw new Error('فقط مدیر می‌تواند داده‌ی نمایشی بارگذاری کند.');
  const pw = prompt('این کار همهٔ داده‌های فعلی سرور را با داده‌ی نمایشی جایگزین می‌کند.\nبرای ادامه رمز فعلی «' + me.username + '» را وارد کنید:');
  if (!pw) return 'لغو شد';
  await A.req('POST', '/auth/login', { username: me.username, password: pw });
  const d = TY.seed(), adm = d.users.find(u => u.role === 'admin') || {};
  d.users = [{ ...adm, id: me.id, name: me.name, username: me.username, role: 'admin', pass: pw }];
  const r = await A.req('POST', '/admin/import', d); await A.pull(); TY.app.refresh(); return r;
};
A.health = () => fetch(A.base + '/health').then(r => r.json());
A.login = async (username, password, tenant) => {
  const r = await A.req('POST', '/auth/login', { tenant, username, password });
  try { if (tenant) localStorage.setItem('ty_tenant', tenant); } catch (e) {}
  tok.set(r.token); await A.flush(); await A.pull(); return S.state.users.find(u => u.id === r.user.id);
};
A.changePassword = async (current, next) => { const r = await A.req('POST', '/auth/password', { current, next }); tok.set(r.token); return r; };   // توکن تازه جایگزین می‌شود؛ نشست‌های دیگر باطل می‌شوند
A.logout = () => tok.set(null);
A.hasToken = () => !!tok.get();

/* صف عملیات: ترتیب حفظ می‌شود و بعد از اتمام، state با سرور هماهنگ می‌شود */
let chain = Promise.resolve(), pending = 0;
A.job = fn => {
  pending++;
  chain = chain.then(fn).catch(e => {
    if (e.status === 401) { UI.toast('نشست منقضی شد؛ دوباره وارد شوید.', 'error'); TY.app.logout(); return; }
    if (e.network) return;
    UI.toast('سرور رد کرد: ' + e.message, 'error'); TY.snd.play('error');
  }).then(async () => { if (--pending === 0 && !own().length) { try { await A.pull(); TY.app.refresh(); } catch (e) {} } });
};

/* قلاب روی عملیات store: قصد عملیات قبل از تغییر محلی ساخته و فقط در صورت موفقیت محلی به سرور فرستاده می‌شود */
const hook = (name, intent) => {
  const orig = S[name];
  S[name] = (st, ...a) => {
    const send = intent(st, ...a), r = orig(st, ...a);
    if (send && !(r && r.ok === false)) A.job(send);
    A.mark();
    return r;
  };
};
/* ---- اطلاعات پایه: تغییرات با مقایسهٔ «قبل/بعد» پیدا و به سرور فرستاده می‌شود ----
   فقط فیلدهای پایه مقایسه می‌شوند (نه موجودی/بدهی/مانده که عملیات مالی‌اند). */
const pick = (o, ks) => Object.fromEntries(ks.map(k => [k, o[k]]));
const MASTER = { products: ['code','name','brand','size','cat','unit','branch','min','cost','trade','retail','loc'], categories: ['name','tone'], customers: ['name','trade','phone','disc','limit'],
  suppliers: ['name','group','phone'], users: ['name','username','role','perms','pass'] };
const snapM = () => { const o = {}; Object.keys(MASTER).forEach(k => { o[k] = {}; (S.state[k] || []).forEach(r => { o[k][r.id] = JSON.stringify(pick(r, MASTER[k])); }); }); o.settings = JSON.stringify(S.state.settings || {}); return o; };
A.mark = () => { A.last = snapM(); };
A.sync = () => {
  if (!A.last || !S.user()) return;
  const now = snapM(), last = A.last; A.last = now;
  Object.keys(MASTER).forEach(k => {
    Object.keys(now[k]).forEach(id => { if (now[k][id] !== last[k][id]) { const r = S.state[k].find(x => x.id === id), body = { ...pick(r, MASTER[k]) }; if (k === 'products' && last[k][id] === undefined) body.stock = r.stock; if (k === 'users' && !body.pass) delete body.pass; A.job(() => A.req('PUT', `/${k}/${id}`, body)); } });
    Object.keys(last[k]).forEach(id => { if (!(id in now[k])) A.job(() => A.req('DELETE', `/${k}/${id}`)); });
  });
  if (now.settings !== last.settings) { const st = { ...S.state.settings }; A.job(() => A.req('PUT', '/settings', st)); }
};
A.tx = fn => { A.hold = (A.hold || 0) + 1; try { return fn(); } finally { A.hold--; A.mark(); } };
/* app.js بعد از این فایل بارگذاری می‌شود؛ پس قلاب refresh باید بعد از اجرای همهٔ اسکریپت‌ها نصب شود */
addEventListener('DOMContentLoaded', () => { const r0 = TY.app.refresh; TY.app.refresh = (...a) => { const r = r0.apply(TY.app, a); if (!A.hold) A.sync(); return r; }; });

const cu = id => (id && id !== 'walkin' ? id : undefined);
hook('apply', (st, inv) => () => A.req('POST', '/invoices', { customerId: cu(inv.customerId), payment: inv.payment, note: inv.note, disc: inv.disc || 0,
  lines: inv.lines.map(l => ({ productId: l.pid, unit: l.unit, qty: l.qty })), check: inv.checkData && { bank: inv.checkData.bank, sayadi: inv.checkData.sayadi, due: inv.checkData.due, drawer: inv.checkData.drawer } }, { label: 'فاکتور فروش ' + inv.no, local: inv.no, localId: inv.id }));
/* فاکتوری که هنوز در صف آفلاین است شناسهٔ سرور ندارد؛ برگشت/لغو/مرجوعی‌اش تا همگام‌سازی مجاز نیست */
['revert', 'partial'].forEach(n => { const o = S[n]; S[n] = (st, id, ...a) => { if (A.pend(id)) { UI.toast('این فاکتور هنوز به سرور ارسال نشده؛ بعد از همگام‌سازی انجام دهید.', 'warn'); return { ok: false }; } return o(st, id, ...a); }; });
hook('revert', (st, id, status) => () => A.req('POST', `/invoices/${id}/${status === 'returned' ? 'return' : 'cancel'}`, {}));
hook('partial', (st, id, picks) => { const inv = S.inv(id); const p = picks.map(x => ({ lineId: inv && inv.lines[x.i] && inv.lines[x.i].sid, qty: x.qty })); return () => A.req('POST', `/invoices/${id}/partial-return`, { picks: p }); });
hook('chAct', (st, id, act, ex = {}) => () => A.req('POST', `/checks/${id}/act`, { act, supplierId: ex.sup }));
hook('settle', (st, id, a) => { const c = S.cust(id); return () => A.req('POST', `/customers/${id}/settle`, { amount: Math.min(a, c ? c.debt : a) }); });
hook('paySup', (st, id, a) => { const s = S.sup(id); return () => A.req('POST', `/suppliers/${id}/pay`, { amount: Math.min(a, s ? s.balance : a) }); });
})();
