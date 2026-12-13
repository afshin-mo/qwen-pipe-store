import asyncio, pathlib
from playwright.async_api import async_playwright
ui = pathlib.Path(__file__).resolve().parents[2]
async def main():
    bad = []
    async with async_playwright() as p:
        b = await p.chromium.launch()
        # ورود: بدون اسکرول عمودی در اندازه‌های رایج موبایل
        for w, h in [(320, 568), (360, 640), (375, 667), (390, 844)]:
            ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=True, has_touch=True)
            pg = await ctx.new_page(); await pg.route('**/fonts.g*', lambda r: r.abort()); await pg.goto('file://' + str(ui / 'index.html')); await pg.wait_for_timeout(400)
            sh = await pg.evaluate('document.documentElement.scrollHeight'); print(f'login {w}x{h}: scrollHeight {sh}')
            if sh > h + 1: bad.append(f'login scrolls at {w}x{h} ({sh})')
            await ctx.close()
        # صفحه‌های داخلی: بدون سرریز افقی و با آواتار کامل داخل صفحه
        ctx = await b.new_context(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True)
        pg = await ctx.new_page(); await pg.route('**/fonts.g*', lambda r: r.abort()); await pg.goto('file://' + str(ui / 'index.html')); await pg.click('[data-q="u-admin"]'); await pg.wait_for_timeout(800)
        for name in ['dashboard', 'pos', 'warehouse', 'accounting', 'ops', 'reports', 'settings']:
            await pg.evaluate(f"location.hash='#/{name}'"); await pg.wait_for_timeout(600)
            iw = await pg.evaluate('innerWidth'); av = await pg.evaluate("(() => { const r = document.querySelector('#topbar .uchip').getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right)]; })()")
            print(f'{name}: innerWidth {iw}, avatar {av}')
            if iw != 390: bad.append(f'{name}: layout viewport widened to {iw}')
            if av[0] < 0 or av[1] > 390: bad.append(f'{name}: avatar outside screen {av}')
        await b.close()
    assert not bad, bad
    print('mobile layout ok')
asyncio.run(main())
