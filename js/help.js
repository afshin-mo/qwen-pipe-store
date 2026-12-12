/* راهنمای کیبورد — جدول با ستون ثابت کلید */
(() => {
const U = TY.u, UI = TY.ui, H = {};
const ROWS = [
 ['ناوبری','جابه‌جایی بین صفحات',['Alt','1..9']],
 ['ناوبری','جمع/باز کردن منوی کناری',['Ctrl','B']],
 ['ناوبری','جستجوی سراسری',['Ctrl','K']],
 ['ناوبری','بستن پنجره‌ها',['Esc']],
 ['صندوق','رفتن به جستجوی کالا',['F2']],
 ['صندوق','جستجوی سریع کالا',['/']],
 ['صندوق','حرکت بین کالاها',['↑ ↓ ← →']],
 ['صندوق','افزودن کالا به سبد',['Enter']],
 ['صندوق','تغییر نرخ همکار/آزاد',['F4']],
 ['صندوق','ثبت و پیش‌نمایش فاکتور',['F9']],
 ['صندوق','خالی کردن سبد',['Del']],
 ['عمومی','افزودن کالای جدید',['Alt','N']],
 ['عمومی','مرکز چاپ گزارش',['F8']],
 ['عمومی','همین راهنما',['F1']]
];
H.open = () => {
  if (UI.anyOpen()) return;
  let rows = '', last = '';
  ROWS.forEach(r => {
    const g = r[0], d = r[1], k = r[2];
    if (g !== last) { rows += '<tr class="grp"><td colspan="2">' + U.esc(g) + '</td></tr>'; last = g; }
    const keys = k.map((x, i) => (i ? '<span class="plus">+</span>' : '') + '<span class="kc">' + U.esc(x) + '</span>').join('');
    rows += '<tr class="r" data-t="' + U.esc(U.norm(d + ' ' + k.join(' ') + ' ' + g)) + '">'
          + '<td>' + U.esc(d) + '</td><td><span class="keys">' + keys + '</span></td></tr>';
  });
  UI.modal({
    title: 'راهنمای کیبورد', sub: 'همهٔ میانبرها در یک نگاه', size: 'l',
    body: '<input class="kgq" id="kgQ" placeholder="جستجو… مثلاً چاپ، سبد، F9" autofocus>'
        + '<table class="kgt"><tbody>' + rows + '</tbody></table>'
        + '<p class="kgn">میانبرهای تک‌کلیدی هنگام تایپ در کادرها غیرفعال‌اند.</p>',
    mount: el => {
      const q = el.querySelector('#kgQ');
      q.oninput = () => {
        const v = U.norm(q.value);
        el.querySelectorAll('.r').forEach(r => { r.hidden = v && r.dataset.t.indexOf(v) < 0; });
        el.querySelectorAll('.grp').forEach(g => {
          let n = g.nextElementSibling, any = false;
          while (n && !n.classList.contains('grp')) {
            if (n.classList.contains('r') && !n.hidden) any = true;
            n = n.nextElementSibling;
          }
          g.hidden = !any;
        });
      };
    }
  });
};
TY.help = H;
})();