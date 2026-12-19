"""صف آفلاین (حالت سرور): قطع اینترنت ← فروش محلی با شمارهٔ موقت ← وصل‌شدن ← ارسال به‌ترتیب و یک‌بار؛ تعارض موجودی در «ناموفق‌ها»؛ ماندگاری بعد از reload؛ نشان همگام‌سازی؛ Service Worker."""
import sys, pathlib as _p; sys.path.insert(0, str(_p.Path(__file__).resolve().parent))
from _pg import pgenv
import asyncio, json, subprocess, time, urllib.request, pathlib
from playwright.async_api import async_playwright
ui = pathlib.Path(__file__).resolve().parents[2]
srv = subprocess.Popen(['node','src/server.js'], cwd=ui/'backend', env=pgenv(PORT='3116', JWT_SECRET='t', BACKUP_DIR=''), stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
BASE = 'http://localhost:3116'
def call(m, p, b=None, t=None):
    r = urllib.request.Request(BASE+p, method=m, data=json.dumps(b).encode() if b is not None else None, headers={'content-type':'application/json', **({'authorization':'Bearer '+t} if t else {})})
    with urllib.request.urlopen(r) as x: return json.loads(x.read())
MK = """(qty) => { const S=TY.s, p=S.state.products[0], tier='retail', price=S.price(p,tier,p.unit), sub=price*qty, total=sub;
  const inv={id:'tmp-'+Math.random(),no:S.no(),ts:Date.now(),customerId:'walkin',customerName:'مشتری حضوری',tier,lines:[{pid:p.id,catId:p.cat,name:p.name,size:p.size,unit:p.unit,qty,baseQty:qty,price,cost:p.cost}],sub,autoDisc:0,disc:0,vat:0,total,profit:0,payment:'cash',status:'final',checkId:null,note:''};
  S.commit(st=>S.apply(st,inv)); return {no:inv.no, pid:p.id}; }"""
async def main():
    errs = []
    for _ in range(40):
        try: urllib.request.urlopen(BASE+'/api/health'); break
        except Exception: time.sleep(.25)
    tok = call('POST','/api/auth/login',{'username':'admin','password':'1234'})['token']
    for c in ['c1']: call('PUT','/api/categories/'+c,{'name':'لوله','tone':1},tok)
    call('PUT','/api/products/P1',{'code':'P-1','name':'لولهٔ آزمون','unit':'عدد','branch':0,'cat':'c1','min':1,'cost':0,'trade':1000,'retail':1200,'stock':0},tok)
    call('POST','/api/suppliers',{'name':'تأمین'},tok); sup = call('GET','/api/suppliers',None,tok)[0]['id']
    call('POST','/api/purchases',{'supplierId':sup,'pay':'cash','lines':[{'productId':'P1','qty':10,'cost':700}]},tok)
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width':1400,'height':900}); pg = await ctx.new_page()
        pg.on('pageerror', lambda e: errs.append(str(e))); await pg.route('**/fonts.g*', lambda r: r.abort())
        await pg.goto(BASE+'/?api=1'); await pg.wait_for_timeout(500)
        await pg.fill('#lu','admin'); await pg.fill('#lp','1234'); await pg.press('#lp','Enter'); await pg.wait_for_timeout(1200)
        assert await pg.evaluate("TY.s.state.products.length") == 1
        await pg.wait_for_timeout(800); sw = await pg.evaluate("navigator.serviceWorker.getRegistration().then(r=>!!r)"); print('service worker registered:', sw)
        # ---- آنلاین: فروش عادی؛ شمارهٔ رسمی F-
        r = await pg.evaluate("(" + MK + ")(1)"); await pg.wait_for_timeout(1200); assert r['no'].startswith('F-'), r
        assert (await pg.evaluate("TY.api.status()"))['pending'] == 0
        # ---- قطع اینترنت
        await ctx.set_offline(True)
        a = await pg.evaluate("(" + MK + ")(2)"); b2 = await pg.evaluate("(" + MK + ")(3)"); await pg.wait_for_timeout(600)
        print('offline numbers', a['no'], b2['no']); assert a['no'].startswith('پ-') and b2['no'].startswith('پ-')
        st = await pg.evaluate("TY.api.status()"); print('status', st); assert st['pending'] == 2 and st['offline']
        stock_local = await pg.evaluate("TY.s.state.products[0].stock"); assert stock_local == 4, stock_local          # 10-1-2-3
        assert await pg.is_visible('#syncBadge'), 'نشان آفلاین دیده نشد'; txt = await pg.inner_text('#syncBadge'); print('badge:', txt.strip()); assert 'آفلاین' in txt
        # reload بدون اینترنت: صفحه از کش SW بالا می‌آید و صف و state محلی می‌ماند
        await pg.reload(); await pg.wait_for_timeout(1200)
        assert await pg.evaluate("TY.api.status().pending") == 2, 'صف بعد از reload از بین رفت'
        assert await pg.evaluate("TY.s.state.invoices.filter(i=>i.no.startsWith('پ-')).length") == 2, 'فاکتورهای محلی بعد از reload نیستند'
        # ---- مرکز همگام‌سازی
        await pg.click('#syncBadge'); await pg.wait_for_timeout(300); t = await pg.inner_text('#syncList'); assert 'فاکتور فروش' in t, t[:200]; await pg.evaluate("TY.ui.closeAll()")
        # ---- وصل‌شدن: ارسال یک‌بار و به‌ترتیب
        await ctx.set_offline(False); await pg.evaluate("TY.api.flush()"); await pg.wait_for_timeout(2500)
        st = await pg.evaluate("TY.api.status()"); print('after online', st); assert st['pending'] == 0 and st['failed'] == 0
        inv = call('GET','/api/invoices?size=50',None,tok); rows = inv['rows'] if isinstance(inv, dict) else inv
        print('server invoices', len(rows)); assert len(rows) == 3
        pr = call('GET','/api/products',None,tok); assert float(pr[0]['stock']) == 4
        mp = await pg.evaluate("TY.api.queue().map"); print('map', mp); assert len(mp) == 2 and all(m['no'].startswith('F-') for m in mp)
        assert not (await pg.evaluate("TY.s.state.invoices.some(i=>i.no.startsWith('پ-'))")), 'پس از همگام‌سازی باید شمارهٔ رسمی جایگزین شود'
        # ---- تعارض: فروش آفلاین بیش از موجودی سرور (کسی در این فاصله از سرور فروخته)
        await ctx.set_offline(True); c1 = await pg.evaluate("(" + MK + ")(4)"); await pg.wait_for_timeout(400)
        call('POST','/api/invoices',{'payment':'cash','lines':[{'productId':'P1','qty':3}]},tok)                      # سرور: ۴ → ۱
        await ctx.set_offline(False); await pg.evaluate("TY.api.flush()"); await pg.wait_for_timeout(2500)
        st = await pg.evaluate("TY.api.status()"); print('conflict', st); assert st['failed'] == 1 and st['pending'] == 0
        assert float(call('GET','/api/products',None,tok)[0]['stock']) == 1 and await pg.evaluate("TY.s.state.products[0].stock") == 1, 'state باید به حقیقت سرور برگردد'
        await pg.click('#syncBadge'); await pg.wait_for_timeout(300); t = await pg.inner_text('#syncList'); assert 'ناموفق' in t and 'موجودی' in t, t; await pg.evaluate("TY.ui.closeAll()")
        await pg.evaluate("TY.api.dropFailed(TY.api.queue().failed[0].id)"); assert (await pg.evaluate("TY.api.status()"))['failed'] == 0
        # ---- فروش آنلاین دوباره درست کار می‌کند
        r = await pg.evaluate("(" + MK + ")(1)"); await pg.wait_for_timeout(1200); assert r['no'].startswith('F-')
        await b.close()
    srv.terminate(); print('errors:', errs)
try: asyncio.run(main())
finally: srv.terminate()
