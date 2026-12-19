/* اعتبارسنجی ردیف‌به‌ردیف ورود اکسل — یک منبع برای مرورگر (پیش‌نمایش و حالت محلی) و سرور (ثبت نهایی).
   خروجی validate: [{ n: شمارهٔ ردیف در فایل, d: دادهٔ پاک‌شده, errors: [], warns: [], action: 'new'|'update'|'skip'|'add' }]
   ردیف دارای خطا هرگز ثبت نمی‌شود؛ هشدار (warn) مانع ثبت نیست. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.TY = root.TY || {}; root.TY.imp = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  const FA = '۰۱۲۳۴۵۶۷۸۹', AR = '٠١٢٣٤٥٦٧٨٩';
  const toEn = s => String(s == null ? '' : s).replace(/[۰-۹]/g, d => FA.indexOf(d)).replace(/[٠-٩]/g, d => AR.indexOf(d));
  const clean = s => toEn(s).replace(/[\u200c\u200f\u200e\u00a0]/g, ' ').replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/\s+/g, ' ').trim();
  const key = s => clean(s).replace(/[\s()_\-:/‌]/g, '').toLowerCase();       // کلید مقایسهٔ نام (بدون فاصله/نیم‌فاصله/نویسه‌های جداکننده)
  /* عدد: null = خالی، NaN = نامعتبر. جداکنندهٔ هزارگان , ٬ ، و ممیز ٫ یا / پذیرفته می‌شود */
  const num = v => {
    if (v == null || (typeof v === 'string' && !v.trim())) return null;
    if (typeof v === 'number') return Number.isFinite(v) ? v : NaN;
    let s = toEn(v).replace(/[,٬،\s]/g, '').replace(/[٫]/g, '.');
    if (/^\d+\/\d+$/.test(s)) s = s.replace('/', '.');
    return /^-?\d+(\.\d+)?$/.test(s) ? parseFloat(s) : NaN;
  };
  const phone = v => { const s = toEn(v).replace(/[\s\-()]/g, '').replace(/^\+98/, '0').replace(/^0098/, '0').replace(/^98(?=9\d{9}$)/, '0'); return s; };
  const validPhone = s => /^09\d{9}$/.test(s) || /^0\d{10}$/.test(s) || /^\d{8}$/.test(s);

  /* ستون‌ها: h = سرستون فارسی (قالب)، a = نام‌های جایگزین قابل‌قبول، req = اجباری، hint = راهنما، ex = نمونه‌ها */
  const KINDS = {
    products: { title: 'کالاها', file: 'کالاها', perm: 'catalog', cols: [
      { k: 'code', h: 'کد کالا', req: 1, a: ['کد', 'code', 'sku'], hint: 'یکتا؛ اگر در سیستم باشد همان کالا ویرایش می‌شود', ex: ['PP-201', 'BR-301'] },
      { k: 'name', h: 'نام کالا', req: 1, a: ['نام', 'name', 'عنوان'], hint: 'نام کامل کالا', ex: ['لوله سبز PPR', 'زانو برنجی'] },
      { k: 'brand', h: 'برند', a: ['brand', 'مارک'], hint: 'اختیاری', ex: ['آذین', 'ایران رادیاتور'] },
      { k: 'size', h: 'سایز', a: ['size', 'اندازه'], hint: 'مثل ۲۰ یا ۱/۲ اینچ', ex: ['20', '1/2"'] },
      { k: 'cat', h: 'دسته', a: ['دسته‌بندی', 'گروه', 'category'], hint: 'نام دسته؛ اگر نباشد ساخته می‌شود', ex: ['لوله و اتصالات پلیمری', 'شیرآلات'] },
      { k: 'unit', h: 'واحد', req: 1, a: ['unit', 'واحد فروش'], hint: 'شاخه، عدد، متر، کیلو …', ex: ['شاخه', 'عدد'] },
      { k: 'branch', h: 'متر در هر شاخه', a: ['شاخه', 'طول شاخه', 'branch'], hint: 'فقط اگر کالا شاخه‌ای است (مثلاً ۴)؛ در غیر این صورت خالی', ex: [4, ''] },
      { k: 'min', h: 'حداقل موجودی', a: ['نقطه سفارش', 'min'], hint: 'برای هشدار کسری', ex: [20, 10] },
      { k: 'cost', h: 'قیمت خرید', a: ['بهای خرید', 'cost', 'فی خرید'], hint: 'تومان؛ برای کالای دارای موجودی نادیده گرفته می‌شود (FIFO)', ex: [280000, 95000] },
      { k: 'trade', h: 'قیمت همکار', req: 1, a: ['نرخ همکار', 'trade', 'قیمت عمده'], hint: 'تومان', ex: [358000, 120000] },
      { k: 'retail', h: 'قیمت مصرف‌کننده', req: 1, a: ['نرخ مصرف کننده', 'retail', 'قیمت فروش', 'قیمت خرده'], hint: 'تومان', ex: [395000, 135000] },
      { k: 'stock', h: 'موجودی اولیه', a: ['موجودی', 'stock'], hint: 'فقط برای کالای جدید؛ برای کالای موجود از «موجودی اولیه» یا «فاکتور خرید» استفاده کنید', ex: [60, 100] },
      { k: 'loc', h: 'محل انبار', a: ['محل', 'قفسه', 'location'], hint: 'اختیاری', ex: ['A-1', 'B-3'] }] },
    opening: { title: 'موجودی اولیه', file: 'موجودی-اولیه', perm: 'stock', cols: [
      { k: 'code', h: 'کد کالا', req: 1, a: ['کد', 'code'], hint: 'باید در سیستم باشد', ex: ['PP-201', 'BR-301'] },
      { k: 'qty', h: 'تعداد', req: 1, a: ['موجودی', 'qty', 'مقدار'], hint: 'به واحد کالا؛ بزرگ‌تر از صفر', ex: [60, 100] },
      { k: 'cost', h: 'بهای واحد', req: 1, a: ['قیمت خرید', 'فی', 'cost'], hint: 'تومان؛ یک لایهٔ FIFO با همین بها ساخته می‌شود', ex: [280000, 95000] }] },
    purchase: { title: 'فاکتور خرید', file: 'فاکتور-خرید', perm: 'stock', cols: [
      { k: 'supplier', h: 'تأمین‌کننده', req: 1, a: ['نام تأمین‌کننده', 'تامین کننده', 'supplier'], hint: 'باید در سیستم باشد', ex: ['آذین لوله سپاهان', 'آذین لوله سپاهان'] },
      { k: 'code', h: 'کد کالا', req: 1, a: ['کد', 'code'], hint: 'باید در سیستم باشد', ex: ['PP-201', 'PP-202'] },
      { k: 'qty', h: 'تعداد', req: 1, a: ['qty', 'مقدار'], hint: 'بزرگ‌تر از صفر', ex: [40, 30] },
      { k: 'cost', h: 'فی خرید', req: 1, a: ['بهای واحد', 'قیمت خرید', 'cost'], hint: 'تومان', ex: [281000, 190000] },
      { k: 'pay', h: 'نحوه پرداخت', a: ['پرداخت', 'pay'], hint: 'نسیه یا نقدی (پیش‌فرض: نسیه)', ex: ['نسیه', 'نسیه'] }] },
    customers: { title: 'مشتریان', file: 'مشتریان', perm: 'discount', cols: [
      { k: 'name', h: 'نام مشتری', req: 1, a: ['نام', 'name'], hint: 'اگر هم‌نام در سیستم باشد ویرایش می‌شود', ex: ['مهندس کریمی', 'استاد نیک‌نام'] },
      { k: 'trade', h: 'صنف / عنوان', a: ['صنف', 'عنوان', 'trade'], hint: 'مثلاً تاسیسات‌کار، پیمانکار', ex: ['تاسیسات‌کار', 'پیمانکار'] },
      { k: 'phone', h: 'تلفن همراه', a: ['موبایل', 'تلفن', 'شماره تماس', 'phone'], hint: 'مثل ۰۹۱۲۳۴۵۶۷۸۹', ex: ['09121234567', '09351234567'] },
      { k: 'disc', h: 'درصد تخفیف', a: ['تخفیف', 'disc'], hint: '۰ تا ۱۰۰', ex: [5, 3] },
      { k: 'limit', h: 'سقف اعتبار', a: ['سقف نسیه', 'limit'], hint: 'تومان', ex: [50000000, 20000000] },
      { k: 'debt', h: 'بدهی اولیه', a: ['مانده', 'بدهی', 'debt'], hint: 'فقط برای مشتری جدید؛ تومان', ex: [0, 4500000] }] },
    suppliers: { title: 'تأمین‌کنندگان', file: 'تامین-کنندگان', perm: 'stock', cols: [
      { k: 'name', h: 'نام تأمین‌کننده', req: 1, a: ['نام', 'name'], hint: 'اگر هم‌نام در سیستم باشد ویرایش می‌شود', ex: ['آذین لوله سپاهان', 'فولاد ساوه'] },
      { k: 'group', h: 'گروه', a: ['صنف', 'نوع', 'group'], hint: 'مثلاً لوله، شیرآلات', ex: ['لوله پلیمری', 'لوله فولادی'] },
      { k: 'phone', h: 'تلفن همراه', a: ['موبایل', 'تلفن', 'phone'], hint: 'برای ارسال پیامک', ex: ['09131234567', ''] },
      { k: 'balance', h: 'بدهی اولیه', a: ['مانده', 'بدهی', 'balance'], hint: 'فقط برای تأمین‌کنندهٔ جدید؛ تومان', ex: [0, 12000000] }] }
  };
  Object.values(KINDS).forEach(K => { K.cols.forEach(c => { c._keys = [c.h, ...(c.a || []), c.k].map(key); }); });

  /* سطر خام (کلیدها = سرستون‌های فایل) ← شیء با کلیدهای استاندارد؛ ستون ناشناخته در unknown برمی‌گردد */
  function mapRow(kind, raw) {
    const K = KINDS[kind], out = {}, unknown = [];
    Object.keys(raw).forEach(h => {
      const c = K.cols.find(x => x._keys.includes(key(h)));
      if (!c) { if (key(h) && !/^__empty/i.test(h)) unknown.push(h); return; }
      if (!(c.k in out) || out[c.k] === '' || out[c.k] == null) out[c.k] = raw[h];
    });
    return { row: out, unknown };
  }
  /* ستون‌های اجباری که در فایل اصلاً نیستند (قبل از بررسی ردیف‌ها) */
  const missingCols = (kind, headers) => KINDS[kind].cols.filter(c => c.req && !headers.some(h => c._keys.includes(key(h)))).map(c => c.h);

  const need = (e, v, label) => { if (v == null || String(v).trim() === '') e.push('«' + label + '» الزامی است'); };
  const numField = (e, v, label, { min = 0, max = Infinity, int = false, req = false } = {}) => {
    const n = num(v);
    if (n === null) { if (req) e.push('«' + label + '» الزامی است'); return null; }
    if (Number.isNaN(n)) { e.push('«' + label + '» عدد معتبر نیست'); return null; }
    if (n < min) { e.push('«' + label + '» نباید کمتر از ' + min + ' باشد'); return null; }
    if (n > max) { e.push('«' + label + '» نباید بیشتر از ' + max + ' باشد'); return null; }
    return int ? Math.round(n) : Math.round(n * 1000) / 1000;
  };
  const str = v => clean(v);

  /* ctx = { products:[{id,code,stock,cat}], categories:[{id,name}], customers:[{id,name,phone}], suppliers:[{id,name}] ; mode:'update'|'skip' } */
  function validate(kind, rows, ctx = {}) {
    const mode = ctx.mode === 'skip' ? 'skip' : 'update';
    const pByCode = new Map((ctx.products || []).map(p => [key(p.code), p]));
    const cByName = new Map((ctx.customers || []).map(c => [key(c.name), c]));
    const sByName = new Map((ctx.suppliers || []).map(s => [key(s.name), s]));
    const catNames = new Set((ctx.categories || []).map(c => key(c.name)));
    const seen = new Set(), out = [];
    rows.forEach((raw, i) => {
      const n = i + 2;                                                 // ردیف ۱ سرستون است
      const { row } = mapRow(kind, raw), e = [], w = [];
      if (Object.values(row).every(v => v == null || String(v).trim() === '')) return;          // ردیف کاملاً خالی نادیده گرفته می‌شود
      const d = {};
      if (kind === 'products') {
        d.code = str(row.code); need(e, d.code, 'کد کالا'); d.name = str(row.name); need(e, d.name, 'نام کالا'); d.unit = str(row.unit); need(e, d.unit, 'واحد');
        d.brand = str(row.brand); d.size = str(row.size); d.cat = str(row.cat); d.loc = str(row.loc);
        d.branch = numField(e, row.branch, 'متر در هر شاخه', { min: 0, max: 1000 }) || 0;
        if (d.unit === 'شاخه' && !d.branch) { d.branch = 6; w.push('طول شاخه خالی بود؛ ۶ متر در نظر گرفته شد'); }
        d.min = numField(e, row.min, 'حداقل موجودی', { min: 0 }) || 0;
        d.cost = numField(e, row.cost, 'قیمت خرید', { min: 0, int: true }) || 0;
        d.trade = numField(e, row.trade, 'قیمت همکار', { min: 0, int: true, req: true });
        d.retail = numField(e, row.retail, 'قیمت مصرف‌کننده', { min: 0, int: true, req: true });
        d.stock = numField(e, row.stock, 'موجودی اولیه', { min: 0 }) || 0;
        if (d.trade != null && d.retail != null && d.retail < d.trade) w.push('قیمت مصرف‌کننده کمتر از قیمت همکار است');
        if (d.cost && d.trade != null && d.trade < d.cost) w.push('قیمت همکار کمتر از قیمت خرید است');
        if (d.cat && !catNames.has(key(d.cat))) w.push('دستهٔ «' + d.cat + '» جدید است و ساخته می‌شود');
        const k = key(d.code);
        if (k) { if (seen.has(k)) e.push('کد کالا در همین فایل تکراری است'); seen.add(k); }
        const ex = pByCode.get(k);
        d.action = ex ? (mode === 'skip' ? 'skip' : 'update') : 'new'; if (ex) { d.id = ex.id; d.code = ex.code; }     // کد ثبت‌شده حفظ می‌شود (فقط بزرگی/کوچکی حروف فرق داشته باشد)
        if (ex && d.stock > 0) w.push('موجودی اولیه برای کالای موجود نادیده گرفته می‌شود');
        if (ex && mode === 'skip') w.push('کالا قبلاً ثبت شده؛ رد می‌شود');
      } else if (kind === 'opening') {
        d.code = str(row.code); need(e, d.code, 'کد کالا');
        d.qty = numField(e, row.qty, 'تعداد', { min: 0.001, req: true }); d.cost = numField(e, row.cost, 'بهای واحد', { min: 1, int: true, req: true });
        const p = pByCode.get(key(d.code)); if (d.code && !p) e.push('کالایی با این کد در سیستم نیست'); else if (p) { d.pid = p.id; d.action = 'add'; if (+p.stock > 0) w.push('کالا هم‌اکنون موجودی ' + p.stock + ' دارد؛ این مقدار به آن اضافه می‌شود'); }
      } else if (kind === 'purchase') {
        d.supplier = str(row.supplier); need(e, d.supplier, 'تأمین‌کننده'); d.code = str(row.code); need(e, d.code, 'کد کالا');
        d.qty = numField(e, row.qty, 'تعداد', { min: 0.001, req: true }); d.cost = numField(e, row.cost, 'فی خرید', { min: 1, int: true, req: true });
        const pay = str(row.pay); d.pay = !pay || /نسیه|credit|اعتبار/i.test(pay) ? 'credit' : /نقد|cash/i.test(pay) ? 'cash' : null;
        if (!d.pay) e.push('«نحوه پرداخت» باید نسیه یا نقدی باشد');
        const s = sByName.get(key(d.supplier)); if (d.supplier && !s) e.push('تأمین‌کننده‌ای با این نام در سیستم نیست'); else if (s) d.sid = s.id;
        const p = pByCode.get(key(d.code)); if (d.code && !p) e.push('کالایی با این کد در سیستم نیست'); else if (p) d.pid = p.id;
        d.action = 'add';
      } else if (kind === 'customers') {
        d.name = str(row.name); need(e, d.name, 'نام مشتری'); d.trade = str(row.trade);
        const ph = row.phone == null ? '' : phone(row.phone); d.phone = ph;
        if (ph && !validPhone(ph)) e.push('شمارهٔ تلفن معتبر نیست');
        d.disc = numField(e, row.disc, 'درصد تخفیف', { min: 0, max: 100 }) || 0; d.limit = numField(e, row.limit, 'سقف اعتبار', { min: 0, int: true }) || 0; d.debt = numField(e, row.debt, 'بدهی اولیه', { min: 0, int: true }) || 0;
        const k = key(d.name); if (k) { if (seen.has(k)) e.push('نام مشتری در همین فایل تکراری است'); seen.add(k); }
        const ex = cByName.get(k); d.action = ex ? (mode === 'skip' ? 'skip' : 'update') : 'new'; if (ex) d.id = ex.id;
        if (ex && d.debt > 0) w.push('بدهی اولیه برای مشتری موجود نادیده گرفته می‌شود');
        if (ex && mode === 'skip') w.push('مشتری قبلاً ثبت شده؛ رد می‌شود');
        if (d.limit && d.debt > d.limit) w.push('بدهی اولیه از سقف اعتبار بیشتر است');
      } else if (kind === 'suppliers') {
        d.name = str(row.name); need(e, d.name, 'نام تأمین‌کننده'); d.group = str(row.group);
        const ph = row.phone == null ? '' : phone(row.phone); d.phone = ph; if (ph && !validPhone(ph)) e.push('شمارهٔ تلفن معتبر نیست');
        d.balance = numField(e, row.balance, 'بدهی اولیه', { min: 0, int: true }) || 0;
        const k = key(d.name); if (k) { if (seen.has(k)) e.push('نام تأمین‌کننده در همین فایل تکراری است'); seen.add(k); }
        const ex = sByName.get(k); d.action = ex ? (mode === 'skip' ? 'skip' : 'update') : 'new'; if (ex) d.id = ex.id;
        if (ex && d.balance > 0) w.push('بدهی اولیه برای تأمین‌کنندهٔ موجود نادیده گرفته می‌شود');
        if (ex && mode === 'skip') w.push('تأمین‌کننده قبلاً ثبت شده؛ رد می‌شود');
      }
      out.push({ n, d, errors: e, warns: w, action: e.length ? 'error' : d.action });
    });
    return out;
  }
  const summary = res => ({ total: res.length, ok: res.filter(r => !r.errors.length && r.action !== 'skip').length, errors: res.filter(r => r.errors.length).length, warns: res.filter(r => r.warns.length && !r.errors.length).length,
    created: res.filter(r => r.action === 'new' || r.action === 'add').length, updated: res.filter(r => r.action === 'update').length, skipped: res.filter(r => r.action === 'skip').length });
  /* خرید: ردیف‌های معتبر بر اساس (تأمین‌کننده، نحوه پرداخت) به فاکتورهای جدا تقسیم می‌شوند */
  function groupPurchases(res) {
    const g = new Map();
    res.filter(r => !r.errors.length).forEach(r => { const k = r.d.sid + '|' + r.d.pay; (g.get(k) || g.set(k, { supplierId: r.d.sid, pay: r.d.pay, lines: [] }).get(k)).lines.push({ productId: r.d.pid, qty: r.d.qty, cost: r.d.cost }); });
    return [...g.values()];
  }
  return { KINDS, key, clean, num, toEn, phone, mapRow, missingCols, validate, summary, groupPurchases };
});
