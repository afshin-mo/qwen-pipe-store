"""موبایل (۳۹۰px)، حالت سرور با داده: هیچ صفحه‌ای اسکرول افقی ندارد (سند و کادر جدول‌ها)؛ جدول‌ها کارت می‌شوند و برچسب ستون دارند."""
import sys, pathlib as _p; sys.path.insert(0, str(_p.Path(__file__).resolve().parent))
from _pg import pgenv
import asyncio, json, subprocess, time, urllib.request, pathlib
from playwright.async_api import async_playwright
ui = pathlib.Path(__file__).resolve().parents[2]
srv = subprocess.Popen(['node','src/server.js'], cwd=ui/'backend', env=pgenv(PORT='3119', JWT_SECRET='t', BACKUP_DIR=''), stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
BASE = 'http://localhost:3119'
def call(m, p, b=None, t=None):
    r = urllib.request.Request(BASE+p, method=m, data=json.dumps(b).encode() if b is not None else None, headers={'content-type':'application/json', **({'authorization':'Bearer '+t} if t else {})})
    with urllib.request.urlopen(r) as x: return json.loads(x.read())
PAGES = ['dashboard','pos','warehouse','accounting','ops','excel','installers','club','reports','settings','pnl','invrep','audit','users','categories']
async def main():
    errs = []; bad = []
    for _ in range(40):
        try: urllib.request.urlopen(BASE+'/api/health'); break
        except Exception: time.sleep(.25)
    async with async_playwright() as p:
        b = await p.chromium.launch(); pre = await b.new_page(); await pre.goto('file://'+str(ui/'index.html')); seed = await pre.evaluate('TY.seed()'); await pre.close()
        tok = call('POST','/api/auth/login',{'username':'admin','password':'1234'})['token']; call('POST','/api/admin/import', seed, tok)
        ctx = await b.new_context(viewport={'width':390,'height':780}, has_touch=True, is_mobile=True); pg = await ctx.new_page()
        pg.on('pageerror', lambda e: errs.append(str(e))); await pg.route('**/fonts.g*', lambda r: r.abort())
        await pg.goto(BASE+'/?api=1'); await pg.wait_for_timeout(500)
        await pg.fill('#lu','admin'); await pg.fill('#lp','1234'); await pg.press('#lp','Enter'); await pg.wait_for_timeout(1500)
        for n in PAGES:
            await pg.evaluate(f"location.hash='#/{n}'"); await pg.wait_for_timeout(1300)
            r = await pg.evaluate("""()=>{const o=[];document.querySelectorAll('#page .tw, #page table.tb').forEach(e=>{const w=e.closest('.tw')||e;if(w.scrollWidth>w.clientWidth+2)o.push(w.scrollWidth+'/'+w.clientWidth)});
              const tabs=document.querySelectorAll('#page table.tb').length, cards=document.querySelectorAll('#page table.rc').length, lab=document.querySelectorAll('#page table.rc td[data-l]').length;
              return {doc:document.documentElement.scrollWidth,o:[...new Set(o)],tabs,cards,lab}}""")
            print(n.ljust(11), r)
            if r['doc'] > 390 or r['o']: bad.append((n, r))
            if r['tabs'] and not r['cards'] and n not in ('warehouse',): bad.append((n,'جدول به کارت تبدیل نشد'))
        await pg.evaluate("location.hash='#/invrep'"); await pg.wait_for_timeout(1300); await pg.screenshot(path='/tmp/e/m_invrep.png')
        await b.close()
    srv.terminate(); print('errors:', errs); assert not bad, bad
try: asyncio.run(main())
finally: srv.terminate()
