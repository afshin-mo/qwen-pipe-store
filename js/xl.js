/* ورود و خروج اکسل: قالب نمونهٔ جدا برای هر بخش، پیش‌نمایش و اعتبارسنجی ردیف‌به‌ردیف، ثبت فقط ردیف‌های معتبر.
   اعتبارسنجی = js/importer.js (همان کد سرور). در حالت سرور ثبت نهایی با POST /api/import/:kind است. SheetJS فقط هنگام نیاز بارگذاری می‌شود. */
(() => {
const U = TY.u, S = TY.s, UI = TY.ui, V = TY.v = TY.v || {}, IMP = TY.imp;
const API = () => TY.api && TY.api.on;
const X = { kind: 'products', mode: 'update', rows: null, res: null, name: '', flt: 'all', busy: false };
const ORDER = ['products', 'opening', 'purchase', 'customers', 'suppliers'];
const PERM = { products: ['catalog'], opening: ['stock'], purchase: ['stock'], customers: ['discount', 'catalog'], suppliers: ['stock', 'catalog'] };
const allowed = k => PERM[k].some(p => S.can(p));
const HAS_MODE = { products: 1, customers: 1, suppliers: 1 };

let loading = null;
const lib = () => window.XLSX ? Promise.resolve(window.XLSX) : (loading = loading || new Promise((ok, no) => {
  const el = document.createElement('script'); el.src = 'js/vendor/xlsx.full.min.js'; el.onload = () => ok(window.XLSX); el.onerror = () => { loading = null; no(new Error('بارگذاری کتابخانهٔ اکسل ممکن نشد (اتصال اینترنت؟).')); }; document.head.appendChild(el);
}));
const save = async (wb, name) => { const x = await lib(); x.writeFile(wb, name + '-' + U.dateInput(Date.now()) + '.xlsx'); };
const book = async (sheets) => {            // sheets: [[نام, [[سلول…],…], عرض ستون‌ها]]
  const x = await lib(), wb = x.utils.book_new(); wb.Workbook = { Views: [{ RTL: true }] };
  sheets.forEach(([n, aoa, w]) => { const ws = x.utils.aoa_to_sheet(aoa); ws['!cols'] = (w || []).map(c => ({ wch: c })); x.utils.book_append_sheet(wb, ws, n); });
  return wb;
};

/* ---------- قالب نمونه ---------- */
async function template(kind) {
  const K = IMP.KINDS[kind], head = K.cols.map(c => c.h + (c.req ? ' *' : '')).map((h, i) => K.cols[i].h);
  const sample = [0, 1].map(i => K.cols.map(c => c.ex[i] === undefined ? '' : c.ex[i]));
  const guide = [['ستون', 'الزامی؟', 'توضیح'], ...K.cols.map(c => [c.h, c.req ? 'بله' : 'خیر', c.hint || ''])];
  guide.push([], ['نکته‌ها'], ['ردیف اول فایل باید سرستون باشد؛ نام سرستون‌ها را تغییر ندهید (ترتیب مهم نیست).'], ['ردیف‌های نمونه را پاک کنید و داده‌های خودتان را بنویسید.'], ['ردیف دارای خطا ثبت نمی‌شود؛ قبل از ثبت، پیش‌نمایش و فهرست خطاها را می‌بینید.']);
  await save(await book([['نمونه', [head, ...sample], K.cols.map(c => Math.max(12, c.h.length + 4))], ['راهنما', guide, [24, 10, 70]]]), 'قالب-' + K.file);
}

/* ---------- خروجی داده‌های فعلی (هم‌قالب فایل ورود) ---------- */
async function exportData(kind) {
  const K = IMP.KINDS[kind], st = S.state, cat = id => ((st.categories || []).find(c => c.id === id) || {}).name || '';
  let rows = [];
  if (kind === 'products') rows = st.products.map(p => ({ code: p.code, name: p.name, brand: p.brand, size: p.size, cat: cat(p.cat), unit: p.unit, branch: p.branch || '', min: p.min, cost: p.cost, trade: p.trade, retail: p.retail, stock: p.stock, loc: p.loc }));
  else if (kind === 'opening') rows = st.products.filter(p => p.stock > 0).map(p => ({ code: p.code, qty: p.stock, cost: p.cost }));
  else if (kind === 'customers') rows = st.customers.map(c => ({ name: c.name, trade: c.trade, phone: c.phone, disc: c.disc, limit: c.limit, debt: c.debt }));
  else if (kind === 'suppliers') rows = st.suppliers.map(s => ({ name: s.name, group: s.group, phone: s.phone, balance: s.balance }));
  else if (kind === 'purchase') {
    if (API()) rows = (await TY.api.req('GET', '/purchases')).map(r => ({ supplier: r.supplier, code: r.code, qty: r.qty, cost: r.cost, pay: r.pay === 'cash' ? 'نقدی' : 'نسیه' }));
    else rows = (st.purchases || []).flatMap(u => u.lines.map(l => ({ supplier: (S.sup(u.sid) || {}).name || '', code: (S.prod(l.pid) || {}).code || '', qty: l.qty, cost: l.cost, pay: u.pay === 'cash' ? 'نقدی' : 'نسیه' })));
  }
  if (!rows.length) return UI.toast('داده‌ای برای خروجی نیست.', 'warn');
  await save(await book([[K.title, [K.cols.map(c => c.h), ...rows.map(r => K.cols.map(c => r[c.k] == null ? '' : r[c.k]))], K.cols.map(c => Math.max(12, c.h.length + 4))]]), K.file);
  UI.toast(U.num(rows.length) + ' ردیف خروجی گرفته شد.', 'ok');
}

/* ---------- خواندن فایل ---------- */
async function readFile(file) {
  const x = await lib(), wb = x.read(await file.arrayBuffer(), { type: 'array' });
  const name = wb.SheetNames.find(n => !/راهنما|guide|help/i.test(n)) || wb.SheetNames[0], ws = wb.Sheets[name];
  const rows = x.utils.sheet_to_json(ws, { defval: '', raw: true, blankrows: false });
  if (!rows.length) throw new Error('فایل ردیف داده ندارد؛ ردیف اول باید سرستون باشد.');
  if (rows.length > 5000) throw new Error('حداکثر ۵٬۰۰۰ ردیف در هر بار پشتیبانی می‌شود؛ فایل را تقسیم کنید.');
  const miss = IMP.missingCols(X.kind, Object.keys(rows[0]));
  if (miss.length) throw new Error('ستون‌های الزامی در فایل نیست: ' + miss.join('، ') + '. از «دانلود قالب نمونه» استفاده کنید.');
  return rows;
}
const ctxLocal = () => ({ products: S.state.products, categories: S.state.categories, customers: S.state.customers, suppliers: S.state.suppliers, mode: X.mode });
async function validate() {
  X.busy = true; draw();
  try {
    if (API()) { const r = await TY.api.req('POST', '/import/' + X.kind, { rows: X.rows, dry: true, mode: X.mode }); X.res = r.results; }
    else X.res = IMP.validate(X.kind, X.rows, ctxLocal()).map(r => ({ n: r.n, action: r.action, errors: r.errors, warns: r.warns, name: r.d.name || r.d.code || r.d.supplier || '', d: r.d }));
  } catch (e) { X.res = null; UI.toast(e.message, 'error'); }
  X.busy = false; draw();
}

/* ---------- ثبت در حالت محلی (سرور همین کار را در تراکنش انجام می‌دهد) ---------- */
function applyLocal(kind, res) {
  const ok = res.filter(r => !r.errors.length && r.action !== 'skip');
  S.commit(st => {
    if (kind === 'products') {
      ok.forEach(r => { const d = r.d; let cid = null;
        if (d.cat) { let c = st.categories.find(x => IMP.key(x.name) === IMP.key(d.cat)); if (!c) { c = { id: U.uid('c'), name: d.cat, tone: st.categories.length % 8 }; st.categories.push(c); } cid = c.id; }
        const base = { code: d.code, name: d.name, brand: d.brand, size: d.size, cat: cid || ((st.products.find(p => p.id === d.id) || {}).cat) || (st.categories[0] || {}).id, unit: d.unit, branch: d.branch || null, min: d.min, trade: d.trade, retail: d.retail, loc: d.loc };
        if (r.action === 'update') { const p = st.products.find(x => x.id === d.id); Object.assign(p, base); if (!(p.stock > 0)) p.cost = d.cost; }
        else { const p = { id: U.uid('p'), ...base, cost: d.cost, stock: d.stock || 0 }; st.products.push(p); if (p.stock > 0) { S.L.sync(st, p.id); S.mov(st, { pid: p.id, type: 'in', qty: p.stock, ref: 'موجودی اولیه', note: 'ورود از اکسل' }); } }
      });
    } else if (kind === 'opening') {
      ok.forEach(r => { const d = r.d, p = st.products.find(x => x.id === d.pid); S.L.add(st, p.id, d.qty, d.cost, 'initial', 'موجودی اولیه'); p.stock = U.r2(p.stock + d.qty); S.L.recost(st, p.id); if (!S.L.on(st)) p.cost = d.cost; S.mov(st, { pid: p.id, type: 'in', qty: d.qty, ref: 'موجودی اولیه', note: 'ورود از اکسل' }); });
    } else if (kind === 'purchase') {
      IMP.groupPurchases(res).forEach(g => { const ref = 'خرید-' + U.num((st.purchases || []).length + 1), sup = st.suppliers.find(x => x.id === g.supplierId); let sum = 0;
        g.lines.forEach(l => { const p = st.products.find(x => x.id === l.productId); S.L.add(st, p.id, l.qty, l.cost, 'purchase', ref); p.stock = U.r2(p.stock + l.qty); S.L.recost(st, p.id); S.mov(st, { pid: p.id, type: 'in', qty: l.qty, ref, note: 'خرید از ' + sup.name + ' (اکسل)' }); sum += l.qty * l.cost; });
        sum = Math.round(sum); sup.total = (sup.total || 0) + sum; if (g.pay === 'credit') sup.balance = (sup.balance || 0) + sum;
        (st.purchases = st.purchases || []).push({ id: U.uid('pu'), ts: Date.now(), sid: sup.id, pay: g.pay, ref, lines: g.lines.map(l => ({ pid: l.productId, qty: l.qty, cost: l.cost })) }); });
    } else if (kind === 'customers') {
      ok.forEach(r => { const d = r.d; if (r.action === 'update') Object.assign(st.customers.find(x => x.id === d.id), { name: d.name, trade: d.trade, phone: d.phone, disc: d.disc, limit: d.limit });
        else st.customers.push({ id: U.uid('cu'), name: d.name, trade: d.trade, phone: d.phone, disc: d.disc, limit: d.limit, debt: d.debt }); });
    } else if (kind === 'suppliers') {
      ok.forEach(r => { const d = r.d; if (r.action === 'update') Object.assign(st.suppliers.find(x => x.id === d.id), { name: d.name, group: d.group, phone: d.phone });
        else st.suppliers.push({ id: U.uid('su'), name: d.name, group: d.group, phone: d.phone, total: 0, balance: d.balance }); });
    }
  }, { sound: 'ok' });
}
async function commit() {
  const sm = IMP.summary(X.res), n = sm.created + sm.updated;
  if (!n) return UI.toast('ردیف معتبری برای ثبت نیست.', 'warn');
  if (!await UI.confirm({ title: 'ثبت از اکسل', msg: U.num(n) + ' ردیف معتبر ثبت می‌شود' + (sm.errors ? ' و ' + U.num(sm.errors) + ' ردیف دارای خطا نادیده گرفته می‌شود.' : '.'), ok: 'ثبت کن', danger: false })) return;
  X.busy = true; draw();
  try {
    if (API()) { const r = await TY.api.req('POST', '/import/' + X.kind, { rows: X.rows, mode: X.mode }); await TY.api.pull(); TY.app.refresh(); done(r.summary); }
    else { applyLocal(X.kind, X.res); done(sm); }
  } catch (e) { UI.toast(e.message, 'error'); TY.snd.play('error'); X.busy = false; draw(); }
}
function done(sm) {
  UI.toast('ثبت شد: ' + U.num(sm.created) + ' جدید، ' + U.num(sm.updated) + ' ویرایش' + (sm.skipped ? '، ' + U.num(sm.skipped) + ' ردشده' : '') + (sm.errors ? '، ' + U.num(sm.errors) + ' خطا' : '') + '.', sm.errors ? 'warn' : 'ok');
  X.rows = X.res = null; X.name = ''; X.busy = false; V.excel.render(U.$('#page'));
}
async function errorReport() {
  const K = IMP.KINDS[X.kind], bad = X.res.filter(r => r.errors.length);
  const head = ['ردیف در فایل', ...K.cols.map(c => c.h), 'خطاها'];
  await save(await book([['خطاها', [head, ...bad.map(r => [r.n, ...K.cols.map(c => { const row = IMP.mapRow(X.kind, X.rows[r.n - 2]).row; return row[c.k] == null ? '' : row[c.k]; }), r.errors.join(' | ')])], [10, ...K.cols.map(c => Math.max(12, c.h.length + 4)), 60]]]), 'خطاهای-' + K.file);
}

/* ---------- رابط ---------- */
const BG = { new: ['جدید', 'var(--acc2)'], add: ['افزودن', 'var(--acc2)'], update: ['ویرایش', 'var(--pri,#1f6fd1)'], skip: ['ردشده', 'var(--fa)'], error: ['خطا', 'var(--dan)'] };
function previewHtml() {
  if (!X.res) return '';
  const sm = IMP.summary(X.res), f = X.flt;
  const list = X.res.filter(r => f === 'all' || (f === 'err' && r.errors.length) || (f === 'warn' && r.warns.length && !r.errors.length)), shown = list.slice(0, 300);
  const chip = (k, t, n, c) => '<button class="chip ' + (f === k ? 'on' : '') + '" data-f="' + k + '"' + (c ? ' style="--c:' + c + '"' : '') + '>' + t + ' <b>' + U.num(n) + '</b></button>';
  const rows = shown.map(r => { const b = BG[r.action] || BG.error;
    return '<tr' + (r.errors.length ? ' class="xr-bad"' : '') + '><td class="m">' + U.num(r.n) + '</td><td><span class="bg" style="color:' + b[1] + '">' + b[0] + '</span></td><td>' + U.esc(r.name || '—') + '</td>'
      + '<td class="sm">' + r.errors.map(e => '<div style="color:var(--dan)">✕ ' + U.esc(e) + '</div>').join('') + r.warns.map(e => '<div style="color:var(--war)">⚠ ' + U.esc(e) + '</div>').join('') + (r.errors.length || r.warns.length ? '' : '<span class="mu">✓</span>') + '</td></tr>'; }).join('');
  return '<div class="card p" style="margin-top:12px"><div class="fx" style="gap:8px;flex-wrap:wrap;margin-bottom:10px">' + chip('all', 'همه', sm.total) + chip('err', 'خطادار', sm.errors, 'var(--dan)') + chip('warn', 'دارای هشدار', sm.warns, 'var(--war)')
    + '<span class="fa xs" style="margin-inline-start:auto">' + U.num(sm.created) + ' جدید · ' + U.num(sm.updated) + ' ویرایش · ' + U.num(sm.skipped) + ' ردشده</span></div>'
    + '<div class="tw" style="max-height:420px"><table class="tb"><thead><tr><th>ردیف</th><th>وضعیت</th><th>مورد</th><th>پیام</th></tr></thead><tbody>' + (rows || '<tr><td colspan="4" class="mu">موردی برای نمایش نیست.</td></tr>') + '</tbody></table></div>'
    + (list.length > shown.length ? '<div class="fa xs" style="margin-top:6px">' + U.num(list.length - shown.length) + ' ردیف دیگر هم هست (فقط ۳۰۰ ردیف نمایش داده می‌شود؛ همه بررسی شده‌اند).</div>' : '')
    + '<div class="fx" style="gap:10px;margin-top:12px;flex-wrap:wrap"><button class="btn pri" id="xCommit" ' + (X.busy || !(sm.created + sm.updated) ? 'disabled' : '') + '>' + U.icon('check', 15) + ' ثبت ' + U.num(sm.created + sm.updated) + ' ردیف معتبر</button>'
    + (sm.errors ? '<button class="btn" id="xErr">' + U.icon('down', 14) + ' دانلود گزارش خطاها</button>' : '') + '<button class="btn gh" id="xClear">انصراف</button></div></div>';
}
function draw() { const r = U.$('#page'); if (r && r.querySelector('#xlRoot')) V.excel.render(r); }
V.excel = { render(root) {
  const tabs = ORDER.filter(allowed); if (!tabs.includes(X.kind)) X.kind = tabs[0];
  const K = IMP.KINDS[X.kind];
  const cols = K.cols.map(c => '<tr><td><b>' + U.esc(c.h) + '</b></td><td>' + (c.req ? '<span class="bg" style="color:var(--dan)">الزامی</span>' : '<span class="mu">اختیاری</span>') + '</td><td class="fa xs">' + U.esc(c.hint || '') + '</td></tr>').join('');
  root.innerHTML = '<div id="xlRoot"><div class="hd"><div><h2>ورود و خروج اکسل</h2><div class="sub">قالب نمونه برای هر بخش · پیش‌نمایش و اعتبارسنجی هر ردیف قبل از ثبت</div></div></div>'
    + '<div class="fx" style="gap:8px;flex-wrap:wrap;margin-bottom:12px">' + tabs.map(k => '<button class="chip ' + (X.kind === k ? 'on' : '') + '" data-k="' + k + '">' + IMP.KINDS[k].title + '</button>').join('') + '</div>'
    + '<div class="card p"><div class="fx" style="gap:10px;flex-wrap:wrap"><b class="sm">۱) قالب و خروجی «' + K.title + '»</b><span style="margin-inline-start:auto"></span>'
    + '<button class="btn" id="xTpl">' + U.icon('sheet', 15) + ' دانلود قالب نمونه</button><button class="btn" id="xExp">' + U.icon('down', 15) + ' خروجی داده‌های فعلی</button></div>'
    + '<details style="margin-top:10px"><summary class="sm" style="cursor:pointer">ستون‌های فایل</summary><div class="tw" style="margin-top:8px"><table class="tb"><thead><tr><th>ستون</th><th>وضعیت</th><th>توضیح</th></tr></thead><tbody>' + cols + '</tbody></table></div></details></div>'
    + '<div class="card p" style="margin-top:12px"><div class="fx" style="gap:10px;flex-wrap:wrap"><b class="sm">۲) بارگذاری فایل</b><span style="margin-inline-start:auto"></span>'
    + (HAS_MODE[X.kind] ? '<select class="sel" id="xMode" style="width:210px"><option value="update" ' + (X.mode === 'update' ? 'selected' : '') + '>مورد موجود: ویرایش شود</option><option value="skip" ' + (X.mode === 'skip' ? 'selected' : '') + '>مورد موجود: ردشود</option></select>' : '')
    + '<button class="btn pri" id="xPick" ' + (X.busy ? 'disabled' : '') + '>' + U.icon('up', 15) + ' انتخاب فایل اکسل</button><input type="file" id="xFile" accept=".xlsx,.xls,.csv" hidden></div>'
    + '<div class="fa xs" style="margin-top:8px">' + (X.busy ? 'در حال بررسی…' : X.name ? 'فایل: ' + U.esc(X.name) + ' · ' + U.num((X.rows || []).length) + ' ردیف' : 'فایل .xlsx یا .csv با سرستون‌های قالب. هیچ چیز قبل از تأیید شما ثبت نمی‌شود.') + '</div></div>'
    + previewHtml() + '</div>';
  U.$$('[data-k]', root).forEach(b => b.onclick = () => { X.kind = b.dataset.k; X.rows = X.res = null; X.name = ''; X.flt = 'all'; V.excel.render(root); });
  U.$('#xTpl', root).onclick = () => template(X.kind).catch(e => UI.toast(e.message, 'error'));
  U.$('#xExp', root).onclick = () => exportData(X.kind).catch(e => UI.toast(e.message, 'error'));
  U.$('#xPick', root).onclick = () => U.$('#xFile', root).click();
  const mode = U.$('#xMode', root); if (mode) mode.onchange = () => { X.mode = mode.value; if (X.rows) validate(); };
  U.$('#xFile', root).onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { X.rows = await readFile(f); X.name = f.name; X.flt = 'all'; await validate(); } catch (x) { X.rows = X.res = null; X.name = ''; UI.toast(x.message, 'error'); TY.snd.play('error'); draw(); }
  };
  U.$$('[data-f]', root).forEach(b => b.onclick = () => { X.flt = b.dataset.f; draw(); });
  const c = U.$('#xCommit', root); if (c) c.onclick = commit;
  const er = U.$('#xErr', root); if (er) er.onclick = () => errorReport().catch(e => UI.toast(e.message, 'error'));
  const cl = U.$('#xClear', root); if (cl) cl.onclick = () => { X.rows = X.res = null; X.name = ''; V.excel.render(root); };
} };
TY.xl = { template, exportData, sheet: async (name, head, rows) => { await save(await book([[name, [head, ...rows], head.map(h => Math.max(12, h.length + 4))]]), name); } };
})();
