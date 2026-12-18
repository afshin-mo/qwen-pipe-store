import sys, pathlib as _p; sys.path.insert(0, str(_p.Path(__file__).resolve().parent))
from _pg import pgenv
import asyncio, json, subprocess, time, urllib.request, pathlib, os
from playwright.async_api import async_playwright
ui = pathlib.Path(__file__).resolve().parents[2]
srv = subprocess.Popen(['node','src/server.js'], cwd=ui/'backend', env=pgenv(PORT='3109', JWT_SECRET='t', BACKUP_DIR=''), stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
BASE = 'http://localhost:3109'
def call(m, p, b=None, t=None):
    r = urllib.request.Request(BASE+p, method=m, data=json.dumps(b).encode() if b is not None else None, headers={'content-type':'application/json', **({'authorization':'Bearer '+t} if t else {})})
    with urllib.request.urlopen(r) as x: return json.loads(x.read())
async def main():
    bad = []
    for _ in range(40):
        try: urllib.request.urlopen(BASE+'/api/health'); break
        except Exception: time.sleep(.25)
    tok = call('POST','/api/auth/login',{'username':'admin','password':'1234'})['token']
    for cid, nm in [('c1','لوله'),('c2','اتصالات')]: call('PUT','/api/categories/'+cid,{'name':nm,'tone':1},tok)
    call('PUT','/api/products/X',{'code':'X-1','name':'لولهٔ X','unit':'عدد','branch':0,'cat':'c1','min':1,'cost':0,'trade':300,'retail':300,'stock':0},tok)
    call('PUT','/api/products/Y',{'code':'Y-1','name':'زانوی Y','unit':'عدد','branch':0,'cat':'c2','min':1,'cost':0,'trade':100,'retail':100,'stock':0},tok)
    call('POST','/api/suppliers',{'name':'تأمین'},tok); sup = call('GET','/api/suppliers',None,tok)[0]['id']
    for pid, q, c in [('X',10,100),('X',10,200),('Y',5,50)]: call('POST','/api/purchases',{'supplierId':sup,'pay':'cash','lines':[{'productId':pid,'qty':q,'cost':c}]},tok)
    call('POST','/api/invoices',{'payment':'cash','lines':[{'productId':'X','qty':12},{'productId':'Y','qty':2}]},tok)
    call('POST','/api/invoices',{'payment':'card','lines':[{'productId':'X','qty':4}]},tok)
    call('POST','/api/expenses',{'cat':'اجاره','amount':500},tok); call('POST','/api/expenses',{'cat':'حمل','amount':200},tok)
    async with async_playwright() as p:
        b = await p.chromium.launch(); errs = []
        pg = await b.new_page(viewport={'width':1400,'height':950}); pg.on('pageerror', lambda e: errs.append(str(e))); await pg.route('**/fonts.g*', lambda r: r.abort())
        await pg.goto(BASE+'/?api=1'); await pg.wait_for_timeout(400); await pg.fill('#lu','admin'); await pg.fill('#lp','1234'); await pg.press('#lp','Enter'); await pg.wait_for_timeout(1000)
        nav = await pg.evaluate("[...document.querySelectorAll('#sbBody .sb-link')].filter(b=>!b.hidden).map(b=>b.dataset.nav)"); print('nav has pnl/invrep:', 'pnl' in nav, 'invrep' in nav)
        # ---- سود و زیان ----
        await pg.evaluate("location.hash='#/pnl'"); await pg.wait_for_timeout(1200)
        txt = await pg.inner_text('#plBody'); print('P&L shows:', [k for k in ['۵٬۰۰۰','۲٬۳۰۰','۲٬۷۰۰','۷۰۰','۲٬۰۰۰','FIFO'] if k in txt])
        for k in ['۵٬۰۰۰','۲٬۳۰۰','۲٬۷۰۰','۷۰۰','۲٬۰۰۰','FIFO']:
            if k not in txt: bad.append('P&L missing '+k)
        if await pg.locator('#prSheet').count(): bad.append('print studio opened on load')
        for t in ['monthly','byProduct','byCategory','byCustomer','bySeller','daily']:
            await pg.click(f'[data-tab="{t}"]'); await pg.wait_for_timeout(250)
            if await pg.locator('#prSheet').count(): bad.append('print studio opened by tab '+t)
        await pg.click('[data-tab="byProduct"]'); rows = await pg.locator('#plT tbody tr').count(); print('by-product rows:', rows, '|', (await pg.inner_text('#plT tbody tr >> nth=0')).replace('\t',' ')[:60])
        if rows != 2: bad.append('by-product rows')
        print('jalali date views on page:', await pg.locator('.jdv').count())
        await pg.click('[data-pre="today"]'); await pg.wait_for_timeout(700); print('after preset today still:', '۵٬۰۰۰' in await pg.inner_text('#plBody'))
        await pg.click('[data-pre="lastmonth"]'); await pg.wait_for_timeout(700); print('last month (no data):', 'داده‌ای در این بازه نیست' in await pg.inner_text('#plBody') or '۰ ت' in await pg.inner_text('#plBody'))
        await pg.click('[data-pre="month"]'); await pg.wait_for_timeout(700)
        async with pg.expect_download() as d: await pg.click('#plCsv')
        csvp = await (await d.value).path(); c = open(csvp, encoding='utf-8-sig').read(); print('csv bytes:', len(c), '| has header:', 'سود' in c)
        await pg.click('#plPrint'); await pg.wait_for_timeout(700); print('print only on button:', await pg.locator('#prSheet').count() == 1)
        if not await pg.locator('#prSheet').count(): bad.append('print button does nothing')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        # ---- گزارش فاکتورها ----
        await pg.evaluate("location.hash='#/invrep'"); await pg.wait_for_timeout(1200)
        print('invoice rows:', await pg.locator('#irBody tr[data-id]').count(), '| totals bar:', (await pg.inner_text('#irTot')).replace('\n',' ')[:120])
        if await pg.locator('#irBody tr[data-id]').count() != 2: bad.append('invoice rows != 2')
        tot = await pg.inner_text('#irTot')
        for k in ['۵٬۰۰۰','۲٬۳۰۰','۲٬۷۰۰']:
            if k not in tot: bad.append('invoice totals missing '+k)
        await pg.select_option('#fPay','card'); await pg.wait_for_timeout(700); print('card filter rows:', await pg.locator('#irBody tr[data-id]').count())
        if await pg.locator('#irBody tr[data-id]').count() != 1: bad.append('card filter')
        await pg.select_option('#fPay',''); await pg.select_option('#fProd','Y'); await pg.wait_for_timeout(700); print('product Y filter rows:', await pg.locator('#irBody tr[data-id]').count())
        await pg.select_option('#fProd',''); await pg.wait_for_timeout(700)
        await pg.locator('#irBody tr[data-id]').last.click(); await pg.wait_for_timeout(700)
        det = await pg.inner_text('.md, .dw'); print('detail shows FIFO lots:', '۱۰ × ۱۰۰' in det and '۲ × ۲۰۰' in det, '| cogs:', '۱٬۴۰۰' in det)
        if not ('۱۰ × ۱۰۰' in det and '۲ × ۲۰۰' in det): bad.append('FIFO lots missing in detail')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        async with pg.expect_download() as d: await pg.click('#irCsv')
        c2 = open(await (await d.value).path(), encoding='utf-8-sig').read(); print('invoice csv lines:', len(c2.strip().split('\n')))
        if len(c2.strip().split('\n')) != 3: bad.append('csv lines')
        # ---- موبایل ----
        m = await b.new_context(viewport={'width':390,'height':780}, is_mobile=True, has_touch=True); mp = await m.new_page(); await mp.route('**/fonts.g*', lambda r: r.abort())
        await mp.goto(BASE+'/?api=1'); await mp.wait_for_timeout(400); await mp.fill('#lu','admin'); await mp.fill('#lp','1234'); await mp.press('#lp','Enter'); await mp.wait_for_timeout(1000)
        for h in ['pnl','invrep']:
            await mp.evaluate(f"location.hash='#/{h}'"); await mp.wait_for_timeout(1100); iw = await mp.evaluate('innerWidth'); print(h, 'mobile innerWidth', iw)
            if iw != 390: bad.append(h+' widens layout on mobile')
        print('errors:', errs); await b.close()
    assert not bad, bad
    print('fifo reports ui ok')
asyncio.run(main()); srv.terminate()
