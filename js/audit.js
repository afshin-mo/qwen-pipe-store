/* تغییر رمز کاربر جاری + صفحهٔ «گزارش فعالیت» (فقط حالت سرور) */
(() => {
const U = TY.u, S = TY.s, UI = TY.ui, V = TY.v = TY.v || {};
const API = () => TY.api && TY.api.on;
const fld = (label, inner) => '<div class="fld"><label>' + label + '</label>' + inner + '</div>';

/* ---------- تغییر رمز ---------- */
TY.md.password = () => {
  UI.modal({ title: 'تغییر رمز من', size: 's', sub: API() ? 'پس از تغییر، نشست‌های دیگر شما بسته می‌شود' : 'حالت محلی',
    body: fld('رمز فعلی', '<input class="in" type="password" id="pwC" autocomplete="current-password" autofocus>')
        + fld('رمز جدید (حداقل ۸ نویسه)', '<input class="in" type="password" id="pwN" autocomplete="new-password">')
        + fld('تکرار رمز جدید', '<input class="in" type="password" id="pwR" autocomplete="new-password">')
        + '<div class="fa xs" id="pwE" style="color:var(--dan);min-height:18px"></div>',
    foot: '<button class="btn pri" data-ok>ذخیرهٔ رمز</button><button class="btn gh" data-x>انصراف</button>',
    mount: (el, close) => {
      const err = m => { U.$('#pwE', el).textContent = m; TY.snd.play('error'); };
      const go = async () => {
        const c = U.$('#pwC', el).value, n = U.$('#pwN', el).value, r = U.$('#pwR', el).value;
        if (!c) return err('رمز فعلی را وارد کنید.');
        if (n.length < 8) return err('رمز جدید حداقل ۸ نویسه باشد.');
        if (n !== r) return err('تکرار رمز با رمز جدید یکی نیست.');
        if (n === c) return err('رمز جدید باید با رمز فعلی فرق داشته باشد.');
        try {
          if (API()) await TY.api.changePassword(c, n);
          else { const me = S.user(); if (me.pass !== c) return err('رمز فعلی اشتباه است.'); S.commit(st => { st.users.find(x => x.id === me.id).pass = n; }, { sound: 'ok' }); }
          close(); UI.toast('رمز شما تغییر کرد.', 'ok');
        } catch (e) { err(e.message); }
      };
      U.$('[data-ok]', el).onclick = go;
      el.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    } });
};

/* ---------- گزارش فعالیت ---------- */
const LBL = {
  'auth.login': 'ورود', 'auth.password': 'تغییر رمز', 'invoice.create': 'ثبت فاکتور', 'invoice.cancel': 'لغو فاکتور', 'invoice.return': 'برگشت فاکتور', 'invoice.partial_return': 'مرجوعی جزئی',
  'purchase.create': 'ثبت خرید', 'stock.adjust': 'تعدیل انبارگردانی', 'expense.create': 'ثبت هزینه', 'payment.receive': 'دریافت از مشتری', 'payment.pay': 'پرداخت به تأمین‌کننده',
  'check.create': 'ثبت چک', 'check.clear': 'وصول چک', 'check.bounce': 'برگشت چک', 'check.pay': 'پاس چک', 'check.spend': 'خرج چک', 'check.void': 'ابطال چک',
  'product.create': 'کالای جدید', 'product.price': 'تغییر قیمت', 'product.update': 'ویرایش کالا', 'product.delete': 'حذف کالا', 'category.save': 'دسته‌بندی', 'category.delete': 'حذف دسته',
  'customer.create': 'مشتری جدید', 'customer.terms': 'تغییر تخفیف/سقف', 'customer.delete': 'حذف مشتری', 'supplier.save': 'تأمین‌کننده', 'supplier.delete': 'حذف تأمین‌کننده',
  'user.create': 'کاربر جدید', 'user.update': 'ویرایش کاربر', 'user.delete': 'حذف کاربر', 'settings.update': 'تغییر تنظیمات', 'admin.backup': 'دانلود پشتیبان', 'admin.restore': 'بازیابی پشتیبان', 'admin.import': 'ورود داده'
};
const GROUPS = [['', 'همهٔ رویدادها'], ['auth.', 'ورود و رمز'], ['invoice.', 'فاکتورها'], ['product.', 'کالا و قیمت'], ['stock.', 'انبار'], ['purchase.', 'خرید'], ['payment.', 'پرداخت‌ها'], ['check.', 'چک‌ها'], ['customer.', 'مشتریان'], ['user.', 'کاربران'], ['admin.', 'پشتیبان و ورود داده'], ['settings.', 'تنظیمات']];
const KEY = { name: 'نام', total: 'جمع', amount: 'مبلغ', refund: 'استرداد', newTotal: 'جمع جدید', payment: 'تسویه', customer: 'مشتری', username: 'نام کاربری', role: 'نقش', cost: 'خرید', trade: 'همکار', retail: 'مصرف‌کننده',
  disc: 'تخفیف', limit: 'سقف', party: 'طرف حساب', direction: 'جهت', changed: 'تعداد مغایرت', keys: 'تنظیمات', code: 'کد', cat: 'گروه', pay: 'تسویه', lines: 'ردیف', passwordReset: 'ریست رمز', permsChanged: 'تغییر دسترسی' };
const val = v => Array.isArray(v) ? v.map(val).join(' ← ') : typeof v === 'number' ? U.fmt(v) : typeof v === 'boolean' ? (v ? 'بله' : 'خیر') : v && typeof v === 'object' ? '…' : String(v);
const detail = t => { if (!t) return ''; try { const o = JSON.parse(t); return Object.keys(o).filter(k => k !== 'diffs' && k !== 'picks' && o[k] !== false && o[k] != null).map(k => (KEY[k] || k) + ': ' + val(o[k])).join(' · '); } catch (e) { return t; } };
const F = { action: '', user: '', q: '' };

V.audit = { render(root) {
  root.innerHTML = '<div class="hd"><div><h2>گزارش فعالیت</h2><div class="sub">چه کسی، چه زمانی، چه کاری کرد — ورودها، فاکتورها، قیمت‌ها، انبار، چک‌ها و کاربران</div></div></div>'
    + (API() ? '<div class="card p"><div class="fx" style="gap:10px;flex-wrap:wrap;margin-bottom:12px"><select class="sel" id="auA" style="width:190px">'
      + GROUPS.map(g => '<option value="' + g[0] + '" ' + (F.action === g[0] ? 'selected' : '') + '>' + g[1] + '</option>').join('') + '</select>'
      + '<input class="in" id="auU" placeholder="نام کاربر…" value="' + U.esc(F.user) + '" style="width:170px"><input class="in" id="auQ" placeholder="شماره فاکتور / جزئیات…" value="' + U.esc(F.q) + '" style="width:220px">'
      + '<span class="fa xs" id="auN"></span></div><div class="tw" style="max-height:calc(100vh - 360px)"><table class="tb"><thead><tr><th>زمان</th><th>کاربر</th><th>رویداد</th><th>مورد</th><th>جزئیات</th></tr></thead><tbody id="auB"><tr><td colspan="5" class="mu">در حال بارگذاری…</td></tr></tbody></table></div></div>'
      : '<div class="card p"><b>گزارش فعالیت فقط در حالت سرور فعال است.</b><p class="mu sm">صفحه را با <code>?api=1</code> روی سرور باز کنید.</p></div>');
  if (!API()) return;
  const load = async () => {
    const s = TY.pg.get('audit'), b = U.$('#auB', root); if (!b) return;
    try {
      const r = await TY.api.req('GET', '/admin/audit?page=' + s.page + '&size=' + s.size + '&action=' + encodeURIComponent(F.action) + '&user=' + encodeURIComponent(F.user) + '&q=' + encodeURIComponent(F.q));
      if (!U.$('#auB')) return;
      b.innerHTML = r.rows.map(x => { const t = new Date(x.ts).getTime();
        return '<tr><td style="white-space:nowrap">' + U.jalaliShort(t) + ' · ' + U.time(t) + '</td><td>' + U.esc(x.user_name || '—') + '</td><td><span class="bg">' + U.esc(LBL[x.action] || x.action) + '</span></td><td class="m">' + U.esc(x.entity_id || '') + '</td><td class="fa xs">' + U.esc(detail(x.detail)) + '</td></tr>'; }).join('') || '<tr><td colspan="5" class="mu">رویدادی یافت نشد.</td></tr>';
      U.$('#auN', root).textContent = U.num(r.total) + ' رویداد';
      const host = b.closest('.tw'), old = host.nextElementSibling; if (old && old.classList.contains('pgbar')) old.remove();
      if (r.total > TY.pg.sizes[0]) host.after(TY.pg.bar('audit', r.total, load));
    } catch (e) { UI.toast(e.message, 'error'); }
  };
  const reset = () => { TY.pg.get('audit').page = 1; load(); };
  U.$('#auA', root).onchange = e => { F.action = e.target.value; reset(); };
  U.$('#auU', root).oninput = U.debounce(e => { F.user = e.target.value; reset(); }, 300);
  U.$('#auQ', root).oninput = U.debounce(e => { F.q = e.target.value; reset(); }, 300);
  load();
} };
})();
