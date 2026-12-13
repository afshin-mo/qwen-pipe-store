import asyncio, pathlib
from playwright.async_api import async_playwright
root = pathlib.Path(__file__).resolve().parents[2].resolve()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width':1400,'height':900})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route('**/fonts.g*', lambda r: r.abort())
        await pg.goto('file://'+str(root/'index.html')); await pg.click('[data-q="u-admin"]'); await pg.wait_for_timeout(600)
        await pg.click('#sidebar [data-nav="ops"]'); await pg.wait_for_timeout(500)
        stock = lambda: pg.evaluate("TY.s.state.products[0].stock")
        s0 = await stock()
        await pg.select_option('#oSup','su-1')
        await pg.select_option('[data-f="pid"]','p-1'); await pg.wait_for_timeout(200)
        await pg.fill('[data-f="qty"]','10'); await pg.press('[data-f="qty"]','Tab'); await pg.wait_for_timeout(200)
        await pg.click('#oSave'); await pg.wait_for_timeout(400)
        print('stock',s0,'->',await stock(), 'bal', await pg.evaluate("TY.s.state.suppliers[0].balance"))
        await pg.click('[data-t="count"]'); await pg.fill('[data-c="p-1"]', '100'); await pg.press('[data-c="p-1"]','Tab'); await pg.click('#cApply'); await pg.click('[data-ok]'); await pg.wait_for_timeout(400)
        print('after count', await stock())
        await pg.click('[data-t="kardex"]'); await pg.wait_for_timeout(300); print('kardex rows', await pg.locator('.tb tbody tr').count())
        await pg.click('[data-t="exp"]'); await pg.fill('#xA','2500000'); await pg.click('#xAdd'); await pg.wait_for_timeout(300)
        await pg.screenshot(path='/tmp/ops.png'); print('exp rows', await pg.locator('[data-xd]').count(), errs)
        await b.close()
asyncio.run(main())
