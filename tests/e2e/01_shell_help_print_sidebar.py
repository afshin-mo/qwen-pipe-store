import asyncio, pathlib
from playwright.async_api import async_playwright
root = pathlib.Path(__file__).resolve().parents[2].resolve()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width':1400,'height':900})
        errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route('**/fonts.g*', lambda r: r.abort())
        await pg.goto('file://'+str(root/'index.html'))
        await pg.click('[data-q="u-admin"]')
        await pg.wait_for_timeout(800)
        # 1) keyboard help via F1
        await pg.keyboard.press('F1'); await pg.wait_for_timeout(400)
        print('help modal open:', await pg.locator('.md .kgt').count(), 'rows', await pg.locator('.kgt tr.r').count())
        bb = await pg.locator('.md').bounding_box(); print('modal box', bb)
        await pg.screenshot(path='/tmp/help.png')
        await pg.fill('#kgQ','چاپ'); print('rows after filter visible:', await pg.locator('.kgt tr.r:visible').count())
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        print('closed:', await pg.locator('.ov').count()==0)
        # 2) print menu via topbar button
        await pg.click('#prBtn'); await pg.wait_for_timeout(400)
        await pg.screenshot(path='/tmp/print1.png')
        await pg.click('[data-go]'); await pg.wait_for_timeout(700)
        print('print studio open:', await pg.locator('#prSheet').count(), 'sheet html len', len(await pg.locator('#prSheet').inner_html()))
        await pg.screenshot(path='/tmp/print2.png')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        # F8
        await pg.keyboard.press('F8'); await pg.wait_for_timeout(300)
        print('F8 opens:', await pg.locator('#pcT').count())
        await pg.keyboard.press('Escape')
        # 3) sidebar glide
        async def glide():
            g = await pg.locator('#sbGlide').bounding_box()
            l = await pg.locator('.sb-link.on').bounding_box()
            return round(g['y']), round(l['y']), round(g['height']), round(l['height'])
        print('dashboard glide(y,linkY,h,linkH):', await glide())
        for i in ['warehouse','accounting','categories']:
            await pg.click(f'#sidebar [data-nav="{i}"]'); await pg.wait_for_timeout(700)
            print(i, await glide())
        await pg.screenshot(path='/tmp/side.png')
        # rail toggle
        await pg.keyboard.press('Control+b'); await pg.wait_for_timeout(700)
        print('rail', await glide())
        await pg.keyboard.press('Control+b'); await pg.wait_for_timeout(700)
        print('expanded again', await glide())
        # confirm dialog
        await pg.click('#sidebar [data-nav="users"]'); await pg.wait_for_timeout(500)
        print('errors:', errs)
        await b.close()
asyncio.run(main())
