/* مودال‌ها و دراورهای مشترک — پیش از همهٔ صفحات بارگذاری می‌شود */
(() => {
const U = TY.u, S = TY.s, UI = TY.ui, M = {};

const ROLES = {admin:'مدیر کل فروشگاه', cashier:'صندوقدار و فروش', warehouse:'انباردار مرکزی', accountant:'حسابدار مالی'};
const PERMS = [
  ['pos','صدور فاکتور در صندوق','cart'],
  ['discount','تخفیف و نرخ همکار','pct'],
  ['stock','ورود و خروج انبار','box'],
  ['catalog','تعریف کالا و قیمت','tag'],
  ['checks','ثبت و وصول چک','ledger'],
  ['reports','گزارشات مالی','chart'],
  ['admin','کاربران و تنظیمات','shield']
];
const PRE = {admin:PERMS.map(p => p[0]), cashier:['pos','discount','stock'], warehouse:['stock','catalog'], accountant:['checks','reports']};
const BANKS = ['ملت','صادرات','تجارت','پاسارگاد','سامان','ملی','سپه','کشاورزی'];
const UNITS = ['عدد','متر','شاخه','بسته','دستگاه'];
const TRADES = ['لوله‌کش ساختمان','لوله‌کش گاز','مجری موتورخانه','پیمانکار پروژه','پیمانکار تاسیسات','فروشنده همکار'];
M.ROLES = ROLES; M.PERMS = PERMS;

const fld = (label, inner, hint) => {
  const h = hint ? '<span class="hint">' + hint + '</span>' : '';
  return '<div class="fld"><label>' + label + '</label>' + inner + h + '</div>';
};
const opts = (arr, sel) => arr.map(v => '<option ' + (v === sel ? 'selected' : '') + '>' + v + '</option>').join('');
const inp = (id, val, extra) => '<input class="in" id="' + id + '" value="' + U.esc(val == null ? '' : val) + '" ' + (extra || '') + '>';
const money = (id, val, extra) => '<input class="in money" id="' + id + '" value="' + (val ? U.fmt(val) : '') + '" ' + (extra || '') + '>';

/* ---------- کالا ---------- */
M.product = p => {
  if (!S.can('catalog')) { UI.toast('مجوز تعریف کالا ندارید.', 'error'); TY.snd.play('error'); return; }
  const isNew = !p;
  const code = p ? p.code : 'K-' + (1000 + S.state.products.length + 1);
  const catOpts = S.state.categories.map(c =>
    '<option value="' + c.id + '" ' + (p && p.cat === c.id ? 'selected' : '') + '>' + U.esc(c.name) + '</option>').join('');
  const body = '<div class="grid2">'
    + fld('نام کالا *', inp('mName', p ? p.name : '', 'autofocus'))
    + fld('برند', inp('mBrand', p ? p.brand : ''))
    + fld('کد کالا', inp('mCode', code, 'style="text-align:right"'))
    + fld('سایز / قطر', inp('mSize', p ? p.size : ''))
    + fld('گروه کالایی *', '<select class="sel" id="mCat">' + catOpts + '</select>')
    + fld('واحد شمارش', '<select class="sel" id="mUnit">' + opts(UNITS, p ? p.unit : 'عدد') + '</select>')
    + fld('طول هر شاخه (متر)', inp('mBranch', p && p.branch ? p.branch : 6, 'inputmode="decimal"'), 'تبدیل خودکار شاخه ↔ متر در صندوق')
    + fld('محل انبار', inp('mLoc', p ? p.loc : ''))
    + fld('موجودی', inp('mStock', p ? p.stock : 0, 'inputmode="decimal"'))
    + fld('نقطه سفارش', inp('mMin', p ? p.min : 5, 'inputmode="numeric"'))
    + (p && p.stock > 0
    ? fld('قیمت خرید (FIFO)', '<div class="in" style="display:flex;align-items:center;min-height:42px"><b>' + U.fmt(p.cost) + '</b>&nbsp;<span class="fa xs">تومان — میانگین موجودی فعلی</span></div><input type="hidden" id="mCost" value="' + p.cost + '">', 'بهای کالا از خریدها محاسبه می‌شود (اولین ورود، اولین فروش) و دستی ویرایش نمی‌شود؛ برای تغییر، خرید جدید با قیمت جدید ثبت کنید')
    : fld('قیمت خرید', money('mCost', p ? p.cost : 0), 'برای کالای تازه، بهای موجودی اولیه'))
    + fld('قیمت همکار *', money('mTrade', p ? p.trade : 0))
    + fld('قیمت مصرف‌کننده *', money('mRetail', p ? p.retail : 0))
    + '</div>';
  UI.modal({
    title: isNew ? 'افزودن کالای جدید' : 'ویرایش کالا', size: 'l',
    sub: 'مشخصات فنی، واحد شمارش و نرخ‌گذاری دوگانه', body,
    foot: '<button class="btn pri" data-save>' + U.icon('save',15) + ' ذخیره</button><button class="btn gh" data-x2>انصراف</button>',
    mount: (el, close) => {
      UI.money(el);
      const unit = U.$('#mUnit', el), branch = U.$('#mBranch', el);
      const sync = () => { branch.disabled = unit.value !== 'شاخه'; };
      unit.addEventListener('change', sync); sync();
      U.$('[data-x2]', el).addEventListener('click', () => close());
      U.$('[data-save]', el).addEventListener('click', () => {
        const name = U.$('#mName', el).value.trim();
        const trade = U.pi(U.$('#mTrade', el).value), retail = U.pi(U.$('#mRetail', el).value);
        if (!name || !trade || !retail) { UI.toast('نام کالا و هر دو نرخ فروش الزامی است.', 'error'); TY.snd.play('error'); return; }
        const u = unit.value;
        const data = {
          name, trade, retail, unit: u, cat: U.$('#mCat', el).value,
          brand: U.$('#mBrand', el).value.trim(), size: U.$('#mSize', el).value.trim(),
          code: U.$('#mCode', el).value.trim() || code, loc: U.$('#mLoc', el).value.trim(),
          branch: u === 'شاخه' ? Math.max(1, U.pf(branch.value) || 6) : null,
          stock: Math.max(0, U.pf(U.$('#mStock', el).value)),
          min: Math.max(0, U.pi(U.$('#mMin', el).value)),
          cost: U.pi(U.$('#mCost', el).value) || Math.round(trade * .85)
        };
        close();
        S.commit(st => {
          if (p) Object.assign(st.products.find(x => x.id === p.id), data);
          else st.products.push({id: U.uid('p'), ...data});
          S.L.sync(st, p ? p.id : st.products[st.products.length - 1].id);                 // موجودی ثبت‌شده = لایهٔ FIFO با بهای کالا
        }, {msg: isNew ? 'کالا در انبار ثبت شد.' : 'کالا به‌روزرسانی شد.', sound: 'ok', undo: true});
      });
    }
  });
};

M.adjust = (p, mode) => {
  if (!S.can('stock')) { UI.toast('مجوز ورود/خروج انبار ندارید.', 'error'); return; }
  let md = mode || 'in';
  const reasons = ['خرید از کارخانه','مرجوعی مشتری','ضایعات و شکستگی','شمارش دوره‌ای انبار','انتقال بین سالن‌ها'];
  const body = '<div class="fx" style="justify-content:space-between;margin-bottom:11px"><span class="mu sm">موجودی فعلی</span>' + U.stBg(p) + '</div>'
    + '<div class="seg" id="mMode" style="width:100%;justify-content:center;margin-bottom:11px">'
    + '<button data-m="in">ورود</button><button data-m="out">خروج</button><button data-m="count">شمارش</button></div>'
    + fld('مقدار (' + U.esc(p.unit) + ')', inp('mQty', 1, 'inputmode="decimal" autofocus'))
    + fld('علت گردش', '<select class="sel" id="mNote">' + opts(reasons, reasons[0]) + '</select>')
    + '<div class="note" id="mPrev"></div>';
  UI.modal({title:'ورود / خروج کالا', sub:U.esc(p.name), size:'s', body,
    foot:'<button class="btn pri" data-save>' + U.icon('check',15) + ' ثبت گردش</button>',
    mount:(el, close) => {
      const btns = U.$$('#mMode button', el);
      const paint = () => btns.forEach(b => b.classList.toggle('on', b.dataset.m === md));
      const prev = () => {
        const q = U.pf(U.$('#mQty', el).value);
        const ns = md === 'in' ? p.stock + q : md === 'out' ? p.stock - q : q;
        const box = U.$('#mPrev', el);
        box.className = 'note ' + (ns < 0 ? 'bad' : 'good');
        box.textContent = 'موجودی پس از ثبت: ' + U.num1(Math.max(0, ns)) + ' ' + p.unit;
      };
      btns.forEach(b => b.addEventListener('click', () => { md = b.dataset.m; paint(); prev(); }));
      U.$('#mQty', el).addEventListener('input', prev);
      paint(); prev();
      U.$('[data-save]', el).addEventListener('click', () => {
        const q = U.pf(U.$('#mQty', el).value);
        if (q <= 0 && md !== 'count') { UI.toast('مقدار معتبر وارد کنید.', 'error'); return; }
        if (md === 'out' && q > p.stock) { UI.toast('مقدار خروج بیش از موجودی است.', 'error'); TY.snd.play('error'); return; }
        const note = U.$('#mNote', el).value;
        close();
        S.commit(st => {
          const pp = st.products.find(x => x.id === p.id);
          const diff = md === 'in' ? q : md === 'out' ? -q : U.r2(q - pp.stock);
          pp.stock = U.r2(Math.max(0, pp.stock + diff));
          S.L.sync(st, pp.id);
          S.mov(st, {pid: pp.id, type: md === 'count' ? 'adjust' : md, qty: diff, ref: md === 'in' ? 'IN' : md === 'out' ? 'OUT' : 'COUNT', note});
        }, {msg:'گردش کالا ثبت شد.', sound:'ok', undo:true});
      });
    }});
};

M.delProducts = async ids => {
  const names = ids.map(i => { const p = S.prod(i); return p ? p.name : ''; }).filter(Boolean);
  if (!names.length) return;
  const extra = ids.length > 1 ? ' و ' + U.num(ids.length - 1) + ' قلم دیگر' : '';
  if (!await UI.confirm({title:'حذف کالا', msg:'«' + U.esc(names[0]) + '»' + extra + ' از انبار حذف شود؟ فاکتورهای قبلی دست‌نخورده می‌مانند.', ok:'حذف کن'})) return;
  S.commit(st => {
    st.products = st.products.filter(p => !ids.includes(p.id));
    TY.pos.cart = TY.pos.cart.filter(l => !ids.includes(l.pid));
  }, {msg: U.num(ids.length) + ' قلم کالا حذف شد.', undo:true, sound:'click'});
};

M.productDrawer = p => {
  const mv = S.state.movements.filter(m => m.pid === p.id).sort((a, b) => b.ts - a.ts).slice(0, 8);
  const c = S.cat(p.cat);
  const icons = {in:'down', sale:'up', return:'undo', adjust:'refresh', out:'up'};
  const pct = U.clamp(p.stock / Math.max(1, p.min * 3) * 100, 2, 100);
  const cls = p.stock <= 0 ? 'dan' : p.stock < p.min ? 'war' : '';
  const prices = [S.can('cost') ? ['قیمت خرید', p.cost] : null, S.can('trade') ? ['نرخ همکار', p.trade] : null, ['مصرف‌کننده', p.retail]].filter(Boolean)
    .map(x => '<div class="row" style="flex-direction:column;align-items:flex-start;gap:1px"><span class="fa xs">' + x[0] + '</span><b style="font-size:12.5px">' + U.money(x[1]) + '</b></div>').join('');
  const margin = !S.can('cost') ? '' : '<div class="row" style="flex-direction:column;align-items:flex-start;gap:1px"><span class="fa xs">حاشیه سود</span><b style="font-size:12.5px">'
    + U.pct((p.retail - p.cost) / Math.max(1, p.cost) * 100) + '</b></div>';
  const hist = mv.length ? mv.map(m => {
    const col = m.qty >= 0 ? 'var(--acc)' : 'var(--dan)';
    const sign = m.qty >= 0 ? '+' : '−';
    return '<div class="tl"><span style="color:' + col + '">' + U.icon(icons[m.type] || 'box', 14) + '</span>'
      + '<div style="flex:1"><b>' + sign + U.num1(Math.abs(m.qty)) + ' ' + U.esc(p.unit) + '</b> · ' + U.esc(m.note || '')
      + '<div class="fa xs">' + U.jalaliShort(m.ts) + ' · <span class="mono">' + U.esc(m.ref || '') + '</span></div></div></div>';
  }).join('') : '<div class="empty sm">گردشی ثبت نشده است</div>';
  const branchNote = p.branch
    ? '<div class="note" style="margin-bottom:11px">هر شاخه ' + U.num(p.branch) + ' متر — موجودی معادل <b>' + U.num1(p.stock * p.branch) + ' متر</b></div>' : '';
  const foot = [
    S.can('stock') ? '<button class="btn s" data-a>' + U.icon('box',14) + ' ورود/خروج</button>' : '',
    S.can('catalog') ? '<button class="btn s" data-e>' + U.icon('pen',14) + ' ویرایش</button>' : '',
    S.can('catalog') ? '<button class="btn dan s" data-d>' + U.icon('trash',14) + ' حذف</button>' : ''
  ].join('');
  UI.drawer({
    title: U.esc(p.name),
    sub: '<span class="mono">' + U.esc(p.code) + '</span> · ' + U.esc(p.brand || '—') + ' · ' + U.esc(p.size || '—'),
    body: '<div class="fx" style="gap:7px;flex-wrap:wrap;margin-bottom:12px">'
      + '<span class="bg"><i class="dot" style="background:' + U.tone(c ? c.tone : 0) + '"></i>' + U.esc(c ? c.name : '—') + '</span>'
      + U.stBg(p) + '<span class="bg">' + U.esc(p.loc || 'بدون محل') + '</span></div>'
      + '<div class="cbl"><span>نسبت به نقطه سفارش (' + U.num(p.min) + ')</span><span>' + U.num1(p.stock) + ' ' + U.esc(p.unit) + '</span></div>'
      + '<div class="pr" style="margin:4px 0 12px"><i class="' + cls + '" style="width:' + pct + '%"></i></div>'
      + branchNote
      + '<div class="grid2" style="gap:7px">' + prices + margin + '</div>'
      + '<div class="hr"></div><b class="sm">' + U.icon('clock',14) + ' گردش اخیر کالا</b>' + hist,
    foot,
    mount: (el, close) => {
      const a = U.$('[data-a]', el), e = U.$('[data-e]', el), d = U.$('[data-d]', el);
      if (a) a.addEventListener('click', () => { close(); M.adjust(p); });
      if (e) e.addEventListener('click', () => { close(); M.product(p); });
      if (d) d.addEventListener('click', () => { close(); M.delProducts([p.id]); });
    }
  });
};

/* ---------- همکاران ---------- */
M.customer = c => {
  const body = '<div class="grid2">'
    + fld('نام و نام خانوادگی / شرکت *', inp('mName', c ? c.name : '', 'autofocus'))
    + fld('حوزه فعالیت', '<select class="sel" id="mTrade">' + opts(TRADES, c ? c.trade : TRADES[0]) + '</select>')
    + fld('تلفن همراه', inp('mPhone', c ? c.phone : ''))
    + fld('تخفیف همکاری (٪)', inp('mDisc', c ? c.disc : 8, 'inputmode="numeric"'))
    + fld('سقف اعتبار نسیه', money('mLimit', c ? c.limit : 50e6))
    + '</div>';
  UI.modal({title: c ? 'ویرایش همکار' : 'افزودن همکار', sub:'تخفیف همکاری و سقف اعتبار پروژه‌ای', body,
    foot:'<button class="btn pri" data-save>' + U.icon('save',15) + ' ذخیره</button>',
    mount:(el, close) => {
      UI.money(el);
      U.$('[data-save]', el).addEventListener('click', () => {
        const name = U.$('#mName', el).value.trim();
        if (!name) { UI.toast('نام همکار الزامی است.', 'error'); return; }
        const data = {name, trade: U.$('#mTrade', el).value, phone: U.$('#mPhone', el).value.trim(),
          disc: U.clamp(U.pi(U.$('#mDisc', el).value), 0, 30), limit: U.pi(U.$('#mLimit', el).value)};
        close();
        S.commit(st => {
          if (c) Object.assign(st.customers.find(x => x.id === c.id), data);
          else st.customers.push({id: U.uid('cu'), debt: 0, ...data});
        }, {msg:'ثبت شد.', sound:'ok', undo:true});
      });
    }});
};

M.settle = c => {
  UI.modal({title:'تسویه حساب همکار', sub:U.esc(c.name), size:'s',
    body:'<div class="note" style="margin-bottom:11px">مانده بدهی: <b>' + U.money(c.debt) + '</b></div>'
      + fld('مبلغ دریافتی (تومان)', money('mAmt', c.debt, 'autofocus')),
    foot:'<button class="btn pri" data-save>' + U.icon('cash',15) + ' دریافت و تسویه</button>',
    mount:(el, close) => {
      UI.money(el);
      U.$('[data-save]', el).addEventListener('click', () => {
        const a = U.pi(U.$('#mAmt', el).value);
        if (a <= 0) { UI.toast('مبلغ معتبر وارد کنید.', 'error'); return; }
        close();
        S.commit(st => S.settle(st, c.id, Math.min(a, c.debt)), {msg:'تسویه در صندوق ثبت شد.', sound:'ok', undo:true});
      });
    }});
};

M.customerDrawer = c => {
  const invs = S.state.invoices.filter(i => i.customerId === c.id).sort((a, b) => b.ts - a.ts);
  const chs = S.state.checks.filter(x => x.customerId === c.id);
  const pays = S.state.payments.filter(x => x.customerId === c.id);
  const pct = U.clamp(c.debt / Math.max(1, c.limit) * 100, 0, 100);
  const cls = pct > 90 ? 'dan' : pct > 65 ? 'war' : '';
  const invRows = invs.slice(0, 6).map(i =>
    '<div class="tl" style="align-items:center"><div style="flex:1"><b class="mono">' + U.esc(i.no) + '</b> · ' + U.money(i.total)
    + '<div class="fa xs">' + U.jalali(i.ts) + ' · ' + U.payTx(i.payment) + '</div></div>' + U.invBg(i.status)
    + '<button class="ib s" data-i="' + i.id + '">' + U.icon('eye',13) + '</button></div>').join('');
  const chRows = chs.map(x =>
    '<div class="tl" style="align-items:center"><div style="flex:1"><b>' + U.money(x.amount) + '</b> · ' + U.esc(x.bank)
    + '<div class="fa xs">سررسید ' + U.jalali(x.due) + '</div></div>' + U.chBg(x.status) + '</div>').join('');
  const payRows = pays.map(x =>
    '<div class="tl"><span style="color:var(--acc)">' + U.icon('cash',14) + '</span><div style="flex:1">' + U.money(x.amount)
    + '<div class="fa xs">' + U.jalali(x.ts) + '</div></div></div>').join('');
  UI.drawer({
    title: U.esc(c.name), sub: U.esc(c.trade) + ' · ' + U.esc(c.phone || '—'),
    body: '<div class="fx" style="gap:7px;margin-bottom:11px"><span class="bg ok">تخفیف ' + U.pct(c.disc) + '</span>'
      + '<span class="bg ' + (c.debt > 0 ? 'war' : 'ok') + '">بدهی: ' + U.money(c.debt) + '</span></div>'
      + '<div class="cbl"><span>اعتبار مصرف‌شده از سقف ' + U.compact(c.limit) + '</span><span>' + U.pct(pct) + '</span></div>'
      + '<div class="pr" style="margin:4px 0 13px"><i class="' + cls + '" style="width:' + pct + '%"></i></div>'
      + '<b class="sm">فاکتورها (' + U.num(invs.length) + ')</b>' + (invRows || '<div class="empty sm">فاکتوری ندارد</div>')
      + (chs.length ? '<div class="hr"></div><b class="sm">چک‌ها</b>' + chRows : '')
      + (pays.length ? '<div class="hr"></div><b class="sm">تسویه‌های نقدی</b>' + payRows : ''),
    foot: '<button class="btn pri s" data-p data-perm="pos">' + U.icon('cart',14) + ' فاکتور جدید</button>'
      + '<button class="btn s" data-s data-perm="checks" ' + (c.debt <= 0 ? 'disabled' : '') + '>تسویه</button>'
      + '<button class="btn s" data-e data-perm="discount|catalog">' + U.icon('pen',14) + '</button>'
      + '<button class="btn dan s" data-d data-perm="discount|catalog">' + U.icon('trash',14) + '</button>',
    mount: (el, close) => {
      U.$$('[data-i]', el).forEach(b => b.addEventListener('click', () => { close(); M.invoice(b.dataset.i); }));
      U.$('[data-p]', el).addEventListener('click', () => {
        close(); TY.pos.cust = c.id; if (S.can('discount')) TY.pos.tier = 'trade'; TY.app.go('pos');
      });
      U.$('[data-s]', el).addEventListener('click', () => { if (c.debt > 0) { close(); M.settle(c); } });
      U.$('[data-e]', el).addEventListener('click', () => { close(); M.customer(c); });
      U.$('[data-d]', el).addEventListener('click', async () => {
        if (c.debt > 0) { UI.toast('همکار بدهی دارد؛ ابتدا تسویه کنید.', 'error'); TY.snd.play('error'); return; }
        close();
        if (await UI.confirm({title:'حذف همکار', msg:'«' + U.esc(c.name) + '» حذف شود؟ فاکتورهای قبلی باقی می‌مانند.', ok:'حذف'}))
          S.commit(st => {
            st.customers = st.customers.filter(x => x.id !== c.id);
            if (TY.pos.cust === c.id) TY.pos.cust = 'walkin';
          }, {msg:'همکار حذف شد.', undo:true});
      });
    }
  });
};

/* ---------- چک ---------- */
M.check = dir => {
  if (!S.can('checks')) { UI.toast('مجوز مدیریت چک ندارید.', 'error'); return; }
  let d = dir || 'in';
  const today = U.dateInput(Date.now());
  const body = '<div class="seg" id="mDir" style="margin-bottom:11px">'
    + '<button data-d="in">دریافتی (از مشتری)</button><button data-d="out">پرداختی (به تامین‌کننده)</button></div>'
    + '<div class="grid2">'
    + fld('طرف حساب *', '<select class="sel" id="mParty"></select>')
    + fld('بانک صادرکننده *', '<select class="sel" id="mBank">' + opts(BANKS, BANKS[0]) + '</select>')
    + fld('شناسه صیادی ۱۶ رقمی *', '<input class="in say" id="mSay" maxlength="16"><span class="xs fa" id="mSayC">۰/۱۶</span>')
    + fld('مبلغ چک (تومان) *', money('mAmt', 0))
    + fld('تاریخ سررسید *', '<input class="in" type="date" id="mDue" min="' + today + '" value="' + U.dateInput(U.addDays(Date.now(), 30)) + '"><span class="xs" style="color:var(--acc2)" id="mDueP"></span>')
    + fld('توضیح', inp('mNote', ''))
    + '</div>';
  UI.modal({title:'ثبت چک صیادی', sub:'وصول یا پاس‌شدن روی نقدینگی اثر می‌گذارد', body,
    foot:'<button class="btn pri" data-save>' + U.icon('ledger',15) + ' ثبت در دفتر چک</button>',
    mount:(el, close) => {
      UI.money(el);
      const party = U.$('#mParty', el);
      const fill = () => {
        party.innerHTML = d === 'in'
          ? S.state.customers.map(c => '<option value="' + c.id + '">' + U.esc(c.name) + '</option>').join('') + '<option value="other">سایر (متفرقه)…</option>'
          : S.state.suppliers.map(s => '<option value="' + s.id + '">' + U.esc(s.name) + '</option>').join('');
      };
      const paint = () => U.$$('#mDir button', el).forEach(b => b.classList.toggle('on', b.dataset.d === d));
      U.$$('#mDir button', el).forEach(b => b.addEventListener('click', () => { d = b.dataset.d; paint(); fill(); }));
      paint(); fill();
      const due = U.$('#mDue', el);
      const dp = () => { const t = U.fromDate(due.value); U.$('#mDueP', el).textContent = t ? '≡ ' + U.jalali(t) : ''; };
      due.addEventListener('change', dp); dp();
      U.$('#mSay', el).addEventListener('input', e => {
        const v = U.toEn(e.target.value).replace(/\D/g, '').slice(0, 16);
        e.target.value = v;
        const c = U.$('#mSayC', el);
        c.textContent = U.num(v.length) + '/۱۶';
        c.style.color = v.length === 16 ? 'var(--acc2)' : '';
      });
      U.$('[data-save]', el).addEventListener('click', () => {
        const say = U.$('#mSay', el).value, amt = U.pi(U.$('#mAmt', el).value), dd = U.fromDate(due.value), pid = party.value;
        if (say.length !== 16) { UI.toast('شناسه صیادی باید دقیقاً ۱۶ رقم باشد.', 'error'); TY.snd.play('error'); return; }
        if (!amt || !dd) { UI.toast('مبلغ و سررسید الزامی است.', 'error'); return; }
        let name;
        if (d === 'in' && pid === 'other') {
          name = (prompt('نام طرف متفرقه:') || '').trim();
          if (!name) { UI.toast('نام طرف حساب وارد نشد.', 'warn'); return; }
        } else {
          const rec = d === 'in' ? S.cust(pid) : S.sup(pid);
          name = rec ? rec.name : '';
        }
        close();
        S.commit(st => {
          st.checks.push({id: U.uid('ch'), sayadi: say, direction: d,
            customerId: d === 'in' && pid !== 'other' ? pid : null,
            supplierId: d === 'out' ? pid : null,
            party: name, bank: U.$('#mBank', el).value, due: dd, amount: amt, status: 'pending',
            invoiceNo: null, note: U.$('#mNote', el).value.trim(),
            history: [{ts: Date.now(), action: 'ثبت دستی در دفتر چک'}]});
        }, {msg:'چک در دفتر ثبت شد.', sound:'ok', undo:true});
      });
    }});
};

M.checkAct = async (id, act) => {
  const c = S.check(id);
  if (!c) return;
  if (act === 'spend') {
    const supOpts = S.state.suppliers.map(s => '<option value="' + s.id + '">' + U.esc(s.name) + ' — بدهی ' + U.compact(s.balance) + '</option>').join('');
    UI.modal({title:'خرج کردن چک', size:'s', sub:'بابت بدهی به کدام تامین‌کننده؟',
      body: fld('تامین‌کننده', '<select class="sel" id="mSup">' + supOpts + '</select>'),
      foot:'<button class="btn pri" data-ok>خرج کن</button>',
      mount:(el, close) => U.$('[data-ok]', el).addEventListener('click', () => {
        const sup = U.$('#mSup', el).value;
        close();
        S.commit(st => { const r = S.chAct(st, id, 'spend', {sup}); if (!r.ok) throw new Error(r.msg); },
          {msg:'چک خرج شد و از بدهی کسر گردید.', undo:true, sound:'ok'});
      })});
    return;
  }
  const cfg = {
    clear: {title:'وصول چک', msg:'چک ' + U.money(c.amount) + ' بانک ' + U.esc(c.bank) + ' وصول و به حساب واریز شود؟', ok:'وصول شد', danger:false},
    bounce: {title:'برگشت چک', msg:'چک ' + U.money(c.amount) + ' برگشت بخورد؟ مبلغ به بدهی «' + U.esc(c.party) + '» اضافه می‌شود.', ok:'ثبت برگشت'},
    pay: {title:'پاس شدن چک پرداختی', msg:'چک ' + U.money(c.amount) + ' از بانک پاس شود؟ از موجودی بانک و بدهی کسر می‌شود.', ok:'پاس شد', danger:false}
  }[act];
  if (!cfg) return;
  if (!await UI.confirm(cfg)) return;
  let err = null;
  const msgs = {clear:'چک وصول شد.', bounce:'برگشت چک ثبت شد.', pay:'چک پرداختی پاس شد.'};
  S.commit(st => { const r = S.chAct(st, id, act); if (!r.ok) { err = r.msg; throw new Error(r.msg); } },
    err ? {err} : {msg: msgs[act], type: act === 'bounce' ? 'warn' : 'ok', undo:true, sound: act === 'bounce' ? 'error' : 'ok'});
};

M.checkDrawer = c => {
  const badge = c.status === 'pending' ? U.dueBadge(c.due) : null;
  const cells = [['طرف حساب', c.party], ['بانک', c.bank], ['مبلغ', U.money(c.amount)], ['سررسید', U.jalali(c.due)], ['بابت فاکتور', c.invoiceNo || '—'], ['توضیح', c.note || '—']]
    .map(x => '<div class="row" style="flex-direction:column;align-items:flex-start;gap:1px"><span class="fa xs">' + x[0] + '</span><b style="font-size:12px">' + U.esc(String(x[1])) + '</b></div>').join('');
  const hist = c.history.map(h =>
    '<div class="tl"><i class="dot" style="background:var(--acc);border-radius:50%;margin-top:6px"></i><div style="flex:1">' + U.esc(h.action)
    + '<div class="fa xs">' + U.jalali(h.ts) + ' · ' + U.time(h.ts) + '</div></div></div>').join('');
  let foot = '';
  if (c.status === 'pending' && S.can('checks')) {
    foot = c.direction === 'in'
      ? '<button class="btn s" data-a="clear">وصول</button><button class="btn dan s" data-a="bounce">برگشت</button><button class="btn s" data-a="spend">خرج کن</button>'
      : '<button class="btn s" data-a="pay">پاس شد</button>';
  }
  UI.drawer({title:'چک ' + (c.direction === 'in' ? 'دریافتی' : 'پرداختی'),
    sub:'<span class="mono">' + U.say(c.sayadi) + '</span>',
    body:'<div class="fx" style="gap:7px;margin-bottom:12px">' + U.chBg(c.status)
      + (badge ? '<span class="bg ' + badge.c + '">' + badge.t + '</span>' : '') + '</div>'
      + '<div class="grid2" style="gap:7px">' + cells + '</div>'
      + '<div class="hr"></div><b class="sm">تاریخچه چک</b>' + hist,
    foot,
    mount:(el, close) => U.$$('[data-a]', el).forEach(b => b.addEventListener('click', () => { close(); M.checkAct(c.id, b.dataset.a); }))});
};

M.supPay = () => {
  const supOpts = S.state.suppliers.map(s => '<option value="' + s.id + '">' + U.esc(s.name) + ' — بدهی ' + U.money(s.balance) + '</option>').join('');
  UI.modal({title:'پرداخت نقدی به تامین‌کننده', size:'s',
    body: fld('تامین‌کننده', '<select class="sel" id="mSup">' + supOpts + '</select>') + fld('مبلغ پرداخت (تومان)', money('mAmt', 0, 'autofocus')),
    foot:'<button class="btn pri" data-save>' + U.icon('cash',15) + ' پرداخت از صندوق</button>',
    mount:(el, close) => {
      UI.money(el);
      U.$('[data-save]', el).addEventListener('click', () => {
        const s = U.$('#mSup', el).value, a = U.pi(U.$('#mAmt', el).value);
        if (!a) { UI.toast('مبلغ معتبر وارد کنید.', 'error'); return; }
        close();
        S.commit(st => S.paySup(st, s, a), {msg:'پرداخت ثبت و از بدهی کسر شد.', undo:true, sound:'ok'});
      });
    }});
};

/* ---------- دسته، کاربر، راهنما، نما ---------- */
M.category = c => {
  if (!S.can('catalog')) { UI.toast('مجوز تعریف دسته ندارید.', 'error'); return; }
  const toneOpts = U.ramp.map((col, i) =>
    '<option value="' + i + '" ' + ((c ? c.tone : 0) === i ? 'selected' : '') + '>تُن ' + U.num(i + 1) + '</option>').join('');
  UI.modal({title: c ? 'ویرایش دسته‌بندی' : 'ایجاد دسته‌بندی', size:'s',
    body: fld('نام دسته *', inp('mName', c ? c.name : '', 'autofocus'))
      + fld('تُن نمودار', '<select class="sel" id="mTone">' + toneOpts + '</select>', 'طیف تک‌رنگ فولادی برای حفظ یکدستی بصری'),
    foot:'<button class="btn pri" data-save>' + U.icon('save',15) + ' ذخیره</button>',
    mount:(el, close) => U.$('[data-save]', el).addEventListener('click', () => {
      const name = U.$('#mName', el).value.trim();
      if (!name) { UI.toast('نام دسته الزامی است.', 'error'); return; }
      const tone = +U.$('#mTone', el).value;
      close();
      S.commit(st => {
        if (c) Object.assign(st.categories.find(x => x.id === c.id), {name, tone});
        else st.categories.push({id: U.uid('c'), name, tone});
      }, {msg:'ذخیره شد.', sound:'ok', undo:true});
    })});
};

M.user = u => {
  const roleOpts = Object.keys(ROLES).map(k =>
    '<option value="' + k + '" ' + ((u ? u.role : 'cashier') === k ? 'selected' : '') + '>' + ROLES[k] + '</option>').join('');
  const perms = PERMS.map(p => {
    const on = (u ? u.perms : PRE.cashier).includes(p[0]) ? 'checked' : '';
    return '<label class="perm"><input type="checkbox" data-p="' + p[0] + '" ' + on + '>' + U.icon(p[2], 15) + '<span>' + p[1] + '</span></label>';
  }).join('');
  UI.modal({title: u ? 'ویرایش کاربر' : 'تعریف کاربر جدید', size:'l', sub:'سطوح دسترسی صندوق، انبار و مالی',
    body:'<div class="grid2">'
      + fld('نام و نام خانوادگی *', inp('mName', u ? u.name : '', 'autofocus'))
      + fld('نقش سازمانی', '<select class="sel" id="mRole">' + roleOpts + '</select>')
      + fld('نام کاربری (انگلیسی) *', inp('mUser', u ? u.username : '', 'style="text-align:right"'))
      + fld('رمز عبور ' + (u ? '(خالی = بدون تغییر)' : '*'), '<input class="in" type="password" id="mPass">')
      + '</div>'
      + '<div class="fx" style="justify-content:space-between;margin:5px 0 7px"><b class="sm">ماتریس سطوح دسترسی</b><button class="btn gh s" data-all>انتخاب / لغو همه</button></div>'
      + '<div class="perms">' + perms + '</div>',
    foot:'<button class="btn pri" data-save>' + U.icon('shield',15) + ' ذخیره</button>',
    mount:(el, close) => {
      U.$('#mRole', el).addEventListener('change', e =>
        U.$$('[data-p]', el).forEach(c => { c.checked = PRE[e.target.value].includes(c.dataset.p); }));
      U.$('[data-all]', el).addEventListener('click', () => {
        const cs = U.$$('[data-p]', el), all = cs.every(c => c.checked);
        cs.forEach(c => { c.checked = !all; });
      });
      U.$('[data-save]', el).addEventListener('click', () => {
        const name = U.$('#mName', el).value.trim();
        const un = U.$('#mUser', el).value.trim().toLowerCase();
        const pass = U.$('#mPass', el).value;
        const role = U.$('#mRole', el).value;
        const ps = U.$$('[data-p]:checked', el).map(c => c.dataset.p);
        if (!name || !/^[a-z0-9_.]{3,}$/.test(un)) { UI.toast('نام و نام کاربری انگلیسی (حداقل ۳ حرف) الزامی است.', 'error'); return; }
        if (S.state.users.some(x => x.username === un && (!u || x.id !== u.id))) { UI.toast('این نام کاربری تکراری است.', 'error'); return; }
        if (!u && pass.length < 4) { UI.toast('رمز عبور حداقل ۴ کاراکتر باشد.', 'error'); return; }
        const admins = S.state.users.filter(x => x.role === 'admin');
        if (u && u.role === 'admin' && admins.length === 1 && (role !== 'admin' || !ps.includes('admin'))) {
          UI.toast('آخرین مدیر کل نمی‌تواند دسترسی مدیریت را از دست بدهد.', 'error'); TY.snd.play('error'); return;
        }
        close();
        S.commit(st => {
          if (u) {
            const x = st.users.find(y => y.id === u.id);
            Object.assign(x, {name, username: un, role, perms: ps});
            if (pass) x.pass = pass;
          } else st.users.push({id: U.uid('u'), name, username: un, pass, role, perms: ps, lastLogin: null});
        }, {msg:'ذخیره شد.', sound:'ok', undo:true});
      });
    }});
};

M.shortcuts = () => {
  const rows = [['Esc','بستن پنجره‌ها'],['Alt + 1..9','جابه‌جایی صفحات'],['Ctrl + K','جستجوی سراسری'],['Ctrl + B','جمع کردن سایدبار'],
    ['F2 یا /','جستجوی سریع کالا'],['F4','تغییر نرخ همکار/آزاد'],['F8','استودیوی چاپ'],['F9','ثبت و پیش‌نمایش فاکتور'],
    ['Alt + N','افزودن کالای جدید'],['Del','خالی کردن سبد'],['↑↓←→ + Enter','حرکت و افزودن در صندوق'],['؟','همین راهنما']]
    .map(r => '<div class="tl" style="align-items:center"><kbd style="min-width:84px">' + r[0] + '</kbd><span style="flex:1">' + r[1] + '</span></div>').join('');
  UI.modal({title:'راهنمای میانبرهای کیبورد', size:'s', body:rows});
};

M.saveView = W => {
  UI.modal({title:'ذخیره نمای فعلی انبار', size:'s', body: fld('نام نما', inp('mName', '', 'autofocus')),
    foot:'<button class="btn pri" data-save>ذخیره نما</button>',
    mount:(el, close) => U.$('[data-save]', el).addEventListener('click', () => {
      const name = U.$('#mName', el).value.trim();
      if (!name) return;
      close();
      S.commit(st => st.views.push({id: U.uid('v'), name, q: W.q, cat: W.cat, low: W.low, sk: W.sk, sd: W.sd}),
        {msg:'نما ذخیره شد.', sound:'ok'});
    })});
};

/* ---------- فاکتور ---------- */
M.invAct = async (id, act) => {
  const i = S.inv(id);
  if (!i) return;
  const cfg = act === 'returned'
    ? {title:'برگشت از فروش', msg:'فاکتور <b class="mono">' + U.esc(i.no) + '</b> مرجوع شود؟ موجودی اقلام به انبار بازمی‌گردد.', ok:'ثبت مرجوعی'}
    : {title:'لغو فاکتور', msg:'فاکتور <b class="mono">' + U.esc(i.no) + '</b> لغو شود؟ موجودی به انبار بازمی‌گردد.', ok:'لغو فاکتور'};
  if (!await UI.confirm(cfg)) return;
  let err = null;
  S.commit(st => { const r = S.revert(st, id, act); if (!r.ok) { err = r.msg; throw new Error(r.msg); } },
    err ? {err} : {msg: act === 'returned' ? 'مرجوعی ثبت شد.' : 'فاکتور لغو شد.', undo:true, sound:'click'});
};

M.partial = inv => {
  if (inv.payment === 'check') { UI.toast('فاکتور چکی است؛ ابتدا وضعیت چک را مشخص کنید.', 'error'); TY.snd.play('error'); return; }
  const rate = inv.vatRate == null ? S.state.settings.vat : inv.vatRate;
  const rows = inv.lines.map((l, x) =>
    '<div class="ret"><div style="flex:1"><b>' + U.esc(l.name) + '</b><div class="fa xs">فروخته‌شده: '
    + U.num1(l.qty) + ' ' + U.esc(l.unit) + ' × ' + U.fmt(l.price) + '</div></div>'
    + '<input class="in" data-r="' + x + '" inputmode="decimal" value="0"></div>').join('');
  UI.modal({title:'مرجوعی جزئی ' + inv.no, size:'l', sub:'تعداد برگشتی هر قلم را وارد کنید؛ موجودی به انبار بازمی‌گردد',
    body: rows + '<div class="note" id="mRef" style="margin-top:11px"></div>',
    foot:'<button class="btn dan" data-save>' + U.icon('undo',15) + ' ثبت مرجوعی جزئی</button><button class="btn gh" data-x2>انصراف</button>',
    mount:(el, close) => {
      const calc = () => {
        const picks = U.$$('[data-r]', el).map(x => {
          const i = +x.dataset.r;
          return {i, qty: U.clamp(U.pf(x.value), 0, inv.lines[i].qty)};
        });
        const removed = U.sum(picks, p => p.qty * inv.lines[p.i].price);
        const ns = inv.sub - removed;
        const f = inv.sub > 0 ? ns / inv.sub : 0;
        const a = Math.round(inv.autoDisc * f);
        const d = Math.min(Math.round(inv.disc * f), Math.max(0, ns - a));
        const nt = ns - a - d + Math.round((ns - a - d) * rate / 100);
        return {picks, refund: inv.total - nt};
      };
      const prev = () => {
        const r = calc().refund;
        U.$('#mRef', el).innerHTML = r > 0
          ? 'مبلغ عودت به مشتری / کسر از سند: <b>' + U.money(r) + '</b>'
          : 'مقداری برای مرجوعی وارد نشده است.';
      };
      U.$$('[data-r]', el).forEach(x => x.addEventListener('input', prev));
      prev();
      U.$('[data-x2]', el).addEventListener('click', () => close());
      U.$('[data-save]', el).addEventListener('click', () => {
        const valid = calc().picks.filter(p => p.qty > 0);
        if (!valid.length) { UI.toast('مقدار مرجوعی وارد کنید.', 'error'); return; }
        close();
        S.commit(st => { const r = S.partial(st, inv.id, valid); if (!r.ok) throw new Error(r.msg); },
          {msg:'مرجوعی جزئی ثبت شد؛ موجودی بازگشت.', undo:true, sound:'click', err:'مرجوعی ممکن نشد.'});
      });
    }});
};

M.dup = inv => {
  const P = TY.pos;
  let added = 0, skipped = 0;
  const c = inv.customerId !== 'walkin' ? S.cust(inv.customerId) : null;
  P.cust = c ? c.id : 'walkin';
  P.tier = c && S.can('discount') ? 'trade' : (S.can('discount') ? inv.tier : 'retail');
  inv.lines.forEach(l => {
    const p = S.prod(l.pid);
    if (!p) { skipped++; return; }
    const unit = l.unit === 'متر' && p.branch ? 'متر' : p.unit;
    const av = S.avail(p, unit);
    if (av <= 0) { skipped++; return; }
    const q = Math.min(l.qty, av);
    const ex = P.cart.find(x => x.pid === p.id && x.unit === unit);
    if (ex) ex.qty = U.r2(Math.min(ex.qty + q, av));
    else P.cart.push({pid: p.id, unit, qty: U.r2(q), price: S.price(p, P.tier, unit)});
    added++;
  });
  UI.closeAll();
  TY.app.go('pos');
  UI.toast(added
    ? U.num(added) + ' قلم به سبد رفت' + (skipped ? ' (' + U.num(skipped) + ' قلم ناموجود رد شد)' : '') + ' — نرخ‌ها به‌روز شد.'
    : 'اقلام این فاکتور موجود نیست.', added ? 'ok' : 'warn');
  TY.snd.play('add');
};

M.copy = async inv => {
  const s = S.state.settings;
  const lines = inv.lines.map(l => l.name + ' | ' + U.num1(l.qty) + ' ' + l.unit + ' × ' + U.fmt(l.price) + ' = ' + U.fmt(l.price * l.qty));
  const parts = [s.storeName + ' — ' + s.phone, 'فاکتور ' + inv.no + ' · ' + U.jalali(inv.ts), 'خریدار: ' + inv.customerName, '──────────']
    .concat(lines)
    .concat(['──────────', 'جمع اقلام: ' + U.fmt(inv.sub)]);
  if (inv.autoDisc) parts.push('تخفیف همکاری: −' + U.fmt(inv.autoDisc));
  if (inv.disc) parts.push('تخفیف نقدی: −' + U.fmt(inv.disc));
  parts.push('مالیات: ' + U.fmt(inv.vat), 'قابل پرداخت: ' + U.money(inv.total), 'تسویه: ' + U.payTx(inv.payment));
  if (inv.note) parts.push('شرح: ' + inv.note);
  parts.push(s.footer);
  const txt = parts.join('\n');
  try {
    await navigator.clipboard.writeText(txt);
    UI.toast('متن فاکتور کپی شد؛ در پیامک/واتساپ بچسبانید.', 'ok');
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = txt; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); UI.toast('متن فاکتور کپی شد.', 'ok'); }
    catch (x) { UI.toast('کپی در این مرورگر ممکن نشد.', 'error'); }
    ta.remove();
  }
  TY.snd.play('click');
};

M.invoice = id => {
  const inv = S.inv(id);
  if (!inv) return;
  const ch = inv.checkId ? S.check(inv.checkId) : null;
  const rows = inv.lines.map(l =>
    '<tr><td>' + U.esc(l.name) + '</td><td class="m">' + U.num1(l.qty) + ' ' + U.esc(l.unit) + '</td>'
    + '<td class="m">' + U.fmt(l.price) + '</td><td class="m"><b>' + U.fmt(l.price * l.qty) + '</b></td></tr>').join('');
  const hist = (inv.history || []).slice(-5).reverse().map(h =>
    '<div class="tl"><i class="dot" style="background:var(--acc);border-radius:50%;margin-top:6px"></i><div style="flex:1">'
    + U.esc(h.action) + '<div class="fa xs">' + U.jalaliShort(h.ts) + ' · ' + U.time(h.ts) + '</div></div></div>').join('');
  const badges = [U.invBg(inv.status), inv.partial ? '<span class="bg war">مرجوعی جزئی</span>' : '',
    U.tierBg(inv.tier), U.payBg(inv.payment), ch ? U.chBg(ch.status) : '',
    '<span class="bg">' + U.icon('print',11) + ' ' + U.num(inv.prints || 0) + ' بار چاپ</span>'].join('');
  const totals = '<div class="tot" style="padding:11px 0 0">'
    + '<div class="tr"><span>جمع اقلام</span><b>' + U.fmt(inv.sub) + '</b></div>'
    + (inv.autoDisc ? '<div class="tr"><span>تخفیف همکاری</span><b>−' + U.fmt(inv.autoDisc) + '</b></div>' : '')
    + (inv.disc ? '<div class="tr"><span>تخفیف نقدی</span><b>−' + U.fmt(inv.disc) + '</b></div>' : '')
    + '<div class="tr"><span>مالیات</span><b>' + U.fmt(inv.vat) + '</b></div>'
    + '<div class="tr gr"><span>قابل پرداخت</span><b>' + U.money(inv.total) + '</b></div></div>';
  const foot = [
    '<button class="btn pri" data-p>' + U.icon('print',16) + ' پیش‌نمایش و چاپ</button>',
    '<button class="btn s" data-th>' + U.icon('ledger',14) + ' رسید ۸۰mm</button>',
    '<button class="btn s" data-c>' + U.icon('copy',14) + ' کپی متن</button>',
    S.can('pos') ? '<button class="btn s" data-dup>' + U.icon('refresh',14) + ' تکرار فاکتور</button>' : '',
    inv.status === 'final' && S.can('pos') ? '<button class="btn s" data-part>مرجوعی جزئی</button>' : '',
    inv.status === 'final' && S.can('pos') ? '<button class="btn s" data-ret>برگشت کامل</button>' : '',
    inv.status === 'final' && S.can('pos') ? '<button class="btn dan s" data-can>لغو</button>' : ''
  ].join('');
  UI.modal({title:'فاکتور ' + inv.no, size:'l', sub: U.jalaliFull(inv.ts) + ' · ' + U.time(inv.ts),
    body:'<div class="fx" style="gap:6px;flex-wrap:wrap;margin-bottom:11px">' + badges + '</div>'
      + '<div class="tw" style="max-height:250px"><table class="tb" style="min-width:440px"><thead><tr><th>کالا</th><th>تعداد</th><th>فی</th><th>جمع</th></tr></thead><tbody>'
      + rows + '</tbody></table></div>' + totals
      + (inv.note ? '<div class="note" style="margin-top:9px">شرح: ' + U.esc(inv.note) + '</div>' : '')
      + (hist ? '<div class="hr"></div><b class="sm">تاریخچه سند</b>' + hist : ''),
    foot,
    mount:(el, close) => {
      U.$('[data-p]', el).addEventListener('click', () => { close(); TY.pr.open('invoice', inv); });
      U.$('[data-th]', el).addEventListener('click', () => { close(); TY.pr.open('invoice', inv, {paper:'th'}); });
      U.$('[data-c]', el).addEventListener('click', () => M.copy(inv));
      const dup = U.$('[data-dup]', el), part = U.$('[data-part]', el), ret = U.$('[data-ret]', el), can = U.$('[data-can]', el);
      if (dup) dup.addEventListener('click', () => M.dup(inv));
      if (part) part.addEventListener('click', () => { close(); M.partial(inv); });
      if (ret) ret.addEventListener('click', () => { close(); M.invAct(id, 'returned'); });
      if (can) can.addEventListener('click', () => { close(); M.invAct(id, 'cancelled'); });
    }});
};

M.printCenter = () => {
  const types = [['sales','گزارش فروش و تراز دوره'],['inventory','موجودی و نقطه سفارش انبار'],['parties','گردش حساب طرف‌های معامله'],['checks','دفتر چک‌های صیادی']]
    .map(t => '<option value="' + t[0] + '">' + t[1] + '</option>').join('');
  const periods = [['daily','امروز'],['monthly','ماه جاری'],['yearly','سال جاری']]
    .map(p => '<option value="' + p[0] + '" ' + (p[0] === 'monthly' ? 'selected' : '') + '>' + p[1] + '</option>').join('');
  UI.modal({title:'استودیوی چاپ گزارش', size:'s', sub:'پیش‌نمایش زندهٔ سند رسمی، سپس چاپ',
    body: fld('نوع گزارش', '<select class="sel" id="pcT">' + types + '</select>')
      + fld('بازه (برای گزارش فروش)', '<select class="sel" id="pcP">' + periods + '</select>'),
    foot:'<button class="btn pri" data-go>' + U.icon('print',15) + ' باز کردن پیش‌نمایش</button>',
    mount:(el, close) => U.$('[data-go]', el).addEventListener('click', () => {
      const t = U.$('#pcT', el).value, p = U.$('#pcP', el).value;
      close();
      if (t === 'sales') {
        const rows = S.fin().filter(i => S.inP(i, p));
        TY.pr.open('sales', {
          rows, label: S.pLabel(p),
          total: U.sum(rows, i => i.total),
          cash: U.sum(rows.filter(i => i.payment === 'cash' || i.payment === 'card'), i => i.total),
          credit: U.sum(rows.filter(i => i.payment === 'check' || i.payment === 'credit'), i => i.total),
          profit: U.sum(rows, i => i.profit)
        });
      } else TY.pr.open(t, null);
    })});
};

TY.md = M;
})();