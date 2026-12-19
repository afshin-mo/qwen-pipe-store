/* پیامک (کاوه‌نگار / sms.ir): ارسال از رابط + تنظیمات مدیر + گزارش ارسال. متن پیام را سرور از روی قالب می‌سازد؛ کلید API فقط روی سرور (رمزنگاری‌شده) می‌ماند. */
(() => {
const U = TY.u, S = TY.s, UI = TY.ui, esc = U.esc, API = () => TY.api && TY.api.on;
const SMS = TY.sms = {};
SMS.available = () => API() && S.feat('sms');
SMS.ready = () => SMS.available() && !!S.state.smsReady;
const KIND = { debt: 'یادآوری بدهی', check: 'یادآوری چک', sale: 'فاکتور فروش', purchase: 'فاکتور خرید', test: 'آزمایشی' };
const ST = { sent: ['ارسال شد', 'var(--acc2)'], failed: ['ناموفق', 'var(--dan)'], skipped: ['رد شد', 'var(--war)'] };

SMS.send = async (kind, ids, { force = false, label = '' } = {}) => {
  if (!SMS.available()) { UI.toast('پیامک فقط در حالت سرور و با قابلیت «پیامک» فعال است.', 'warn'); return null; }
  if (!SMS.ready()) { UI.toast(S.can('admin') ? 'ابتدا در تنظیمات ← پیامک، سرویس و کلید API را وارد کنید.' : 'پیامک هنوز راه‌اندازی نشده؛ از مدیر بخواهید.', 'warn'); return null; }
  if (!await UI.confirm({ title: 'ارسال پیامک', msg: U.num(ids.length) + ' پیام «' + (label || KIND[kind]) + '» ارسال شود؟', ok: 'ارسال کن', danger: false })) return null;
  try {
    const r = await TY.api.req('POST', '/sms/send', { kind, ids, force });
    const by = k => r.results.filter(x => x.status === k);
    UI.toast(U.num(r.sent) + ' پیام ارسال شد' + (by('failed').length ? '، ' + U.num(by('failed').length) + ' ناموفق' : '') + (by('skipped').length ? '، ' + U.num(by('skipped').length) + ' ردشده' : '') + '.', by('failed').length ? 'warn' : 'ok');
    if (by('failed').length + by('skipped').length) SMS.report(r.results);
    return r;
  } catch (e) { UI.toast(e.message, 'error'); TY.snd.play('error'); return null; }
};
SMS.report = results => UI.modal({ title: 'نتیجهٔ ارسال پیامک', size: 'm', body: '<div class="tw" style="max-height:360px"><table class="tb"><thead><tr><th>گیرنده</th><th>وضعیت</th><th>توضیح</th></tr></thead><tbody>'
  + results.map(r => { const s = ST[r.status] || ST.failed; return '<tr><td>' + esc(r.name || r.ref) + '</td><td><span class="bg" style="color:' + s[1] + '">' + s[0] + '</span></td><td class="fa xs">' + esc(r.error || '') + '</td></tr>'; }).join('') + '</tbody></table></div>',
  foot: '<button class="btn gh" data-x2>بستن</button>', mount: (el, close) => { U.$('[data-x2]', el).onclick = () => close(); } });
SMS.log = async () => {
  let r; try { r = await TY.api.req('GET', '/sms/log?size=100'); } catch (e) { return UI.toast(e.message, 'error'); }
  UI.modal({ title: 'گزارش ارسال پیامک', sub: U.num(r.total) + ' پیام', size: 'l', body: '<div class="tw" style="max-height:420px"><table class="tb"><thead><tr><th>زمان</th><th>نوع</th><th>گیرنده</th><th>وضعیت</th><th>متن</th></tr></thead><tbody>'
    + (r.rows.map(x => { const s = ST[x.status] || ST.failed, t = new Date(x.ts).getTime(); return '<tr><td class="nw">' + U.jalaliShort(t) + ' · ' + U.time(t) + '</td><td>' + esc(KIND[x.kind] || x.kind) + '</td><td dir="ltr">' + esc(x.recipient) + '</td><td><span class="bg" style="color:' + s[1] + '">' + s[0] + '</span>' + (x.error ? '<div class="fa xs">' + esc(x.error) + '</div>' : '') + '</td><td class="fa xs">' + esc(x.body) + '</td></tr>'; }).join('') || '<tr><td colspan="5" class="mu">هنوز پیامی ارسال نشده.</td></tr>') + '</tbody></table></div>',
    foot: '<button class="btn gh" data-x2>بستن</button>', mount: (el, close) => { U.$('[data-x2]', el).onclick = () => close(); } });
};

/* کارت تنظیمات پیامک (فقط مدیر، فقط حالت سرور) */
SMS.settingsCard = async host => {
  if (!SMS.available() || !S.can('admin')) return;
  const card = document.createElement('div'); card.className = 'card p'; card.id = 'smsCard';
  card.innerHTML = '<b class="sm">' + U.icon('msg', 15) + ' پیامک (کاوه‌نگار / sms.ir)</b><div class="fa xs" style="margin-top:6px">در حال خواندن…</div>'; host.appendChild(card);
  let c; try { c = await TY.api.req('GET', '/sms/config'); } catch (e) { card.innerHTML = '<b class="sm">پیامک</b><div class="fa xs">' + esc(e.message) + '</div>'; return; }
  const vars = { debt: '{name} {amount} {store}', check: '{name} {amount} {bank} {due} {store}', sale: '{name} {amount} {no} {store}', purchase: '{name} {amount} {store}' };
  card.innerHTML = '<b class="sm">' + U.icon('msg', 15) + ' پیامک (کاوه‌نگار / sms.ir)</b>'
    + '<div class="fld" style="margin-top:10px"><label>سرویس</label><select class="sel" id="smP"><option value="">غیرفعال</option>' + Object.entries(c.providers).map(([k, v]) => '<option value="' + k + '" ' + (c.provider === k ? 'selected' : '') + '>' + esc(v) + '</option>').join('') + '</select></div>'
    + '<div class="grid2"><div class="fld"><label>شمارهٔ خط ارسال</label><input class="in" id="smS" dir="ltr" value="' + esc(c.sender) + '" placeholder="مثلاً 10004346"></div>'
    + '<div class="fld"><label>کلید API ' + (c.keySet ? '<span class="bg" style="color:var(--acc2)">ذخیره شده</span>' : '') + '</label><input class="in" id="smK" dir="ltr" type="password" autocomplete="new-password" placeholder="' + (c.keySet ? 'برای تغییر، کلید جدید را وارد کنید' : 'کلید از پنل سرویس') + '"></div></div>'
    + Object.keys(vars).map(k => '<div class="fld"><label>قالب «' + esc(KIND[k]) + '» <span class="fa xs" dir="ltr">' + vars[k] + '</span></label><textarea class="ta" data-t="' + k + '" rows="2" maxlength="300">' + esc(c.tpl[k]) + '</textarea></div>').join('')
    + '<div class="fx" style="gap:8px;flex-wrap:wrap"><button class="btn pri s" id="smSave">ذخیره</button>' + (c.keySet ? '<button class="btn dan s" id="smClr">حذف کلید</button>' : '') + '<span style="margin-inline-start:auto"></span><input class="in" id="smTo" dir="ltr" inputmode="tel" placeholder="09…" style="width:130px"><button class="btn s" id="smTest">پیامک آزمایشی</button><button class="btn gh s" id="smLog">گزارش ارسال</button></div>'
    + '<p class="fa xs" style="margin-top:8px">کلید API فقط روی سرور و به‌صورت رمزنگاری‌شده نگهداری می‌شود و هرگز به مرورگر برنمی‌گردد.</p>';
  const body = extra => ({ provider: U.$('#smP', card).value, sender: U.$('#smS', card).value.trim(), tpl: Object.fromEntries(U.$$('[data-t]', card).map(t => [t.dataset.t, t.value])), ...extra });
  const put = async extra => { try { await TY.api.req('PUT', '/sms/config', body(extra)); await TY.api.pull(); UI.toast('تنظیمات پیامک ذخیره شد.', 'ok'); card.remove(); SMS.settingsCard(host); } catch (e) { UI.toast(e.message, 'error'); } };
  U.$('#smSave', card).onclick = () => put({ apiKey: U.$('#smK', card).value });
  const clr = U.$('#smClr', card); if (clr) clr.onclick = async () => { if (await UI.confirm({ title: 'حذف کلید API', msg: 'ارسال پیامک تا وارد کردن کلید جدید متوقف می‌شود.', ok: 'حذف کن' })) put({ clearKey: true }); };
  U.$('#smTest', card).onclick = async () => { try { const r = await TY.api.req('POST', '/sms/test', { to: U.$('#smTo', card).value }); UI.toast(r.status === 'sent' ? 'پیامک آزمایشی ارسال شد.' : 'ناموفق: ' + (r.error || ''), r.status === 'sent' ? 'ok' : 'error'); } catch (e) { UI.toast(e.message, 'error'); } };
  U.$('#smLog', card).onclick = SMS.log;
};
})();
