import sys, pathlib as _p; sys.path.insert(0, str(_p.Path(__file__).resolve().parent))
from _pg import pgenv
import asyncio, json, subprocess, time, urllib.request, pathlib, os
from playwright.async_api import async_playwright
ui = pathlib.Path(__file__).resolve().parents[2]
srv = subprocess.Popen(['node','src/server.js'], cwd=ui/'backend', env=pgenv(PORT='3107', JWT_SECRET='t', BACKUP_DIR=''), stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
def call(m, p, b=None, t=None):
    r = urllib.request.Request('http://localhost:3107'+p, method=m, data=json.dumps(b).encode() if b is not None else None, headers={'content-type':'application/json', **({'authorization':'Bearer '+t} if t else {})})
    try:
        with urllib.request.urlopen(r) as x: return x.status, json.loads(x.read())
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read())
async def login(pg, u, p):
    await pg.goto('http://localhost:3107/?api=1'); await pg.wait_for_timeout(350); await pg.fill('#lu', u); await pg.fill('#lp', p); await pg.press('#lp', 'Enter'); await pg.wait_for_timeout(1000)
async def main():
    bad = []
    async with async_playwright() as p:
        b = await p.chromium.launch(); errs = []
        pg0 = await b.new_page(); await pg0.route('**/fonts.g*', lambda r: r.abort()); await pg0.goto('file://'+str(ui/'index.html')); seed = await pg0.evaluate('TY.seed()')
        for _ in range(40):
            try: call('GET','/api/health'); break
            except Exception: time.sleep(.25)
        tok = call('POST','/api/auth/login',{'username':'admin','password':'1234'})[1]['token']; call('POST','/api/admin/import', seed, tok)
        for u, perms in [('cash1', ['pos']), ('acc1', ['checks', 'reports'])]:
            assert call('POST','/api/users',{'name':u,'username':u,'password':'password-'+u,'perms':perms,'role':'cashier'},tok)[0] == 201
        # --- صندوقدار ---
        c = await b.new_page(viewport={'width':1400,'height':900}); c.on('pageerror', lambda e: errs.append(str(e))); await c.route('**/fonts.g*', lambda r: r.abort())
        await login(c, 'cash1', 'password-cash1')
        st = await c.evaluate("({cost: TY.s.state.products.every(p=>p.cost===0), trade: TY.s.state.products.every(p=>p.trade===0), profit: TY.s.state.invoices.every(i=>i.profit===0), checks: TY.s.state.checks.length, exp: TY.s.state.expenses.length, sup: TY.s.state.suppliers.length, users: TY.s.state.users.filter(u=>u.username).length})")
        print('cashier state in browser:', st)
        if not (st['cost'] and st['trade'] and st['profit'] and st['checks']==0 and st['exp']==0 and st['sup']==0 and st['users']==1): bad.append('cashier leaked data '+str(st))
        nav = await c.evaluate("[...document.querySelectorAll('#sbBody .sb-link')].filter(b=>!b.hidden).map(b=>b.dataset.nav)"); print('cashier nav:', nav)
        if any(x in nav for x in ['reports','settings','users','audit','accounting','ops']): bad.append('cashier nav '+str(nav))
        before = [x for x in call('GET','/api/state',None,tok)[1]['products'] if x['id']=='p-10'][0]['stock']
        await c.evaluate("""(()=>{const S=TY.s,p=S.prod('p-10'),inv={id:'t',no:S.no(),ts:Date.now(),customerId:'walkin',customerName:'مشتری حضوری',tier:'retail',lines:[{pid:p.id,catId:p.cat,name:p.name,size:p.size,unit:p.unit,qty:2,baseQty:2,price:p.retail,cost:0}],sub:p.retail*2,autoDisc:0,disc:0,vat:0,total:p.retail*2,profit:0,payment:'cash',status:'final',checkId:null,note:''};S.commit(st=>S.apply(st,inv))})()"""); await c.wait_for_timeout(1200)
        after = [x for x in call('GET','/api/state',None,tok)[1]['products'] if x['id']=='p-10'][0]['stock']
        print('sale by cashier: stock', before, '->', after); 
        if after != before - 2: bad.append('cashier sale not applied')
        last = call('GET','/api/state',None,tok)[1]['invoices'][-1]; print('server stored profit for that sale (admin view):', last['profit'] != 0)
        if last['profit'] == 0: bad.append('server must compute real profit even if cashier cannot see it')
        # مسیر حساس را مستقیم از مرورگر صندوقدار بزن
        r = await c.evaluate("TY.api.req('GET','/admin/audit').then(()=>200).catch(e=>e.status)"); print('cashier -> /admin/audit:', r)
        if r != 403: bad.append('audit accessible')
        r = await c.evaluate("TY.api.req('POST','/expenses',{cat:'x',amount:5}).then(()=>200).catch(e=>e.status)"); print('cashier -> POST /expenses:', r)
        if r != 403: bad.append('expense allowed')
        # --- حسابدار ---
        a = await b.new_page(viewport={'width':1400,'height':900}); a.on('pageerror', lambda e: errs.append(str(e))); await a.route('**/fonts.g*', lambda r: r.abort())
        await login(a, 'acc1', 'password-acc1')
        st = await a.evaluate("({cost: TY.s.state.products.some(p=>p.cost>0), profit: TY.s.state.invoices.some(i=>i.profit>0), checks: TY.s.state.checks.length>0})"); print('accountant state:', st)
        if not (st['cost'] and st['profit'] and st['checks']): bad.append('accountant must see finance '+str(st))
        r = await a.evaluate("TY.api.req('POST','/invoices',{payment:'cash',lines:[{productId:'p-10',qty:1}]}).then(()=>200).catch(e=>e.status)"); print('accountant -> POST /invoices:', r)
        if r != 403: bad.append('accountant can sell')
        print('errors:', errs); await b.close()
    assert not bad, bad
    print('server permissions ok')
asyncio.run(main()); srv.terminate()
