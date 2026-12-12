/* لایهٔ رابط: مودال/دراور/شیت مستقل + توست + صدا */
(() => {
const U = TY.u, UI = {}, L = [];
const lock = () => document.body.classList.add('lock');
const unlock = () => { if (!L.length) document.body.classList.remove('lock'); };

function makeLayer(cls, inner, onMount) {
  const ov = document.createElement('div');
  ov.className = cls;
  ov.innerHTML = inner;
  document.body.appendChild(ov);
  
  const layer = { ov, close: null, onClose: null };
  const close = () => {
    const i = L.indexOf(layer);
    if (i < 0) return;                    // جلوگیری از بستن دوباره
    L.splice(i, 1);
    ov.remove();
    unlock();
    if (layer.onClose) { const f = layer.onClose; layer.onClose = null; f(); }
  };
  layer.close = close;
  L.push(layer);
  lock();

  ov.addEventListener('mousedown', e => { if (e.target === ov) layer.close(); });
  const x = ov.querySelector('[data-x]');
  if (x) x.onclick = () => layer.close();

  // کل لایه (شامل بدنه و فوتر) به mount داده می‌شود تا دکمه‌های فوتر هم پیدا شوند
  if (onMount) onMount(ov, close, layer);

  return { el: ov, close, layer };
}

UI.anyOpen = () => L.length > 0;
UI.closeTop = () => { if (L.length) L[L.length - 1].close(); };
UI.closeAll = () => { L.slice().forEach(l => l.close()); };

UI.modal = (o = {}) => {
  const h = makeLayer('ov',
    '<div class="md ' + (o.size || '') + '">'
    + '<div class="mh"><div style="flex:1"><div class="mt">' + U.esc(o.title || '') + '</div>'
    + (o.sub ? '<div class="ms">' + U.esc(o.sub) + '</div>' : '') + '</div>'
    + '<button class="ib s" data-x aria-label="بستن">' + U.icon('x', 14) + '</button></div>'
    + '<div class="mb">' + (o.body || '') + '</div>'
    + (o.foot ? '<div class="mf">' + o.foot + '</div>' : '')
    + '</div>',
    (contentEl, close, layer) => { if (o.mount) o.mount(contentEl, close, layer); });

  const first = h.el.querySelector('[autofocus]') || h.el.querySelector('.mb input,.mb select,.mf button');
  if (first) setTimeout(() => first.focus(), 30);
  TY.snd.play('open');
  return h;
};

UI.confirm = (o = {}) => new Promise(res => {
  let done = false;
  const fin = v => { if (!done) { done = true; res(v); } };
  const dan = o.danger !== false;
  UI.modal({
    title: o.title || 'تأیید عملیات', size: 's',
    body: '<div class="cfm ' + (dan ? '' : 'i') + '">' + U.icon(dan ? 'alert' : 'info', 24) + '</div>'
        + '<p style="font-size:13px">' + (o.msg || '') + '</p>',
    foot: '<button class="btn ' + (dan ? 'dan' : 'pri') + '" data-ok>' + U.esc(o.ok || 'تأیید') + '</button>'
        + '<button class="btn gh" data-no>انصراف</button>',
    mount: (el, close, layer) => {
      el.querySelector('[data-ok]').onclick = () => { fin(true); close(); };
      el.querySelector('[data-no]').onclick = () => close();
      layer.onClose = () => fin(false);   // بستن با Esc / ضربه روی پس‌زمینه / ضربدر = انصراف
    }
  });
});

UI.drawer = (o = {}) => {
  const h = makeLayer('dov',
    '<aside class="dw"><div class="dh"><div style="flex:1"><div class="mt">' + U.esc(o.title || '') + '</div>'
    + (o.sub ? '<div class="ms">' + o.sub + '</div>' : '') + '</div>'
    + '<button class="ib s" data-x>' + U.icon('x', 14) + '</button></div>'
    + '<div class="db">' + (o.body || '') + '</div>'
    + (o.foot ? '<div class="df">' + o.foot + '</div>' : '') + '</aside>',
    (contentEl, close, layer) => { if (o.mount) o.mount(contentEl, close, layer); });
  TY.snd.play('open');
  return h;
};

UI.sheet = (html, mount) => makeLayer('shov',
  '<div class="sh"><div class="shg"></div>' + html + '</div>',
  (ov, close) => { if (mount) mount(ov, close); });

UI.toast = (msg, type = 'ok', act = null) => {
  const root = U.$('#toasts');
  while (root.children.length >= 4) root.firstElementChild.remove();
  const t = document.createElement('div');
  t.className = 'tt ' + type;
  const ic = { ok:'check', error:'alert', warn:'alert', info:'info' }[type] || 'info';
  const dur = act ? 8000 : 4000;
  t.innerHTML = U.icon(ic, 17) + '<span style="flex:1">' + U.esc(msg) + '</span>'
    + (act ? '<button class="tta">' + U.esc(act.label) + '</button>' : '')
    + '<button class="ib s" style="border:0" data-x>' + U.icon('x', 12) + '</button>'
    + '<div class="ttb" style="animation-duration:' + dur + 'ms"></div>';
  root.appendChild(t);
  const kill = () => { t.classList.add('out'); setTimeout(() => t.remove(), 190); };
  const tm = setTimeout(kill, dur);
  t.querySelector('[data-x]').onclick = () => { clearTimeout(tm); kill(); };
  if (act) t.querySelector('.tta').onclick = () => { clearTimeout(tm); kill(); act.fn(); };
};

UI.money = root => U.$$('.money', root).forEach(i => {
  i.setAttribute('inputmode', 'numeric');
  i.addEventListener('input', () => {
    const v = U.pi(i.value);
    i.value = v ? U.fmt(v) : '';
    try { i.setSelectionRange(i.value.length, i.value.length); } catch (e) {}
  });
});

const SND = { ctx: null };
SND.play = n => {
  const st = TY.s.state;
  if (!st || !st.settings.sound) return;
  try {
    SND.ctx = SND.ctx || new (window.AudioContext || window.webkitAudioContext)();
    const c = SND.ctx;
    if (c.state === 'suspended') c.resume();
    const tone = (f, d, ty, at, v) => {
      const o = c.createOscillator(), g = c.createGain();
      o.type = ty; o.frequency.value = f; o.connect(g); g.connect(c.destination);
      const s = c.currentTime + at;
      g.gain.setValueAtTime(0, s);
      g.gain.linearRampToValueAtTime(v, s + .012);
      g.gain.exponentialRampToValueAtTime(.0001, s + d);
      o.start(s); o.stop(s + d + .05);
    };
    if (n === 'add') tone(880, .08, 'square', 0, .04);
    else if (n === 'ok') { tone(660, .11, 'sine', 0, .05); tone(990, .15, 'sine', .08, .05); }
    else if (n === 'error') tone(150, .17, 'sawtooth', 0, .05);
    else if (n === 'valve') { tone(190, .07, 'triangle', 0, .05); tone(95, .09, 'sine', .03, .04); }
    else if (n === 'click') tone(1150, .035, 'triangle', 0, .03);
    else if (n === 'open') tone(520, .05, 'sine', 0, .025);
  } catch (e) {}
};

TY.ui = UI;
TY.snd = SND;
})();