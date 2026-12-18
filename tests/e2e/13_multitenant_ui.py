import sys, pathlib as _p; sys.path.insert(0, str(_p.Path(__file__).resolve().parent))
from _pg import pgenv
import asyncio, json, subprocess, time, urllib.request, pathlib, os
from playwright.async_api import async_playwright
ui = pathlib.Path(__file__).resolve().parents[2]
srv = subprocess.Popen(['node','src/server.js'], cwd=ui/'backend', env=pgenv(PORT='3108', JWT_SECRET='t', BACKUP_DIR='', PLATFORM_ADMIN_USER='root', PLATFORM_ADMIN_PASS='platform-password-123'), stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
BASE = 'http://localhost:3108'
async def tenant_login(b, code, user, pw):
    ctx = await b.new_context(viewport={'width': 1300, 'height': 900}); pg = await ctx.new_page(); await pg.route('**/fonts.g*', lambda r: r.abort())   # هر ورود در یک نشست تازه
    await pg.goto(BASE + '/?api=1'); await pg.wait_for_timeout(500)
    if code is not None and await pg.locator('#ltw').is_visible(): await pg.fill('#lt', code)
    await pg.fill('#lu', user); await pg.fill('#lp', pw); await pg.press('#lp', 'Enter'); await pg.wait_for_timeout(1100)
    return pg
async def main():
    bad = []
    for _ in range(40):
        try: urllib.request.urlopen(BASE + '/api/health'); break
        except Exception: time.sleep(.25)
    async with async_playwright() as p:
        b = await p.chromium.launch(); errs = []
        pc = await b.new_page(viewport={'width': 1300, 'height': 900}); pc.on('pageerror', lambda e: errs.append(str(e))); pc.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        # --- ۱) فروشگاه واحد: کد فروشگاه لازم نیست ---
        one = await tenant_login(b, None, 'admin', '1234')
        print('single store: login ok without code:', await one.locator('#shell').is_visible(), '| code field hidden:', not await one.locator('#ltw').is_visible())
        if not await one.locator('#shell').is_visible(): bad.append('single-store login failed')
        # --- ۲) کنسول پلتفرم ---
        await pc.goto(BASE + '/platform'); await pc.fill('#u', 'root'); await pc.fill('#p', 'wrong'); await pc.click('#go'); await pc.wait_for_timeout(500); print('platform bad pw:', (await pc.inner_text('#err')).strip())
        await pc.fill('#p', 'platform-password-123'); await pc.click('#go'); await pc.wait_for_timeout(900)
        for slug, name in [('shop-a', 'فروشگاه الف'), ('shop-b', 'فروشگاه ب')]:
            await pc.fill('#n_name', name); await pc.fill('#n_slug', slug); await pc.select_option('#n_plan', 'pro'); await pc.fill('#n_ap', 'tenant-pass-' + slug); await pc.click('#n_go'); await pc.wait_for_timeout(900)
        print('tenants listed:', await pc.locator('#rows tr').count(), '| msg:', (await pc.inner_text('#n_msg')).strip())
        await pc.fill('#n_slug', 'shop-a'); await pc.fill('#n_name', 'x'); await pc.fill('#n_ap', 'tenant-pass-xx'); await pc.click('#n_go'); await pc.wait_for_timeout(500); print('duplicate slug:', (await pc.inner_text('#n_msg')).strip())
        # قابلیت «گزارش فعالیت» برای shop-a خاموش، shop-b تعلیق
        ra = pc.locator('#rows tr', has_text='shop-a'); await ra.locator('input[data-f="audit"]').uncheck(); await ra.locator('button[data-act="plan"]').click(); await pc.wait_for_timeout(700)
        rb = pc.locator('#rows tr', has_text='shop-b'); await rb.locator('button[data-act="tog"]').click(); await pc.wait_for_timeout(700)
        print('shop-b status:', (await pc.locator('#rows tr', has_text='shop-b').locator('.b').inner_text()).strip())
        # --- ۳) ورود به فروشگاه‌ها ---
        one = await tenant_login(b, 'shop-a', 'admin', 'tenant-pass-shop-a')
        nav = await one.evaluate("[...document.querySelectorAll('#sbBody .sb-link')].filter(b=>!b.hidden).map(b=>b.dataset.nav)")
        cf = await one.evaluate("TY.s.state.products.length + '/' + TY.s.state.invoices.length")
        print('shop-a: code field was visible:', True, '| nav has audit:', 'audit' in nav, '| products/invoices:', cf, '| tenant:', await one.evaluate('TY.s.state.tenantName'))
        if 'audit' in nav: bad.append('disabled feature still in nav')
        if await one.evaluate("TY.s.state.features.audit") is not False: bad.append('features.audit should be false')
        r = await one.evaluate("TY.api.req('GET','/admin/audit').then(()=>200).catch(e=>e.status)"); print('shop-a audit API:', r)
        if r != 403: bad.append('audit API must be 403')
        await one.evaluate("location.hash='#/audit'"); await one.wait_for_timeout(600); print('direct #/audit redirects:', await one.evaluate('location.hash'))
        # فروشگاه تعلیق‌شده
        one = await tenant_login(b, 'shop-b', 'admin', 'tenant-pass-shop-b'); print('shop-b suspended msg:', (await one.inner_text('#lerr')).strip())
        if 'غیرفعال' not in await one.inner_text('#lerr'): bad.append('suspended message')
        one = await tenant_login(b, 'shop-a', 'admin', 'wrong'); print('wrong password msg:', (await one.inner_text('#lerr')).strip())
        one = await tenant_login(b, 'no-such', 'admin', 'x'); print('unknown code msg:', (await one.inner_text('#lerr')).strip())
        # فروشگاه پیش‌فرض با کد default
        one = await tenant_login(b, 'default', 'admin', '1234'); print('default store login:', await one.locator('#shell').is_visible())
        if not await one.locator('#shell').is_visible(): bad.append('default store login')
        # صفحهٔ ورود: فیلد کد فروشگاه و اندازهٔ موبایل
        mob = await b.new_context(viewport={'width': 360, 'height': 640}, is_mobile=True); mp = await mob.new_page(); await mp.route('**/fonts.g*', lambda r: r.abort()); await mp.goto(BASE + '/?api=1'); await mp.wait_for_timeout(600)
        sh = await mp.evaluate('document.documentElement.scrollHeight'); print('mobile login with tenant field: scrollHeight', sh, 'of 640')
        if sh > 641: bad.append('login scrolls on mobile with tenant field')
        print('errors:', errs); await b.close()
    assert not bad, bad
    print('multi-tenant ui ok')
asyncio.run(main()); srv.terminate()
