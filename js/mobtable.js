/* موبایل: هر جدول صفحه به کارت تبدیل می‌شود (ستون‌ها به‌صورت «برچسب: مقدار»)، بدون اسکرول افقی.
   عمومی است: هر <table class="tb"> داخل #page که سرستون دارد، خودکار پوشش داده می‌شود؛ جدول انبار کارت اختصاصی خودش را دارد (#wbody)؛
   برای کنار گذاشتن یک جدول: data-nocard روی <table>. روی دسکتاپ هیچ تغییری نمی‌دهد. */
(() => {
const U = TY.u, mq = matchMedia('(max-width:700px)');
const clean = t => t.replace(/[▲▼↕]/g, '').replace(/\s+/g, ' ').trim();
const NOLABEL = /^(عملیات|اقدام|عمل|)$/;
function enhance(t) {
  if (t.hasAttribute('data-nocard') || t.querySelector('#wbody') || t.id === 'wbody') return;
  const hr = t.tHead && t.tHead.rows[t.tHead.rows.length - 1]; if (!hr) return;
  const heads = [...hr.cells].map(c => clean(c.textContent));
  t.classList.add('rc');
  [...t.tBodies].forEach(tb => [...tb.rows].forEach(tr => {
    const cs = [...tr.cells];
    if (cs.length !== heads.length || cs.some(c => c.colSpan > 1)) { cs.forEach(c => c.removeAttribute('data-l')); return; }          // ردیف خالی/جمع‌بندی
    cs.forEach((c, i) => { const h = heads[i]; if (i === 0 || NOLABEL.test(h) || c.querySelector('input[type=checkbox]') && !clean(c.textContent)) c.removeAttribute('data-l'); else c.setAttribute('data-l', h); });
  }));
}
function strip() { document.querySelectorAll('table.rc').forEach(t => { t.classList.remove('rc'); t.querySelectorAll('[data-l]').forEach(c => c.removeAttribute('data-l')); }); }
let raf = 0;
const run = () => { raf = 0; if (!mq.matches) return strip(); document.querySelectorAll('#page table.tb').forEach(enhance); };
const queue = () => { if (!raf) raf = requestAnimationFrame(run); };
const page = document.getElementById('page');
if (page) new MutationObserver(queue).observe(page, { childList: true, subtree: true });
mq.addEventListener('change', queue); queue();
TY.mobtable = { run };
})();
