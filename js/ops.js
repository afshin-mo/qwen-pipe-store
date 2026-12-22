/* عملیات انبار و مالی: خرید/ورود کالا، انبارگردانی، گردش کالا (کاردکس)، هزینه‌ها و سود و زیان */
(() => {
const U = TY.u, S = TY.s, UI = TY.ui, V = TY.v = TY.v || {};
const O = {tab:'buy', sup:'', lines:[{pid:'', qty:'', cost:''}], pay:'credit', cnt:{}, kp:'all', kq:''};
const ALL_TABS = [['buy','خرید و ورود کالا','stock'],['count','انبارگردانی','stock'],['kardex','گردش کالا','moves'],['exp','هزینه و سود و زیان','reports'],['draw','برداشت مالک','admin']];
const tabs = () => ALL_TABS.filter(t => S.can(t[2]));
const EXP = () => (S.state.expenseCats || []).map(c => c.name);
const TYPE = {sale:'فروش', return:'برگشت', in:'ورود (خرید)', adjust:'تعدیل انبارگردانی'};
const opt = (a, sel) => a.map(x => '<option value="' + x[0] + '" ' + (x[0] === sel ? 'selected' : '') + '>' + U.esc(x[1]) + '</option>').join('');
const prodOpts = sel => '<option value="">انتخاب کالا…</option>' + opt(S.state.products.map(p => [p.id, p.code + ' — ' + p.name]), sel);
const num = v => U.pi(v) || 0;

function buy(root) {
  const sups = S.state.suppliers, total = U.sum(O.lines, l => num(l.qty) * num(l.cost));
  const rows = O.lines.map((l, i) => {
    const p = S.prod(l.pid);
    return '<tr><td><select class="sel" data-f="pid" data-i="' + i + '">' + prodOpts(l.pid) + '</select></td>'
      + '<td><input class="in" data-f="qty" data-i="' + i + '" value="' + U.esc(l.qty) + '" inputmode="decimal" style="width:90px" placeholder="تعداد">' + (p ? ' <span class="fa xs">' + U.esc(p.unit) + '</span>' : '') + '</td>'
      + '<td><input class="in money" data-f="cost" data-i="' + i + '" value="' + U.esc(l.cost) + '" style="width:130px" placeholder="فی خرید"></td>'
      + '<td class="m"><b>' + U.fmt(num(l.qty) * num(l.cost)) + '</b></td>'
      + '<td><button class="ib s" data-del="' + i + '">' + U.icon('trash', 13) + '</button></td></tr>';
  }).join('');
  return '<div class="card p"><div class="fx" style="gap:10px;flex-wrap:wrap;margin-bottom:12px">'
    + '<select class="sel" id="oSup" style="width:230px"><option value="">تأمین‌کننده…</option>' + opt(sups.map(s => [s.id, s.name]), O.sup) + '</select>'
    + '<div class="seg" id="oPay"><button class="' + (O.pay === 'credit' ? 'on' : '') + '" data-p="credit">نسیه (بدهی به تأمین‌کننده)</button><button class="' + (O.pay === 'cash' ? 'on' : '') + '" data-p="cash">نقدی</button></div></div>'
    + '<div class="tw"><table class="tb"><thead><tr><th>کالا</th><th>تعداد</th><th>فی خرید (تومان)</th><th>جمع</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>'
    + '<div class="fx" style="gap:10px;margin-top:12px"><button class="btn" id="oAdd">' + U.icon('plus', 14) + ' ردیف جدید</button>'
    + '<b style="margin-inline-start:auto">جمع فاکتور: ' + U.money(total) + '</b><button class="btn pri" id="oSave">ثبت ورود به انبار</button></div>'
    + '<p class="fa xs" style="margin-top:8px">هر خرید یک لایهٔ FIFO با همین بها می‌سازد و در گردش کالا ثبت می‌شود.</p></div>';
}
function count(root) {
  const rows = S.state.products.map(p => {
    const c = O.cnt[p.id], d = c === undefined || c === '' ? null : U.r2(num(c) - p.stock);
    return '<tr><td>' + U.esc(p.code) + '</td><td>' + U.esc(p.name) + '</td><td class="m">' + U.num1(p.stock) + ' ' + U.esc(p.unit) + '</td>'
      + '<td><input class="in" data-c="' + p.id + '" value="' + U.esc(c == null ? '' : c) + '" inputmode="decimal" style="width:90px"></td>'
      + '<td class="m" style="color:' + (d > 0 ? 'var(--acc2)' : d < 0 ? 'var(--dan)' : 'var(--fa)') + '"><b>' + (d == null ? '—' : (d > 0 ? '+' : '') + U.num1(d)) + '</b></td></tr>';
  }).join('');
  const n = Object.keys(O.cnt).filter(k => O.cnt[k] !== '' && Math.abs(num(O.cnt[k]) - S.prod(k).stock) > .001).length;
  return '<div class="card p"><div class="tw" style="max-height:calc(100vh - 360px)"><table class="tb"><thead><tr><th>کد</th><th>کالا</th><th>موجودی سیستم</th><th>شمارش واقعی</th><th>اختلاف</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
    + '<div class="fx" style="margin-top:12px;gap:10px"><span class="mu sm">' + U.num(n) + ' کالا مغایرت دارد</span><button class="btn pri" id="cApply" style="margin-inline-start:auto" ' + (n ? '' : 'disabled') + '>اعمال مغایرت‌ها</button></div></div>';
}
const kRow = m => { const p = S.prod(m.pid);
  return '<tr><td>' + U.jalaliShort(m.ts) + ' · ' + U.time(m.ts) + '</td><td>' + U.esc(p ? p.name : '—') + '</td><td><span class="bg">' + (TYPE[m.type] || m.type) + '</span></td>'
    + '<td class="m" style="color:' + (m.qty < 0 ? 'var(--dan)' : 'var(--acc2)') + '"><b>' + (m.qty > 0 ? '+' : '') + U.num1(m.qty) + '</b></td><td>' + U.esc(m.ref || '') + '</td><td class="fa xs">' + U.esc(m.note || '') + '</td></tr>'; };
const API = () => TY.api && TY.api.on;
function kardex(root) {
  const q = U.norm(O.kq);
  let ms = S.state.movements.slice().sort((a, b) => b.ts - a.ts);
  if (O.kp !== 'all') ms = ms.filter(m => m.pid === O.kp);
  if (q) ms = ms.filter(m => U.match((m.ref || '') + ' ' + (m.note || ''), q));
  const rows = API() ? '' : ms.map(kRow).join('');
  return '<div class="card p"><div class="fx" style="gap:10px;margin-bottom:12px"><select class="sel" id="kP" style="width:260px"><option value="all">همه کالاها</option>' + opt(S.state.products.map(p => [p.id, p.name]), O.kp) + '</select>'
    + '<input class="in" id="kQ" placeholder="شماره فاکتور یا توضیح…" value="' + U.esc(O.kq) + '" style="width:220px"><span class="fa xs" id="kCnt">' + (API() ? '' : U.num(ms.length) + ' رکورد') + '</span></div>'
    + '<div class="tw" style="max-height:calc(100vh - 380px)"><table class="tb"><thead><tr><th>زمان</th><th>کالا</th><th>نوع</th><th>مقدار</th><th>مرجع</th><th>توضیح</th></tr></thead><tbody id="kBody">'
    + (rows || '<tr><td colspan="6" class="mu">' + (API() ? 'در حال بارگذاری…' : 'گردشی ثبت نشده است.') + '</td></tr>') + '</tbody></table></div></div>';
}
/* حالت سرور: هر صفحه از سرور خوانده می‌شود (کاردکس می‌تواند هزاران رکورد باشد) */
async function loadK(root) {
  const s = TY.pg.get('kardex'), body = U.$('#kBody', root); if (!body) return;
  try {
    const r = await TY.api.req('GET', '/movements?page=' + s.page + '&size=' + s.size + '&productId=' + encodeURIComponent(O.kp === 'all' ? '' : O.kp) + '&q=' + encodeURIComponent(O.kq));
    if (!U.$('#kBody')) return;                                   // کاربر صفحه را عوض کرده
    body.innerHTML = r.rows.map(m => kRow({ ts: new Date(m.ts).getTime(), pid: m.product_id, type: m.type, qty: +m.qty, ref: m.ref, note: m.note })).join('') || '<tr><td colspan="6" class="mu">گردشی ثبت نشده است.</td></tr>';
    U.$('#kCnt', root).textContent = U.num(r.total) + ' رکورد';
    const host = body.closest('.tw'), old = host.nextElementSibling; if (old && old.classList.contains('pgbar')) old.remove();
    if (r.total > TY.pg.sizes[0]) host.after(TY.pg.bar('kardex', r.total, () => loadK(root)));
  } catch (e) { UI.toast(e.message, 'error'); }
}
function exp(root) {
  const ex = S.state.expenses || [], fin = S.fin().filter(i => S.inP(i, 'monthly')), e = ex.filter(x => S.inP({ts: x.ts}, 'monthly'));
  const sales = U.sum(fin, i => i.total), gp = U.sum(fin, i => i.profit), tx = U.sum(e, x => x.amount), net = gp - tx;
  const dr = U.sum((S.state.ownerDraws || []).filter(x => S.inP({ts: x.ts}, 'monthly')), x => x.amount), showDr = S.can('admin');
  const card = (t, v, c) => '<div class="card p"><div class="fa xs">' + t + '</div><b style="font-size:17px;color:' + (c || 'inherit') + '">' + U.money(v) + '</b></div>';
  const rows = ex.slice().sort((a, b) => b.ts - a.ts).map(x => '<tr><td>' + U.jalali(x.ts) + '</td><td>' + U.esc(x.cat) + '</td><td class="fa xs">' + U.esc(x.note || '') + '</td><td class="m"><b>' + U.fmt(x.amount) + '</b></td><td><button class="ib s" data-xd="' + x.id + '">' + U.icon('trash', 13) + '</button></td></tr>').join('');
  return '<div class="fx" style="gap:12px;flex-wrap:wrap;margin-bottom:12px"><div style="flex:1;min-width:150px">' + card('فروش ' + S.pLabel('monthly'), sales) + '</div><div style="flex:1;min-width:150px">' + card('سود ناخالص', gp) + '</div>'
    + '<div style="flex:1;min-width:150px">' + card('هزینه‌های ماه', tx, 'var(--war)') + '</div><div style="flex:1;min-width:150px">' + card('سود خالص', net, net < 0 ? 'var(--dan)' : 'var(--acc2)') + '</div>'
    + (showDr ? '<div style="flex:1;min-width:150px">' + card('سود پس از برداشت مالک', net - dr, net - dr < 0 ? 'var(--dan)' : 'var(--acc2)') + '</div>' : '') + '</div>'
    + '<div class="card p"><div class="fx" style="gap:10px;flex-wrap:wrap;margin-bottom:12px"><select class="sel" id="xC" style="width:160px">' + EXP().map(x => '<option>' + U.esc(x) + '</option>').join('') + '</select>'
    + '<button class="btn gh s" id="xCats" title="افزودن، تغییر نام و حذف دسته‌ها">' + U.icon('tag', 14) + ' دسته‌ها</button><input class="in money" id="xA" placeholder="مبلغ (تومان)" style="width:150px"><input class="in" id="xN" placeholder="توضیح" style="flex:1;min-width:140px"><button class="btn pri" id="xAdd">ثبت هزینه</button></div>'
    + '<div class="tw" style="max-height:340px"><table class="tb"><thead><tr><th>تاریخ</th><th>گروه</th><th>توضیح</th><th>مبلغ</th><th></th></tr></thead><tbody id="xBody">' + (rows || '<tr><td colspan="5" class="mu">هزینه‌ای ثبت نشده است.</td></tr>') + '</tbody></table></div></div>';
}

/* ---- برداشت مدیر/مالک: هزینه نیست؛ از سود کم نمی‌شود ولی نقدینگی و «سود پس از برداشت» را کم می‌کند ---- */
function draw(root) {
  const all = (S.state.ownerDraws || []).slice().sort((a, b) => b.ts - a.ts), mon = all.filter(x => S.inP({ts: x.ts}, 'monthly'));
  const fin = S.fin().filter(i => S.inP(i, 'monthly')), gp = U.sum(fin, i => i.profit), ex = U.sum((S.state.expenses || []).filter(x => S.inP({ts: x.ts}, 'monthly')), x => x.amount), net = gp - ex, dm = U.sum(mon, x => x.amount);
  const card = (t, v, c, sub) => '<div class="card p"><div class="fa xs">' + t + '</div><b style="font-size:17px;color:' + (c || 'inherit') + '">' + U.money(v) + '</b>' + (sub ? '<div class="fa xs">' + sub + '</div>' : '') + '</div>';
  const rows = all.map(x => '<tr><td>' + U.jalali(x.ts) + '</td><td class="fa xs">' + U.esc(x.note || '') + '</td><td class="m"><b>' + U.fmt(x.amount) + '</b></td><td><button class="ib s" data-dd="' + x.id + '">' + U.icon('trash', 13) + '</button></td></tr>').join('');
  return '<div class="fx" style="gap:12px;flex-wrap:wrap;margin-bottom:12px">'
    + '<div style="flex:1;min-width:150px">' + card('برداشت ' + S.pLabel('monthly'), dm, 'var(--war)', U.num(mon.length) + ' برداشت') + '</div>'
    + '<div style="flex:1;min-width:150px">' + card('سود خالص ماه', net, net < 0 ? 'var(--dan)' : 'var(--acc2)', 'قبل از برداشت') + '</div>'
    + '<div style="flex:1;min-width:150px">' + card('سود پس از برداشت', net - dm, net - dm < 0 ? 'var(--dan)' : 'var(--acc2)') + '</div>'
    + '<div style="flex:1;min-width:150px">' + card('موجودی نقد و بانک', S.cash(), null, 'پس از کسر برداشت‌ها') + '</div></div>'
    + '<div class="card p"><div class="fx" style="gap:10px;flex-wrap:wrap;margin-bottom:12px"><input class="in money" id="dA" placeholder="مبلغ برداشت (تومان)" style="width:180px"><input class="in" id="dN" placeholder="توضیح (مثلاً خرج شخصی)" style="flex:1;min-width:160px"><button class="btn pri" id="dAdd">ثبت برداشت</button></div>'
    + '<div class="tw" style="max-height:340px"><table class="tb"><thead><tr><th>تاریخ</th><th>توضیح</th><th>مبلغ</th><th></th></tr></thead><tbody>' + (rows || '<tr><td colspan="4" class="mu">برداشتی ثبت نشده است.</td></tr>') + '</tbody></table></div>'
    + '<p class="fa xs" style="margin-top:8px">برداشت مالک جزو هزینه‌های فروشگاه نیست؛ سود خالص را تغییر نمی‌دهد و فقط نقدینگی و سود پس از برداشت را کم می‌کند.</p></div>';
}

const OPSHD = {buy: ['box', 'ورود کالا از تأمین‌کننده', 'هر خرید یک لایهٔ FIFO با بهای خودش می‌سازد؛ بهای تمام‌شده دقیق می‌ماند.', '#1E76C8'], count: ['check', 'انبارگردانی', 'شمارش فیزیکی را وارد کنید؛ مغایرت‌ها به‌صورت لایهٔ FIFO تعدیل می‌شوند.', '#6C7AD9'],
  kardex: ['ledger', 'گردش کالا (کاردکس)', 'ورود، خروج و مانده هر کالا به‌ترتیب زمان.', '#C98A1B'], exp: ['wallet', 'هزینه‌ها و سود خالص', 'هزینه‌های فروشگاه را ثبت کنید تا در سود خالص دیده شود.', '#D2536A'], draw: ['cash', 'برداشت مالک', 'هزینه حساب نمی‌شود؛ فقط نقدینگی و «سود پس از برداشت» را کم می‌کند.', '#2E9E6B']};
const opsbar = () => { const h = OPSHD[O.tab]; return h ? '<div class="opsbar" style="--oc:' + h[3] + '"><span class="oi">' + U.icon(h[0], 20) + '</span><div><b>' + h[1] + '</b><span>' + h[2] + '</span></div></div>' : ''; };
V.ops = {render(root) {
  if (!tabs().some(t => t[0] === O.tab) && tabs()[0]) O.tab = tabs()[0][0];
  const body = {buy, count, kardex, exp, draw}[O.tab](root);
  root.innerHTML = '<div class="hd"><div><h2>خرید، انبارگردانی و هزینه‌ها</h2><div class="sub">ورود کالا از تأمین‌کننده، شمارش فیزیکی، کاردکس و سود خالص</div></div></div>'
    + '<div class="fx" style="gap:8px;flex-wrap:wrap;margin-bottom:12px">' + tabs().map(t => '<button class="chip ' + (O.tab === t[0] ? 'on' : '') + '" data-t="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>' + opsbar() + body;
  UI.money(root);
  const again = () => V.ops.render(root);
  U.$$('[data-t]', root).forEach(b => b.onclick = () => { O.tab = b.dataset.t; again(); });
  if (O.tab === 'buy') {
    U.$('#oSup', root).onchange = e => { O.sup = e.target.value; };
    U.$$('[data-p]', root).forEach(b => b.onclick = () => { O.pay = b.dataset.p; again(); });
    U.$$('[data-f]', root).forEach(el => el.onchange = () => {
      const l = O.lines[+el.dataset.i]; l[el.dataset.f] = el.value;
      if (el.dataset.f === 'pid') { const p = S.prod(el.value); if (p && !l.cost) l.cost = U.fmt(p.cost); }
      again();
    });
    U.$$('[data-del]', root).forEach(b => b.onclick = () => { O.lines.splice(+b.dataset.del, 1); if (!O.lines.length) O.lines.push({pid:'', qty:'', cost:''}); again(); });
    U.$('#oAdd', root).onclick = () => { O.lines.push({pid:'', qty:'', cost:''}); again(); };
    U.$('#oSave', root).onclick = () => {
      const ls = O.lines.filter(l => l.pid && num(l.qty) > 0 && num(l.cost) > 0), sup = S.sup(O.sup);
      if (!S.can('stock')) return UI.toast('دسترسی ورود به انبار ندارید.', 'error');
      if (!sup) return UI.toast('تأمین‌کننده را انتخاب کنید.', 'warn');
      if (!ls.length) return UI.toast('حداقل یک ردیف کامل وارد کنید.', 'warn');
      const total = U.sum(ls, l => num(l.qty) * num(l.cost)), ref = 'خرید-' + U.num(S.state.movements.length + 1);
      const hold = f => (TY.api && TY.api.on ? TY.api.tx(f) : f());   // میانگین‌گیری قیمت یک عملیات مالی است نه ویرایش کالا
      hold(() => S.commit(st => {
        ls.forEach(l => { const p = st.products.find(x => x.id === l.pid), q = num(l.qty), c = num(l.cost);
          if (S.L.on(st)) { S.L.add(st, p.id, q, c, 'purchase', ref); p.stock = U.r2(p.stock + q); S.L.recost(st, p.id); }     // FIFO: هر خرید یک لایه با بهای خودش
          else { p.cost = Math.round((p.stock * p.cost + q * c) / (p.stock + q)); p.stock = U.r2(p.stock + q); }
          S.mov(st, {pid: p.id, type: 'in', qty: q, ref, note: 'خرید از ' + sup.name}); });
        (st.purchases = st.purchases || []).push({id: U.uid('pu'), ts: Date.now(), sid: sup.id, pay: O.pay, ref, lines: ls.map(l => ({pid: l.pid, qty: num(l.qty), cost: num(l.cost)}))});
        const s = st.suppliers.find(x => x.id === sup.id); s.total = (s.total || 0) + total;
        if (O.pay === 'credit') s.balance = (s.balance || 0) + total;
      }, {sound: 'ok'}));
      if (TY.api && TY.api.on) TY.api.job(() => TY.api.req('POST', '/purchases', { supplierId: sup.id, pay: O.pay, lines: ls.map(l => ({ productId: l.pid, qty: num(l.qty), cost: num(l.cost) })) }));
      O.lines = [{pid:'', qty:'', cost:''}];
      UI.toast('ورود کالا ثبت شد: ' + U.money(total), 'ok');
    };
  }
  if (O.tab === 'count') {
    U.$$('[data-c]', root).forEach(el => el.onchange = () => { O.cnt[el.dataset.c] = el.value; again(); });
    U.$('#cApply', root).onclick = async () => {
      if (!S.can('stock')) return UI.toast('دسترسی تعدیل انبار ندارید.', 'error');
      if (!await UI.confirm({title:'اعمال انبارگردانی', msg:'موجودی سیستم مطابق شمارش واقعی اصلاح و در گردش کالا ثبت شود؟', ok:'اعمال کن', danger:false})) return;
      S.commit(st => { Object.keys(O.cnt).forEach(id => { const p = st.products.find(x => x.id === id), v = O.cnt[id];
        if (!p || v === '') return; const d = U.r2(num(v) - p.stock);
        if (Math.abs(d) > .001) { p.stock = U.r2(num(v)); S.L.sync(st, id); S.mov(st, {pid: id, type: 'adjust', qty: d, ref: 'انبارگردانی', note: 'تعدیل مغایرت'}); } }); }, {sound: 'ok'});
      if (TY.api && TY.api.on) TY.api.job(() => TY.api.req('POST', '/stocktake', { counts: Object.keys(O.cnt).filter(k => O.cnt[k] !== '').map(k => ({ productId: k, counted: num(O.cnt[k]) })) }));
      O.cnt = {}; UI.toast('مغایرت‌ها اعمال شد.', 'ok');
    };
  }
  if (O.tab === 'kardex') {
    U.$('#kP', root).onchange = e => { O.kp = e.target.value; TY.pg.get('kardex').page = 1; again(); };
    if (API()) loadK(root); else TY.pg.attach(U.$('#kBody', root), 'kardex');
    U.$('#kQ', root).oninput = U.debounce(e => { O.kq = e.target.value; TY.pg.get('kardex').page = 1; again(); const n = U.$('#kQ'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250);
  }
  if (O.tab === 'draw') {
    U.$('#dAdd', root).onclick = () => {
      const a = num(U.$('#dA', root).value); if (a <= 0) return UI.toast('مبلغ برداشت را وارد کنید.', 'warn');
      const d = {id: U.uid('dr'), amount: a, note: U.$('#dN', root).value.trim()};
      S.commit(st => { (st.ownerDraws = st.ownerDraws || []).push({ts: Date.now(), ...d}); }, {sound: 'ok', msg: 'برداشت ثبت شد.'});
      if (API()) TY.api.job(() => TY.api.req('POST', '/owner-draws', d));
    };
    U.$$('[data-dd]', root).forEach(b => b.onclick = async () => {
      if (!await UI.confirm({title: 'حذف برداشت', msg: 'این برداشت حذف شود؟', ok: 'حذف کن'})) return;
      const id = b.dataset.dd; S.commit(st => { st.ownerDraws = (st.ownerDraws || []).filter(x => x.id !== id); }, {sound: 'click'});
      if (API()) TY.api.job(() => TY.api.req('DELETE', '/owner-draws/' + id));
    });
  }
  if (O.tab === 'exp') {
    TY.pg.attach(U.$('#xBody', root), 'exp');
    U.$('#xAdd', root).onclick = () => {
      const a = num(U.$('#xA', root).value); if (a <= 0) return UI.toast('مبلغ هزینه را وارد کنید.', 'warn');
      const ex = {id: U.uid('ex'), cat: U.$('#xC', root).value, amount: a, note: U.$('#xN', root).value.trim()};
      S.commit(st => { (st.expenses = st.expenses || []).push({ts: Date.now(), ...ex}); }, {sound: 'ok'});
      if (TY.api && TY.api.on) TY.api.job(() => TY.api.req('POST', '/expenses', ex));
    };
    U.$$('[data-xd]', root).forEach(b => b.onclick = () => { const id = b.dataset.xd; S.commit(st => { st.expenses = (st.expenses || []).filter(x => x.id !== id); }, {sound: 'click'}); if (API()) TY.api.job(() => TY.api.req('DELETE', '/expenses/' + id)); });
    U.$('#xCats', root).onclick = () => V.ops.catManager();
  }
}};

/* مدیریت دستهٔ هزینه: افزودن، تغییر نام (هزینه‌های قبلی هم‌نام می‌شوند) و حذف (فقط اگر هزینه‌ای ندارد) */
V.ops.catManager = () => {
  const draw = el => {
    const list = S.state.expenseCats || [], used = n => (S.state.expenses || []).filter(x => x.cat === n).length;
    U.$('#cmList', el).innerHTML = list.map(c => '<div class="fx" style="gap:8px;margin-bottom:8px"><input class="in" data-cn="' + c.id + '" value="' + U.esc(c.name) + '" maxlength="40"><span class="fa xs nw">' + (used(c.name) ? U.num(used(c.name)) + ' هزینه' : 'بدون هزینه') + '</span><button class="ib s" data-cd="' + c.id + '" ' + (used(c.name) ? 'disabled title="دارای هزینه است"' : '') + '>' + U.icon('trash', 13) + '</button></div>').join('') || '<div class="mu sm">دسته‌ای نیست.</div>';
    U.$$('[data-cn]', el).forEach(i => i.onchange = () => {
      const id = i.dataset.cn, name = i.value.replace(/\s+/g, ' ').trim(), c = (S.state.expenseCats || []).find(x => x.id === id);
      if (!name) { i.value = c.name; return UI.toast('نام دسته خالی نباشد.', 'warn'); }
      if ((S.state.expenseCats || []).some(x => x.id !== id && x.name === name)) { i.value = c.name; return UI.toast('این دسته قبلاً هست.', 'warn'); }
      const old = c.name; S.commit(st => { st.expenseCats.find(x => x.id === id).name = name; (st.expenses || []).forEach(x => { if (x.cat === old) x.cat = name; }); }, {sound: 'click'});
      if (API()) TY.api.job(() => TY.api.req('PUT', '/expense-categories/' + id, {name}));
      draw(el);
    });
    U.$$('[data-cd]', el).forEach(b => b.onclick = () => { const id = b.dataset.cd; S.commit(st => { st.expenseCats = st.expenseCats.filter(x => x.id !== id); }, {sound: 'click'}); if (API()) TY.api.job(() => TY.api.req('DELETE', '/expense-categories/' + id)); draw(el); });
  };
  UI.modal({title: 'دسته‌های هزینه', sub: 'برای هزینه‌های فروشگاه', size: 's',
    body: '<div id="cmList"></div><div class="fx" style="gap:8px;margin-top:10px"><input class="in" id="cmNew" placeholder="دستهٔ جدید (مثلاً بیمه)" maxlength="40"><button class="btn pri" id="cmAdd">افزودن</button></div>',
    mount: (el, close) => {
      draw(el);
      const add = () => { const n = U.$('#cmNew', el).value.replace(/\s+/g, ' ').trim(); if (!n) return;
        if ((S.state.expenseCats || []).some(x => x.name === n)) return UI.toast('این دسته قبلاً هست.', 'warn');
        const id = U.uid('xc'); S.commit(st => { st.expenseCats.push({id, name: n}); }, {sound: 'ok'}); if (API()) TY.api.job(() => TY.api.req('PUT', '/expense-categories/' + id, {name: n}));
        U.$('#cmNew', el).value = ''; draw(el); };
      U.$('#cmAdd', el).onclick = add; U.$('#cmNew', el).onkeydown = e => { if (e.key === 'Enter') add(); };
    }, foot: '<button class="btn gh" data-x2>بستن</button>'});
};
})();
