import sys, pathlib as _p; sys.path.insert(0, str(_p.Path(__file__).resolve().parent))
from _pg import pgenv
import asyncio, json, subprocess, time, urllib.request, pathlib, os
from playwright.async_api import async_playwright
ui = pathlib.Path(__file__).resolve().parents[2]
env = pgenv(PORT='3101', JWT_SECRET='t')
srv = subprocess.Popen(['node','src/server.js'], cwd=ui/'backend', env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
def call(m, p, b=None, t=None):
    r = urllib.request.Request('http://localhost:3101'+p, method=m, data=json.dumps(b).encode() if b is not None else None, headers={'content-type':'application/json', **({'authorization':'Bearer '+t} if t else {})})
    try:
        with urllib.request.urlopen(r) as x: return x.status, json.loads(x.read())
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read())
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width':1400,'height':900}); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route('**/fonts.g*', lambda r: r.abort())
        await pg.goto('file://'+str(ui/'index.html'))
        seed = await pg.evaluate('TY.seed()')
        for _ in range(40):
            try: call('GET','/api/health'); break
            except Exception: time.sleep(.25)
        s, j = call('POST','/api/auth/login',{'username':'admin','password':'1234'}); tok=j['token']
        print('import', call('POST','/api/admin/import', seed, tok))
        # --- UI in server mode ---
        pg2 = await b.new_page(viewport={'width':1400,'height':900}); pg2.on('pageerror', lambda e: errs.append(str(e)))
        await pg2.route('**/fonts.g*', lambda r: r.abort())
        await pg2.goto('http://localhost:3101/?api=1'); await pg2.wait_for_timeout(500)
        print('quick-login hidden:', await pg2.locator('[data-q]:visible').count()==0)
        await pg2.fill('#lu','admin'); await pg2.fill('#lp','wrong'); await pg2.press('#lp','Enter'); await pg2.wait_for_timeout(400)
        print('bad pw msg:', (await pg2.inner_text('#lerr')).strip())
        await pg2.fill('#lp','1234'); await pg2.press('#lp','Enter'); await pg2.wait_for_timeout(900)
        print('logged in, products:', await pg2.evaluate('TY.s.state.products.length'), 'invoices:', await pg2.evaluate('TY.s.state.invoices.length'))
        mk = """(cid, qty, pay) => { const S=TY.s, p=S.state.products[1], cu=S.cust(cid), tier='trade';
          const price=S.price(p,tier,p.unit), sub=price*qty, auto=Math.round(sub*cu.disc/100), vat=Math.round((sub-auto)*10/100), total=sub-auto+vat;
          const inv={id:'tmp-1',no:S.no(),ts:Date.now(),customerId:cid,customerName:cu.name,tier,lines:[{pid:p.id,catId:p.cat,name:p.name,size:p.size,unit:p.unit,qty,baseQty:qty,price,cost:p.cost}],sub,autoDisc:auto,disc:0,vat,total,profit:0,payment:pay,status:'final',checkId:null,note:''};
          const before=p.stock; S.commit(st=>S.apply(st,inv)); return {before, local:S.prod(p.id).stock, pid:p.id}; }"""
        r = await pg2.evaluate("("+mk+")('cu-1', 3, 'cash')"); await pg2.wait_for_timeout(1200)
        st = await pg2.evaluate("({stock:TY.s.prod('%s').stock, n:TY.s.state.invoices.length, last:TY.s.state.invoices.slice(-1)[0].no, id:TY.s.state.invoices.slice(-1)[0].id})" % r['pid'])
        print('optimistic', r, '-> after server sync', st)
        print('server stock:', [x for x in call('GET','/api/state',None,tok)[1]['products'] if x['id']==r['pid']][0]['stock'])
        # server rejection: sale far above stock -> toast + rollback
        await pg2.evaluate("("+mk+")('cu-1', 99999, 'cash')"); await pg2.wait_for_timeout(1500)
        print('rollback stock:', await pg2.evaluate("TY.s.prod('%s').stock" % r['pid']), '| toast:', (await pg2.locator('.tt').last.inner_text()).replace('\n',' ')[:80])
        # reload keeps session (token in sessionStorage)
        await pg2.reload(); await pg2.wait_for_timeout(900); print('after reload shell visible:', await pg2.locator('#shell').is_visible())
        print('errors:', errs)
        await b.close()
asyncio.run(main()); srv.terminate()
