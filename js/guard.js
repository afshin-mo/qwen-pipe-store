/* مخفی‌سازی بخش‌های بدون دسترسی: هر عنصر با data-perm="a" یا "a|b" (هرکدام) که کاربر جاری دسترسی‌اش را ندارد کاملاً مخفی می‌شود (نه غیرفعال).
   این فقط لایهٔ نمایش است؛ سرور همهٔ دسترسی‌ها را جداگانه کنترل می‌کند و داده‌ی بدون دسترسی را اصلاً نمی‌فرستد. */
(() => {
const S = TY.s;
const check = el => {
  const okP = !el.dataset.perm || S.any(String(el.dataset.perm).split('|')), okF = !el.dataset.feature || String(el.dataset.feature).split('|').some(f => S.feat(f));
  el.hidden = !(okP && okF);                                  // data-perm (دسترسی کاربر) و data-feature (قابلیت فعال فروشگاه) — هر دو باید برقرار باشد
};
const scan = n => {
  if (n.nodeType !== 1) return;
  if (n.dataset && (n.dataset.perm || n.dataset.feature)) check(n);
  n.querySelectorAll && n.querySelectorAll('[data-perm],[data-feature]').forEach(check);
};
const start = () => { scan(document.body); new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(scan))).observe(document.body, { childList: true, subtree: true }); };
TY.guard = scan;
if (document.body) start(); else addEventListener('DOMContentLoaded', start);
})();
