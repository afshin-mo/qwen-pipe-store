/* پوسته، سایدبار پایدار، مسیریابی، کیبورد و ورود */
(() => {
const U = TY.u, S = TY.s, UI = TY.ui;
const pageOk = p => !!p && S.any(p.perm) && (!p.feat || S.feat(p.feat));      // دسترسی کاربر + قابلیت فعال فروشگاه
const PAGES = [
  {id:'dashboard', t:'داشبورد', ic:'dash', alt:1, g:'عملیات روزانه', perm:null, bar:4.2},
  {id:'pos', t:'فروش سریع (POS)', ic:'cart', alt:2, g:'عملیات روزانه', perm:'pos', bar:5.6},
  {id:'warehouse', t:'مدیریت انبار', ic:'box', alt:3, g:'انبار و مالی', perm:null, bar:3.8},
  {id:'accounting', t:'حسابداری و چک', ic:'ledger', alt:4, g:'انبار و مالی', perm:'checks', bar:4.9},
  {id:'ops', t:'خرید و انبارگردانی', ic:'wallet', alt:0, g:'انبار و مالی', perm:['stock','checks'], bar:3.5},
  {id:'excel', t:'ورود و خروج اکسل', ic:'sheet', alt:0, g:'انبار و مالی', perm:['catalog','stock','discount'], feat:'excel', bar:2.6},
  {id:'installers', t:'تاسیسات‌کاران', ic:'hat', alt:5, g:'انبار و مالی', perm:['discount','checks','pos'], bar:3.2},
  {id:'club', t:'گزارش باشگاه', ic:'hat', alt:0, g:'تحلیل و تنظیمات', perm:['discount','checks','reports'], feat:'club', bar:2.4},
  {id:'reports', t:'گزارشات جامع', ic:'chart', alt:6, g:'تحلیل و تنظیمات', perm:'reports', bar:5.1},
  {id:'settings', t:'تنظیمات', ic:'gear', alt:7, g:'تحلیل و تنظیمات', perm:'admin', bar:2.4},
  {id:'pnl', t:'سود و زیان', ic:'chart', alt:0, g:'تحلیل و تنظیمات', perm:'reports', bar:2.0},
  {id:'invrep', t:'گزارش فاکتورها', ic:'ledger', alt:0, g:'تحلیل و تنظیمات', perm:'reports', feat:'reports_pro', bar:2.1},
  {id:'audit', t:'گزارش فعالیت', ic:'ledger', alt:0, g:'تحلیل و تنظیمات', perm:'admin', feat:'audit', bar:2.2},
  {id:'users', t:'کاربران', ic:'users', alt:8, g:'تحلیل و تنظیمات', perm:'admin', bar:2.0},
  {id:'categories', t:'دسته‌بندی', ic:'tag', alt:9, g:'تحلیل و تنظیمات', perm:null, bar:2.8}
];
const A = TY.app = {cur:null, _charts:null, _focus:false};
const roleName = r => (TY.md && TY.md.ROLES && TY.md.ROLES[r]) || '';
const help = () => (TY.help ? TY.help.open() : (TY.md.shortcuts ? TY.md.shortcuts() : null));
const art = n => (TY.art ? TY.art.get(n) : '');

A.apply = () => {
  const s = S.state.settings;
  document.documentElement.dataset.theme = s.theme;
  document.body.classList.toggle('show-kbd', !!s.shortcuts);
  document.body.classList.toggle('rail', !!s.rail);
  const b = U.$('#sndBtn');
  if (b) { b.innerHTML = U.icon(s.sound ? 'vol' : 'volX', 17); b.title = s.sound ? 'قطع صدا' : 'وصل صدا'; }
};

function navBtn(p, i) {
  return '<button class="sb-link" data-nav="' + p.id + '" data-tip="' + U.esc(p.t) + '">'
    + '<span class="sb-ico">' + U.icon(p.ic, 19) + '</span>'
    + '<span class="sb-txt">' + U.esc(p.t) + '</span>' + (p.alt ? U.kbd('Alt+' + p.alt) : '') + '</button>';
}
function buildSide() {
    let html = '', group = '', i = 0;
    PAGES.forEach(p => {
        if (p.g !== group) { if (group) html += '</div>'; group = p.g; html += '<div class="sb-group"><div class="sb-label">' + group + '</div>'; }
        html += navBtn(p, i++);
    });
    html += '</div>';
    U.$('#sidebar').innerHTML =
        '<div class="sb-head">' + U.logo(26) + '<span class="sb-title">تاسیسات‌یار <em>پرو</em></span></div>'
        + '<div class="sb-body" id="sbBody"><div class="sb-inner">'
        + '<div class="sb-layer"><i class="sb-glide no" id="sbGlide"></i></div>'
        + html + '</div></div>'
        + '<div class="sb-foot"><div class="sb-status"><i></i><span id="sbStatus"></span></div>'
        + '<div class="sb-user"><span class="av" id="sbAv"></span><div class="sb-um"><b id="sbUn"></b><span id="sbUr"></span></div>'
        + '<button class="ib s" id="sbPw" title="تغییر رمز من">' + U.icon('lock', 14) + '</button>'
        + '<button class="ib s" id="sbOut" title="قفل صندوق / خروج">' + U.icon('out', 14) + '</button></div></div>';
    U.$('#sbOut').addEventListener('click', () => A.logout());
    U.$('#sbPw').addEventListener('click', () => TY.md.password());
    requestAnimationFrame(() => {
        A.glide(true);
        requestAnimationFrame(() => { const g = U.$('#sbGlide'); if (g) g.classList.remove('no'); });
    });
}
A.glide = instant => {
    const g = U.$('#sbGlide'), on = U.$('#sbBody .sb-link.on'), layer = U.$('#sbBody .sb-layer');
    if (!g || !layer) return;
    if (instant) g.classList.add('no');
    if (!on) {
        g.style.opacity = 0;
    } else {
        /* offsetTop نسبت به نزدیک‌ترین والد position شده (.sb-group) است نه .sb-inner؛
           پس موقعیت را با getBoundingClientRect نسبت به لایه می‌سنجیم (مستقل از اسکرول و transform) */
        const y = on.getBoundingClientRect().top - layer.getBoundingClientRect().top;
        g.style.opacity = 1;
        g.style.height = on.offsetHeight + 'px';
        g.style.transform = 'translateY(' + y + 'px)';
    }
    if (instant) { void g.offsetWidth; g.classList.remove('no'); }
};
let tipEl = null;
const showTip = el => {
  if (!document.body.classList.contains('rail') || innerWidth <= 900) return;
  if (!tipEl) { tipEl = document.createElement('div'); tipEl.id = 'sbtip'; document.body.appendChild(tipEl); }
  tipEl.textContent = el.dataset.tip || '';
  const r = el.getBoundingClientRect();
  tipEl.style.top = (r.top + r.height / 2) + 'px'; tipEl.style.left = (r.left - 10) + 'px'; tipEl.classList.add('on');
};
const hideTip = () => { if (tipEl) tipEl.classList.remove('on'); };

function updSide() {
  const u = S.user(); if (!u || !U.$('#sbBody')) return;
  U.$$('#sbBody .sb-link').forEach(b => {
    const p = PAGES.find(x => x.id === b.dataset.nav); if (!p) return;
    b.classList.toggle('on', A.cur === p.id);
    b.hidden = !pageOk(p);                                       // بدون دسترسی یا قابلیت خاموش: کاملاً مخفی (نه قفل/غیرفعال)
  });
  U.$$('#sbBody .sb-group').forEach(g => { g.hidden = U.$$('.sb-link', g).every(b => b.hidden); });
  const p = PAGES.find(x => x.id === A.cur) || PAGES[0];
  U.$('#sbStatus').textContent = 'فشار سیستم ' + U.num1(p.bar) + ' بار · انبار نرمال';
  U.$('#sbAv').textContent = U.ini(u.name); U.$('#sbUn').textContent = u.name; U.$('#sbUr').textContent = roleName(u.role);
  A.glide();
}

function topbar() {
  const u = S.user(), p = PAGES.find(x => x.id === A.cur) || PAGES[0], s = S.state.settings;
  U.$('#topbar').innerHTML =
    '<button class="ib" id="menuBtn" aria-label="منو">' + U.icon('menu',18) + '</button>'
    + '<button class="ib" id="colBtn" title="جمع کردن سایدبار">' + U.icon('chevR',17) + '</button>'
    + '<div><div class="tt1">' + U.esc(p.t) + '</div><div class="tt2" id="clock">' + U.jalaliFull(Date.now()) + ' · ' + U.time(Date.now()) + '</div></div>'
    + '<div class="tbact">' + (TY.sync ? TY.sync.badge() : '') + '<button class="tsearch" id="cmdk">' + U.icon('search',15) + '<span class="tx">جستجوی سراسری…</span></button>'
    + '<button class="ib" id="prBtn" title="استودیوی چاپ">' + U.icon('print',17) + '</button>'
    + '<button class="ib" id="sndBtn" title="' + (s.sound ? 'قطع صدا' : 'وصل صدا') + '">' + U.icon(s.sound ? 'vol' : 'volX',17) + '</button>'
    + '<button class="ib" id="thBtn" title="تغییر تم">' + U.icon(s.theme === 'dark' ? 'sun' : 'moon',17) + '</button>'
    + '<button class="ib" id="hpBtn" title="راهنمای کیبورد">' + U.icon('keys',17) + '</button>'
    + '<span class="uchip"><span class="av">' + U.esc(U.ini(u.name)) + '</span><span class="um"><b style="font-size:11.5px">' + U.esc(u.name) + '</b><br><span class="fa xs">' + U.esc(roleName(u.role)) + '</span></span></span></div>';
  U.$('#menuBtn').addEventListener('click', () => { document.body.classList.add('open'); U.$('#scrim').hidden = false; });
  U.$('#colBtn').addEventListener('click', () => { hideTip(); S.commit(st => { st.settings.rail = !st.settings.rail; }); setTimeout(() => A.glide(true), 300); });
  U.$('#cmdk').addEventListener('click', () => A.palette());
  U.$('#prBtn').addEventListener('click', () => TY.md.printCenter());
  U.$('#sndBtn').addEventListener('click', () => S.commit(st => { st.settings.sound = !st.settings.sound; }, {sound:'valve'}));
  U.$('#thBtn').addEventListener('click', () => S.commit(st => { st.settings.theme = st.settings.theme === 'dark' ? 'light' : 'dark'; }, {sound:'click'}));
  U.$('#hpBtn').addEventListener('click', help);
  if (TY.sync) TY.sync.bind();
}
function mnav() {
  const items = [['dashboard','داشبورد','dash'],['pos','فروش','cart'],['warehouse','انبار','box'],['categories','دسته‌ها','tag']].filter(x => pageOk(PAGES.find(p => p.id === x[0]) || {}));
  U.$('#mnav').innerHTML = items.map(x => '<button class="mi ' + (A.cur === x[0] ? 'on' : '') + '" data-nav="' + x[0] + '">' + U.icon(x[2],19) + '<span>' + x[1] + '</span>' + (x[0] === 'pos' && TY.pos.cart.length ? '<span class="mbadge">' + U.num(TY.pos.cart.length) + '</span>' : '') + '</button>').join('') + '<button class="mi" id="more">' + U.icon('dots',19) + '<span>بیشتر</span></button>';
  U.$('#more').addEventListener('click', () => {
    const list = PAGES.filter(pageOk).map((p, i) => '<button class="sb-link ' + (A.cur === p.id ? 'on' : '') + '" data-nav="' + p.id + '"><span class="sb-ico">' + U.icon(p.ic,19) + '</span><span class="sb-txt">' + U.esc(p.t) + '</span></button>').join('');
    UI.sheet('<div class="sb-sheet">' + list + '<div class="hr"></div><button class="sb-link" id="shPw"><span class="sb-ico">' + U.icon('lock',19) + '</span><span class="sb-txt">تغییر رمز من</span></button><button class="sb-link" id="shOut" style="color:var(--dan)"><span class="sb-ico">' + U.icon('out',19) + '</span><span class="sb-txt">قفل صندوق / خروج</span></button></div>', (el, close) => { U.$('#shPw', el).addEventListener('click', () => { close(); TY.md.password(); }); U.$('#shOut', el).addEventListener('click', () => { close(); A.logout(); }); });
  });
}
let bound = false;
function bindShell() {
  if (bound) return; bound = true;
  const click = e => {
    const b = e.target.closest('[data-nav]'); if (!b) return;
    const p = PAGES.find(x => x.id === b.dataset.nav); if (!p) return;
    if (!pageOk(p)) { UI.toast('دسترسی «' + p.t + '» ندارید.', 'error'); TY.snd.play('error'); return; }
    TY.snd.play('valve'); hideTip(); UI.closeAll(); document.body.classList.remove('open'); U.$('#scrim').hidden = true; A.go(p.id);
  };
  const sb = U.$('#sidebar');
  sb.addEventListener('click', click);
  sb.addEventListener('pointerover', e => { const b = e.target.closest('.sb-link'); if (b && !b.contains(e.relatedTarget)) showTip(b); });
  sb.addEventListener('pointerout', e => { const b = e.target.closest('.sb-link'); if (b && !b.contains(e.relatedTarget)) hideTip(); });
  sb.addEventListener('scroll', hideTip, true);
  U.$('#mnav').addEventListener('click', click);
  document.addEventListener('click', e => { if (e.target.closest('.shov')) click(e); });     // شیت‌ها (منوی «بیشتر») به body اضافه می‌شوند، نه #sheets
  U.$('#scrim').addEventListener('click', () => { document.body.classList.remove('open'); U.$('#scrim').hidden = true; });
}

A.go = (id, opts) => { A._focus = !!(opts && opts.focus); if (location.hash === '#/' + id) A.route(); else location.hash = '#/' + id; };
A.route = () => {
  if (!S.user()) return;
  const id = location.hash.replace('#/', '') || 'dashboard', p = PAGES.find(x => x.id === id) || PAGES[0];
  if (!pageOk(p)) { UI.toast('دسترسی این صفحه فعال نیست.', 'error'); location.hash = '#/dashboard'; return; }
  A.cur = p.id; document.title = p.t + ' | تاسیسات‌یار پرو';
  const root = U.$('#page'), view = TY.v && TY.v[p.id];
  const stale = document.getElementById('pcbar'); if (stale) stale.remove();          // نوار شناور سبد (POS) به body وصل است؛ با تغییر صفحه پاک شود
  if (view && typeof view.render === 'function') view.render(root);
  else root.innerHTML = '<div class="card p"><div class="empty">' + U.icon('alert',30) + '<b>این بخش بارگذاری نشد</b></div></div>';
  root.classList.remove('enter'); void root.offsetWidth; root.classList.add('enter');
  updSide(); topbar(); mnav(); A.apply();
  if (A._focus && p.id === 'pos') { TY.v.pos.focusSearch(); A._focus = false; }
  scrollTo({top: 0});
};
A.refresh = () => {
  if (!S.user()) return; A.apply();
  const view = TY.v && TY.v[A.cur];
  if (view) { const y = scrollY; const st = document.getElementById('pcbar'); if (st) st.remove(); view.render(U.$('#page')); if (A.cur === 'pos') scrollTo({top: y}); }
  updSide(); topbar(); mnav();
};

A.palette = () => {
  if (UI.anyOpen()) return; let res = [], sel = 0;
  const collect = q => {
    const n = U.norm(U.toEn(q)), out = [];
    PAGES.filter(p => pageOk(p) && (!n || U.match(p.t, n))).slice(0, 4).forEach(p => out.push({g:'صفحات', ic:p.ic, t:p.t, s:p.alt ? 'Alt+' + p.alt : '', run:() => A.go(p.id)}));
    if (n) {
      S.state.invoices.filter(i => U.match(i.no + ' ' + i.customerName, n)).sort((a, b) => b.ts - a.ts).slice(0, 5).forEach(i => out.push({g:'فاکتورها', ic:'ledger', t:i.no + ' — ' + i.customerName, s:U.money(i.total), run:() => TY.md.invoice(i.id)}));
      S.state.products.filter(p => U.match(p.name + ' ' + p.code + ' ' + p.brand, n)).slice(0, 5).forEach(p => out.push({g:'کالاها', ic:'box', t:p.name, s:U.num1(p.stock) + ' ' + p.unit, run:() => TY.md.productDrawer(p)}));
      S.state.customers.filter(c => U.match(c.name + ' ' + c.trade, n)).slice(0, 4).forEach(c => out.push({g:'مشتریان', ic:'hat', t:c.name, s:c.trade, run:() => TY.md.customerDrawer(c)}));
      const digits = U.toEn(q).replace(/\D/g, '');
      S.state.checks.filter(c => U.match(c.party + ' ' + c.bank, n) || (digits && c.sayadi.includes(digits))).slice(0, 4).forEach(c => out.push({g:'چک‌ها', ic:'ledger', t:c.party + ' — ' + c.bank, s:U.money(c.amount), run:() => TY.md.checkDrawer(c)}));
    }
    return out.slice(0, 16);
  };
  UI.modal({title:'جستجوی سراسری', sub:'فاکتور، کالا، مشتری، چک یا صفحه',
    body:'<input class="cmdi" id="cq" placeholder="مثلاً F-1405، کریمی، لوله سبز…" autofocus><div class="cmdl" id="cl"></div><div class="cmdf"><span>' + U.kbd('↑↓') + ' حرکت</span><span>' + U.kbd('Enter') + ' باز کردن</span><span>' + U.kbd('Esc') + ' بستن</span></div>',
    mount:(el, close) => {
      const q = U.$('#cq', el), list = U.$('#cl', el);
      const draw = () => {
        res = collect(q.value); sel = U.clamp(sel, 0, Math.max(0, res.length - 1));
        let html = '', g = '';
        res.forEach((r, i) => { if (r.g !== g) { g = r.g; html += '<div class="cmdg">' + g + '</div>'; } html += '<button class="cmdr ' + (i === sel ? 'on' : '') + '" data-i="' + i + '">' + U.icon(r.ic,15) + '<span style="flex:1">' + U.esc(r.t) + '</span><small>' + U.esc(r.s) + '</small></button>'; });
        list.innerHTML = html || '<div class="empty sm">' + U.icon('search',24) + '<b>نتیجه‌ای نیست</b></div>';
        U.$$('.cmdr', list).forEach(b => { b.addEventListener('click', () => { close(); res[+b.dataset.i].run(); }); b.addEventListener('pointerenter', () => { sel = +b.dataset.i; U.$$('.cmdr', list).forEach(x => x.classList.toggle('on', +x.dataset.i === sel)); }); });
        const on = U.$('.cmdr.on', list); if (on) on.scrollIntoView({block:'nearest'});
      };
      q.addEventListener('input', () => { sel = 0; draw(); });
      q.addEventListener('keydown', e => { if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(sel + 1, res.length - 1); draw(); } else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(sel - 1, 0); draw(); } else if (e.key === 'Enter' && res[sel]) { e.preventDefault(); close(); res[sel].run(); } });
      draw();
    }});
};

const SCENE = '<svg class="scene" viewBox="0 0 520 330" fill="none"><rect x="40" y="140" width="290" height="24" rx="12" fill="var(--t1)"/><path d="M52 152H320" stroke="var(--acc)" stroke-width="3" class="art-flow"/><rect x="34" y="130" width="10" height="44" rx="3" fill="var(--line2)"/><rect x="326" y="130" width="10" height="44" rx="3" fill="var(--line2)"/><path d="M336 152H392Q416 152 416 176V272" stroke="var(--t1)" stroke-width="24" stroke-linecap="round"/><path d="M336 152H392Q416 152 416 176V272" stroke="var(--acc)" stroke-width="3" class="art-flow"/><path d="M150 140V78Q150 54 174 54H250" stroke="var(--t2)" stroke-width="18" stroke-linecap="round"/><path d="M150 140V78Q150 54 174 54H250" stroke="var(--inf)" stroke-width="2.5" class="art-flow rev slow"/><g class="art-wheel"><circle cx="150" cy="104" r="21" stroke="var(--mu)" stroke-width="4"/><path d="M150 83v42M129 104h42M135 89l30 30M164 89l-30 30" stroke="var(--mu)" stroke-width="2.5"/></g><circle cx="150" cy="104" r="5" fill="var(--acc)"/><circle cx="274" cy="54" r="24" fill="var(--sur)" stroke="var(--line2)" stroke-width="3"/><path d="M260 60a16 16 0 0 1 28 0" stroke="var(--fa)" stroke-width="2" stroke-dasharray="2 4"/><g class="art-needle"><path d="M274 56V40" stroke="var(--acc)" stroke-width="2.5" stroke-linecap="round"/></g><path d="M416 274H96Q70 274 70 248V218" stroke="var(--t4)" stroke-width="15" stroke-linecap="round"/><text x="182" y="42" fill="var(--fa)" font-size="11" font-family="Vazirmatn">PPR-20</text><text x="196" y="140" fill="var(--fa)" font-size="11" font-family="Vazirmatn">GALV-1″</text></svg>';
function login() {
  U.$('#shell').hidden = true; const el = U.$('#login'); el.hidden = false;
  el.innerHTML = '<div class="lg"><div class="lgb"><div class="fx">' + U.logo(38) + '<div><div class="lgt">تاسیسات‌یار پرو</div><div class="mu sm">سامانه لوله، اتصالات و موتورخانه</div></div></div><p class="lgs">صدور فاکتور سریع با نرخ همکار و مصرف‌کننده، کنترل شاخه و متراژ لوله، دفتر چک صیادی و حساب تاسیسات‌کاران — با پیش‌نمایش واقعی چاپ.</p>' + SCENE + '<div class="lgf"><div>' + U.icon('keys',16) + ' ناوبری کامل با کیبورد و جستجوی سراسری</div><div>' + U.icon('print',16) + ' استودیوی چاپ A4 / A5 / رسید حرارتی ۸۰mm</div><div>' + U.icon('refresh',16) + ' تبدیل شاخه ↔ متر و کنترل نقطه سفارش انبار</div></div></div><form class="lgc" id="lform" novalidate><h2 style="font-size:18px">ورود به میز کار</h2><p class="mu sm" style="margin:4px 0 14px">یا از ورود یک‌کلیکی دمو استفاده کنید.</p><div class="fld" id="ltw" hidden><label>کد فروشگاه</label><input class="in" id="lt" placeholder="مثلاً shop-a" autocomplete="organization" dir="ltr"></div><div class="fld"><label>نام کاربری یا کد اپراتور</label><input class="in" id="lu" placeholder="admin" autofocus autocomplete="username"></div><div class="fld"><label>رمز عبور صندوق</label><input class="in" type="password" id="lp" placeholder="••••" autocomplete="current-password"></div><div class="lge" id="lerr"></div><button class="btn pri l bl" type="submit">' + U.icon('out',16) + ' ورود به محیط نرم‌افزار</button><div class="hr"></div><div class="mu sm">ورود آزمایشی سریع</div><button type="button" class="qb" data-q="u-admin"><span class="av">مر</span><span><b>مهندس رضایی</b><br><span>مدیر کل</span></span><span class="bg ok">دسترسی کامل</span></button><button type="button" class="qb" data-q="u-cash"><span class="av" style="background:var(--t2);color:var(--t2i)">خم</span><span><b>خانم محمدی</b><br><span>صندوقدار</span></span><span class="bg inf">صدور فاکتور</span></button><button type="button" class="qb" data-q="u-acc"><span class="av" style="background:var(--t3);color:var(--t3i)">آت</span><span><b>آقای توکلی</b><br><span>حسابدار</span></span><span class="bg">چک و گزارش</span></button><p class="fa xs" style="margin-top:12px;text-align:center">رمز همه حساب‌های دمو: <span class="mono">1234</span></p></form></div>';
  U.$('#lform', el).addEventListener('submit', e => { e.preventDefault(); const un = U.$('#lu', el).value.trim().toLowerCase(), pw = U.$('#lp', el).value; if (TY.api && TY.api.on) { TY.api.login(un, pw, U.$('#lt', el).value.trim().toLowerCase()).then(enter).catch(err => { U.$('#lerr', el).textContent = err.message; }); return; }
    const u = S.state.users.find(x => x.username === un && x.pass === pw); if (!u) { U.$('#lerr', el).textContent = 'نام کاربری یا رمز اشتباه است.'; const card = U.$('.lgc', el); card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake'); TY.snd.play('error'); return; } enter(u); });
  if (TY.api && TY.api.on) {
    U.$$('[data-q]', el).forEach(b => { b.hidden = true; });
    TY.api.health().then(h => { if (h && h.multi) { U.$('#ltw', el).hidden = false; try { U.$('#lt', el).value = localStorage.getItem('ty_tenant') || ''; } catch (e) {} } }).catch(() => {});   // چند فروشگاه → کد فروشگاه لازم است
  }
  else U.$$('[data-q]', el).forEach(b => b.addEventListener('click', () => enter(S.state.users.find(x => x.id === b.dataset.q))));
}
function enter(u) { if (!u) return; u.lastLogin = Date.now(); S.save(); S.ses.set(u.id); U.$('#login').hidden = true; U.$('#shell').hidden = false; bindShell(); buildSide(); if (!location.hash || location.hash === '#/') { try { history.replaceState(null, '', '#/dashboard'); } catch (e) { location.hash = '#/dashboard'; } } A.route(); UI.toast('خوش آمدید، ' + u.name, 'ok'); TY.snd.play('ok'); }
A.logout = () => { if (TY.api && TY.api.on) TY.api.logout(); S.ses.set(null); UI.closeAll(); hideTip(); document.body.classList.remove('open'); U.$('#scrim').hidden = true; try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { location.hash = ''; } login(); TY.snd.play('click'); };

const typing = e => { const t = e.target; return t && (['INPUT','TEXTAREA','SELECT'].includes(t.tagName) || t.isContentEditable); };
document.addEventListener('keydown', e => {
  if (!U.$('#login').hidden) return;
  if (e.key === 'Escape') { if (UI.anyOpen()) { e.preventDefault(); UI.closeTop(); } else if (document.body.classList.contains('open')) { document.body.classList.remove('open'); U.$('#scrim').hidden = true; } return; }
  if (e.ctrlKey && e.code === 'KeyK') { e.preventDefault(); if (!UI.anyOpen()) A.palette(); return; }
  if (UI.anyOpen()) return;
  if (e.altKey && !e.ctrlKey && /^(Digit|Numpad)[1-9]$/.test(e.code)) { e.preventDefault(); const p = PAGES.find(x => x.alt === +e.code.slice(-1)); if (p) { if (S.any(p.perm)) { TY.snd.play('valve'); A.go(p.id); } else { UI.toast('دسترسی «' + p.t + '» ندارید.', 'error'); TY.snd.play('error'); } } return; }
  if (e.ctrlKey && e.code === 'KeyB') { e.preventDefault(); hideTip(); S.commit(st => { st.settings.rail = !st.settings.rail; }); setTimeout(() => A.glide(true), 300); return; }
  if (e.altKey && e.code === 'KeyN') { e.preventDefault(); TY.md.product(); return; }
  if (!e.altKey && !e.ctrlKey && !e.metaKey) {
    if (e.key === 'F1') { e.preventDefault(); help(); return; } if (e.key === 'F2') { e.preventDefault(); A.go('pos', {focus:true}); return; }
    if (e.key === 'F4' && A.cur === 'pos') { e.preventDefault(); TY.v.pos.toggleTier(); return; } if (e.key === 'F8') { e.preventDefault(); TY.md.printCenter(); return; }
    if (e.key === 'F9' && A.cur === 'pos') { e.preventDefault(); TY.v.pos.submit(); return; }
  }
  if (typing(e)) return;
  if (e.key === '/') { e.preventDefault(); A.go('pos', {focus:true}); return; } if (e.key === '?' || e.key === '؟') { e.preventDefault(); help(); return; }
  if (A.cur === 'pos') {
    if (e.key === 'Delete') { e.preventDefault(); TY.v.pos.clear(); return; }
    if (['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(e.key)) { e.preventDefault(); TY.v.pos.move({ArrowRight:-1, ArrowLeft:1, ArrowUp:-1, ArrowDown:1}[e.key], e.key === 'ArrowUp' || e.key === 'ArrowDown'); return; }
    if (e.key === 'Enter') { e.preventDefault(); TY.v.pos.addActive(); }
  }
});

S.load();
if (TY.api && TY.api.on) { if (!TY.api.hasToken()) S.ses.set(null); else { TY.api.flush(); TY.api.pull().then(() => A.refresh()).catch(e => { if (e.status === 401) A.logout(); }); } }
if (!S.state.uiRev) { S.state.uiRev = 2; S.state.settings.theme = 'light'; S.state.settings.shortcuts = false; S.save(); }
A.apply();
setInterval(() => { if (document.hidden || !S.user()) return; const c = U.$('#clock'); if (c) c.textContent = U.jalaliFull(Date.now()) + ' · ' + U.time(Date.now()); }, 30000);
addEventListener('resize', U.debounce(() => { hideTip(); if (A._charts) A._charts(); A.glide(true); }, 200));
addEventListener('hashchange', () => A.route());
addEventListener('storage', e => { if (e.key === S.KEY) { S.load(); if (S.user()) { A.refresh(); UI.toast('داده‌ها از پنجره دیگر به‌روز شد.', 'info'); } else login(); } if (e.key === S.SES && !S.user() && !U.$('#shell').hidden) A.logout(); });
if (S.user()) { U.$('#shell').hidden = false; bindShell(); buildSide(); if (!location.hash || location.hash === '#/') { try { history.replaceState(null, '', '#/dashboard'); } catch (e) { location.hash = '#/dashboard'; } } A.route(); } else login();
})();