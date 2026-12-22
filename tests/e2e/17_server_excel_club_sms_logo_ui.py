"""حالت سرور: ورود اکسل با اعتبارسنجی سرور، گزارش باشگاه، داشبورد چک، تنظیمات پیامک (کلید پنهان)، لوگو."""
import sys, pathlib as _p; sys.path.insert(0, str(_p.Path(__file__).resolve().parent))
from _pg import pgenv
import asyncio, json, subprocess, time, urllib.request, pathlib, os, tempfile, base64
from playwright.async_api import async_playwright
ui = pathlib.Path(__file__).resolve().parents[2]
srv = subprocess.Popen(['node','src/server.js'], cwd=ui/'backend', env=pgenv(PORT='3117', JWT_SECRET='t', BACKUP_DIR=''), stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
BASE = 'http://localhost:3117'
def call(m, p, b=None, t=None):
    r = urllib.request.Request(BASE+p, method=m, data=json.dumps(b).encode() if b is not None else None, headers={'content-type':'application/json', **({'authorization':'Bearer '+t} if t else {})})
    with urllib.request.urlopen(r) as x: return json.loads(x.read())
async def main():
    errs = []
    for _ in range(40):
        try: urllib.request.urlopen(BASE+'/api/health'); break
        except Exception: time.sleep(.25)
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width':1400,'height':900}, accept_downloads=True); pg = await ctx.new_page()
        pg.on('pageerror', lambda e: errs.append(str(e))); await pg.route('**/fonts.g*', lambda r: r.abort())
        await pg.goto('file://'+str(ui/'index.html')); seed = await pg.evaluate('TY.seed()')
        tok = call('POST','/api/auth/login',{'username':'admin','password':'1234'})['token']; call('POST','/api/admin/import', seed, tok)
        await pg.goto(BASE+'/?api=1'); await pg.wait_for_timeout(500)
        await pg.fill('#lu','admin'); await pg.fill('#lp','1234'); await pg.press('#lp','Enter'); await pg.wait_for_timeout(1500)
        # ---- اکسل (سرور)
        await pg.evaluate("location.hash='#/excel'"); await pg.wait_for_timeout(600)
        await pg.click('[data-k="customers"]'); await pg.wait_for_timeout(300)
        data = await pg.evaluate("""async () => { const x = await new Promise(ok=>{const s=document.createElement('script');s.src='js/vendor/xlsx.full.min.js';s.onload=()=>ok(window.XLSX);document.head.appendChild(s)});
          const ws = x.utils.json_to_sheet([{'نام مشتری':'مهندس اکسلی','تلفن همراه':'۰۹۱۲۱۱۱۲۲۲۲','درصد تخفیف':4},{'نام مشتری':'تلفن بد','تلفن همراه':'12'}]);
          const wb = x.utils.book_new(); x.utils.book_append_sheet(wb, ws, 'S'); return Array.from(new Uint8Array(x.write(wb,{type:'array',bookType:'xlsx'}))); }""")
        f = os.path.join(tempfile.gettempdir(), 'c.xlsx'); open(f,'wb').write(bytes(data)); await pg.set_input_files('#xFile', f); await pg.wait_for_timeout(1200)
        t = await pg.inner_text('#xlRoot'); assert 'شمارهٔ تلفن معتبر نیست' in t, t[:300]
        n0 = await pg.evaluate("TY.s.state.customers.length"); await pg.click('#xCommit'); await pg.wait_for_timeout(300); await pg.click('[data-ok], .modal .btn.pri'); await pg.wait_for_timeout(1500)
        n1 = await pg.evaluate("TY.s.state.customers.length"); print('customers', n0, '->', n1); assert n1 == n0 + 1
        assert await pg.evaluate("TY.s.state.customers.some(c=>c.phone==='09121112222')")
        # ---- باشگاه
        await pg.evaluate("location.hash='#/club'"); await pg.wait_for_timeout(700)
        rows = await pg.locator('.clubrow').count(); print('club rows', rows); assert rows >= 3
        await pg.locator('[data-o]').first.click(); await pg.wait_for_timeout(300); assert await pg.locator('.clubdet').count() == 1
        await pg.screenshot(path='/tmp/e/club.png')
        # ---- داشبورد چک
        await pg.evaluate("location.hash='#/accounting'"); await pg.wait_for_timeout(700); assert await pg.locator('#ckBoard').count() == 1; await pg.screenshot(path='/tmp/e/checks.png')
        # ---- تنظیمات: پیامک + لوگو
        await pg.evaluate("location.hash='#/settings'"); await pg.wait_for_timeout(1000)
        await pg.click('.snv[data-tab="sms"]'); await pg.wait_for_timeout(300)
        assert await pg.locator('#smsCard').count() == 1, 'کارت پیامک نیست'
        await pg.select_option('#smP','kavenegar'); await pg.fill('#smS','10004346'); await pg.fill('#smK','SUPER-SECRET-KEY'); await pg.click('#smSave'); await pg.wait_for_timeout(1200)
        assert await pg.evaluate("TY.s.state.smsReady") is True
        html = await pg.content(); assert 'SUPER-SECRET-KEY' not in html, 'کلید در DOM است'
        assert 'SUPER-SECRET-KEY' not in await pg.evaluate("JSON.stringify(localStorage)+JSON.stringify(TY.s.state)"), 'کلید در state/localStorage است'
        assert 'ذخیره شده' in await pg.inner_text('#smsCard')
        png = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAX+XDSwAAAABJRU5ErkJggg=='); lf = os.path.join(tempfile.gettempdir(), 'logo.png'); open(lf,'wb').write(png)
        await pg.click('.snv[data-tab="store"]'); await pg.wait_for_timeout(200)
        await pg.set_input_files('#lgFile', lf); await pg.wait_for_timeout(1500)
        assert (await pg.evaluate("TY.s.state.logo")) and await pg.locator('.sb-head img.sb-img').count() == 1, 'لوگو در سایدبار نیست'
        # ارسال پیامک به بدهکار: کلید ساختگی/شبکه‌ای نیست؛ باید با خطای واضح گزارش شود نه خطای JS
        await pg.evaluate("location.hash='#/club'"); await pg.wait_for_timeout(600)
        if await pg.locator('[data-s]:not([disabled])').count():
            await pg.locator('[data-s]:not([disabled])').first.click(); await pg.wait_for_timeout(300); await pg.click('[data-ok], .modal .btn.pri'); await pg.wait_for_timeout(2500)
        await b.close()
    srv.terminate(); print('errors:', errs)
try: asyncio.run(main())
finally: srv.terminate()
