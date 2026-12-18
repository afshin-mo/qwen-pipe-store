import sys, pathlib as _p; sys.path.insert(0, str(_p.Path(__file__).resolve().parent))
from _pg import pgenv
import asyncio, json, subprocess, time, urllib.request, pathlib, os
from playwright.async_api import async_playwright
ui = pathlib.Path(__file__).resolve().parents[2]
srv = subprocess.Popen(['node','src/server.js'], cwd=ui/'backend', env=pgenv(PORT='3102', JWT_SECRET='t'), stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
def call(m, p, b=None, t=None):
    r = urllib.request.Request('http://localhost:3102'+p, method=m, data=json.dumps(b).encode() if b is not None else None, headers={'content-type':'application/json', **({'authorization':'Bearer '+t} if t else {})})
    try:
        with urllib.request.urlopen(r) as x: return x.status, json.loads(x.read())
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read())
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); errs=[]
        pg = await b.new_page(); await pg.route('**/fonts.g*', lambda r: r.abort()); await pg.goto('file://'+str(ui/'index.html'))
        seed = await pg.evaluate('TY.seed()')
        for _ in range(40):
            try: call('GET','/api/health'); break
            except Exception: time.sleep(.25)
        tok = call('POST','/api/auth/login',{'username':'admin','password':'1234'})[1]['token']; call('POST','/api/admin/import', seed, tok)
        pg2 = await b.new_page(viewport={'width':1400,'height':900}); pg2.on('pageerror', lambda e: errs.append(str(e)))
        puts=[]; pg2.on('request', lambda r: puts.append(r.method+' '+r.url.split('/api')[-1]) if r.method in ('PUT','DELETE') else None)
        await pg2.route('**/fonts.g*', lambda r: r.abort()); await pg2.goto('http://localhost:3102/?api=1'); await pg2.wait_for_timeout(400)
        await pg2.fill('#lu','admin'); await pg2.fill('#lp','1234'); await pg2.press('#lp','Enter'); await pg2.wait_for_timeout(900)
        W = lambda: pg2.wait_for_timeout(900)
        sv = lambda k: call('GET','/api/state',None,tok)[1][k]
        # 1 add product
        await pg2.evaluate("TY.s.commit(st=>st.products.push({id:'p-new',code:'NEW-1',name:'کالای آزمایشی',brand:'x',size:'۲۰',cat:'c-ppr',unit:'عدد',branch:0,stock:12,min:3,cost:1000,trade:1500,retail:1800,loc:'A'}))"); await W()
        pn = [x for x in sv('products') if x['id']=='p-new']; print('1 add product:', pn and (pn[0]['name'], pn[0]['stock']))
        # 2 edit price
        await pg2.evaluate("TY.s.commit(st=>{st.products.find(x=>x.id==='p-new').retail=2500})"); await W()
        print('2 edit retail:', [x for x in sv('products') if x['id']=='p-new'][0]['retail'])
        # 3 sale must NOT cause master PUTs
        puts.clear()
        await pg2.evaluate("""(()=>{const S=TY.s,p=S.prod('p-new'),inv={id:'t',no:S.no(),ts:Date.now(),customerId:'walkin',customerName:'مشتری حضوری',tier:'retail',lines:[{pid:p.id,catId:p.cat,name:p.name,size:p.size,unit:p.unit,qty:2,baseQty:2,price:2500,cost:1000}],sub:5000,autoDisc:0,disc:0,vat:500,total:5500,profit:0,payment:'cash',status:'final',checkId:null,note:''};S.commit(st=>S.apply(st,inv))})()"""); await W()
        print('3 master PUTs during sale:', [x for x in puts if 'invoices' not in x], '| stock now', [x for x in sv('products') if x['id']=='p-new'][0]['stock'])
        # 4 delete product / customer(with history) / customer(new)
        await pg2.evaluate("TY.s.commit(st=>{st.customers.push({id:'cu-new',name:'مشتری تازه',trade:'t',phone:'1',disc:5,limit:1000,debt:0})})"); await W()
        await pg2.evaluate("TY.s.commit(st=>{st.customers=st.customers.filter(x=>x.id!=='cu-new')})"); await W()
        print('4a new customer deleted on server:', not [x for x in sv('customers') if x['id']=='cu-new'])
        await pg2.evaluate("TY.s.commit(st=>{st.customers=st.customers.filter(x=>x.id!=='cu-1')})"); await W(); await pg2.wait_for_timeout(600)
        print('4b customer with invoices restored:', await pg2.evaluate("!!TY.s.cust('cu-1')"), '| toast:', (await pg2.locator('.tt').last.inner_text()).replace('\n',' ')[:70])
        await pg2.evaluate("TY.s.commit(st=>{st.products=st.products.filter(x=>x.id!=='p-new')})"); await W()
        print('4c product soft-deleted:', not [x for x in sv('products') if x['id']=='p-new'])
        # 5 new user logs in
        await pg2.evaluate("TY.s.commit(st=>st.users.push({id:'u-new',name:'کاربر جدید',username:'Ali',pass:'abcd',role:'cashier',perms:['pos'],lastLogin:null}))"); await W()
        print('5 new user login:', call('POST','/api/auth/login',{'username':'ali','password':'abcd'})[0], '| bad pass:', call('POST','/api/auth/login',{'username':'ali','password':'zzzz'})[0])
        # 6 settings
        await pg2.evaluate("TY.s.commit(st=>{st.settings.storeName='فروشگاه تست'})"); await W()
        print('6 settings:', sv('settings')['storeName'], '| non-admin pref allowed:', call('PUT','/api/settings',{'theme':'dark','storeName':'hack'}, call('POST','/api/auth/login',{'username':'ali','password':'abcd'})[1]['token'])[0], sv('settings')['storeName'], sv('settings')['theme'])
        print('errors:', errs)
        await b.close()
asyncio.run(main()); srv.terminate()
