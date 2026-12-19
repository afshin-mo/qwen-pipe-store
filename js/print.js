/* استودیوی چاپ — پیش‌نمایش با رندر مستقیم DOM، چاپ از پنجرهٔ مستقل */
(() => {
const U = TY.u, S = TY.s, UI = TY.ui, P = {};
const PAPER = { a4:{w:210,h:297,t:'A4 رسمی'}, a5:{w:148,h:210,t:'A5'}, th:{w:80,h:0,t:'رسید حرارتی ۸۰mm'} };
const MM = 96 / 25.4;
const esc = U.esc, f = U.fmt, n1 = U.num1;
const bars = s => String(s).split('').map(c => {
  const n = c.charCodeAt(0);
  return '<i style="width:'+(1+n%4)+'px;height:'+(16+n%14)+'px"></i><i style="width:'+(1+n%3)+'px;height:0"></i>';
}).join('');

function docCss(o, pap, scope) {
  const p = scope ? scope + ' ' : '', root = scope || 'body';
  const acc = o.color ? '#1E76C8' : '#15191C';
  const line = o.color ? '#C8D3DC' : '#CBD2D8';
  const thbg = o.color ? '#EEF3F7' : '#F1F3F5';
  const base = (pap.w === 80 ? 10.5 : 11.5) * o.font;
  return root + '{font-family:Vazirmatn,Tahoma,sans-serif;color:#15191C;background:#fff;direction:rtl;'
   + 'padding:' + o.margin + 'mm;font-size:' + base + 'px;line-height:1.85;margin:0;box-sizing:border-box;'
   + '-webkit-print-color-adjust:exact;print-color-adjust:exact}'
   + p + '*{box-sizing:border-box}'
   + p + '.h{display:flex;gap:10px;align-items:flex-start;border-bottom:2px solid ' + acc + ';padding-bottom:8px;margin-bottom:10px}'
   + p + '.h .st{font-size:' + (16*o.font) + 'px;font-weight:900;color:' + acc + '}'
   + p + '.h .ct{font-size:' + (9.5*o.font) + 'px;color:#5A6369}'
   + p + '.h .d{margin-inline-start:auto;text-align:left}'
   + p + '.h .d b{display:block;font-size:' + (13*o.font) + 'px;color:' + acc + '}'
   + p + '.m{display:grid;grid-template-columns:repeat(' + (pap.w===80?1:4) + ',1fr);gap:6px;margin-bottom:10px}'
   + p + '.m div{border:1px solid ' + line + ';border-radius:5px;padding:4px 8px}'
   + p + '.m span{display:block;font-size:' + (8.5*o.font) + 'px;color:#6B7479}'
   + p + '.m b{font-size:' + (10.5*o.font) + 'px}'
   + p + 'table{width:100%;border-collapse:collapse;margin-bottom:10px}'
   + p + 'th{background:' + thbg + ';border:1px solid ' + line + ';padding:4px 7px;font-size:' + (9.5*o.font) + 'px;text-align:right;color:' + acc + '}'
   + p + 'td{border:1px solid ' + line + ';padding:4px 7px;font-size:' + (10*o.font) + 'px}'
   + p + '.n{text-align:left;font-variant-numeric:tabular-nums}'
   + p + '.tot{margin-inline-start:auto;width:' + (pap.w===80?'100%':'250px') + '}'
   + p + '.tot div{display:flex;justify-content:space-between;padding:2px 7px;font-size:' + (10.5*o.font) + 'px}'
   + p + '.tot .g{background:' + acc + ';color:#fff;border-radius:5px;font-weight:900;font-size:' + (12.5*o.font) + 'px;padding:5px 8px;margin-top:3px}'
   + p + '.ft{margin-top:12px;border-top:1px dashed ' + line + ';padding-top:7px;font-size:' + (9*o.font) + 'px;color:#5A6369;display:flex;gap:12px;align-items:flex-end}'
   + p + '.bc{display:flex;align-items:flex-end;gap:1px;height:30px;margin-inline-start:auto}'
   + p + '.bc i{background:#15191C;display:block}'
   + p + '.sg{display:flex;gap:34px;margin-top:18px;font-size:' + (9.5*o.font) + 'px;color:#5A6369}'
   + p + '.sg div{flex:1;border-top:1px solid ' + line + ';padding-top:4px;text-align:center}'
   + p + '.tc{text-align:center}'
   + p + '.sep{border-top:1px dashed #15191C;margin:5px 0}'
   + p + '.row{display:flex;justify-content:space-between;gap:6px}'
   + p + '.item{padding:2px 0;border-bottom:1px dotted #B7BDC1}'
   + p + '.item b{display:block}'
   + p + '.grand{font-size:' + (13*o.font) + 'px;font-weight:900}'
   + p + '.note{font-size:' + (9.5*o.font) + 'px;color:#5A6369;margin-bottom:6px}'
   + p + '.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:10px}'
   + p + '.stats div{border:1px solid ' + line + ';padding:5px 8px;border-radius:5px}'
   + p + '.stats span{display:block;font-size:' + (8.5*o.font) + 'px;color:#6B7479}'
   + p + '.stats b{font-size:' + (11*o.font) + 'px}';
}

function head(o, title, sub) {
  const s = S.state.settings;
  const left = o.logo
    ? '<div style="display:flex;align-items:center;gap:10px">' + (S.logo() ? '<img src="' + S.logo() + '" style="max-height:54px;max-width:120px;object-fit:contain" alt="">' : '') + '<div><div class="st">' + esc(s.storeName) + '</div><div class="ct">' + esc(s.address) + '<br>' + esc(s.phone) + '</div></div></div>'
    : '<div></div>';
  return '<div class="h">' + left + '<div class="d"><b>' + esc(title) + '</b><span>' + esc(sub) + '</span></div></div>';
}

function invoiceDoc(inv, o) {
  const s = S.state.settings, ch = inv.checkId ? S.check(inv.checkId) : null;
  if (o.paper === 'th') {
    return '<div class="tc">'+(S.logo()?'<img src="'+S.logo()+'" style="max-height:46px;max-width:70%;object-fit:contain;display:block;margin:0 auto 4px" alt="">':'')+'<div style="font-size:'+(14*o.font)+'px;font-weight:900">'+esc(s.storeName)+'</div><div>'+esc(s.phone)+'</div></div><div class="sep"></div>'
      + '<div class="row"><span>شماره</span><b>'+esc(inv.no)+'</b></div>'
      + '<div class="row"><span>تاریخ</span><span>'+U.jalali(inv.ts)+' '+U.time(inv.ts)+'</span></div>'
      + '<div class="row"><span>خریدار</span><span>'+esc(inv.customerName)+'</span></div>'
      + '<div class="row"><span>تسویه</span><span>'+U.payTx(inv.payment)+'</span></div><div class="sep"></div>'
      + inv.lines.map(l => '<div class="item"><b>'+esc(l.name)+'</b><div class="row"><span>'+n1(l.qty)+' '+esc(l.unit)+' × '+f(l.price)+'</span><span>'+f(l.price*l.qty)+'</span></div></div>').join('')
      + '<div class="sep"></div><div class="row"><span>جمع اقلام</span><span>'+f(inv.sub)+'</span></div>'
      + (inv.autoDisc ? '<div class="row"><span>تخفیف همکاری</span><span>−'+f(inv.autoDisc)+'</span></div>' : '')
      + (inv.disc ? '<div class="row"><span>تخفیف نقدی</span><span>−'+f(inv.disc)+'</span></div>' : '')
      + (o.vat ? '<div class="row"><span>مالیات '+U.num(inv.vatRate==null?s.vat:inv.vatRate)+'٪</span><span>'+f(inv.vat)+'</span></div>' : '')
      + '<div class="row grand"><span>قابل پرداخت</span><span>'+f(inv.total)+' ت</span></div>'
      + (inv.payment==='cash'&&inv.received ? '<div class="row"><span>دریافتی</span><span>'+f(inv.received)+'</span></div><div class="row"><span>باقیمانده</span><span>'+f(inv.change||0)+'</span></div>' : '')
      + (ch ? '<div class="sep"></div><div style="font-size:'+(9*o.font)+'px">چک صیادی '+U.say(ch.sayadi)+'<br>سررسید '+U.jalali(ch.due)+' · بانک '+esc(ch.bank)+'</div>' : '')
      + (inv.note ? '<div class="note">شرح: '+esc(inv.note)+'</div>' : '')
      + '<div class="sep"></div>'
      + (o.footer ? '<div class="tc" style="font-size:'+(9*o.font)+'px">'+esc(s.footer)+'</div>' : '')
      + (o.barcode ? '<div class="bc" style="justify-content:center;margin:6px auto 0">'+bars(inv.no)+'</div>' : '')
      + '<div class="tc" style="margin-top:4px">با سپاس از خرید شما</div>';
  }
  const meta = '<div class="m"><div><span>تاریخ صدور</span><b>'+U.jalali(inv.ts)+' · '+U.time(inv.ts)+'</b></div>'
    + '<div><span>خریدار</span><b>'+esc(inv.customerName)+'</b></div>'
    + '<div><span>تعرفه</span><b>'+(inv.tier==='trade'?'نرخ همکار':'مصرف‌کننده')+'</b></div>'
    + '<div><span>نحوه تسویه</span><b>'+U.payTx(inv.payment)+(ch?' · '+esc(ch.bank):'')+'</b></div></div>';
  const rows = inv.lines.map((l,i) => '<tr><td>'+U.num(i+1)+'</td><td>'+esc(l.name)+(l.size?' · '+esc(l.size):'')+'</td>'
    + '<td class="n">'+n1(l.qty)+' '+esc(l.unit)+'</td><td class="n">'+f(l.price)+'</td><td class="n">'+f(l.price*l.qty)+'</td></tr>').join('');
  const totals = '<div class="tot"><div><span>جمع اقلام</span><b>'+f(inv.sub)+'</b></div>'
    + (inv.autoDisc ? '<div><span>تخفیف همکاری</span><b>−'+f(inv.autoDisc)+'</b></div>' : '')
    + (inv.disc ? '<div><span>تخفیف نقدی</span><b>−'+f(inv.disc)+'</b></div>' : '')
    + (o.vat ? '<div><span>مالیات ('+U.num(inv.vatRate==null?s.vat:inv.vatRate)+'٪)</span><b>'+f(inv.vat)+'</b></div>' : '')
    + '<div class="g"><span>مبلغ قابل پرداخت</span><b>'+U.money(inv.total)+'</b></div>'
    + (inv.payment==='cash'&&inv.received ? '<div><span>دریافتی نقد</span><b>'+f(inv.received)+'</b></div><div><span>باقیمانده</span><b>'+f(inv.change||0)+'</b></div>' : '')
    + '</div>';
  const chNote = ch ? '<div class="note" style="margin-top:8px">چک صیادی: '+U.say(ch.sayadi)+' · سررسید '+U.jalali(ch.due)+'</div>' : '';
  const retNote = (inv.returns||[]).length ? '<div class="note">مرجوعی جزئی: '+inv.returns.map(r=>U.jalaliShort(r.ts)+' ('+U.money(r.refund)+')').join(' · ')+'</div>' : '';
  return head(o,'فاکتور فروش'+(inv.partial?' (مرجوعی جزئی)':''),inv.no) + meta
    + '<table><thead><tr><th>#</th><th>شرح کالا و سایز</th><th class="n">تعداد</th><th class="n">فی (تومان)</th><th class="n">جمع کل</th></tr></thead><tbody>'+rows+'</tbody></table>'
    + (inv.note ? '<div class="note">شرح: '+esc(inv.note)+'</div>' : '') + totals + chNote + retNote
    + '<div class="ft">'+(o.footer?'<span>'+esc(s.footer)+'</span>':'<span></span>')+(o.barcode?'<div class="bc">'+bars(inv.no+inv.total)+'</div>':'')+'</div>'
    + (o.sign ? '<div class="sg"><div>امضای فروشنده</div><div>امضای خریدار</div></div>' : '');
}

function tableDoc(o, title, sub, cols, rows, stats) {
  const st = stats ? '<div class="stats">'+stats.map(x=>'<div><span>'+esc(x[0])+'</span><b>'+esc(x[1])+'</b></div>').join('')+'</div>' : '';
  const th = cols.map(c=>'<th'+(c.n?' class="n"':'')+'>'+esc(c.t)+'</th>').join('');
  const body = rows.length
    ? rows.map(r=>'<tr>'+r.map((c,i)=>'<td'+(cols[i]&&cols[i].n?' class="n"':'')+'>'+esc(c)+'</td>').join('')+'</tr>').join('')
    : '<tr><td colspan="'+cols.length+'">موردی یافت نشد</td></tr>';
  return head(o,title,sub)+st+'<table><thead><tr>'+th+'</tr></thead><tbody>'+body+'</tbody></table>'
    + '<div class="ft"><span>تهیه‌شده در '+U.jalaliFull(Date.now())+' · '+U.time(Date.now())+'</span></div>';
}

P.bodyHTML = (kind, data, o) => {
  if (kind === 'invoice') return invoiceDoc(data, o);
  if (kind === 'table') return tableDoc(o, data.title, data.sub, data.cols, data.rows, data.stats);     // جدول عمومی (گزارش‌های سود و زیان/فاکتورها)
  if (kind === 'sales') return tableDoc(o,'گزارش فروش',data.label,
    [{t:'شماره'},{t:'تاریخ'},{t:'خریدار'},{t:'تسویه'},{t:'مبلغ',n:1},{t:'وضعیت'}],
    data.rows.map(i=>[i.no,U.jalali(i.ts),i.customerName,U.payTx(i.payment),f(i.total),{final:'قطعی',returned:'برگشتی',cancelled:'لغو'}[i.status]]),
    [['جمع فروش',U.money(data.total)],['نقد/کارت',U.money(data.cash)],['چکی/نسیه',U.money(data.credit)],['سود ناخالص',U.money(data.profit)]]);
  if (kind === 'inventory') { const cs = S.can('cost'); return tableDoc(o,'گزارش موجودی انبار',cs?'ارزش کل: '+U.money(S.value()):U.num(S.state.products.length)+' قلم',
    [{t:'کد'},{t:'کالا'},{t:'موجودی',n:1},{t:'حداقل',n:1}].concat(cs?[{t:'قیمت خرید',n:1},{t:'ارزش',n:1}]:[]),
    S.state.products.map(p=>[p.code,p.name,n1(p.stock)+' '+p.unit,U.num(p.min)].concat(cs?[f(p.cost),f(p.stock*p.cost)]:[]))); }
  if (kind === 'checks') return tableDoc(o,'دفتر چک‌های صیادی',U.num(S.state.checks.length)+' فقره',
    [{t:'شناسه صیادی'},{t:'نوع'},{t:'طرف حساب'},{t:'بانک'},{t:'سررسید'},{t:'مبلغ',n:1},{t:'وضعیت'}],
    S.state.checks.slice().sort((a,b)=>a.due-b.due).map(c=>[U.say(c.sayadi),c.direction==='in'?'دریافتی':'پرداختی',c.party,c.bank,U.jalali(c.due),f(c.amount),U.chTx(c.status)]));
  const rows = S.state.customers.map(c=>[c.name,'مشتری',f(U.sum(S.fin().filter(i=>i.customerId===c.id),i=>i.total)),c.debt?f(c.debt)+' بدهکار':'تسویه'])
    .concat(S.state.suppliers.map(x=>[x.name,'تامین‌کننده',f(x.total),x.balance?f(x.balance)+' بستانکار':'تسویه']));
  return tableDoc(o,'گردش حساب طرف‌های معامله',U.jalali(Date.now()),[{t:'طرف حساب'},{t:'نوع'},{t:'جمع معاملات',n:1},{t:'مانده',n:1}],rows);
};

P.buildFull = (kind, data, o) => {
  const pap = PAPER[o.paper];
  return '<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8">'
    + '<link href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;700;900&display=swap" rel="stylesheet">'
    + '<style>@page{size:'+pap.w+'mm '+(pap.h?pap.h+'mm':'auto')+';margin:0}html,body{margin:0;padding:0}'
    + docCss(o,pap,null) + '</style></head><body>' + P.bodyHTML(kind,data,o) + '</body></html>';
};

P.defaults = () => ({ paper:S.state.settings.paper||'a4', zoom:.75, font:1, margin:12,
  logo:true, vat:true, sign:true, barcode:true, footer:true, color:false, copies:1 });

P.sendPrint = (kind, data, o) => {
  const w = window.open('', '_blank', 'width=900,height=760');
  if (!w) { UI.toast('مرورگر پنجرهٔ چاپ را مسدود کرد؛ اجازهٔ pop-up بدهید.', 'error'); return; }
  w.document.write(P.buildFull(kind, data, o));
  w.document.close();
  setTimeout(() => { try { w.focus(); w.print(); } catch (e) {} }, 600);
};

P.open = (kind, data, over) => {
  const o = Object.assign(P.defaults(), over || {});
  const toggles = [['logo','سربرگ فروشگاه'],['vat','ردیف مالیات'],['sign','محل امضا'],
    ['barcode','بارکد سند'],['footer','پاورقی'],['color','چاپ رنگی']]
    .map(x => '<label class="psr"><input type="checkbox" data-o="'+x[0]+'" '+(o[x[0]]?'checked':'')+'> '+x[1]+'</label>').join('');
  const paperOpts = Object.keys(PAPER).map(k => '<option value="'+k+'" '+(o.paper===k?'selected':'')+'>'+PAPER[k].t+'</option>').join('');

  UI.modal({
    title:'استودیوی چاپ', sub:'پیش‌نمایش زندهٔ سند — همان چیزی که چاپ می‌شود', size:'xl',
    body:'<div class="ps"><div class="psc"><h4>کاغذ و مقیاس</h4>'
      + '<div class="psr"><label>نوع کاغذ</label><select class="sel" id="pPaper" style="width:136px">'+paperOpts+'</select></div>'
      + '<div class="psr"><label>بزرگ‌نمایی</label><input type="range" id="pZoom" min="20" max="150" value="'+Math.round(o.zoom*100)+'"><span class="v" id="pZoomV">'+U.num(Math.round(o.zoom*100))+'٪</span></div>'
      + '<div class="psr"><label>اندازه قلم</label><input type="range" id="pFont" min="80" max="140" value="'+Math.round(o.font*100)+'"><span class="v" id="pFontV">'+U.num(Math.round(o.font*100))+'٪</span></div>'
      + '<div class="psr"><label>حاشیه mm</label><input type="range" id="pMargin" min="4" max="24" value="'+o.margin+'"><span class="v" id="pMarginV">'+U.num(o.margin)+'</span></div>'
      + '<div class="psr"><label>تعداد نسخه</label><div class="step"><button id="pMinus">'+U.icon('minus',13)+'</button><span id="pCopies">'+U.num(o.copies)+'</span><button id="pPlus">'+U.icon('plus',13)+'</button></div></div>'
      + '<h4>اجزای سند</h4>'+toggles+'<div class="hr"></div>'
      + '<div class="pacts"><button class="btn pri bl" id="pPrint">'+U.icon('print',16)+' چاپ سند</button>'
      + '<button class="btn bl" id="pHtml">'+U.icon('down',15)+' دانلود HTML</button>'
      + '<button class="btn gh bl" id="pReset">'+U.icon('refresh',15)+' بازگردانی تنظیمات</button></div>'
      + '</div><div class="psv"><div class="pdim" id="pdim"></div>'
      + '<div class="pst"><div class="pwrap" id="pWrap"><div class="paper" id="pPaperBox"><div id="prSheet"></div></div></div></div></div></div>',
    mount: (el, close) => {
      const sheet = el.querySelector('#prSheet');
      const box = el.querySelector('#pPaperBox');
      const wrap = el.querySelector('#pWrap');
      const dim = el.querySelector('#pdim');
      const st = document.createElement('style');
      document.head.appendChild(st);

      const draw = () => {
        const pap = PAPER[o.paper];
        st.textContent = docCss(o, pap, '#prSheet');
        sheet.innerHTML = P.bodyHTML(kind, data, o);
        const w = Math.round(pap.w * MM);
        box.style.width = w + 'px';
        box.style.transform = 'scale(' + o.zoom + ')';
        requestAnimationFrame(() => {
          const nat = sheet.scrollHeight;
          const min = pap.h ? Math.round(pap.h * MM) : 0;
          const h = Math.max(min, nat);
          box.style.height = h + 'px';
          wrap.style.width = Math.round(w * o.zoom) + 'px';
          wrap.style.height = Math.round(h * o.zoom) + 'px';
          dim.textContent = pap.t + ' · ' + U.num(pap.w) + (pap.h ? ' × ' + U.num(pap.h) : '') + ' میلی‌متر · ' + U.num(Math.round(o.zoom*100)) + '٪';
        });
      };
      /* موبایل: پیش‌نمایش خودکار با عرض صفحه جور می‌شود (تا کاربر خودش بزرگ‌نمایی را تغییر ندهد) */
      const fit = () => {
        if (!matchMedia('(max-width:900px)').matches || o.zoomUser) return;
        const avail = el.querySelector('.pst').clientWidth - 24, z = Math.max(.2, Math.min(1.5, avail / Math.round(PAPER[o.paper].w * MM)));
        o.zoom = Math.round(z * 100) / 100; el.querySelector('#pZoom').value = Math.round(o.zoom * 100); el.querySelector('#pZoomV').textContent = U.num(Math.round(o.zoom * 100)) + '٪';
      };
      fit(); draw();

      el.querySelector('#pPaper').onchange = e => { o.paper = e.target.value; fit(); draw(); };
      el.querySelector('#pZoom').oninput = e => { o.zoomUser = true; o.zoom = +e.target.value/100; el.querySelector('#pZoomV').textContent = U.num(+e.target.value)+'٪'; draw(); };
      el.querySelector('#pFont').oninput = e => { o.font = +e.target.value/100; el.querySelector('#pFontV').textContent = U.num(+e.target.value)+'٪'; draw(); };
      el.querySelector('#pMargin').oninput = e => { o.margin = +e.target.value; el.querySelector('#pMarginV').textContent = U.num(o.margin); draw(); };
      el.querySelector('#pPlus').onclick = () => { o.copies = Math.min(9,o.copies+1); el.querySelector('#pCopies').textContent = U.num(o.copies); };
      el.querySelector('#pMinus').onclick = () => { o.copies = Math.max(1,o.copies-1); el.querySelector('#pCopies').textContent = U.num(o.copies); };
      el.querySelectorAll('[data-o]').forEach(c => c.onchange = () => { o[c.dataset.o] = c.checked; draw(); });
      el.querySelector('#pReset').onclick = () => { close(); st.remove(); P.open(kind, data); };
      el.querySelector('#pHtml').onclick = () => {
        U.download((kind==='invoice'?data.no:'report')+'.html', P.buildFull(kind,data,o), 'text/html');
        UI.toast('فایل سند دانلود شد.','ok');
      };
      el.querySelector('#pPrint').onclick = () => {
        if (kind === 'invoice') S.commit(s2 => {
          const x = s2.invoices.find(i => i.id === data.id);
          if (x) { x.prints = (x.prints||0)+1; (x.history = x.history||[]).push({ts:Date.now(), action:'چاپ '+PAPER[o.paper].t}); }
        }, {});
        P.sendPrint(kind, data, o);
        if (o.copies > 1) UI.toast(U.num(o.copies)+' نسخه؛ تعداد را در پنجرهٔ چاپ تنظیم کنید.','info');
        TY.snd.play('ok');
      };

      const obs = new MutationObserver(() => {
        if (!document.body.contains(el)) { st.remove(); obs.disconnect(); }
      });
      obs.observe(document.body, { childList:true, subtree:true });
    }
  });
};

TY.pr = P;
})();