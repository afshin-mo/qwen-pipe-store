/* اتصال رابط به API. فعال‌سازی: یک‌بار باز کردن صفحه با ?api=1 (همان سرور) یا ?api=https://host/api ؛ غیرفعال: ?api=off
   روش: تغییر فوراً روی state محلی اعمال می‌شود (سریع)، همزمان درخواست به سرور می‌رود و بعد state از سرور بازخوانی می‌شود؛
   اگر سرور رد کند، پیام خطا نمایش داده می‌شود و state به حالت سرور برمی‌گردد. */
(() => {
const U = TY.u, S = TY.s, UI = TY.ui, K = 'ty_api', T = 'ty_tok';
const qs = new URLSearchParams(location.search).get('api');
try { if (qs === 'off') localStorage.removeItem(K); else if (qs) localStorage.setItem(K, qs === '1' ? '/api' : qs); } catch (e) {}
const A = TY.api = { base: (() => { try { return localStorage.getItem(K) || ''; } catch (e) { return ''; } })() };
A.on = !!A.base;
if (!A.on) return;

const tok = { get: () => { try { return sessionStorage.getItem(T); } catch (e) { return null; } }, set: v => { try { v ? sessionStorage.setItem(T, v) : sessionStorage.removeItem(T); } catch (e) {} } };
A.req = async (method, path, body) => {
  const r = await fetch(A.base + path, { method, headers: { 'content-type': 'application/json', ...(tok.get() ? { authorization: 'Bearer ' + tok.get() } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error || 'خطای ارتباط با سرور'); e.status = r.status; throw e; }
  return j;
};
A.pull = async () => {                                         // state سرور جایگزین می‌شود؛ فقط پیش‌نویس‌ها و نماهای محلی می‌مانند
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
  tok.set(r.token); await A.pull(); return S.state.users.find(u => u.id === r.user.id);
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
    UI.toast('سرور رد کرد: ' + e.message, 'error'); TY.snd.play('error');
  }).then(async () => { if (--pending === 0) { try { await A.pull(); TY.app.refresh(); } catch (e) {} } });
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
  suppliers: ['name','group'], users: ['name','username','role','perms','pass'] };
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
  lines: inv.lines.map(l => ({ productId: l.pid, unit: l.unit, qty: l.qty })), check: inv.checkData && { bank: inv.checkData.bank, sayadi: inv.checkData.sayadi, due: inv.checkData.due, drawer: inv.checkData.drawer } }));
hook('revert', (st, id, status) => () => A.req('POST', `/invoices/${id}/${status === 'returned' ? 'return' : 'cancel'}`, {}));
hook('partial', (st, id, picks) => { const inv = S.inv(id); const p = picks.map(x => ({ lineId: inv && inv.lines[x.i] && inv.lines[x.i].sid, qty: x.qty })); return () => A.req('POST', `/invoices/${id}/partial-return`, { picks: p }); });
hook('chAct', (st, id, act, ex = {}) => () => A.req('POST', `/checks/${id}/act`, { act, supplierId: ex.sup }));
hook('settle', (st, id, a) => { const c = S.cust(id); return () => A.req('POST', `/customers/${id}/settle`, { amount: Math.min(a, c ? c.debt : a) }); });
hook('paySup', (st, id, a) => { const s = S.sup(id); return () => A.req('POST', `/suppliers/${id}/pay`, { amount: Math.min(a, s ? s.balance : a) }); });
})();
