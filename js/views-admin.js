/* صفحات: حسابداری · همکاران · گزارشات · کاربران · تنظیمات · دسته‌بندی */
(() => {
const U = TY.u, S = TY.s, UI = TY.ui, CH = TY.ch, M = TY.md;
const V = TY.v = TY.v || {};

/* ================= حسابداری ================= */
const A = {tab:'all', st:'all', q:''};

function checkRow(c) {
  const badge = c.status === 'pending' ? U.dueBadge(c.due) : null;
  const dirBg = c.direction === 'in' ? '<span class="bg inf">دریافتی</span>' : '<span class="bg">پرداختی</span>';
  let acts;
  if (c.status === 'pending' && S.can('checks')) {
    acts = c.direction === 'in'
      ? '<button class="btn s" data-a="clear" data-id="' + c.id + '">وصول</button>'
        + '<button class="btn dan s" data-a="bounce" data-id="' + c.id + '">برگشت</button>'
        + '<button class="btn s" data-a="spend" data-id="' + c.id + '">خرج</button>'
      : '<button class="btn s" data-a="pay" data-id="' + c.id + '">پاس شد</button>';
  } else {
    acts = '<button class="ib s" data-e="' + c.id + '" data-perm="discount|catalog">' + U.icon('eye',13) + '</button>';
  }
  return '<tr class="cl" data-c="' + c.id + '">'
    + '<td><span class="mono">' + U.say(c.sayadi) + '</span></td>'
    + '<td>' + dirBg + '</td>'
    + '<td>' + U.esc(c.party) + '</td>'
    + '<td>' + U.esc(c.bank) + '</td>'
    + '<td class="nw">' + U.jalali(c.due) + ' ' + (badge ? '<span class="bg ' + badge.c + '">' + badge.t + '</span>' : '') + '</td>'
    + '<td class="m"><b>' + U.fmt(c.amount) + '</b></td>'
    + '<td>' + U.chBg(c.status) + '</td>'
    + '<td><div class="acts">' + acts + '</div></td></tr>';
}

V.accounting = {render(root) {
  TY.app._charts = null;
  let cs = S.state.checks.slice().sort((a, b) => a.due - b.due);
  if (A.tab !== 'all') cs = cs.filter(c => c.direction === A.tab);
  if (A.st !== 'all') cs = cs.filter(c => c.status === A.st);
  if (A.q) {
    const q = U.norm(A.q), digits = U.toEn(A.q).replace(/\D/g, '');
    cs = cs.filter(c => U.match(c.party + ' ' + c.bank, q) || (digits && c.sayadi.includes(digits)));
  }
  const supLine = S.state.suppliers.map(s => U.esc(s.name.split(' ')[0]) + ' ' + U.compact(s.balance)).join(' · ');
  const statusOpts = ['pending','cleared','bounced','spent','paid','void']
    .map(s => '<option value="' + s + '" ' + (A.st === s ? 'selected' : '') + '>' + U.chTx(s) + '</option>').join('');
  const adminBtns = S.can('checks')
    ? '<button class="btn s" id="aSup">' + U.icon('bank',15) + ' پرداخت به تامین‌کننده</button>'
      + '<button class="btn s" id="aPrint">' + U.icon('print',15) + ' چاپ دفتر</button>'
      + '<button class="btn pri" id="aNew">' + U.icon('plus',16) + ' ثبت چک</button>'
    : '';
  const rows = cs.map(checkRow).join('')
    || '<tr><td colspan="8"><div class="empty">' + U.icon('ledger',30) + '<b>چکی مطابق فیلتر نیست</b></div></td></tr>';
  root.innerHTML = '<div class="hd"><div><h2>حسابداری و دفتر چک صیادی</h2><div class="sub">نقدینگی زنده، مطالبات و گردش کامل چک‌ها</div></div>'
    + '<div class="ha">' + adminBtns + '</div></div>'
    + '<div class="stats">'
    + '<div class="card st"><div class="l">' + U.icon('wallet',16) + ' موجودی نقد و بانک</div><div class="val"><span data-cu="' + S.cash() + '">۰</span> <small>تومان</small></div><div class="s">شامل وصول چک‌ها و تسویه‌های نقدی</div></div>'
    + '<div class="card st click" id="aRec"><div class="l">' + U.icon('users',16) + ' مطالبات از همکاران</div><div class="val"><span data-cu="' + S.rec() + '">۰</span> <small>تومان</small></div><div class="s">نسیه باز و چک برگشتی · مشاهده حساب‌ها ←</div></div>'
    + '<div class="card st"><div class="l">' + U.icon('bank',16) + ' بدهی به کارخانجات</div><div class="val"><span data-cu="' + S.pay() + '">۰</span> <small>تومان</small></div><div class="s">' + supLine + '</div></div>'
    + '</div>' + (TY.club ? TY.club.board() : '')
    + '<div class="card"><div class="ptb">'
    + '<div class="seg" id="aTab"><button class="' + (A.tab === 'all' ? 'on' : '') + '" data-t="all">همه</button>'
    + '<button class="' + (A.tab === 'in' ? 'on' : '') + '" data-t="in">دریافتی</button>'
    + '<button class="' + (A.tab === 'out' ? 'on' : '') + '" data-t="out">پرداختی</button></div>'
    + '<select class="sel" id="aSt" style="width:145px"><option value="all">همه وضعیت‌ها</option>' + statusOpts + '</select>'
    + '<div class="sb">' + U.icon('search',16) + '<input class="in" id="aQ" placeholder="طرف حساب، بانک یا شناسه صیادی…" value="' + U.esc(A.q) + '"></div></div>'
    + '<div class="tw"><table class="tb"><thead><tr><th>شناسه صیادی</th><th>نوع</th><th>طرف حساب</th><th>بانک</th><th>سررسید</th><th>مبلغ (تومان)</th><th>وضعیت</th><th>عملیات</th></tr></thead><tbody id="aBody">'
    + rows + '</tbody></table></div>'
    + '<div class="tf"><span>' + U.num(cs.length) + ' فقره چک</span><span>جمع: <b style="color:var(--acc2)">' + U.money(U.sum(cs, c => c.amount)) + '</b></span></div></div>';

  TY.pg.attach(U.$('#aBody', root), 'checks');
  U.$$('[data-cu]', root).forEach(el => U.countUp(el, +el.dataset.cu));
  U.$$('#aTab button', root).forEach(b => b.addEventListener('click', () => { A.tab = b.dataset.t; TY.app.refresh(); }));
  U.$('#aSt', root).addEventListener('change', e => { A.st = e.target.value; TY.app.refresh(); });
  const q = U.$('#aQ', root);
  q.addEventListener('input', U.debounce(() => {
    A.q = q.value; TY.app.refresh();
    const n = U.$('#aQ'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); }
  }, 200));
  q.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); A.q = ''; TY.app.refresh(); } });
  U.$('#aRec', root).addEventListener('click', () => TY.app.go('installers'));
  if (TY.club) TY.club.bind(root);
  const nw = U.$('#aNew', root), sp = U.$('#aSup', root), pr = U.$('#aPrint', root);
  if (nw) nw.addEventListener('click', () => M.check('in'));
  if (sp) sp.addEventListener('click', () => M.supPay());
  if (pr) pr.addEventListener('click', () => TY.pr.open('checks', null));
  U.$$('[data-a]', root).forEach(b => b.addEventListener('click', e => { e.stopPropagation(); M.checkAct(b.dataset.id, b.dataset.a); }));
  U.$$('[data-e]', root).forEach(b => b.addEventListener('click', e => { e.stopPropagation(); M.checkDrawer(S.check(b.dataset.e)); }));
  U.$$('[data-c]', root).forEach(tr => tr.addEventListener('click', e => {
    if (e.target.closest('button')) return;
    M.checkDrawer(S.check(tr.dataset.c));
  }));
}};

/* ================= همکاران ================= */
const I = {q:'', sort:'buy'};

function crewCard(c) {
  const pct = U.clamp(c.debt / Math.max(1, c.limit) * 100, 0, 100);
  const cls = pct > 90 ? 'dan' : pct > 65 ? 'war' : '';
  const debtColor = c.debt > 0 ? 'var(--war)' : 'var(--acc2)';
  return '<div class="card cc" data-c="' + c.id + '">'
    + '<div class="fx"><span class="av l">' + U.esc(U.ini(c.name)) + '</span>'
    + '<div style="flex:1"><b style="font-size:13.5px">' + U.esc(c.name) + '</b><div class="fa xs">' + U.esc(c.trade) + ' · ' + U.esc(c.phone || '—') + '</div></div>'
    + '<span class="bg ok">' + U.pct(c.disc) + '</span></div>'
    + '<div class="cst"><span>خرید کل<b>' + U.compact(c.total) + '</b></span><span>فاکتور<b>' + U.num(c.n) + '</b></span>'
    + '<span>بدهی<b style="color:' + debtColor + '">' + U.compact(c.debt) + '</b></span></div>'
    + '<div class="cbl"><span>اعتبار مصرف‌شده از سقف ' + U.compact(c.limit) + '</span><span>' + U.pct(pct) + '</span></div>'
    + '<div class="pr" style="margin-bottom:10px"><i class="' + cls + '" style="width:' + pct + '%"></i></div>'
    + '<div class="fx"><button class="btn pri s" data-p="' + c.id + '" data-perm="pos">' + U.icon('cart',13) + ' فاکتور</button>'
    + '<button class="btn s" data-s="' + c.id + '" data-perm="checks" ' + (c.debt <= 0 ? 'disabled' : '') + '>تسویه</button>'
    + '<button class="ib s" data-e="' + c.id + '">' + U.icon('pen',13) + '</button></div></div>';
}

V.installers = {render(root) {
  TY.app._charts = null;
  let list = S.state.customers.map(c => {
    const invs = S.fin().filter(i => i.customerId === c.id);
    return Object.assign({}, c, {n: invs.length, total: U.sum(invs, i => i.total)});
  });
  if (I.q) {
    const q = U.norm(I.q);
    list = list.filter(c => U.match(c.name + ' ' + c.trade, q));
  }
  list.sort((a, b) => I.sort === 'debt' ? b.debt - a.debt : I.sort === 'name' ? a.name.localeCompare(b.name, 'fa') : b.total - a.total);
  const cards = list.map(crewCard).join('')
    || '<div class="card p" style="grid-column:1/-1"><div class="empty">' + U.icon('users',32) + '<b>همکاری یافت نشد</b></div></div>';
  root.innerHTML = '<div class="hd"><div><h2>باشگاه تاسیسات‌کاران</h2><div class="sub">حساب اختصاصی مجریان، تخفیف همکاری و سقف اعتبار پروژه‌ای</div></div>'
    + '<div class="ha"><button class="btn pri" id="cNew" data-perm="discount|catalog">' + U.icon('plus',16) + ' افزودن همکار</button></div></div>'
    + '<div class="card p" style="margin-bottom:12px"><div class="fx" style="flex-wrap:wrap">'
    + '<div class="sb">' + U.icon('search',16) + '<input class="in" id="cQ" placeholder="نام یا حوزه فعالیت…" value="' + U.esc(I.q) + '"></div>'
    + '<select class="sel" id="cSort" style="width:160px">'
    + '<option value="buy" ' + (I.sort === 'buy' ? 'selected' : '') + '>بیشترین خرید</option>'
    + '<option value="debt" ' + (I.sort === 'debt' ? 'selected' : '') + '>بیشترین بدهی</option>'
    + '<option value="name" ' + (I.sort === 'name' ? 'selected' : '') + '>نام الفبایی</option></select>'
    + '<span class="bg">' + U.num(list.length) + ' همکار فعال</span></div></div>'
    + '<div class="crew">' + cards + '</div>';
  const q = U.$('#cQ', root);
  q.addEventListener('input', U.debounce(() => {
    I.q = q.value; TY.app.refresh();
    const n = U.$('#cQ'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); }
  }, 200));
  q.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); I.q = ''; TY.app.refresh(); } });
  U.$('#cSort', root).addEventListener('change', e => { I.sort = e.target.value; TY.app.refresh(); });
  U.$('#cNew', root).addEventListener('click', () => M.customer());
  U.$$('[data-c]', root).forEach(card => card.addEventListener('click', e => {
    if (e.target.closest('button')) return;
    M.customerDrawer(S.cust(card.dataset.c));
  }));
  U.$$('[data-p]', root).forEach(b => b.addEventListener('click', () => {
    TY.pos.cust = b.dataset.p;
    if (S.can('discount')) TY.pos.tier = 'trade';
    TY.app.go('pos');
  }));
  U.$$('[data-s]', root).forEach(b => b.addEventListener('click', () => {
    const c = S.cust(b.dataset.s);
    if (c && c.debt > 0) M.settle(c);
  }));
  U.$$('[data-e]', root).forEach(b => b.addEventListener('click', () => M.customer(S.cust(b.dataset.e))));
}};

/* ================= گزارشات ================= */
const R = {p:'monthly', st:'all', q:'', party:'cust', from:'', to:''};

function rangeOf() {
  if (R.p !== 'custom') return {label: S.pLabel(R.p), test: i => S.inP(i, R.p)};
  const f = R.from ? U.dayStart(U.fromDate(R.from)) : U.addDays(U.dayStart(Date.now()), -30);
  const t = R.to ? U.dayStart(U.fromDate(R.to)) + 864e5 : Date.now() + 864e5;
  return {label: U.jalali(f) + ' تا ' + U.jalali(t - 864e5), test: i => i.ts >= f && i.ts < t, f, t};
}
function prevTest() {
  const now = Date.now();
  if (R.p === 'daily') { const s = U.addDays(U.dayStart(now), -1); return i => i.ts >= s && i.ts < s + 864e5; }
  if (R.p === 'monthly') {
    const d = new Date(); d.setMonth(d.getMonth() - 1);
    const j = U.jp(d.getTime());
    return i => { const p = U.jp(i.ts); return p.y === j.y && p.m === j.m; };
  }
  if (R.p === 'yearly') { const y = U.jp(now).y - 1; return i => U.jp(i.ts).y === y; }
  const r = rangeOf(), len = r.t - r.f;
  return i => i.ts >= r.f - len && i.ts < r.f;
}
function delta(cur, prev) {
  if (!prev) return cur ? '<span class="bg inf">دوره قبل ۰</span>' : '<span class="bg">—</span>';
  const d = (cur - prev) / prev * 100;
  const cls = d >= 0 ? 'ok' : 'dan';
  return '<span class="bg ' + cls + '">' + U.icon(d >= 0 ? 'upR' : 'downR', 11) + ' ' + U.pct(Math.abs(d)) + '</span>';
}
function invRow(i) {
  const acts = ['<button class="ib s" data-pi="' + i.id + '" title="پیش‌نمایش و چاپ">' + U.icon('print',13) + '</button>'];
  if (S.can('pos')) acts.push('<button class="ib s" data-dup="' + i.id + '" title="تکرار فاکتور">' + U.icon('refresh',13) + '</button>');
  if (i.status === 'final' && S.can('pos')) acts.push('<button class="ib s" data-r="' + i.id + '" title="برگشت کامل">' + U.icon('undo',13) + '</button>');
  return '<tr class="cl" data-i="' + i.id + '"><td><span class="mono">' + U.esc(i.no) + '</span></td>'
    + '<td class="nw">' + U.jalaliShort(i.ts) + ' · ' + U.time(i.ts) + '</td>'
    + '<td>' + U.esc(i.customerName) + '</td><td>' + U.payBg(i.payment) + '</td>'
    + '<td class="m"><b>' + U.fmt(i.total) + '</b></td>'
    + '<td>' + U.invBg(i.status) + (i.partial ? ' <span class="bg war">جزئی</span>' : '') + '</td>'
    + '<td><div class="acts">' + acts.join('') + '</div></td></tr>';
}
function custRow(c) {
  const invs = S.fin().filter(i => i.customerId === c.id);
  const t = U.sum(invs, i => i.total);
  const bal = c.debt > 0
    ? '<span class="bg war">بدهکار ' + U.fmt(c.debt) + '</span>'
    : '<span class="bg ok">تسویه</span>';
  return '<tr class="cl" data-cu="' + c.id + '"><td><b>' + U.esc(c.name) + '</b></td><td>' + U.esc(c.trade) + '</td>'
    + '<td>' + U.num(invs.length) + '</td><td class="m">' + U.fmt(t) + '</td>'
    + '<td class="m">' + U.fmt(Math.max(0, t - c.debt)) + '</td><td>' + bal + '</td></tr>';
}
function supRow(s) {
  const bal = s.balance > 0
    ? '<span class="bg inf">بستانکار ' + U.fmt(s.balance) + '</span>'
    : '<span class="bg ok">تسویه</span>';
  return '<tr><td><b>' + U.esc(s.name) + '</b></td><td>' + U.esc(s.group) + '</td><td class="fa">خرید کالا</td>'
    + '<td class="m">' + U.fmt(s.total) + '</td><td class="m">' + U.fmt(s.total - s.balance) + '</td><td>' + bal + '</td></tr>';
}

V.reports = {render(root) {
  const r = rangeOf(), pt = prevTest();
  const fin = S.fin().filter(r.test), pv = S.fin().filter(pt);
  const total = U.sum(fin, i => i.total);
  const cash = U.sum(fin.filter(i => i.payment === 'cash' || i.payment === 'card'), i => i.total);
  const credit = U.sum(fin.filter(i => i.payment === 'check' || i.payment === 'credit'), i => i.total);
  const profit = U.sum(fin, i => i.profit);
  let invs = S.state.invoices.filter(r.test).sort((a, b) => b.ts - a.ts);
  if (R.st === 'partial') invs = invs.filter(i => i.partial && i.status === 'final');
  else if (R.st !== 'all') invs = invs.filter(i => i.status === R.st);
  if (R.q) { const q=U.norm(R.q); invs = invs.filter(i => U.match(i.customerName + ' ' + i.no, q)); }
  const rev = {};
  fin.forEach(i => i.lines.forEach(l => {
    if (!rev[l.pid]) rev[l.pid] = {name: l.name, v: 0};
    rev[l.pid].v += l.price * l.qty;
  }));
  const top = Object.keys(rev).map(k => rev[k]).sort((a, b) => b.v - a.v).slice(0, 5).map(x => ({label: x.name, value: x.v}));
  const hrs = new Array(24).fill(0);
  fin.forEach(i => { hrs[new Date(i.ts).getHours()] += i.total; });
  const avg = fin.length ? total / fin.length : 0;
  const items = U.sum(fin, i => U.sum(i.lines, l => l.baseQty));
  const biggest = fin.length ? Math.max.apply(null, fin.map(i => i.total)) : 0;
  const periodBtns = [['daily','روزانه'],['monthly','ماهانه'],['yearly','سالانه'],['custom','بازه دلخواه']]
    .map(x => '<button class="' + (R.p === x[0] ? 'on' : '') + '" data-p="' + x[0] + '">' + x[1] + '</button>').join('');
  const statusBtns = [['all','همه'],['final','قطعی'],['partial','جزئی'],['returned','برگشتی'],['cancelled','لغو']]
    .map(x => '<button class="' + (R.st === x[0] ? 'on' : '') + '" data-s="' + x[0] + '">' + x[1] + '</button>').join('');
  const customBar = R.p === 'custom'
    ? '<div class="card p" style="margin-bottom:12px"><div class="fx" style="flex-wrap:wrap;align-items:flex-end">'
      + '<div class="fld" style="margin:0"><label>از تاریخ</label><input class="in" type="date" id="rFrom" value="' + (R.from || U.dateInput(U.addDays(Date.now(), -30))) + '"></div>'
      + '<div class="fld" style="margin:0"><label>تا تاریخ</label><input class="in" type="date" id="rTo" value="' + (R.to || U.dateInput(Date.now())) + '"></div>'
      + '<button class="btn pri s" id="rApply">اعمال بازه</button></div></div>'
    : '';
  const rows = invs.map(invRow).join('')
    || '<tr><td colspan="7"><div class="empty">' + U.icon('ledger',28) + '<b>فاکتوری در این بازه نیست</b></div></td></tr>';
  const partyRows = R.party === 'cust' ? S.state.customers.map(custRow).join('') : S.state.suppliers.map(supRow).join('');

  root.innerHTML = '<div class="hd"><div><h2>گزارشات جامع</h2><div class="sub">بازه: ' + U.esc(r.label) + '</div></div>'
    + '<div class="ha"><div class="seg" id="rP">' + periodBtns + '</div>'
    + '<button class="btn s" id="rCsv">' + U.icon('down',15) + ' CSV</button>'
    + '<button class="btn pri" id="rPrint">' + U.icon('print',16) + ' چاپ گزارش ' + U.kbd('F8') + '</button></div></div>'
    + customBar
    + '<div class="stats">'
    + '<div class="card st"><div class="l">' + U.icon('chart',16) + ' جمع کل فروش دوره</div><div class="val"><span data-cu="' + total + '">۰</span> <small>تومان</small></div><div class="s">' + U.num(fin.length) + ' فاکتور ' + delta(total, U.sum(pv, i => i.total)) + '</div></div>'
    + '<div class="card st"><div class="l">' + U.icon('cash',16) + ' دریافتی نقد و کارت</div><div class="val"><span data-cu="' + cash + '">۰</span> <small>تومان</small></div><div class="s">' + delta(cash, U.sum(pv.filter(i => i.payment === 'cash' || i.payment === 'card'), i => i.total)) + '</div></div>'
    + '<div class="card st"><div class="l">' + U.icon('ledger',16) + ' فروش چکی و اعتباری</div><div class="val"><span data-cu="' + credit + '">۰</span> <small>تومان</small></div><div class="s">' + delta(credit, U.sum(pv.filter(i => i.payment === 'check' || i.payment === 'credit'), i => i.total)) + '</div></div>'
    + '<div class="card st"><div class="l">' + U.icon('pct',16) + ' سود ناخالص</div><div class="val"><span data-cu="' + profit + '">۰</span> <small>تومان</small></div><div class="s">حاشیه ' + U.pct(total ? profit / total * 100 : 0) + ' ' + delta(profit, U.sum(pv, i => i.profit)) + '</div></div>'
    + '</div>'
    + '<div class="kchips">'
    + '<span class="bg">میانگین سبد: <b style="color:var(--acc2)">' + U.money(avg) + '</b></span>'
    + '<span class="bg">اقلام فروخته‌شده: <b style="color:var(--acc2)">' + U.num1(items) + '</b></span>'
    + '<span class="bg">بزرگ‌ترین فاکتور: <b style="color:var(--acc2)">' + U.money(biggest) + '</b></span></div>'
    + '<div class="g2"><div class="card"><div class="ch"><div><div class="ct">روند فروش و سود</div><div class="cs">میلیون تومان</div></div></div><div class="cb"><div class="chart" id="rTrend"></div></div></div>'
    + '<div class="card"><div class="ch"><div><div class="ct">ساعات پیک فروش</div><div class="cs">توزیع درآمد شبانه‌روز</div></div></div><div class="cb" id="rHours"></div></div></div>'
    + '<div class="g2"><div class="card"><div class="ch"><div><div class="ct">فاکتورهای دوره</div><div class="cs">مرجوعی یا لغو، موجودی را به انبار برمی‌گرداند</div></div>'
    + '<div class="ca"><div class="seg" id="rSt">' + statusBtns + '</div></div></div>'
    + '<div class="ptb" style="padding-top:8px"><div class="sb">' + U.icon('search',16) + '<input class="in" id="rQ" placeholder="خریدار یا شماره فاکتور…" value="' + U.esc(R.q) + '"></div></div>'
    + '<div class="tw" style="max-height:400px"><table class="tb"><thead><tr><th>شماره</th><th>تاریخ</th><th>خریدار</th><th>تسویه</th><th>مبلغ</th><th>وضعیت</th><th>عملیات</th></tr></thead><tbody id="rBody">'
    + rows + '</tbody></table></div></div>'
    + '<div class="card"><div class="ch"><div><div class="ct">پرفروش‌ترین اقلام دوره</div></div></div><div class="cb"><div class="bars" id="rBars"></div></div></div></div>'
    + '<div class="card"><div class="ch"><div><div class="ct">گردش حساب طرف‌های معامله</div><div class="cs">جمع معاملات، تسویه‌شده و مانده</div></div>'
    + '<div class="ca"><div class="seg" id="rParty">'
    + '<button class="' + (R.party === 'cust' ? 'on' : '') + '" data-y="cust">مشتریان</button>'
    + '<button class="' + (R.party === 'sup' ? 'on' : '') + '" data-y="sup">تامین‌کنندگان</button></div>'
    + '<button class="btn s" id="rPartyP">' + U.icon('print',14) + ' چاپ</button></div></div>'
    + '<div class="tw"><table class="tb"><thead><tr><th>طرف حساب</th><th>حوزه</th><th>تعداد فاکتور</th><th>جمع معاملات</th><th>تسویه‌شده</th><th>مانده حساب</th></tr></thead><tbody>'
    + partyRows + '</tbody></table></div></div>';

  U.$$('[data-cu]', root).forEach(el => { if (el.tagName === 'SPAN') U.countUp(el, +el.dataset.cu); });
  CH.bars(U.$('#rBars', root), top);
  CH.hours(U.$('#rHours', root), hrs);
  const trend = () => {
    const box = U.$('#rTrend');
    if (!box) return;
    const labels = [], tt = [], pp = [];
    if (R.p === 'yearly') {
      for (let m = 11; m >= 0; m--) {
        const d = new Date(); d.setMonth(d.getMonth() - m);
        const j = U.jp(d.getTime());
        const ms = fin.filter(i => { const p = U.jp(i.ts); return p.y === j.y && p.m === j.m; });
        labels.push(U.monthName(d.getTime()));
        tt.push(U.sum(ms, i => i.total));
        pp.push(U.sum(ms, i => i.profit));
      }
    } else {
      const days = R.p === 'daily' ? 1 : R.p === 'monthly' ? 30 : Math.min(31, Math.ceil((r.t - r.f) / 864e5));
      const anchor = R.p === 'custom' ? r.t - 864e5 : Date.now();
      for (let d = days - 1; d >= 0; d--) {
        const s = U.addDays(U.dayStart(anchor), -d);
        const ds = fin.filter(i => i.ts >= s && i.ts < s + 864e5);
        labels.push(days === 1 ? U.weekday(s) : U.jalaliShort(s));
        tt.push(U.sum(ds, i => i.total));
        pp.push(U.sum(ds, i => i.profit));
      }
    }
    CH.line(box, {labels, height: 210, series: [
      {name:'فروش', color: CH.v('--acc'), values: tt},
      {name:'سود', color: CH.v('--mu'), values: pp, dash:'4 4'}
    ]});
  };
  trend();
  TY.app._charts = () => { trend(); const b = U.$('#rBars'); if (b) CH.bars(b, top); };
  U.$$('#rP button', root).forEach(b => b.addEventListener('click', () => { R.p = b.dataset.p; TY.app.refresh(); }));
  TY.pg.attach(U.$('#rBody', root), 'rinv');
  U.$$('#rSt button', root).forEach(b => b.addEventListener('click', () => { R.st = b.dataset.s; TY.app.refresh(); }));
  U.$$('#rParty button', root).forEach(b => b.addEventListener('click', () => { R.party = b.dataset.y; TY.app.refresh(); }));
  const apply = U.$('#rApply', root);
  if (apply) apply.addEventListener('click', () => {
    R.from = U.$('#rFrom', root).value;
    R.to = U.$('#rTo', root).value;
    if (U.fromDate(R.from) > U.fromDate(R.to)) { UI.toast('تاریخ شروع بعد از پایان است.', 'error'); return; }
    TY.app.refresh();
  });
  const q = U.$('#rQ', root);
  q.addEventListener('input', U.debounce(() => {
    R.q = q.value; TY.app.refresh();
    const n = U.$('#rQ'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); }
  }, 200));
  q.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); R.q = ''; TY.app.refresh(); } });
  U.$$('[data-i]', root).forEach(tr => tr.addEventListener('click', e => {
    if (e.target.closest('button')) return;
    M.invoice(tr.dataset.i);
  }));
  U.$$('[data-pi]', root).forEach(b => b.addEventListener('click', () => TY.pr.open('invoice', S.inv(b.dataset.pi))));
  U.$$('[data-dup]', root).forEach(b => b.addEventListener('click', () => M.dup(S.inv(b.dataset.dup))));
  U.$$('[data-r]', root).forEach(b => b.addEventListener('click', () => M.invAct(b.dataset.r, 'returned')));
  U.$$('[data-cu]', root).forEach(tr => {
    if (tr.tagName === 'TR') tr.addEventListener('click', () => M.customerDrawer(S.cust(tr.dataset.cu)));
  });
  U.$('#rPartyP', root).addEventListener('click', () => TY.pr.open('parties', null));
  U.$('#rPrint', root).addEventListener('click', () => TY.pr.open('sales', {rows: fin, label: r.label, total, cash, credit, profit}));
  U.$('#rCsv', root).addEventListener('click', () => {
    const rows2 = [['شماره','تاریخ','ساعت','خریدار','تعرفه','تسویه','وضعیت','جمع اقلام','تخفیف','مالیات','مبلغ کل','سود']];
    const stName = {final:'قطعی', returned:'برگشتی', cancelled:'لغو'};
    invs.forEach(i => rows2.push([i.no, U.jalali(i.ts), U.time(i.ts), i.customerName,
      i.tier === 'trade' ? 'همکار' : 'آزاد', U.payTx(i.payment), stName[i.status],
      i.sub, i.autoDisc + i.disc, i.vat, i.total, i.profit]));
    const csv = '\uFEFF' + rows2.map(x => x.map(c => '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"').join(',')).join('\n');
    U.download('sales-report-' + U.dateInput(Date.now()) + '.csv', csv, 'text/csv');
    UI.toast('خروجی CSV گزارش دانلود شد.', 'ok');
  });
}};

/* ================= کاربران ================= */
function userRow(u, meId) {
  const perms = u.role === 'admin'
    ? '<span class="bg ok">دسترسی کامل</span>'
    : u.perms.slice(0, 4).map(p => {
        const rec = M.PERMS.find(x => x[0] === p);
        return '<span class="bg">' + U.esc(rec ? rec[1].split(' ')[0] : p) + '</span>';
      }).join('') + (u.perms.length > 4 ? '<span class="bg">+' + U.num(u.perms.length - 4) + '</span>' : '');
  const last = u.lastLogin ? U.jalaliShort(u.lastLogin) + ' · ' + U.time(u.lastLogin) : 'هنوز وارد نشده';
  const tone = u.role === 'admin' ? '#1E76C8' : u.role === 'accountant' ? '#6C7AD9' : '#C98A1B';
  return '<div class="ucard" style="--uc:' + tone + '"><div class="uc-top"><span class="av">' + U.esc(U.ini(u.name)) + '</span><div class="uc-n"><b>' + U.esc(u.name) + (u.id === meId ? ' <span class="bg ok">شما</span>' : '') + '</b><span class="mono">' + U.esc(u.username) + '</span></div>'
    + '<span class="bg ' + (u.role === 'admin' ? 'ok' : 'inf') + '">' + U.esc(M.ROLES[u.role] || u.role) + '</span></div>'
    + '<div class="uc-p">' + perms + '</div>'
    + '<div class="uc-f"><span class="fa xs">' + U.icon('clock', 12) + ' ' + last + '</span><div class="acts"><button class="ib s" data-e="' + u.id + '" aria-label="ویرایش">' + U.icon('pen',13) + '</button>'
    + '<button class="ib s dan" data-d="' + u.id + '" ' + (u.id === meId ? 'disabled' : '') + ' aria-label="حذف">' + U.icon('trash',13) + '</button></div></div></div>';
}

V.users = {render(root) {
  TY.app._charts = null;
  const me = S.user();
  const rows = S.state.users.map(u => userRow(u, me.id)).join('');
  root.innerHTML = '<div class="hd"><div><h2>کاربران و سطوح دسترسی</h2><div class="sub">اپراتورها و مجوزهای صندوق، انبار و مالی</div></div>'
    + '<div class="ha"><button class="btn pri" id="uNew">' + U.icon('plus',16) + ' افزودن کاربر</button></div></div>'
    + '<div class="ugrid">' + rows + '</div><p class="fa xs" style="margin-top:10px">' + U.num(S.state.users.length) + ' کاربر · دمو: admin / cashier / hesab — رمز همه ۱۲۳۴</p>';
  U.$('#uNew', root).addEventListener('click', () => M.user());
  U.$$('[data-e]', root).forEach(b => b.addEventListener('click', () => M.user(S.state.users.find(u => u.id === b.dataset.e))));
  U.$$('[data-d]', root).forEach(b => b.addEventListener('click', async () => {
    const u = S.state.users.find(x => x.id === b.dataset.d);
    if (!u) return;
    if (u.role === 'admin' && S.state.users.filter(x => x.role === 'admin').length === 1) {
      UI.toast('آخرین مدیر کل قابل حذف نیست.', 'error'); return;
    }
    if (await UI.confirm({title:'حذف کاربر', msg:'حساب «' + U.esc(u.name) + '» حذف شود؟', ok:'حذف کن'}))
      S.commit(st => { st.users = st.users.filter(x => x.id !== u.id); }, {msg:'کاربر حذف شد.', undo:true});
  }));
}};

/* ================= تنظیمات ================= */
let SETTAB = 'store';
V.settings = {render(root) {
  TY.app._charts = null;
  const s = S.state.settings;
  const size = JSON.stringify(S.state).length;
  const paperOpts = [['a4','A4 رسمی'],['a5','A5'],['th','رسید حرارتی ۸۰mm']]
    .map(p => '<option value="' + p[0] + '" ' + (s.paper === p[0] ? 'selected' : '') + '>' + p[1] + '</option>').join('');
  const SV0 = TY.api && TY.api.on;
  const NAV = [['store', 'pin', 'فروشگاه', 'نام، سربرگ و لوگو', '#1E76C8'], ['print', 'print', 'چاپ و صندوق', 'کاغذ و پیش‌نمایش', '#6C7AD9'], ['look', 'gear', 'ظاهر و تجربه', 'تم، صدا و میانبر', '#C98A1B'],
    ['sms', 'msg', 'پیامک', 'یادآوری و اطلاع‌رسانی', '#2E9E6B'], ['data', 'save', 'داده و پشتیبان', SV0 ? 'نسخه‌های سرور' : 'ذخیره محلی', '#D2536A']];
  const pane = (id, title, desc, body) => '<section class="spane" data-p="' + id + '" ' + (SETTAB === id ? '' : 'hidden') + '><div class="sphd"><h3>' + title + '</h3><p>' + desc + '</p></div><div class="pbody">' + body + '</div></section>';
  const mark = S.logo() ? '<img src="' + S.logo() + '" alt="">' : '<span>' + U.esc(U.ini(s.storeName || 'ف')) + '</span>';
  root.innerHTML = '<div class="hd"><div><h2>تنظیمات سیستم</h2><div class="sub">فروشگاه، چاپ، ظاهر، پیامک و مدیریت داده‌ها</div></div></div>'
    + '<div class="sset"><aside class="snav card"><div class="sprof"><div class="spm">' + mark + '</div><div><b>' + U.esc(s.storeName) + '</b><span>' + (SV0 ? 'حالت سرور' : 'حالت محلی') + (s.phone ? ' · ' + U.esc(s.phone) : '') + '</span></div></div>'
    + NAV.map(n => '<button class="snv ' + (SETTAB === n[0] ? 'on' : '') + '" data-tab="' + n[0] + '" style="--c:' + n[4] + '"><i>' + U.icon(n[1], 17) + '</i><span><b>' + n[2] + '</b><small>' + n[3] + '</small></span></button>').join('') + '</aside>'
    + '<div class="sbody">'
    + pane('store', 'اطلاعات فروشگاه', 'روی سربرگ فاکتور، رسید و گزارش‌های چاپی دیده می‌شود.',
        '<div class="card p"><div class="fld"><label>نام رسمی فروشگاه</label><input class="in" id="sName" value="' + U.esc(s.storeName) + '"></div>'
      + '<div class="grid2"><div class="fld"><label>تلفن</label><input class="in" id="sPhone" value="' + U.esc(s.phone) + '"></div>'
      + '<div class="fld"><label>مالیات ارزش افزوده (٪)</label><input class="in" id="sVat" inputmode="numeric" value="' + U.num(s.vat) + '"></div></div>'
      + '<div class="fld"><label>نشانی</label><input class="in" id="sAddr" value="' + U.esc(s.address) + '"></div>'
      + '<div class="fld"><label>پاورقی فاکتور و رسید</label><textarea class="ta" id="sFoot">' + U.esc(s.footer) + '</textarea></div>'
      + '<div class="sfoot"><button class="btn pri" id="sSave">' + U.icon('save', 16) + ' ذخیره اطلاعات فروشگاه</button></div></div>')
    + pane('print', 'چاپ و صندوق', 'اندازهٔ کاغذ و رفتار پیش‌نمایش بعد از فروش.',
        '<div class="card p"><div class="sr"><div class="t"><b>کاغذ پیش‌فرض</b><span>در استودیوی چاپ باز می‌شود</span></div>'
      + '<select class="sel" id="sPaper" style="width:170px">' + paperOpts + '</select></div>'
      + '<div class="sr"><div class="t"><b>پیش‌نمایش خودکار پس از فروش</b><span>بعد از F9 سند نمایش داده می‌شود</span></div>'
      + '<label class="tg"><input type="checkbox" id="sAuto" ' + (s.autoPrint ? 'checked' : '') + '><i></i></label></div>'
      + '<div class="sr"><div class="t"><b>نمونهٔ رسید حرارتی</b><span>آخرین فاکتور ثبت‌شده</span></div>'
      + '<button class="btn s" id="sSample">' + U.icon('ledger', 14) + ' پیش‌نمایش</button></div>'
      + '<div class="sr"><div class="t"><b>استودیوی چاپ گزارش</b><span>فروش، انبار، چک و طرف‌ها</span></div>'
      + '<button class="btn s" id="sCenter">باز کردن ' + U.kbd('F8') + '</button></div></div>')
    + pane('look', 'ظاهر و تجربه کاربری', 'تم، صدا و برچسب میانبرها؛ تغییرات همان لحظه اعمال می‌شود.',
        '<div class="card p"><div class="sr"><div class="t"><b>تم محیط</b><span>فولاد تیره یا کاغذ روشن</span></div>'
      + '<div class="seg" id="sTheme"><button class="' + (s.theme === 'dark' ? 'on' : '') + '" data-t="dark">' + U.icon('moon', 13) + ' تیره</button>'
      + '<button class="' + (s.theme === 'light' ? 'on' : '') + '" data-t="light">' + U.icon('sun', 13) + ' روشن</button></div></div>'
      + '<div class="sr"><div class="t"><b>برچسب میانبرها</b><span>نمایش kbd روی دکمه‌ها</span></div>'
      + '<label class="tg"><input type="checkbox" id="sKbd" ' + (s.shortcuts ? 'checked' : '') + '><i></i></label></div>'
      + '<div class="sr"><div class="t"><b>صدای عملیات</b><span>افزودن کالا، مهرهٔ سایدبار، خطا</span></div>'
      + '<div class="fx"><button class="btn gh s" id="sTest">تست</button><label class="tg"><input type="checkbox" id="sSound" ' + (s.sound ? 'checked' : '') + '><i></i></label></div></div></div>')
    + pane('sms', 'پیامک', 'ارسال یادآوری بدهی و چک و اطلاع فاکتور با کاوه‌نگار یا sms.ir.', '')
    + pane('data', 'داده‌ها و پشتیبان‌گیری', SV0 ? 'پشتیبان و بازیابی روی دیتابیس سرور انجام می‌شود.' : 'داده‌ها روی همین مرورگر ذخیره و بین تب‌ها همگام می‌شوند.',
        '<div class="card p"><div class="cbl"><span>حجم داده محلی</span><span>' + U.num(Math.round(size / 1024)) + ' کیلوبایت</span></div>'
      + '<div class="pr" style="margin:6px 0 14px"><i style="width:' + U.clamp(size / 5e6 * 100, 2, 100) + '%"></i></div>'
      + '<div class="fx" style="flex-wrap:wrap"><button class="btn s" id="sBack">' + U.icon('down', 14) + ' دانلود پشتیبان</button>'
      + '<button class="btn s" id="sRest">' + U.icon('up', 14) + ' بازیابی از فایل</button><input type="file" id="sFile" accept=".json,application/json" hidden>'
      + '<button class="btn dan s" id="sReset">' + U.icon('refresh', 14) + ' بازنشانی دمو</button></div>'
      + (SV0 ? '<div class="fx" style="margin-top:10px"><button class="btn s" id="sBkNow">' + U.icon('save', 14) + ' ثبت نسخه روی سرور</button></div><div id="sBkList" class="fa xs" style="margin-top:8px">در حال خواندن نسخه‌های سرور…</div>'
        + '<p class="fa xs" style="margin-top:9px">بازیابی همهٔ داده‌های فعلی را جایگزین می‌کند و قبلش خودکار یک نسخهٔ pre-restore ذخیره می‌شود.</p>' : '') + '</div>')
    + '</div></div>';
  U.$$('.snv', root).forEach(b => b.addEventListener('click', () => { SETTAB = b.dataset.tab; U.$$('.snv', root).forEach(x => x.classList.toggle('on', x === b)); U.$$('.spane', root).forEach(x => { x.hidden = x.dataset.p !== SETTAB; }); }));

  U.$('#sSave', root).addEventListener('click', () => {
    const name = U.$('#sName', root).value.trim();
    if (!name) { UI.toast('نام فروشگاه الزامی است.', 'error'); return; }
    S.commit(st => Object.assign(st.settings, {
      storeName: name,
      phone: U.$('#sPhone', root).value.trim(),
      address: U.$('#sAddr', root).value.trim(),
      footer: U.$('#sFoot', root).value.trim(),
      vat: U.clamp(U.pi(U.$('#sVat', root).value), 0, 30)
    }), {msg:'تنظیمات ذخیره شد.', sound:'ok'});
  });
  U.$('#sPaper', root).addEventListener('change', e => S.commit(st => { st.settings.paper = e.target.value; }, {sound:'click'}));
  U.$('#sAuto', root).addEventListener('change', e => S.commit(st => { st.settings.autoPrint = e.target.checked; }, {sound:'click'}));
  U.$('#sSample', root).addEventListener('click', () => {
    const last = S.state.invoices.slice().sort((a, b) => b.ts - a.ts)[0];
    if (last) TY.pr.open('invoice', last, {paper:'th'});
    else UI.toast('فاکتوری برای نمونه نیست.', 'warn');
  });
  U.$('#sCenter', root).addEventListener('click', () => M.printCenter());
  U.$$('#sTheme button', root).forEach(b => b.addEventListener('click', () => S.commit(st => { st.settings.theme = b.dataset.t; }, {sound:'click'})));
  U.$('#sKbd', root).addEventListener('change', e => S.commit(st => { st.settings.shortcuts = e.target.checked; }));
  U.$('#sSound', root).addEventListener('change', e => S.commit(st => { st.settings.sound = e.target.checked; }, {sound:'valve'}));
  U.$('#sTest', root).addEventListener('click', () => TY.snd.play('ok'));
  const SV = TY.api && TY.api.on, stamp = () => U.dateInput(Date.now());
  U.$('#sBack', root).addEventListener('click', async () => {
    try {
      if (SV) U.download('tasisat-server-backup-' + stamp() + '.json', JSON.stringify(await TY.api.req('GET', '/admin/backup')));
      else U.download('tasisat-backup-' + stamp() + '.json', JSON.stringify(S.state, null, 2));
      UI.toast('فایل پشتیبان دانلود شد.', 'ok');
    } catch (e) { UI.toast(e.message, 'error'); }
  });
  if (SV) {
    U.$('#sReset', root).hidden = true;                              // بازنشانی دمو فقط برای حالت محلی است
    const loadList = async () => {
      const box = U.$('#sBkList', root); if (!box) return;
      try {
        const l = await TY.api.req('GET', '/admin/backups');
        box.innerHTML = l.length ? l.slice(0, 6).map(f => '<div class="fx" style="justify-content:space-between;padding:3px 0"><span>' + U.jalaliShort(f.mtime) + ' · ' + U.time(f.mtime) + ' <span class="mu">(' + U.num(Math.round(f.size / 1024)) + ' KB)</span></span><button class="btn s" data-bk="' + U.esc(f.name) + '">دانلود</button></div>').join('') : 'هنوز نسخهٔ خودکاری روی سرور نیست.';
        U.$$('[data-bk]', box).forEach(b => b.onclick = async () => { try { U.download(b.dataset.bk, JSON.stringify(await TY.api.req('GET', '/admin/backups/' + b.dataset.bk))); } catch (e) { UI.toast(e.message, 'error'); } });
      } catch (e) { box.textContent = e.message; }
    };
    loadList();
    U.$('#sBkNow', root).addEventListener('click', async () => { try { await TY.api.req('POST', '/admin/backups', {}); UI.toast('نسخه روی سرور ذخیره شد.', 'ok'); loadList(); } catch (e) { UI.toast(e.message, 'error'); } });
  }
  U.$('#sRest', root).addEventListener('click', () => U.$('#sFile', root).click());
  U.$('#sFile', root).addEventListener('change', e => {
    const f = e.target.files[0];
    if (!f) return;
    const rd = new FileReader();
    rd.onload = async () => {
      if (SV) {                                                     // حالت سرور: فایل به سرور فرستاده می‌شود
        let d; try { d = JSON.parse(String(rd.result)); } catch (x) { d = null; }
        const full = d && d.format === 'tasisatyar-backup', local = d && !full && Array.isArray(d.products) && Array.isArray(d.users);
        if (!full && !local) { UI.toast('فایل پشتیبان معتبر نیست.', 'error'); TY.snd.play('error'); return; }
        if (!await UI.confirm({title:'بازیابی روی سرور', msg:'همهٔ داده‌های فعلی سرور با این فایل جایگزین می‌شود. ادامه می‌دهید؟', ok:'بازیابی کن'})) return;
        try { await TY.api.req('POST', full ? '/admin/restore' : '/admin/import', d); await TY.api.pull(); UI.closeAll(); TY.app.refresh(); UI.toast('اطلاعات روی سرور بازیابی شد.', 'ok'); TY.snd.play('ok'); }
        catch (x) { UI.toast(x.message, 'error'); TY.snd.play('error'); }
        return;
      }
      if (S.restore(String(rd.result))) { UI.closeAll(); TY.app.refresh(); UI.toast('اطلاعات بازیابی شد.', 'ok'); TY.snd.play('ok'); }
      else { UI.toast('فایل پشتیبان معتبر نیست.', 'error'); TY.snd.play('error'); }
    };
    rd.readAsText(f);
    e.target.value = '';
  });
  U.$('#sReset', root).addEventListener('click', async () => {
    if (!await UI.confirm({title:'بازنشانی داده دمو', msg:'همه تغییرات پاک و داده نمایشی اولیه بازسازی شود؟', ok:'بازنشانی کن'})) return;
    S.reset();
    if (!S.user()) S.ses.set('u-admin');
    UI.closeAll(); TY.app.refresh();
    UI.toast('داده‌های دمو بازسازی شد.', 'info');
  });
  if (TY.settingsExt) TY.settingsExt(root);
}};

/* ================= دسته‌بندی ================= */
function catRow(c, i, total, totalProd) {
  const n = S.state.products.filter(p => p.cat === c.id).length, share = totalProd ? Math.round(n / totalProd * 100) : 0, col = U.tone(c.tone);
  const val = U.sum(S.state.products.filter(p => p.cat === c.id), p => p.stock * p.cost);
  const edit = S.can('catalog')
    ? '<span class="cacts"><button class="ib s" data-up="' + c.id + '" ' + (i === 0 ? 'disabled' : '') + ' aria-label="بالا">' + U.icon('chevU',12) + '</button>'
      + '<button class="ib s" data-dn="' + c.id + '" ' + (i === total - 1 ? 'disabled' : '') + ' aria-label="پایین">' + U.icon('chevD',12) + '</button>'
      + '<button class="ib s" data-e="' + c.id + '" aria-label="ویرایش">' + U.icon('pen',13) + '</button>'
      + '<button class="ib s dan" data-d="' + c.id + '" aria-label="حذف">' + U.icon('trash',13) + '</button></span>'
    : '';
  return '<div class="cat" draggable="' + S.can('catalog') + '" data-id="' + c.id + '" style="--tc:' + col + '">'
    + '<div class="cat-top"><i class="tone" style="background:' + col + '">' + U.icon('tag', 16) + '</i><div class="cat-t"><b class="cnm">' + U.esc(c.name) + '</b><span class="fa xs">' + U.num(n) + ' کالا · ' + (val ? U.compact(val) + ' ارزش انبار' : 'بدون موجودی') + '</span></div><span class="grip" title="بکشید و جابه‌جا کنید">' + U.icon('grip',15) + '</span></div>'
    + '<div class="cat-bar"><i style="width:' + U.clamp(share, n ? 4 : 0, 100) + '%"></i></div><div class="cat-f"><span class="fa xs">' + U.num(share) + '٪ از کل کالاها</span>' + edit + '</div></div>';
}

V.categories = {render(root) {
  TY.app._charts = null;
  const cats = S.state.categories;
  const totalProd = S.state.products.length, rows = cats.map((c, i) => catRow(c, i, cats.length, totalProd)).join('');
  root.innerHTML = '<div class="hd"><div><h2>دسته‌بندی کالاها</h2><div class="sub">ترتیب با کشیدن جابه‌جا می‌شود و در صندوق، انبار و نمودارها اعمال می‌گردد</div></div>'
    + '<div class="ha">' + (S.can('catalog') ? '<button class="btn pri" id="tNew">' + U.icon('plus',16) + ' ایجاد دسته</button>' : '') + '</div></div>'
    + '<div class="stats" style="margin-bottom:14px"><div class="card st"><div class="l">' + U.icon('tag',16) + ' دسته‌ها</div><div class="val">' + U.num(cats.length) + '</div></div><div class="card st"><div class="l">' + U.icon('box',16) + ' کالاها</div><div class="val">' + U.num(totalProd) + '</div></div><div class="card st"><div class="l">' + U.icon('chart',16) + ' بزرگ‌ترین دسته</div><div class="val" style="font-size:16px">' + U.esc((cats.slice().sort((a, b) => S.state.products.filter(p => p.cat === b.id).length - S.state.products.filter(p => p.cat === a.id).length)[0] || {}).name || '—') + '</div></div></div>'
    + '<div class="cats-l">' + rows + '</div>';
  const nw = U.$('#tNew', root);
  if (nw) nw.addEventListener('click', () => M.category());
  U.$$('[data-e]', root).forEach(b => b.addEventListener('click', () => M.category(S.cat(b.dataset.e))));
  const move = (id, d) => S.commit(st => {
    const a = st.categories, i = a.findIndex(c => c.id === id), j = i + d;
    if (j < 0 || j >= a.length) return;
    const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
  }, {sound:'click'});
  U.$$('[data-up]', root).forEach(b => b.addEventListener('click', () => move(b.dataset.up, -1)));
  U.$$('[data-dn]', root).forEach(b => b.addEventListener('click', () => move(b.dataset.dn, 1)));
  U.$$('[data-d]', root).forEach(b => b.addEventListener('click', async () => {
    const c = S.cat(b.dataset.d);
    if (!c) return;
    const n = S.state.products.filter(p => p.cat === c.id).length;
    const msg = n ? U.num(n) + ' کالای این گروه به دسته «سایر» منتقل می‌شود.' : '«' + U.esc(c.name) + '» حذف شود؟';
    if (!await UI.confirm({title:'حذف دسته‌بندی', msg, ok:'حذف کن'})) return;
    S.commit(st => {
      if (n) {
        let other = st.categories.find(x => x.name === 'سایر');
        if (!other) { other = {id: U.uid('c'), name:'سایر', tone: 7}; st.categories.push(other); }
        st.products.forEach(p => { if (p.cat === c.id) p.cat = other.id; });
      }
      st.categories = st.categories.filter(x => x.id !== c.id);
    }, {msg:'دسته حذف شد.', undo:true});
  }));
  let drag = null;
  U.$$('.cat', root).forEach(row => {
    row.addEventListener('dragstart', e => {
      drag = row.dataset.id;
      row.classList.add('drag');
      if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
    });
    row.addEventListener('dragend', () => {
      row.classList.remove('drag');
      U.$$('.cat', root).forEach(x => x.classList.remove('over'));
    });
    row.addEventListener('dragover', e => {
      e.preventDefault();
      if (row.dataset.id !== drag) row.classList.add('over');
    });
    row.addEventListener('dragleave', () => row.classList.remove('over'));
    row.addEventListener('drop', e => {
      e.preventDefault();
      row.classList.remove('over');
      const target = row.dataset.id;
      if (!drag || drag === target) return;
      S.commit(st => {
        const a = st.categories;
        const from = a.findIndex(c => c.id === drag);
        const to = a.findIndex(c => c.id === target);
        if (from < 0 || to < 0) return;
        const item = a.splice(from, 1)[0];
        a.splice(to, 0, item);
      }, {msg:'ترتیب دسته‌ها ذخیره شد.', sound:'click'});
    });
  });
}};
})();