/* سود و زیان تفصیلی (FIFO) و گزارش جامع فاکتورها — از سرور خوانده می‌شود؛ چاپ فقط با دکمه */
(() => {
const U = TY.u, S = TY.s, UI = TY.ui, V = TY.v = TY.v || {};
const API = () => TY.api && TY.api.on, p2 = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
const isoOf = (gy, gm, gd) => gy + '-' + p2(gm) + '-' + p2(gd);
const startMs = v => v ? new Date(v + 'T00:00:00').getTime() : '';
const endMs = v => { if (!v) return ''; const d = new Date(v + 'T00:00:00'); d.setDate(d.getDate() + 1); return d.getTime(); };      // انتهای بازه شامل روز «تا» است
const addDays = (v, n) => { const d = new Date(v + 'T00:00:00'); d.setDate(d.getDate() + n); return iso(d); };
function presets() {                                                             // بازه‌های سریع بر اساس تقویم شمسی
  const n = new Date(), t = iso(n), j = TY.jd.toJ(n.getFullYear(), n.getMonth() + 1, n.getDate()), g = (y, m, d) => { const x = TY.jd.toG(y, m, d); return isoOf(x.gy, x.gm, x.gd); };
  const ms = g(j.jy, j.jm, 1), pm = j.jm === 1 ? [j.jy - 1, 12] : [j.jy, j.jm - 1];
  return { today: ['امروز', t, t], week: ['۷ روز اخیر', addDays(t, -6), t], month: ['این ماه', ms, t], lastmonth: ['ماه قبل', g(pm[0], pm[1], 1), addDays(ms, -1)], year: ['امسال', g(j.jy, 1, 1), t], all: ['همه', '', ''] };
}
const money = v => U.fmt(Math.round(v)), pct = v => U.num(v) + '٪';
const csv = (name, head, rows) => U.download(name, '\ufeff' + [head, ...rows].map(r => r.map(c => '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"').join(',')).join('\n'), 'text/csv');
const notice = () => '<div class="card p"><b>این گزارش فقط در حالت سرور فعال است.</b><p class="mu sm">بهای تمام‌شدهٔ FIFO و گزارش‌های تفصیلی از دیتابیس سرور محاسبه می‌شوند. صفحه را با <code>?api=1</code> باز کنید.</p></div>';
const filterBar = (F, extra) => '<div class="card p" style="margin-bottom:12px"><div class="fx" style="gap:8px;flex-wrap:wrap;margin-bottom:10px">'
  + Object.entries(presets()).map(([k, v]) => '<button class="chip" data-pre="' + k + '">' + v[0] + '</button>').join('')
  + '</div><div class="fx" style="gap:10px;flex-wrap:wrap;align-items:flex-end"><div class="fld" style="margin:0"><label>از تاریخ</label><input type="date" class="in" id="fFrom" value="' + F.from + '" style="width:150px"></div>'
  + '<div class="fld" style="margin:0"><label>تا تاریخ</label><input type="date" class="in" id="fTo" value="' + F.to + '" style="width:150px"></div>' + (extra || '') + '</div></div>';
function bindDates(root, F, reload) {
  const set = (a, b) => { F.from = a; F.to = b; U.$('#fFrom', root).value = a; U.$('#fTo', root).value = b; reload(); };
  U.$$('[data-pre]', root).forEach(b => b.onclick = () => { const p = presets()[b.dataset.pre]; set(p[1], p[2]); });
  U.$('#fFrom', root).onchange = e => { F.from = e.target.value; reload(); }; U.$('#fTo', root).onchange = e => { F.to = e.target.value; reload(); };
}

/* ====================== سود و زیان ====================== */
const PL = { from: '', to: '', tab: 'daily', d: null, sortK: 'net', dir: -1 };
const TABS = [['daily', 'روزانه'], ['monthly', 'ماهانه'], ['byProduct', 'کالا'], ['byCategory', 'دسته'], ['byCustomer', 'مشتری'], ['bySeller', 'فروشنده']];
const monthOf = day => { const [y, m, d] = day.split('-').map(Number), j = TY.jd.toJ(y, m, d); return { key: j.jy * 100 + j.jm, name: TY.jd.MN[j.jm - 1] + ' ' + U.num(j.jy).replace(/٬/g, '') }; };
function rowsOf(d, tab) {
  if (tab === 'daily') return d.daily.map(r => ({ name: U.jalaliShort(new Date(r.day + 'T12:00:00').getTime()) + ' — ' + U.weekday(new Date(r.day + 'T12:00:00').getTime()), key: r.day, invoices: r.invoices, qty: null, net: r.net, cogs: r.cogs, profit: r.profit, margin: r.net ? Math.round(r.profit * 1000 / r.net) / 10 : 0 })).reverse();
  if (tab === 'monthly') { const m = {}; d.daily.forEach(r => { const k = monthOf(r.day); const x = m[k.key] = m[k.key] || { name: k.name, key: k.key, invoices: 0, qty: null, net: 0, cogs: 0, profit: 0 }; x.invoices += r.invoices; x.net += r.net; x.cogs += r.cogs; x.profit += r.profit; }); return Object.values(m).sort((a, b) => b.key - a.key).map(x => ({ ...x, margin: x.net ? Math.round(x.profit * 1000 / x.net) / 10 : 0 })); }
  return d[tab];
}
function plHTML(d) {
  const s = d.summary, sign = (v, neg) => (neg ? '− ' : '') + money(v) + ' ت';
  const L = (label, val, o = {}) => '<div class="plr ' + (o.cls || '') + '"><div class="pll"><b>' + label + '</b>' + (o.hint ? '<span>' + o.hint + '</span>' : '') + '</div><div class="plv" ' + (o.color ? 'style="color:' + o.color + '"' : '') + '>' + val + (o.badge || '') + '</div></div>';
  const card = (ic, t, v, sub, col) => '<div class="card st"><div class="l">' + U.icon(ic, 16) + ' ' + t + '</div><div class="val" ' + (col ? 'style="color:' + col + '"' : '') + '>' + money(v) + ' <small>تومان</small></div><div class="s">' + sub + '</div></div>';
  const netCol = s.netProfit < 0 ? 'var(--dan)' : 'var(--acc2)';
  return '<div class="stats" style="margin-bottom:14px">' + card('chart', 'فروش خالص', s.net, U.num(s.invoices) + ' فاکتور نهایی')
    + card('box', 'بهای تمام‌شده (FIFO)', s.cogs, 'کالای فروخته‌شده') + card('cash', 'سود ناخالص', s.grossProfit, 'حاشیه ' + pct(s.margin), 'var(--acc2)')
    + card('wallet', 'سود خالص', s.netProfit, 'پس از ' + money(s.expenses.total) + ' هزینه', netCol) + '</div>'
    + '<div class="card p plbox" style="margin-bottom:14px"><div class="ct" style="margin-bottom:6px">محاسبهٔ سود — مرحله به مرحله</div>'
    + L('فروش ناخالص', sign(s.gross), { hint: 'جمع قیمت × تعداد همهٔ اقلام ' + U.num(s.invoices) + ' فاکتور نهایی (بدون مالیات)' })
    + L('تخفیف خودکار مشتری', sign(s.autoDiscount, 1), { cls: 'sub' }) + L('تخفیف نقدی', sign(s.manualDiscount, 1), { cls: 'sub' })
    + L('فروش خالص', sign(s.net), { cls: 'tot2', hint: 'فروش ناخالص − تخفیف‌ها' })
    + L('بهای تمام‌شدهٔ کالای فروخته‌شده', sign(s.cogs, 1), { hint: 'به روش FIFO: هر فروش از قدیمی‌ترین خرید کم می‌شود و با بهای همان خرید حساب می‌شود' })
    + L('سود ناخالص', sign(s.grossProfit), { cls: 'tot2', color: 'var(--acc2)', hint: 'فروش خالص − بهای تمام‌شده', badge: ' <span class="bg ok">' + pct(s.margin) + '</span>' })
    + L('هزینه‌ها', sign(s.expenses.total, 1), { hint: s.expenses.byCat.length ? '' : 'هزینه‌ای در این بازه ثبت نشده' })
    + s.expenses.byCat.map(x => L(U.esc(x.cat) + ' <span class="fa xs">(' + U.num(x.count) + ' مورد)</span>', sign(x.amount, 1), { cls: 'sub' })).join('')
    + L('سود خالص', sign(s.netProfit), { cls: 'tot2 fin', color: netCol, hint: 'سود ناخالص − هزینه‌ها' })
    + (s.ownerDraws ? L('برداشت مالک', sign(s.ownerDraws, 1), { cls: 'sub', hint: 'هزینه حساب نمی‌شود؛ فقط نقدینگی را کم می‌کند' }) + L('سود پس از برداشت', sign(s.retained), { cls: 'tot2', color: s.retained < 0 ? 'var(--dan)' : 'var(--acc2)' }) : '')
    + '<div class="fa xs" style="margin-top:10px;line-height:2">' + 'اطلاعات جانبی (در سود لحاظ نشده): مالیات ارزش افزودهٔ دریافتی ' + money(s.vat) + ' ت · جمع فاکتورها با مالیات ' + money(s.total) + ' ت · استرداد مرجوعی‌های جزئی ' + money(s.partialReturns) + ' ت (فاکتورها بعد از مرجوعی محاسبه شده‌اند) · فاکتور برگشتی: ' + U.num(s.returnedInvoices.count) + ' (' + money(s.returnedInvoices.total) + ' ت) · لغوشده: ' + U.num(s.cancelledInvoices.count) + ' (' + money(s.cancelledInvoices.total) + ' ت)' + '</div></div>';
}

function barsHTML(d) {
  const rows = d.daily.length > 62 ? rowsOf(d, 'monthly').reverse() : d.daily.map(r => ({ name: r.day.slice(5), profit: r.profit })); if (!rows.length) return '';
  const mx = Math.max(1, ...rows.map(r => Math.abs(r.profit)));
  return '<div class="card p" style="margin-bottom:12px"><div class="ct" style="margin-bottom:8px">سود ناخالص ' + (d.daily.length > 62 ? 'ماهانه' : 'روزانه') + '</div><div style="display:flex;align-items:flex-end;gap:3px;height:120px;overflow-x:auto;direction:ltr">'
    + rows.map(r => '<div title="' + U.esc(r.name) + ': ' + money(r.profit) + '" style="flex:1;min-width:8px;height:' + Math.max(3, Math.abs(r.profit) / mx * 100) + '%;background:' + (r.profit < 0 ? 'var(--dan)' : 'var(--acc)') + ';border-radius:5px 5px 0 0"></div>').join('') + '</div></div>';
}
function tableHTML(rows, tab) {
  const k = PL.sortK, dir = PL.dir, list = (tab === 'daily' || tab === 'monthly') ? rows : rows.slice().sort((a, b) => dir * ((a[k] > b[k]) - (a[k] < b[k])));
  const tot = list.reduce((a, r) => ({ invoices: a.invoices + (r.invoices || 0), net: a.net + r.net, cogs: a.cogs + r.cogs, profit: a.profit + r.profit }), { invoices: 0, net: 0, cogs: 0, profit: 0 });
  const th = (key, t) => '<th data-sort="' + key + '" style="cursor:pointer">' + t + (PL.sortK === key && tab !== 'daily' && tab !== 'monthly' ? (PL.dir < 0 ? ' ▼' : ' ▲') : '') + '</th>';
  return '<div class="tw" style="max-height:60vh"><table class="tb"><thead><tr>' + th('name', 'عنوان') + th('invoices', 'فاکتور') + th('net', 'فروش خالص') + th('cogs', 'بهای تمام‌شده') + th('profit', 'سود') + th('margin', 'حاشیه') + '</tr></thead><tbody>'
    + (list.map(r => '<tr><td>' + U.esc(r.name) + (r.code ? ' <span class="fa xs">' + U.esc(r.code) + '</span>' : '') + '</td><td class="m">' + U.num(r.invoices) + '</td><td class="m">' + money(r.net) + '</td><td class="m">' + money(r.cogs) + '</td><td class="m" style="color:' + (r.profit < 0 ? 'var(--dan)' : 'inherit') + '"><b>' + money(r.profit) + '</b></td><td><span class="bg ' + (r.margin >= 20 ? 'ok' : r.margin < 0 ? 'dan' : '') + '">' + pct(r.margin) + '</span></td></tr>').join('') || '<tr><td colspan="6" class="mu">داده‌ای در این بازه نیست.</td></tr>')
    + '</tbody><tfoot><tr><td><b>جمع</b></td><td class="m"><b>' + U.num(tot.invoices) + '</b></td><td class="m"><b>' + money(tot.net) + '</b></td><td class="m"><b>' + money(tot.cogs) + '</b></td><td class="m"><b>' + money(tot.profit) + '</b></td><td></td></tr></tfoot></table></div>';
}
V.pnl = { render(root) {
  if (!API()) { root.innerHTML = '<div class="hd"><div><h2>سود و زیان</h2></div></div>' + notice(); return; }
  if (!PL.from && !PL.to && !PL.init) { const p = presets().month; PL.from = p[1]; PL.to = p[2]; PL.init = 1; }
  root.innerHTML = '<div class="hd"><div><h2>سود و زیان تفصیلی</h2><div class="sub">محاسبهٔ مرحله‌به‌مرحلهٔ سود با بهای تمام‌شدهٔ FIFO، به تفکیک روز، ماه، کالا، دسته، مشتری و فروشنده</div></div><div class="ha"><button class="btn" id="plCsv">' + U.icon('down', 14) + ' اکسل (CSV)</button><button class="btn" id="plPrint">' + U.icon('print', 14) + ' چاپ</button></div></div>'
    + filterBar(PL) + '<div id="plBody"><div class="card p mu">در حال محاسبه…</div></div>';
  bindDates(root, PL, () => load()); const body = U.$('#plBody', root);
  const draw = () => {
    const d = PL.d; if (!d) return;
    body.innerHTML = plHTML(d) + barsHTML(d) + '<div class="card p"><div class="fx" style="gap:8px;flex-wrap:wrap;margin-bottom:10px">' + TABS.map(t => '<button class="chip ' + (PL.tab === t[0] ? 'on' : '') + '" data-tab="' + t[0] + '">' + t[1] + '</button>').join('') + '</div><div id="plT">' + tableHTML(rowsOf(d, PL.tab), PL.tab) + '</div></div>';
    U.$$('[data-tab]', body).forEach(b => b.onclick = () => { PL.tab = b.dataset.tab; PL.sortK = 'net'; PL.dir = -1; draw(); });
    U.$$('[data-sort]', body).forEach(h => h.onclick = () => { if (PL.sortK === h.dataset.sort) PL.dir = -PL.dir; else { PL.sortK = h.dataset.sort; PL.dir = h.dataset.sort === 'name' ? 1 : -1; } draw(); });
  };
  async function load() {
    try { PL.d = await TY.api.req('GET', '/reports/pnl?from=' + startMs(PL.from) + '&to=' + endMs(PL.to)); draw(); }
    catch (e) { body.innerHTML = '<div class="card p" style="color:var(--dan)">' + U.esc(e.message) + '</div>'; }
  }
  const label = () => 'بازه: ' + (PL.from ? U.jalali(startMs(PL.from)) : 'از ابتدا') + ' تا ' + (PL.to ? U.jalali(startMs(PL.to)) : 'امروز');
  U.$('#plPrint', root).onclick = () => { const d = PL.d; if (!d) return; const s = d.summary, rows = rowsOf(d, PL.tab);
    TY.pr.open('table', { title: 'سود و زیان — ' + TABS.find(t => t[0] === PL.tab)[1], sub: label(), stats: [['فروش خالص', money(s.net)], ['بهای تمام‌شده (FIFO)', money(s.cogs)], ['سود ناخالص', money(s.grossProfit)], ['هزینه‌ها', money(s.expenses.total)], ['سود خالص', money(s.netProfit)]],
      cols: [{ t: 'عنوان' }, { t: 'فاکتور', n: 1 }, { t: 'فروش خالص', n: 1 }, { t: 'بهای تمام‌شده', n: 1 }, { t: 'سود', n: 1 }, { t: 'حاشیه', n: 1 }], rows: rows.map(r => [r.name, U.num(r.invoices), money(r.net), money(r.cogs), money(r.profit), pct(r.margin)]) }); };
  U.$('#plCsv', root).onclick = () => { const d = PL.d; if (!d) return; csv('profit-loss-' + PL.tab + '.csv', ['عنوان', 'فاکتور', 'فروش خالص', 'بهای تمام شده (FIFO)', 'سود', 'حاشیه %'], rowsOf(d, PL.tab).map(r => [r.name, r.invoices, Math.round(r.net), Math.round(r.cogs), Math.round(r.profit), r.margin])); };
  load();
} };

/* ====================== گزارش جامع فاکتورها ====================== */
const IR = { from: '', to: '', q: '', status: 'final', payment: '', customer: '', user: '', category: '', product: '', min: '', max: '', sort: 'ts', dir: 'desc' };
const STT = { final: 'قطعی', returned: 'برگشتی', cancelled: 'لغو' };
const qs = (extra = '') => { const s = TY.pg.get('invrep'), o = { from: startMs(IR.from), to: endMs(IR.to), q: IR.q, status: IR.status, payment: IR.payment, customer: IR.customer, user: IR.user, category: IR.category, product: IR.product, min: IR.min.replace(/[^\d]/g, ''), max: IR.max.replace(/[^\d]/g, ''), sort: IR.sort, dir: IR.dir, page: s.page, size: s.size };
  return '?' + Object.entries(o).filter(([, v]) => v !== '' && v != null).map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&') + extra; };
const sel = (id, label, opts, v) => '<div class="fld" style="margin:0"><label>' + label + '</label><select class="sel" id="' + id + '" style="width:160px"><option value="">همه</option>' + opts.map(o => '<option value="' + U.esc(o[0]) + '" ' + (String(o[0]) === String(v) ? 'selected' : '') + '>' + U.esc(o[1]) + '</option>').join('') + '</select></div>';
V.invrep = { render(root) {
  if (!API()) { root.innerHTML = '<div class="hd"><div><h2>گزارش فاکتورها</h2></div></div>' + notice(); return; }
  if (!IR.from && !IR.to && !IR.init) { const p = presets().month; IR.from = p[1]; IR.to = p[2]; IR.init = 1; }
  const users = S.state.users.map(u => [u.id, u.name]), cats = S.state.categories.map(c => [c.id, c.name]), prods = S.state.products.map(p => [p.id, p.code + ' — ' + p.name]), custs = S.state.customers.map(c => [c.id, c.name]);
  const extra = sel('fSt', 'وضعیت', Object.entries(STT), IR.status).replace('<option value="">همه</option>', '<option value="">همه</option>') + sel('fPay', 'تسویه', [['cash', 'نقد'], ['card', 'کارت'], ['check', 'چک'], ['credit', 'نسیه']], IR.payment) + sel('fCust', 'مشتری', custs, IR.customer) + sel('fUser', 'فروشنده', users, IR.user) + sel('fCat', 'دسته', cats, IR.category) + sel('fProd', 'کالا', prods, IR.product)
    + '<div class="fld" style="margin:0"><label>مبلغ از</label><input class="in money" id="fMin" value="' + U.esc(IR.min) + '" style="width:120px"></div><div class="fld" style="margin:0"><label>تا</label><input class="in money" id="fMax" value="' + U.esc(IR.max) + '" style="width:120px"></div>'
    + '<div class="fld" style="margin:0"><label>جستجو</label><input class="in" id="fQ" placeholder="مشتری / شماره / توضیح" value="' + U.esc(IR.q) + '" style="width:190px"></div>';
  root.innerHTML = '<div class="hd"><div><h2>گزارش جامع فاکتورها</h2><div class="sub">فیلتر دقیق، جمع‌ها، بهای تمام‌شده و سود هر فاکتور، ریز اقلام و لایه‌های FIFO</div></div><div class="ha"><button class="btn" id="irCsv">' + U.icon('down', 14) + ' اکسل (CSV)</button><button class="btn" id="irPrint">' + U.icon('print', 14) + ' چاپ</button></div></div>'
    + filterBar(IR, extra) + '<div id="irTot" class="fx" style="gap:10px;flex-wrap:wrap;margin-bottom:12px"></div><div class="card p"><div class="tw" style="max-height:62vh"><table class="tb"><thead id="irHead"></thead><tbody id="irBody"><tr><td class="mu">در حال بارگذاری…</td></tr></tbody></table></div><div id="irPg"></div></div>';
  UI.money && UI.money(root);
  const reload = () => { TY.pg.get('invrep').page = 1; load(); }; bindDates(root, IR, reload);
  const link = (id, k) => U.$(id, root).onchange = e => { IR[k] = e.target.value; reload(); };
  link('#fSt', 'status'); link('#fPay', 'payment'); link('#fCust', 'customer'); link('#fUser', 'user'); link('#fCat', 'category'); link('#fProd', 'product');
  U.$('#fMin', root).onchange = e => { IR.min = e.target.value; reload(); }; U.$('#fMax', root).onchange = e => { IR.max = e.target.value; reload(); };
  U.$('#fQ', root).oninput = U.debounce(e => { IR.q = e.target.value; reload(); }, 300);
  let last = null;
  const COLS = [['no', 'شماره'], ['ts', 'تاریخ'], ['customer', 'مشتری'], [null, 'فروشنده'], [null, 'تسویه'], [null, 'وضعیت'], [null, 'ناخالص'], [null, 'تخفیف'], [null, 'مالیات'], ['total', 'جمع'], [null, 'بها'], ['profit', 'سود']];
  U.$('#irHead', root).innerHTML = '<tr>' + COLS.map(c => '<th' + (c[0] ? ' data-s="' + c[0] + '" style="cursor:pointer"' : '') + '>' + c[1] + (c[0] && IR.sort === c[0] ? (IR.dir === 'desc' ? ' ▼' : ' ▲') : '') + '</th>').join('') + '</tr>';
  U.$$('#irHead [data-s]', root).forEach(h => h.onclick = () => { IR.dir = IR.sort === h.dataset.s && IR.dir === 'desc' ? 'asc' : 'desc'; IR.sort = h.dataset.s; V.invrep.render(root); });
  async function load() {
    const body = U.$('#irBody', root); if (!body) return;
    try {
      const r = last = await TY.api.req('GET', '/reports/invoices' + qs()), t = r.totals;
      U.$('#irTot', root).innerHTML = [['تعداد', U.num(t.count)], ['فروش ناخالص', money(t.gross)], ['تخفیف', money(t.discounts)], ['فروش خالص', money(t.net)], ['مالیات', money(t.vat)], ['جمع با مالیات', money(t.total)], ['بهای تمام‌شده', money(t.cogs)], ['سود', money(t.profit)]].map(x => '<div class="card p" style="flex:1;min-width:120px;padding:10px 14px"><div class="fa xs">' + x[0] + '</div><b>' + x[1] + '</b></div>').join('');
      body.innerHTML = r.rows.map(i => '<tr data-id="' + U.esc(i.id) + '" style="cursor:pointer"><td><b>' + U.esc(i.no) + '</b>' + (i.partial ? ' <span class="bg">مرجوعی جزئی</span>' : '') + '</td><td style="white-space:nowrap">' + U.jalaliShort(i.ts) + ' · ' + U.time(i.ts) + '</td><td>' + U.esc(i.customer_name) + '</td><td>' + U.esc(i.seller || '—') + '</td><td>' + U.payTx(i.payment) + '</td><td><span class="bg ' + (i.status === 'final' ? 'ok' : 'dan') + '">' + (STT[i.status] || i.status) + '</span></td><td class="m">' + money(i.sub) + '</td><td class="m">' + money(i.auto_disc + i.disc) + '</td><td class="m">' + money(i.vat) + '</td><td class="m"><b>' + money(i.total) + '</b></td><td class="m">' + money(i.cogs) + '</td><td class="m" style="color:' + (i.profit < 0 ? 'var(--dan)' : 'inherit') + '">' + money(i.profit) + '</td></tr>').join('') || '<tr><td colspan="12" class="mu">فاکتوری با این فیلترها نیست.</td></tr>';
      U.$$('#irBody tr[data-id]', root).forEach(tr => tr.onclick = () => detail(tr.dataset.id));
      const host = U.$('#irPg', root); host.innerHTML = ''; if (r.total > TY.pg.sizes[0]) host.appendChild(TY.pg.bar('invrep', r.total, () => load()));
    } catch (e) { body.innerHTML = '<tr><td colspan="12" style="color:var(--dan)">' + U.esc(e.message) + '</td></tr>'; }
  }
  const all = async () => (await TY.api.req('GET', '/reports/invoices' + qs('&export=1'))).rows;
  const label = () => 'بازه: ' + (IR.from ? U.jalali(startMs(IR.from)) : 'از ابتدا') + ' تا ' + (IR.to ? U.jalali(startMs(IR.to)) : 'امروز');
  U.$('#irCsv', root).onclick = async () => { try { const rows = await all(); csv('invoices-report.csv', ['شماره', 'تاریخ', 'مشتری', 'فروشنده', 'تسویه', 'وضعیت', 'ناخالص', 'تخفیف', 'مالیات', 'جمع', 'بهای تمام شده', 'سود'], rows.map(i => [i.no, U.jalali(i.ts), i.customer_name, i.seller, U.payTx(i.payment), STT[i.status] || i.status, i.sub, i.auto_disc + i.disc, i.vat, i.total, i.cogs, i.profit])); } catch (e) { UI.toast(e.message, 'error'); } };
  U.$('#irPrint', root).onclick = async () => { try { const rows = await all(), t = last ? last.totals : null;
    TY.pr.open('table', { title: 'گزارش فاکتورها', sub: label() + ' · ' + U.num(rows.length) + ' فاکتور', stats: t ? [['فروش خالص', money(t.net)], ['جمع با مالیات', money(t.total)], ['بهای تمام‌شده', money(t.cogs)], ['سود', money(t.profit)]] : null,
      cols: [{ t: 'شماره' }, { t: 'تاریخ' }, { t: 'مشتری' }, { t: 'تسویه' }, { t: 'وضعیت' }, { t: 'جمع', n: 1 }, { t: 'بها', n: 1 }, { t: 'سود', n: 1 }], rows: rows.map(i => [i.no, U.jalaliShort(i.ts), i.customer_name, U.payTx(i.payment), STT[i.status] || i.status, money(i.total), money(i.cogs), money(i.profit)]) }); } catch (e) { UI.toast(e.message, 'error'); } };
  async function detail(id) {
    try {
      const d = await TY.api.req('GET', `/invoices/${id}/detail`), prof = d.profit !== null;
      UI.modal({ title: 'فاکتور ' + d.no, sub: U.jalaliFull(d.ts) + ' · ' + U.time(d.ts) + ' · ' + U.esc(d.customer) + ' · فروشنده: ' + U.esc(d.seller || '—'), size: 'l',
        body: '<div class="tw"><table class="tb"><thead><tr><th>کالا</th><th>تعداد</th><th>فی</th><th>مبلغ</th>' + (prof ? '<th>بهای تمام‌شده (FIFO)</th><th>لایه‌های مصرف‌شده</th>' : '') + '</tr></thead><tbody>'
          + d.lines.map(l => '<tr><td>' + U.esc(l.name) + '<div class="fa xs">' + U.esc(l.code || '') + '</div></td><td class="m">' + U.num1(l.qty) + ' ' + U.esc(l.unit) + '</td><td class="m">' + money(l.price) + '</td><td class="m">' + money(l.amount) + '</td>'
            + (prof ? '<td class="m">' + money(l.cogs) + '</td><td class="fa xs">' + (l.lots.map(x => U.num1(x.qty) + ' × ' + money(x.unitCost) + (x.ts ? ' <span class="mu">(' + U.jalaliShort(x.ts) + ')</span>' : '')).join('<br>') || '—') + '</td>' : '') + '</tr>').join('')
          + '</tbody></table></div><div class="fa xs" style="margin-top:10px;line-height:2">جمع اقلام ' + money(d.sub) + ' · تخفیف ' + money(d.autoDisc + d.disc) + ' · مالیات ' + money(d.vat) + ' · <b>جمع ' + money(d.total) + ' ت</b>' + (prof ? ' · سود ' + money(d.profit) + ' ت' : '') + (d.returned ? ' · استرداد مرجوعی ' + money(d.returned) + ' ت' : '') + (d.note ? '<br>توضیح: ' + U.esc(d.note) : '') + '</div>',
        foot: (S.inv(id) ? '<button class="btn pri" data-pr>' + U.icon('print', 14) + ' چاپ فاکتور</button>' : '') + '<button class="btn gh" data-x>بستن</button>',
        mount: (el) => { const b = U.$('[data-pr]', el); if (b) b.onclick = () => TY.pr.open('invoice', S.inv(id)); } });
    } catch (e) { UI.toast(e.message, 'error'); }
  }
  load();
} };
})();
