/* لوگوی فروشگاه: بارگذاری، کوچک‌سازی در مرورگر (حداکثر ۳۲۰px)، نمایش در سایدبار/چاپ. سرور فقط PNG/JPEG/WebP تا ۳۰۰KB می‌پذیرد. */
(() => {
const U = TY.u, S = TY.s, UI = TY.ui, API = () => TY.api && TY.api.on;
const B = TY.brand = {};
B.paint = () => { document.querySelectorAll('.sb-head .sb-mark').forEach(el => { el.outerHTML = U.logo(26); }); };
B.available = () => S.feat('branding') && S.can('admin');
const shrink = file => new Promise((ok, no) => {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return no(new Error('فقط تصویر PNG، JPEG یا WebP انتخاب کنید.'));
  const url = URL.createObjectURL(file), img = new Image();
  img.onload = () => { URL.revokeObjectURL(url);
    const k = Math.min(1, 320 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    let d = c.toDataURL('image/png'); if (d.length > 380000) d = c.toDataURL('image/jpeg', .85);     // PNG سنگین (عکس) ← JPEG
    ok(d); };
  img.onerror = () => { URL.revokeObjectURL(url); no(new Error('تصویر خوانده نشد.')); }; img.src = url;
});
B.card = host => {
  if (!B.available()) return;
  const logo = S.logo(), card = document.createElement('div'); card.className = 'card p';
  card.innerHTML = '<b class="sm">' + U.icon('image', 15) + ' لوگوی فروشگاه</b><div class="fx" style="gap:14px;margin-top:10px;align-items:center"><div class="logo-prev">' + (logo ? '<img src="' + logo + '" alt="لوگو">' : '<span class="mu sm">بدون لوگو</span>') + '</div>'
    + '<div style="display:flex;flex-direction:column;gap:8px"><button class="btn s" id="lgPick">' + U.icon('up', 14) + ' انتخاب تصویر</button>' + (logo ? '<button class="btn dan s" id="lgDel">حذف لوگو</button>' : '') + '<input type="file" id="lgFile" accept="image/png,image/jpeg,image/webp" hidden></div></div>'
    + '<p class="fa xs" style="margin-top:8px">لوگو در سایدبار و سربرگ فاکتورهای چاپی نمایش داده می‌شود. تصویر مربعی یا افقی با پس‌زمینهٔ شفاف بهتر است.</p>';
  host.appendChild(card);
  U.$('#lgPick', card).onclick = () => U.$('#lgFile', card).click();
  U.$('#lgFile', card).onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { const d = await shrink(f);
      if (API()) { await TY.api.req('PUT', '/branding/logo', { dataUrl: d }); await TY.api.pull(); } else S.commit(st => { st.settings.logo = d; }, { sound: 'ok' });
      UI.toast('لوگو ذخیره شد.', 'ok'); B.paint(); TY.app.refresh(); } catch (x) { UI.toast(x.message, 'error'); TY.snd.play('error'); }
  };
  const del = U.$('#lgDel', card); if (del) del.onclick = async () => {
    if (!await UI.confirm({ title: 'حذف لوگو', msg: 'لوگوی فروشگاه حذف شود؟', ok: 'حذف کن' })) return;
    try { if (API()) { await TY.api.req('DELETE', '/branding/logo'); await TY.api.pull(); } else S.commit(st => { delete st.settings.logo; }, { sound: 'click' }); B.paint(); TY.app.refresh(); } catch (x) { UI.toast(x.message, 'error'); }
  };
};
/* افزونهٔ صفحهٔ تنظیمات: کارت‌های لوگو و پیامک زیر کارت‌های موجود */
TY.settingsExt = root => {
  const store = root.querySelector('.spane[data-p="store"] .pbody'), sms = root.querySelector('.spane[data-p="sms"] .pbody');
  if (store) B.card(store);
  if (sms && TY.sms) TY.sms.settingsCard(sms);
  if (sms && !sms.children.length) { sms.closest('.spane').remove(); const t = root.querySelector('.snv[data-tab="sms"]'); if (t) t.remove(); }       // پیامک فقط برای مدیر در حالت سرور و با قابلیت فعال
};
})();
