/* گزارش باشگاه تاسیسات‌کاران (ریز فاکتورها و اقلام هر همکار، بدهی، یادآوری پیامکی) + داشبورد چک‌ها (صفحهٔ حسابداری) */
(() => {
const U = TY.u, S = TY.s, UI = TY.ui, V = TY.v = TY.v || {}, esc = U.esc;
const DAY = 864e5, C = { q: '', per: '90', debtOnly: false, sort: 'total', open: {} };
const PAY = { cash: 'نقدی', card: 'کارت', credit: 'نسیه', check: 'چک' };
const startOf = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
const smsOk = () => TY.sms && TY.sms.ready();

function data() {
  const from = C.per === 'all' ? 0 : Date.now() - (+C.per) * DAY, q = U.norm(C.q);
  const invs = S.state.invoices.filter(i => i.status === 'final' && i.ts >= from && i.customerId && i.customerId !== 'walkin');
  let list = S.state.customers.map(c => { const ii = invs.filter(i => i.customerId === c.id).sort((a, b) => b.ts - a.ts);
    return { c, ii, n: ii.length, total: U.sum(ii, i => i.total), last: ii[0] ? ii[0].ts : 0, qty: U.sum(ii, i => U.sum(i.lines, l => l.qty)) }; });
  list = list.filter(x => (x.n || x.c.debt > 0) && (!q || U.match(x.c.name + ' ' + (x.c.trade || ''), q)) && (!C.debtOnly || x.c.debt > 0));
  list.sort((a, b) => C.sort === 'debt' ? b.c.debt - a.c.debt : C.sort === 'last' ? b.last - a.last : C.sort === 'name' ? a.c.name.localeCompare(b.c.name, 'fa') : b.total - a.total);
  return list;
}
function linesHtml(i) {
  return '<table class="tb" style="margin:4px 0 10px"><thead><tr><th>کالا</th><th>تعداد</th><th>فی</th><th>جمع</th></tr></thead><tbody>'
    + i.lines.map(l => '<tr><td>' + esc(l.name || (S.prod(l.pid) || {}).name || '—') + (l.size ? ' <span class="fa xs">' + esc(l.size) + '</span>' : '') + '</td><td class="m">' + U.num1(l.qty) + ' ' + esc(l.unit || '') + '</td><td class="m">' + U.fmt(l.price) + '</td><td class="m"><b>' + U.fmt(l.price * l.qty) + '</b></td></tr>').join('') + '</tbody></table>';
}
function rowHtml(x) {
  const open = !!C.open[x.c.id], c = x.c;
  const head = '<tr class="clubrow"><td><button class="ib s" data-o="' + c.id + '" aria-label="جزئیات">' + U.icon(open ? 'chevD' : 'chevR', 14) + '</button></td><td><b>' + esc(c.name) + '</b><div class="fa xs">' + esc(c.trade || '') + (c.phone ? ' · <span dir="ltr">' + esc(c.phone) + '</span>' : '') + '</div></td>'
    + '<td class="m">' + U.num(x.n) + '</td><td class="m"><b>' + U.fmt(x.total) + '</b></td><td class="m" style="color:' + (c.debt > 0 ? 'var(--dan)' : 'inherit') + '"><b>' + U.fmt(c.debt) + '</b></td><td class="fa xs">' + (x.last ? U.jalaliShort(x.last) : '—') + '</td>'
    + '<td>' + (c.debt > 0 && TY.sms && TY.sms.available() ? '<button class="btn s" data-s="' + c.id + '" ' + (c.phone ? '' : 'disabled title="شمارهٔ تلفن ثبت نشده"') + '>' + U.icon('msg', 13) + ' یادآوری</button>' : '') + '</td></tr>';
  if (!open) return head;
  const inner = x.ii.map(i => '<div style="margin-bottom:6px"><div class="fx" style="gap:10px;flex-wrap:wrap"><b class="sm">' + esc(i.no) + '</b><span class="fa xs">' + U.jalaliShort(i.ts) + '</span><span class="bg">' + (PAY[i.payment] || i.payment) + '</span><b class="m" style="margin-inline-start:auto">' + U.money(i.total) + '</b></div>' + linesHtml(i) + '</div>').join('') || '<div class="mu sm">فاکتوری در این بازه نیست.</div>';
  return head + '<tr class="clubdet"><td></td><td colspan="6">' + inner + '</td></tr>';
}
async function exportXlsx(list) {
  if (!TY.xl || !TY.xl.sheet) return;
  const rows = []; list.forEach(x => x.ii.forEach(i => i.lines.forEach(l => rows.push([x.c.name, x.c.trade || '', i.no, U.jalaliShort(i.ts), PAY[i.payment] || i.payment, l.name || (S.prod(l.pid) || {}).name || '', l.qty, l.unit || '', l.price, l.price * l.qty, x.c.debt]))));
  if (!rows.length) return UI.toast('ردیفی برای خروجی نیست.', 'warn');
  await TY.xl.sheet('گزارش-باشگاه', ['همکار', 'صنف', 'شماره فاکتور', 'تاریخ', 'پرداخت', 'کالا', 'تعداد', 'واحد', 'فی', 'جمع ردیف', 'بدهی فعلی همکار'], rows);
}
V.club = { render(root) {
  const list = data(), tot = U.sum(list, x => x.total), debt = U.sum(list, x => x.c.debt), dl = list.filter(x => x.c.debt > 0 && x.c.phone);
  root.innerHTML = '<div class="hd"><div><h2>گزارش باشگاه تاسیسات‌کاران</h2><div class="sub">ریز فاکتورها و اقلام هر همکار، مانده بدهی و یادآوری پیامکی</div></div>'
    + '<div class="ha"><button class="btn" id="cbX">' + U.icon('sheet', 15) + ' خروجی اکسل</button>' + (TY.sms && TY.sms.available() ? '<button class="btn pri" id="cbS" ' + (dl.length ? '' : 'disabled') + '>' + U.icon('msg', 15) + ' یادآوری به بدهکاران (' + U.num(dl.length) + ')</button>' : '') + '</div></div>'
    + '<div class="stats"><div class="card st"><div class="l">' + U.icon('users', 16) + ' همکاران فعال</div><div class="val">' + U.num(list.length) + '</div></div>'
    + '<div class="card st"><div class="l">' + U.icon('cart', 16) + ' جمع خرید دوره</div><div class="val"><span data-cu="' + tot + '">۰</span> <small>تومان</small></div></div>'
    + '<div class="card st"><div class="l">' + U.icon('alert', 16) + ' مانده بدهی</div><div class="val" style="color:var(--dan)"><span data-cu="' + debt + '">۰</span> <small>تومان</small></div></div></div>'
    + '<div class="card p" style="margin-bottom:12px"><div class="fx" style="gap:10px;flex-wrap:wrap"><div class="sb">' + U.icon('search', 16) + '<input class="in" id="cbQ" placeholder="نام یا صنف…" value="' + esc(C.q) + '"></div>'
    + '<select class="sel" id="cbP" style="width:150px">' + [['30', '۳۰ روز اخیر'], ['90', '۹۰ روز اخیر'], ['365', 'یک سال اخیر'], ['all', 'همه']].map(o => '<option value="' + o[0] + '" ' + (C.per === o[0] ? 'selected' : '') + '>' + o[1] + '</option>').join('') + '</select>'
    + '<select class="sel" id="cbO" style="width:150px">' + [['total', 'بیشترین خرید'], ['debt', 'بیشترین بدهی'], ['last', 'آخرین خرید'], ['name', 'نام']].map(o => '<option value="' + o[0] + '" ' + (C.sort === o[0] ? 'selected' : '') + '>' + o[1] + '</option>').join('') + '</select>'
    + '<label class="fx" style="gap:6px"><span class="tg"><input type="checkbox" id="cbD" ' + (C.debtOnly ? 'checked' : '') + '><i></i></span><span class="sm">فقط بدهکاران</span></label></div></div>'
    + '<div class="card p"><div class="tw" style="max-height:calc(100vh - 430px)"><table class="tb"><thead><tr><th></th><th>همکار</th><th>فاکتور</th><th>جمع خرید</th><th>بدهی</th><th>آخرین خرید</th><th></th></tr></thead><tbody>'
    + (list.map(rowHtml).join('') || '<tr><td colspan="7"><div class="empty">' + U.icon('users', 30) + '<b>همکاری با این فیلتر نیست</b></div></td></tr>') + '</tbody></table></div></div>';
  U.$$('[data-cu]', root).forEach(el => U.countUp(el, +el.dataset.cu));
  const again = () => V.club.render(root);
  U.$('#cbQ', root).oninput = U.debounce(e => { C.q = e.target.value; again(); const n = U.$('#cbQ'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250);
  U.$('#cbP', root).onchange = e => { C.per = e.target.value; again(); }; U.$('#cbO', root).onchange = e => { C.sort = e.target.value; again(); }; U.$('#cbD', root).onchange = e => { C.debtOnly = e.target.checked; again(); };
  U.$$('[data-o]', root).forEach(b => b.onclick = () => { C.open[b.dataset.o] = !C.open[b.dataset.o]; again(); });
  U.$$('[data-s]', root).forEach(b => b.onclick = () => TY.sms.send('debt', [b.dataset.s], { label: 'یادآوری بدهی به ' + (S.cust(b.dataset.s) || {}).name }));
  U.$('#cbX', root).onclick = () => exportXlsx(list).catch(e => UI.toast(e.message, 'error'));
  const bs = U.$('#cbS', root); if (bs) bs.onclick = () => TY.sms.send('debt', dl.map(x => x.c.id), { label: 'یادآوری بدهی' });
} };

/* ---------- داشبورد چک‌ها (بالای دفتر چک در صفحهٔ حسابداری) ---------- */
const board = {};
board.html = () => {
  const t0 = startOf(), cs = S.state.checks, pend = cs.filter(c => c.status === 'pending'), inn = pend.filter(c => c.direction === 'in'), out = pend.filter(c => c.direction === 'out');
  const within = (a, d) => a.filter(c => c.due < t0 + (d + 1) * DAY), over = pend.filter(c => c.due < t0), bounced = cs.filter(c => c.status === 'bounced');
  const w7 = within(pend.filter(c => c.due >= t0), 7), flow = U.sum(within(inn, 30).filter(c => c.due >= t0), c => c.amount) - U.sum(within(out, 30).filter(c => c.due >= t0), c => c.amount);
  const card = (ic, t, v, sub, color) => '<div class="card st"><div class="l">' + U.icon(ic, 16) + ' ' + t + '</div><div class="val" style="' + (color ? 'color:' + color : '') + '"><span data-cu="' + v + '">۰</span> <small>تومان</small></div><div class="s">' + sub + '</div></div>';
  const up = pend.filter(c => c.due < t0 + 15 * DAY).sort((a, b) => a.due - b.due).slice(0, 8);
  const ds = c => { const d = Math.round((c.due - t0) / DAY); return d < 0 ? '<span style="color:var(--dan)">' + U.num(-d) + ' روز گذشته</span>' : d === 0 ? '<b style="color:var(--war)">امروز</b>' : U.num(d) + ' روز دیگر'; };
  const list = up.map(c => '<div class="fx" style="gap:8px;padding:6px 0;border-bottom:1px dashed var(--bd)"><span class="bg" style="color:' + (c.direction === 'in' ? 'var(--acc2)' : 'var(--war)') + '">' + (c.direction === 'in' ? 'دریافتی' : 'پرداختی') + '</span><b class="sm">' + esc(c.party) + '</b><span class="fa xs">' + esc(c.bank || '') + '</span>'
    + '<span class="m" style="margin-inline-start:auto"><b>' + U.fmt(c.amount) + '</b></span><span class="fa xs nw">' + ds(c) + '</span>' + (TY.sms && TY.sms.available() ? '<button class="ib s" data-ck="' + c.id + '" title="یادآوری پیامکی">' + U.icon('msg', 13) + '</button>' : '') + '</div>').join('');
  return '<div class="stats" id="ckBoard">'
    + card('ledger', 'دریافتی در جریان', U.sum(inn, c => c.amount), U.num(inn.length) + ' فقره', null)
    + card('bank', 'پرداختی در جریان', U.sum(out, c => c.amount), U.num(out.length) + ' فقره', null)
    + card('clock', 'سررسید ۷ روز آینده', U.sum(w7, c => c.amount), U.num(w7.length) + ' فقره', 'var(--war)')
    + card('alert', 'گذشته از سررسید', U.sum(over, c => c.amount), U.num(over.length) + ' فقره' + (bounced.length ? ' · ' + U.num(bounced.length) + ' برگشتی (' + U.compact(U.sum(bounced, c => c.amount)) + ')' : ''), over.length || bounced.length ? 'var(--dan)' : null)
    + '</div><div class="card p" style="margin-bottom:12px"><div class="fx" style="gap:10px;flex-wrap:wrap;margin-bottom:6px"><b class="sm">سررسیدهای نزدیک (۱۵ روز آینده و معوق)</b><span style="margin-inline-start:auto" class="fa xs">خالص جریان ۳۰ روز آینده: <b style="color:' + (flow < 0 ? 'var(--dan)' : 'var(--acc2)') + '">' + U.money(flow) + '</b></span></div>'
    + (list || '<div class="mu sm" style="padding:8px 0">چک در جریانی با سررسید نزدیک نیست.</div>') + '</div>';
};
board.bind = root => U.$$('[data-ck]', root).forEach(b => b.onclick = () => TY.sms.send('check', [b.dataset.ck], { label: 'یادآوری چک' }));
board.board = board.html; TY.club = board;
})();
