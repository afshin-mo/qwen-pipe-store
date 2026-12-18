import sys, pathlib as _p; sys.path.insert(0, str(_p.Path(__file__).resolve().parent))
from _pg import pgenv
import asyncio, json, subprocess, time, urllib.request, pathlib, os
from playwright.async_api import async_playwright
ui = pathlib.Path(__file__).resolve().parents[2]
srv = subprocess.Popen(['node','src/server.js'], cwd=ui/'backend', env=pgenv(PORT='3106', JWT_SECRET='t', BACKUP_DIR=''), stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
def call(m, p, b=None, t=None):
    r = urllib.request.Request('http://localhost:3106'+p, method=m, data=json.dumps(b).encode() if b is not None else None, headers={'content-type':'application/json', **({'authorization':'Bearer '+t} if t else {})})
    try:
        with urllib.request.urlopen(r) as x: return x.status, json.loads(x.read())
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read())
async def login(pg, u, p):
    await pg.fill('#lu', u); await pg.fill('#lp', p); await pg.press('#lp', 'Enter'); await pg.wait_for_timeout(900)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); errs = []
        # ---------- حالت محلی ----------
        pl = await b.new_page(viewport={'width':1300,'height':900}); pl.on('pageerror', lambda e: errs.append(str(e)))
        await pl.route('**/fonts.g*', lambda r: r.abort()); await pl.goto('file://'+str(ui/'index.html')); await pl.click('[data-q="u-admin"]'); await pl.wait_for_timeout(500)
        await pl.click('#sbPw'); await pl.fill('#pwC','bad'); await pl.fill('#pwN','LocalPass-77'); await pl.fill('#pwR','LocalPass-77'); await pl.click('[data-ok]'); await pl.wait_for_timeout(200)
        print('local wrong current:', (await pl.inner_text('#pwE')).strip())
        await pl.fill('#pwC','1234'); await pl.fill('#pwR','mismatch'); await pl.click('[data-ok]'); print('local mismatch:', (await pl.inner_text('#pwE')).strip())
        await pl.fill('#pwR','LocalPass-77'); await pl.click('[data-ok]'); await pl.wait_for_timeout(400)
        print('local changed:', await pl.evaluate("TY.s.user().pass"), '| audit page notice:', end=' ')
        await pl.click('#sidebar [data-nav="audit"]'); await pl.wait_for_timeout(400); print((await pl.inner_text('.card b')).strip()[:40])
        # ---------- حالت سرور ----------
        seed = await pl.evaluate('TY.seed()')
        for _ in range(40):
            try: call('GET','/api/health'); break
            except Exception: time.sleep(.25)
        tok = call('POST','/api/auth/login',{'username':'admin','password':'1234'})[1]['token']; call('POST','/api/admin/import', seed, tok)
        A = await b.new_page(viewport={'width':1400,'height':900}); A.on('pageerror', lambda e: errs.append(str(e))); await A.route('**/fonts.g*', lambda r: r.abort())
        B = await b.new_page(); await B.route('**/fonts.g*', lambda r: r.abort())
        await A.goto('http://localhost:3106/?api=1'); await B.goto('http://localhost:3106/?api=1'); await A.wait_for_timeout(400)
        await login(A, 'admin', '1234'); await login(B, 'admin', '1234')
        await A.click('#sbPw'); await A.fill('#pwC','1234'); await A.fill('#pwN','Server-Pass-2026'); await A.fill('#pwR','Server-Pass-2026'); await A.click('[data-ok]'); await A.wait_for_timeout(900)
        print('server: old login', call('POST','/api/auth/login',{'username':'admin','password':'1234'})[0], '| new login', call('POST','/api/auth/login',{'username':'admin','password':'Server-Pass-2026'})[0])
        print('server: session A still valid:', await A.evaluate("TY.api.req('GET','/state').then(()=>true).catch(e=>e.status)"), '| session B revoked:', await B.evaluate("TY.api.req('GET','/state').then(()=>true).catch(e=>e.status)"))
        # فعالیت‌ها: فروش + تغییر قیمت
        await A.evaluate("""(()=>{const S=TY.s,p=S.state.products[1],cu=S.cust('cu-1'),price=S.price(p,'trade',p.unit),sub=price*2,auto=Math.round(sub*cu.disc/100),vat=Math.round((sub-auto)/10),total=sub-auto+vat;
          const inv={id:'t',no:S.no(),ts:Date.now(),customerId:'cu-1',customerName:cu.name,tier:'trade',lines:[{pid:p.id,catId:p.cat,name:p.name,size:p.size,unit:p.unit,qty:2,baseQty:2,price,cost:p.cost}],sub,autoDisc:auto,disc:0,vat,total,profit:0,payment:'cash',status:'final',checkId:null,note:''};S.commit(st=>S.apply(st,inv));})()""")
        await A.wait_for_timeout(900)
        await A.evaluate("TY.s.commit(st=>{st.products[2].retail += 5000})"); await A.wait_for_timeout(900)
        await A.click('#sidebar [data-nav="audit"]'); await A.wait_for_timeout(900)
        rows = await A.locator('#auB tr').count(); print('audit rows:', rows, '| first:', (await A.locator('#auB tr').first.inner_text()).replace('\n',' ')[:90])
        await A.select_option('#auA', 'product.'); await A.wait_for_timeout(700)
        print('filtered product.* :', [x.split('\t')[2] for x in (await A.locator('#auB').inner_text()).strip().split('\n') if x.count('\t')>=2][:3])
        txt = await A.locator('#auB').inner_text(); print('price change shown with arrow:', '←' in txt)
        print('errors:', errs); await b.close()
asyncio.run(main()); srv.terminate()
