import asyncio, pathlib
from playwright.async_api import async_playwright
ui = pathlib.Path(__file__).resolve().parents[2]
ROLES = {'posOnly': ['pos'], 'accountant': ['checks', 'reports'], 'warehouse': ['stock', 'catalog'], 'nobody': []}
async def main():
    bad = []
    async with async_playwright() as p:
        b = await p.chromium.launch(); errs = []
        pg = await b.new_page(viewport={'width': 1400, 'height': 900}); pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route('**/fonts.g*', lambda r: r.abort()); await pg.goto('file://' + str(ui / 'index.html')); await pg.click('[data-q="u-admin"]'); await pg.wait_for_timeout(500)
        # ادمین: همه‌چیز دیده می‌شود
        vis = await pg.evaluate("[...document.querySelectorAll('#sbBody .sb-link')].filter(b=>!b.hidden).map(b=>b.dataset.nav)")
        print('admin nav:', len(vis)); assert len(vis) >= 10
        for name, perms in ROLES.items():
            await pg.evaluate("(a)=>{TY.s.commit(st=>{st.users.push({id:'u-'+a[0],name:a[0],username:a[0],pass:'x',role:'cashier',perms:a[1],lastLogin:null})});TY.s.ses.set('u-'+a[0])}", [name, perms]); await pg.reload(); await pg.wait_for_timeout(900)
            nav = await pg.evaluate("[...document.querySelectorAll('#sbBody .sb-link')].filter(b=>!b.hidden).map(b=>b.dataset.nav)")
            groups = await pg.evaluate("[...document.querySelectorAll('#sbBody .sb-group')].filter(g=>!g.hidden).length")
            print(f'{name}: nav={nav} groups={groups}')
            def expect(cond, msg):
                if not cond: bad.append(f'{name}: {msg}')
            has = lambda x: x in nav
            expect(has('dashboard') and has('warehouse') and has('categories'), 'base pages missing')
            expect(has('pos') == ('pos' in perms), 'pos nav')
            expect(has('accounting') == ('checks' in perms), 'accounting nav')
            expect(has('reports') == ('reports' in perms), 'reports nav')
            expect(not has('settings') and not has('users') and not has('audit'), 'admin pages must be hidden')
            expect(has('ops') == bool({'stock', 'checks'} & set(perms)), 'ops nav')
            # هیچ لینک قفل‌شده/غیرفعال نماند
            expect(await pg.locator('#sbBody .sb-link.lk').count() == 0, 'locked links must not exist')
            # داشبورد
            await pg.evaluate("location.hash='#/dashboard'"); await pg.wait_for_timeout(700)
            tiles = await pg.evaluate("[...document.querySelectorAll('.stats .st')].filter(e=>!e.hidden).map(e=>e.querySelector('.l').textContent.trim())")
            expect(('فروش خالص امروز' in ' '.join(tiles)) == bool({'pos', 'reports', 'checks'} & set(perms)), 'sales tile: %s' % tiles)
            expect(('ارزش موجودی انبار' in ' '.join(tiles)) == bool({'catalog', 'reports'} & set(perms)), 'inventory value tile: %s' % tiles)
            expect(('چک' in ' '.join(tiles)) == bool({'checks', 'reports'} & set(perms)), 'checks tile: %s' % tiles)
            # انبار
            await pg.evaluate("location.hash='#/warehouse'"); await pg.wait_for_timeout(700)
            heads = await pg.evaluate("[...document.querySelectorAll('#whead th')].filter(e=>!e.hidden && e.offsetParent).map(e=>e.textContent.trim().replace(/[▲▼↕ ]/g,''))")
            expect(('همکار' in heads) == bool({'discount', 'catalog', 'reports'} & set(perms)), 'trade column: %s' % heads)
            expect(('سود' in heads) == bool({'catalog', 'reports'} & set(perms)), 'margin column: %s' % heads)
            foot = (await pg.inner_text('#wfoot')); expect(('ارزش' in foot) == bool({'catalog', 'reports'} & set(perms)), 'inventory value in footer')
            # POS (فقط کسی که pos دارد)
            if 'pos' in perms:
                await pg.evaluate("location.hash='#/pos'"); await pg.wait_for_timeout(700)
                expect(not await pg.locator('#tier').is_visible(), 'tier switch must be hidden without discount')
                await pg.locator('.pcard').first.click(); await pg.wait_for_timeout(400)
                expect(await pg.locator('input[data-fee]').count() == 0, 'editable price must not exist')
                expect(not await pg.locator('#pdisc').is_visible(), 'cash discount row hidden')
                txt = await pg.inner_text('.pgrid, #pgrid, .pos'); expect('همکار:' not in txt, 'trade price text visible')
            # هیچ المنت disabled ناشی از دسترسی نباشد (در صفحات اصلی)
            dis = await pg.evaluate("document.querySelectorAll('button[disabled]:not([data-g])').length"); print('   disabled buttons on page:', dis)
        await b.close()
        print('errors:', errs)
    assert not bad, bad
    print('permissions ui ok')
asyncio.run(main())
