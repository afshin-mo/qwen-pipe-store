/* تاسیسات‌یار — Service Worker: فقط فایل‌های رابط کش می‌شوند تا هنگام قطع اینترنت برنامه باز شود.
   درخواست‌های /api هرگز کش نمی‌شوند (داده همیشه از سرور یا از صف آفلاین می‌آید). */
const V = 'ty-shell-v1';
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(V);
    try { const r = await fetch('/', { cache: 'reload' }); const t = await r.clone().text(); await c.put('/', r);
      const urls = [...t.matchAll(/(?:href|src)="([^"]+\.(?:css|js))"/g)].map(m => m[1]).filter(u => !/^https?:/.test(u)); urls.push('/js/vendor/xlsx.full.min.js','/css/polish.css'); await Promise.all(urls.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {}))); } catch (e) {}
    self.skipWaiting();
  })());
});
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== V) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.pathname.startsWith('/api/')) return;
  const isFont = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (u.origin !== location.origin && !isFont) return;
  e.respondWith((async () => {
    const c = await caches.open(V);
    try { const res = await fetch(r); if (res.ok || res.type === 'opaque') c.put(r.mode === 'navigate' ? '/' : r, res.clone()); return res; }        // شبکه اول: به‌روزرسانی‌ها فوراً می‌رسند
    catch (err) { return (await c.match(r.mode === 'navigate' ? '/' : r, { ignoreSearch: r.mode === 'navigate' })) || Response.error(); }
  })());
});
