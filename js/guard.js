/* مخفی‌سازی بخش‌های بدون دسترسی: هر عنصر با data-perm="a" یا "a|b" (هرکدام) که کاربر جاری دسترسی‌اش را ندارد کاملاً مخفی می‌شود (نه غیرفعال).
   این فقط لایهٔ نمایش است؛ سرور همهٔ دسترسی‌ها را جداگانه کنترل می‌کند و داده‌ی بدون دسترسی را اصلاً نمی‌فرستد. */
(() => {
const S = TY.s;
const check = el => { el.hidden = !S.any(String(el.dataset.perm).split('|')); };
const scan = n => {
  if (n.nodeType !== 1) return;
  if (n.dataset && n.dataset.perm) check(n);
  n.querySelectorAll && n.querySelectorAll('[data-perm]').forEach(check);
};
const start = () => { scan(document.body); new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(scan))).observe(document.body, { childList: true, subtree: true }); };
TY.guard = scan;
if (document.body) start(); else addEventListener('DOMContentLoaded', start);
})();
