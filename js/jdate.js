/* انتخابگر تاریخ شمسی: هر <input type="date"> را خودکار به انتخابگر شمسی تبدیل می‌کند.
   مقدار اصلی همچنان ISO میلادی (YYYY-MM-DD) است؛ بقیهٔ کد بدون تغییر از .value و رویدادها استفاده می‌کند. */
(() => {
const div = (a, b) => ~~(a / b), mod = (a, b) => a - ~~(a / b) * b;
const BR = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];
function jalCal(jy) {
  let gy = jy + 621, leapJ = -14, jp = BR[0], jm, jump = 0, n, i;
  for (i = 1; i < BR.length; i++) { jm = BR[i]; jump = jm - jp; if (jy < jm) break; leapJ += div(jump, 33) * 8 + div(mod(jump, 33), 4); jp = jm; }
  n = jy - jp; leapJ += div(n, 33) * 8 + div(mod(n, 33) + 3, 4); if (mod(jump, 33) === 4 && jump - n === 4) leapJ++;
  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150, march = 20 + leapJ - leapG;
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  let leap = mod(mod(n + 1, 33) - 1, 4); if (leap === -1) leap = 4;
  return { leap, gy, march };
}
const g2d = (gy, gm, gd) => { let d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408; return d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752; };
const d2g = jdn => { let j = 4 * jdn + 139361631; j += div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908; const i = div(mod(j, 1461), 4) * 5 + 308, gd = div(mod(i, 153), 5) + 1, gm = mod(div(i, 153), 12) + 1; return { gy: div(j, 1461) - 100100 + div(8 - gm, 6), gm, gd }; };
const j2d = (jy, jm, jd) => { const r = jalCal(jy); return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1; };
const d2j = jdn => {
  const g = d2g(jdn); let jy = g.gy - 621; const r = jalCal(jy), j1 = g2d(g.gy, 3, r.march); let k = jdn - j1;
  if (k >= 0) { if (k <= 185) return { jy, jm: 1 + div(k, 31), jd: mod(k, 31) + 1 }; k -= 186; }
  else { jy--; k += 179; if (r.leap === 1) k++; }
  return { jy, jm: 7 + div(k, 30), jd: mod(k, 30) + 1 };
};
const J = { toJ: (gy, gm, gd) => d2j(g2d(gy, gm, gd)), toG: (jy, jm, jd) => d2g(j2d(jy, jm, jd)), leap: jy => jalCal(jy).leap === 0,
  len: (jy, jm) => jm <= 6 ? 31 : jm <= 11 ? 30 : (jalCal(jy).leap === 0 ? 30 : 29) };
TY.jd = J;
J.MN = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
const MN = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'], WD = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];
const fa = s => String(s).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]), p2 = n => String(n).padStart(2, '0');
const iso = (y, m, d) => y + '-' + p2(m) + '-' + p2(d);
const parse = v => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ''); return m ? { gy: +m[1], gm: +m[2], gd: +m[3] } : null; };
const show = v => { const g = parse(v); if (!g) return ''; const j = J.toJ(g.gy, g.gm, g.gd); return fa(j.jy + '/' + p2(j.jm) + '/' + p2(j.jd)); };

let pop = null;
const close = () => { if (pop) { pop.el.remove(); document.removeEventListener('mousedown', pop.out, true); document.removeEventListener('keydown', pop.key, true); pop = null; } };
function open(inp, view) {
  close();
  const cur = parse(inp.value), now = new Date(), t = J.toJ(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const sel = cur ? J.toJ(cur.gy, cur.gm, cur.gd) : null; let vy = (sel || t).jy, vm = (sel || t).jm;
  const min = inp.min || '', max = inp.max || '';
  const el = document.createElement('div'); el.className = 'jdp'; el.dir = 'rtl';
  const draw = () => {
    const first = d2g(j2d(vy, vm, 1)), wd = (new Date(first.gy, first.gm - 1, first.gd).getDay() + 1) % 7, len = J.len(vy, vm);
    let cells = ''; for (let i = 0; i < wd; i++) cells += '<i></i>';
    for (let d = 1; d <= len; d++) {
      const g = J.toG(vy, vm, d), v = iso(g.gy, g.gm, g.gd), off = (min && v < min) || (max && v > max);
      cells += '<button type="button" data-v="' + v + '" ' + (off ? 'disabled' : '') + ' class="' + (sel && sel.jy === vy && sel.jm === vm && sel.jd === d ? 'on ' : '') + (t.jy === vy && t.jm === vm && t.jd === d ? 'td' : '') + '">' + fa(d) + '</button>';
    }
    el.innerHTML = '<div class="jh"><button type="button" data-n="1" aria-label="ماه بعد">‹</button><b>' + MN[vm - 1] + ' ' + fa(vy) + '</b><button type="button" data-n="-1" aria-label="ماه قبل">›</button></div>'
      + '<div class="jw">' + WD.map(x => '<span>' + x + '</span>').join('') + '</div><div class="jg">' + cells + '</div>'
      + '<div class="jf"><button type="button" data-today>امروز</button>' + (inp.required ? '' : '<button type="button" data-clear>پاک کردن</button>') + '</div>';
  };
  const pick = v => { inp.value = v; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); close(); view.focus(); };
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.n) { vm += +b.dataset.n; if (vm > 12) { vm = 1; vy++; } if (vm < 1) { vm = 12; vy--; } draw(); }
    else if (b.dataset.v) pick(b.dataset.v);
    else if ('today' in b.dataset) { const g = now; pick(iso(g.getFullYear(), g.getMonth() + 1, g.getDate())); }
    else if ('clear' in b.dataset) pick('');
  });
  draw(); document.body.appendChild(el);
  const r = view.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
  let top = r.bottom + 6, left = r.right - w; if (top + h > innerHeight - 8) top = Math.max(8, r.top - h - 6); left = Math.min(Math.max(8, left), innerWidth - w - 8);
  el.style.top = top + 'px'; el.style.left = left + 'px';
  pop = { el, out: e => { if (!el.contains(e.target) && e.target !== view) close(); }, key: e => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(); view.focus(); } } };
  document.addEventListener('mousedown', pop.out, true); document.addEventListener('keydown', pop.key, true);
}

const nativeValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
function enhance(inp) {
  if (inp.dataset.jd) return; inp.dataset.jd = '1';
  const view = document.createElement('input'); view.type = 'text'; view.readOnly = true; view.className = inp.className + ' jdv'; view.placeholder = 'انتخاب تاریخ';
  view.setAttribute('inputmode', 'none'); view.style.cursor = 'pointer';
  const sync = () => { view.value = show(nativeValue.get.call(inp)); };
  Object.defineProperty(inp, 'value', { get() { return nativeValue.get.call(inp); }, set(v) { nativeValue.set.call(inp, v); sync(); }, configurable: true });
  inp.style.display = 'none'; inp.after(view); sync();
  view.addEventListener('click', () => open(inp, view));
  view.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') { e.preventDefault(); open(inp, view); } });
}
const scan = n => { if (n.nodeType !== 1) return; if (n.matches && n.matches('input[type=date]')) enhance(n); n.querySelectorAll && n.querySelectorAll('input[type=date]').forEach(enhance); };
const start = () => { scan(document.body); new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(scan))).observe(document.body, { childList: true, subtree: true }); };
if (document.body) start(); else addEventListener('DOMContentLoaded', start);
})();
