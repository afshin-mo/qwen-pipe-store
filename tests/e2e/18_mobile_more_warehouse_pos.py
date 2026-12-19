"""موبایل: منوی «بیشتر» ناوبری می‌کند؛ انبار کارتی و بدون اسکرول افقی؛ در POS تب‌ها چسبان و نوار شناور سبد همیشه در دسترس است."""
import asyncio
from playwright.async_api import async_playwright
import pathlib
ui=str(pathlib.Path(__file__).resolve().parents[2])
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':390,'height':780},has_touch=True,is_mobile=True,device_scale_factor=2); pg=await ctx.new_page()
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); await pg.route('**/fonts.g*',lambda r:r.abort())
        await pg.goto('file://'+ui+'/index.html'); await pg.wait_for_timeout(400)
        await pg.evaluate("TY.s.state.settings.theme='light';TY.s.state.uiRev=2;TY.s.save();TY.s.ses.set('u-admin')"); await pg.reload(); await pg.wait_for_timeout(900)
        # 1) منوی بیشتر
        for target in ['settings','reports','excel']:
            await pg.click('#more'); await pg.wait_for_timeout(350); await pg.locator(f'.sb-sheet [data-nav="{target}"]').tap(); await pg.wait_for_timeout(600)
            cur=await pg.evaluate("TY.app.cur"); print('more ->',target,cur); assert cur==target
            assert await pg.locator('.shov').count()==0, 'شیت بسته نشد'
        # 2) انبار
        await pg.evaluate("location.hash='#/warehouse'"); await pg.wait_for_timeout(900)
        sw=await pg.evaluate("document.documentElement.scrollWidth"); pw=await pg.evaluate("(()=>{const e=document.querySelector('.tw');return e.scrollWidth+'/'+e.clientWidth})()"); print('warehouse doc scrollW',sw,'tw',pw); assert sw<=390
        assert await pg.locator('.wc').count()>3
        await pg.evaluate("window.scrollTo(0,420)"); await pg.wait_for_timeout(300); await pg.screenshot(path='/tmp/e/m_wh2.png')
        await pg.locator('.wc [data-ed]').first.tap(); await pg.wait_for_timeout(500); assert await pg.locator('.ov, .shov, .dov').count()>=1; await pg.evaluate("TY.ui.closeAll()")
        # 3) POS: افزودن کالا و اسکرول
        await pg.evaluate("location.hash='#/pos'"); await pg.wait_for_timeout(800)
        assert await pg.locator('#pcbar:visible').count()==0, 'سبد خالی: نوار نباید باشد'
        await pg.locator('.pcard:not([disabled])').first.tap(); await pg.wait_for_timeout(500)
        vis=await pg.locator('#pcbar').is_visible(); print('cart bar visible after add:',vis); assert vis
        await pg.evaluate("window.scrollTo(0,900)"); await pg.wait_for_timeout(400)
        box=await pg.evaluate("(()=>{const r=document.querySelector('#pcbar').getBoundingClientRect();return {y:r.top,b:r.bottom}})()"); tabs=await pg.evaluate("(()=>{const r=document.querySelector('#ptabs').getBoundingClientRect();return {y:r.top}})()"); print('scrollY',await pg.evaluate('scrollY'),'bar',box,'tabs',tabs); assert 600<box['y']<780 and box['b']<780-60 and tabs['y']<120
        await pg.screenshot(path='/tmp/e/m_pos2.png')
        await pg.locator('#pcbar').tap(); await pg.wait_for_timeout(600)
        assert await pg.evaluate("document.querySelector('.pos').dataset.t")=='c' and not await pg.locator('#pcbar').is_visible()
        await pg.screenshot(path='/tmp/e/m_pos3.png'); print(errs); await b.close()
asyncio.run(main())
