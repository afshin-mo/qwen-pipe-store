/* صفحه‌بندی: attach روی tbody (سمت کلاینت) و bar برای صفحه‌بندی سمت سرور */
(() => {
const U = TY.u, ST = {};
const P = TY.pg = {
  sizes: [25, 50, 100],
  get(key) { return ST[key] = ST[key] || { page: 1, size: 25, sig: null }; },
  /* نوار صفحه‌بندی؛ go(page,size) هنگام تغییر صدا زده می‌شود */
  bar(key, total, go) {
    const s = P.get(key), pages = Math.max(1, Math.ceil(total / s.size)); s.page = Math.min(Math.max(1, s.page), pages);
    const a = total ? (s.page - 1) * s.size + 1 : 0, b = Math.min(total, s.page * s.size), el = document.createElement('div');
    el.className = 'pgbar';
    el.innerHTML = '<span class="pgi">' + U.num(a) + '–' + U.num(b) + ' از ' + U.num(total) + '</span><div class="pgc">'
      + '<button class="btn" data-g="1" ' + (s.page <= 1 ? 'disabled' : '') + '>اول</button><button class="btn" data-g="' + (s.page - 1) + '" ' + (s.page <= 1 ? 'disabled' : '') + '>قبلی</button>'
      + '<span class="pgn">صفحه ' + U.num(s.page) + ' از ' + U.num(pages) + '</span>'
      + '<button class="btn" data-g="' + (s.page + 1) + '" ' + (s.page >= pages ? 'disabled' : '') + '>بعدی</button><button class="btn" data-g="' + pages + '" ' + (s.page >= pages ? 'disabled' : '') + '>آخر</button></div>'
      + '<select class="sel pgs" aria-label="تعداد در صفحه">' + P.sizes.map(n => '<option value="' + n + '" ' + (n === s.size ? 'selected' : '') + '>' + U.num(n) + ' ردیف</option>').join('') + '</select>';
    el.querySelectorAll('[data-g]').forEach(x => x.onclick = () => { s.page = +x.dataset.g; go(s.page, s.size); });
    el.querySelector('.pgs').onchange = e => { s.size = +e.target.value; s.page = 1; go(1, s.size); };
    return el;
  },
  /* روی ردیف‌های یک tbody: ردیف‌های بیرون از صفحهٔ جاری مخفی می‌شوند */
  attach(tbody, key) {
    if (!tbody) return;
    const host = tbody.closest('.tw') || tbody.closest('table'), old = host.nextElementSibling;
    if (old && old.classList.contains('pgbar')) old.remove();
    const rows = Array.from(tbody.rows), s = P.get(key), sig = rows.length;
    if (s.sig !== sig) { s.sig = sig; s.page = 1; }                     // فیلتر/جستجو یا تعداد عوض شد → صفحهٔ اول
    const draw = () => {
      const from = (s.page - 1) * s.size; rows.forEach((r, i) => { r.hidden = i < from || i >= from + s.size; });
      const prev = host.nextElementSibling; if (prev && prev.classList.contains('pgbar')) prev.remove();
      if (rows.length > P.sizes[0]) { const bar = P.bar(key, rows.length, () => draw()); host.after(bar); }
    };
    draw();
  }
};
})();
