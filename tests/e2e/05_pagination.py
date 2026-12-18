import sys, pathlib as _p; sys.path.insert(0, str(_p.Path(__file__).resolve().parent))
from _pg import pgenv
import asyncio, json, subprocess, time, urllib.request, pathlib, os
from playwright.async_api import async_playwright
ui = pathlib.Path(__file__).resolve().parents[2]
srv = subprocess.Popen(['node','src/server.js'], cwd=ui/'backend', env=pgenv(PORT='3103', JWT_SECRET='t'), stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
def call(m, p, b=None, t=None):
    r = urllib.request.Request('http://localhost:3103'+p, method=m, data=json.dumps(b).encode() if b is not None else None, headers={'content-type':'application/json', **({'authorization':'Bearer '+t} if t else {})})
    with urllib.request.urlopen(r) as x: return x.status, json.loads(x.read())
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); errs=[]
        # ---------- offline mode ----------
        pg = await b.new_page(viewport={'width':1400,'height':900}); pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route('**/fonts.g*', lambda r: r.abort()); await pg.goto('file://'+str(ui/'index.html')); await pg.click('[data-q="u-admin"]'); await pg.wait_for_timeout(500)
        seed = await pg.evaluate('TY.seed()')
        await pg.evaluate("""TY.s.commit(st=>{for(let i=0;i<60;i++)st.products.push({id:'x'+i,code:'X-'+i,name:'کالای '+i,brand:'b',size:'1',cat:'c-ppr',unit:'عدد',branch:0,stock:5,min:1,cost:1,trade:2,retail:3,loc:'-'});})""")
        await pg.click('#sidebar [data-nav="warehouse"]'); await pg.wait_for_timeout(600)
        vis = lambda sel: pg.locator(sel+':visible').count()
        print('warehouse rows visible p1:', await vis('#wbody tr'), '| bar:', (await pg.inner_text('.pgbar .pgi')).strip())
        await pg.click('.pgbar [data-g="2"]'); await pg.wait_for_timeout(200)
        print('page2 rows:', await vis('#wbody tr'), '|', (await pg.inner_text('.pgbar .pgn')).strip())
        await pg.select_option('.pgbar .pgs','100'); await pg.wait_for_timeout(200); print('size100 rows:', await vis('#wbody tr'))
        await pg.fill('#wq','کالای 5'); await pg.wait_for_timeout(500); print('search resets page, rows:', await vis('#wbody tr'), 'bar:', await pg.locator('.pgbar').count())
        await pg.click('#sidebar [data-nav="reports"]'); await pg.wait_for_timeout(700)
        print('reports invoices visible:', await vis('#rBody tr'), 'of', await pg.locator('#rBody tr').count())
        # ---------- server mode ----------
        for _ in range(40):
            try: call('GET','/api/health'); break
            except Exception: time.sleep(.25)
        tok = call('POST','/api/auth/login',{'username':'admin','password':'1234'})[1]['token']; call('POST','/api/admin/import', seed, tok)
        for i in range(40): call('POST','/api/stocktake',{'counts':[{'productId':'p-1','counted':100+i}]},tok)
        pg2 = await b.new_page(viewport={'width':1400,'height':900}); pg2.on('pageerror', lambda e: errs.append(str(e)))
        await pg2.route('**/fonts.g*', lambda r: r.abort()); await pg2.goto('http://localhost:3103/?api=1'); await pg2.wait_for_timeout(400)
        await pg2.fill('#lu','admin'); await pg2.fill('#lp','1234'); await pg2.press('#lp','Enter'); await pg2.wait_for_timeout(800)
        await pg2.click('#sidebar [data-nav="ops"]'); await pg2.wait_for_timeout(400); await pg2.click('[data-t="kardex"]'); await pg2.wait_for_timeout(900)
        tot = call('GET','/api/movements?size=1',None,tok)[1]['total']
        print('server kardex total', tot, '| rows p1:', await pg2.locator('#kBody tr').count(), '|', (await pg2.inner_text('.pgbar .pgi')).strip())
        first = await pg2.locator('#kBody tr').first.inner_text(); await pg2.click('.pgbar [data-g="2"]'); await pg2.wait_for_timeout(800)
        print('p2 differs:', first != await pg2.locator('#kBody tr').first.inner_text(), '|', (await pg2.inner_text('.pgbar .pgn')).strip())
        await pg2.fill('#kQ','F-'); await pg2.wait_for_timeout(1200); print('filtered total:', (await pg2.inner_text('#kCnt')).strip())
        print('errors:', errs)
        await b.close()
asyncio.run(main()); srv.terminate()
