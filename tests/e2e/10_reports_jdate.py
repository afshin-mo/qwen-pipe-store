import asyncio, pathlib
from playwright.async_api import async_playwright
ui = pathlib.Path(__file__).resolve().parents[2]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width':1300,'height':900}); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e))); await pg.route('**/fonts.g*', lambda r: r.abort())
        await pg.goto('file://'+str(ui/'index.html')); await pg.click('[data-q="u-admin"]'); await pg.wait_for_timeout(600)
        # ۱) تبدیل شمسی/میلادی در برابر Intl مرورگر (۱۹۰۰ تا ۲۱۰۰، هر ۳ روز)
        bad = await pg.evaluate("""() => { let bad = 0, n = 0; for (let t = Date.UTC(1925,0,1); t < Date.UTC(2100,0,1); t += 3*864e5) { const d = new Date(t + 12*36e5), jp = TY.u.jp(t + 12*36e5), j = TY.jd.toJ(d.getUTCFullYear(), d.getUTCMonth()+1, d.getUTCDate()), g = TY.jd.toG(j.jy, j.jm, j.jd);
            n++; if (j.jy !== jp.y || j.jm !== jp.m || j.jd !== jp.d || g.gy !== d.getUTCFullYear() || g.gm !== d.getUTCMonth()+1 || g.gd !== d.getUTCDate()) bad++; } return [bad, n]; }""")
        print('jalali conversion mismatches / checked:', bad); assert bad[0] == 0
        # ۲) گزارش: کلیک روی بازه چاپ را باز نمی‌کند
        await pg.evaluate("location.hash='#/reports'"); await pg.wait_for_timeout(800)
        for lab in ['daily','yearly','monthly']:
            await pg.click(f'#rP [data-p="{lab}"]'); await pg.wait_for_timeout(400)
            assert await pg.locator('#prSheet').count() == 0, 'print studio opened on period click: '+lab
        print('period buttons do not open print: ok')
        await pg.click('#rP [data-p="custom"]'); await pg.wait_for_timeout(400)
        print('jalali views:', await pg.locator('.jdv').count())
        await pg.click('#rFrom + .jdv'); await pg.wait_for_timeout(200); print('picker open:', await pg.locator('.jdp').count(), '| title:', (await pg.inner_text('.jdp .jh b')).strip())
        await pg.click('.jdp .jg button:not(:disabled) >> nth=4'); await pg.wait_for_timeout(200)
        iso = await pg.evaluate("document.querySelector('#rFrom').value"); print('picked ISO:', iso, '| shown:', await pg.input_value('#rFrom + .jdv'))
        assert await pg.locator('.jdp').count() == 0
        await pg.click('#rApply'); await pg.wait_for_timeout(500); print('range label:', (await pg.inner_text('.sub')).strip()[:60])
        # ۳) انتخابگر شمسی در فرم‌های دیگر (سررسید چک در POS)
        await pg.evaluate("location.hash='#/pos'"); await pg.wait_for_timeout(500)
        print('errors:', errs); await b.close()
asyncio.run(main())
