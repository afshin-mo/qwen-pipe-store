/* نشان و مرکز «همگام‌سازی» صف آفلاین (فقط در حالت سرور) */
(() => {
const A = TY.api; if (!A || !A.on) return;
const U = TY.u, UI = TY.ui, esc = U.esc;
const sync = TY.sync = {};
const html = st => {
  if (st.failed) return ['bad', U.icon('alert', 14) + '<span>' + U.num(st.failed) + ' ناموفق</span>', 'عملیاتی که سرور نپذیرفت'];
  if (st.pending || st.offline) return ['war', U.icon(st.offline ? 'wifiOff' : 'refresh', 14) + '<span>' + (st.offline ? 'آفلاین' : 'در حال ارسال') + (st.pending ? ' · ' + U.num(st.pending) + ' در صف' : '') + '</span>', st.offline ? 'ارتباط با سرور قطع است؛ فروش‌ها در صف ثبت می‌شوند' : 'عملیات در صف ارسال است'];
  return null;
};
sync.badge = () => { const h = html(A.status()); return '<button class="syncb ' + (h ? h[0] : '') + '" id="syncBadge" ' + (h ? 'title="' + h[2] + '"' : 'hidden') + '>' + (h ? h[1] : '') + '</button>'; };
sync.paint = () => { const el = U.$('#syncBadge'); if (!el) return; const h = html(A.status()); el.hidden = !h; if (h) { el.className = 'syncb ' + h[0]; el.title = h[2]; el.innerHTML = h[1]; } };
sync.bind = () => { const el = U.$('#syncBadge'); if (el) el.onclick = sync.open; };
A.onSync(() => { sync.paint(); const m = U.$('#syncList'); if (m) sync.draw(m); });
sync.draw = box => {
  const q = A.queue(), t = ms => U.jalaliShort(ms) + ' · ' + U.time(ms), st = A.status();
  const sec = (title, rows) => rows ? '<div class="sm" style="font-weight:700;margin:12px 0 6px">' + title + '</div>' + rows : '';
  const pend = q.pending.map(i => '<div class="fx" style="gap:8px;padding:6px 0;border-bottom:1px dashed var(--bd)"><span class="bg">در صف</span><b class="sm">' + esc(i.label) + '</b>' + (i.local ? '<span class="fa xs">' + esc(i.local) + '</span>' : '') + '<span class="fa xs" style="margin-inline-start:auto">' + t(i.ts) + '</span></div>').join('');
  const fail = q.failed.map(i => '<div style="padding:8px 0;border-bottom:1px dashed var(--bd)"><div class="fx" style="gap:8px"><span class="bg" style="background:var(--dan-s,#fde2e2);color:var(--dan)">ناموفق</span><b class="sm">' + esc(i.label) + '</b>' + (i.local ? '<span class="fa xs">' + esc(i.local) + '</span>' : '') + '<span class="fa xs" style="margin-inline-start:auto">' + t(i.failedAt || i.ts) + '</span></div>'
    + '<div class="fa xs" style="color:var(--dan);margin:4px 0">' + esc(i.error || '') + '</div><div class="fx" style="gap:6px"><button class="btn s" data-rt="' + i.id + '">تلاش دوباره</button><button class="btn gh s" data-dl="' + i.id + '">حذف از فهرست</button></div></div>').join('');
  const map = q.map.slice(0, 8).map(m => '<div class="fx" style="gap:8px;padding:4px 0"><span class="fa xs">' + esc(m.local) + '</span><span class="mu">←</span><b class="sm">' + esc(m.no) + '</b><span class="fa xs" style="margin-inline-start:auto">' + t(m.ts) + '</span></div>').join('');
  box.innerHTML = '<div class="note ' + (st.offline ? 'bad' : 'good') + '" style="margin-bottom:6px">' + (st.offline ? 'ارتباط با سرور برقرار نیست. فروش و ثبت‌ها ادامه دارد و پس از وصل‌شدن خودکار ارسال می‌شود.' : 'ارتباط با سرور برقرار است.') + '</div>'
    + sec('در انتظار ارسال (' + U.num(q.pending.length) + ')', pend || '') + (q.pending.length ? '' : '<div class="mu sm" style="padding:8px 0">صف خالی است.</div>')
    + sec('ناموفق (' + U.num(q.failed.length) + ')', fail) + sec('شمارهٔ موقت ← شمارهٔ رسمی فاکتور', map)
    + '<p class="fa xs" style="margin-top:10px">فاکتورهای آفلاین با شمارهٔ موقت «پ-…» چاپ می‌شوند؛ شمارهٔ رسمی را سرور هنگام ثبت می‌دهد و در همین فهرست می‌آید.</p>';
  U.$$('[data-rt]', box).forEach(b => b.onclick = () => A.retryFailed(b.dataset.rt));
  U.$$('[data-dl]', box).forEach(b => b.onclick = () => A.dropFailed(b.dataset.dl));
};
sync.open = () => UI.modal({ title: 'همگام‌سازی با سرور', sub: 'صف عملیات آفلاین', size: 'm', body: '<div id="syncList"></div>',
  foot: '<button class="btn pri" data-go>ارسال الان</button><button class="btn gh" data-x2>بستن</button>',
  mount: (el, close) => { sync.draw(U.$('#syncList', el)); U.$('[data-go]', el).onclick = () => { A.down = false; A.flush(); }; U.$('[data-x2]', el).onclick = () => close(); } });
/* Service Worker: برنامه بدون اینترنت هم بالا بیاید (فایل‌های رابط کش می‌شوند؛ API هرگز) */
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
setTimeout(() => A.flush(), 1500);
})();
