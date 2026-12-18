import sys, pathlib as _p; sys.path.insert(0, str(_p.Path(__file__).resolve().parent))
from _pg import pgenv
import asyncio, subprocess, time, urllib.request, pathlib, os, json
from playwright.async_api import async_playwright
ui = pathlib.Path(__file__).resolve().parents[2]
srv = subprocess.Popen(['node','src/server.js'], cwd=ui/'backend', env=pgenv(PORT='3105', JWT_SECRET='t', ADMIN_PASS='Fresh-Pass-1', BACKUP_DIR=''), stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
async def main():
    for _ in range(40):
        try: urllib.request.urlopen('http://localhost:3105/api/health'); break
        except Exception: time.sleep(.25)
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width':1300,'height':900}); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e))); await pg.route('**/fonts.g*', lambda r: r.abort())
        await pg.goto('http://localhost:3105/?api=1'); await pg.wait_for_timeout(500)
        print('snapshot at api.js load has products:', await pg.evaluate("(()=>{try{return JSON.parse(JSON.stringify(TY.s.state||null))&&TY.s.state.products.length}catch(e){return 'ERR '+e.message}})()"))
        await pg.fill('#lu','admin'); await pg.fill('#lp','Fresh-Pass-1'); await pg.press('#lp','Enter'); await pg.wait_for_timeout(900)
        print('after login products on server:', await pg.evaluate('TY.s.state.products.length'))
        pg.once('dialog', lambda d: asyncio.ensure_future(d.accept('wrong-pass')))
        print('wrong password ->', await pg.evaluate("TY.api.importDemo().then(r=>JSON.stringify(r)).catch(e=>'ERR '+e.message)"), '| products still:', await pg.evaluate('TY.s.state.products.length'))
        pg.once('dialog', lambda d: asyncio.ensure_future(d.accept('Fresh-Pass-1')))
        print('importDemo ->', await pg.evaluate("TY.api.importDemo().then(r=>JSON.stringify(r)).catch(e=>'ERR '+e.message)"))
        await pg.wait_for_timeout(600)
        print('products/invoices/users after:', await pg.evaluate('[TY.s.state.products.length, TY.s.state.invoices.length, TY.s.state.users.map(u=>u.username).join(",")]'), '| still logged in:', await pg.locator('#shell').is_visible())
        rr = urllib.request.Request('http://localhost:3105/api/auth/login', data=json.dumps({'username':'admin','password':'Fresh-Pass-1'}).encode(), headers={'content-type':'application/json'}); print('admin login with same pass:', urllib.request.urlopen(rr).status)
        try:
            rr = urllib.request.Request('http://localhost:3105/api/auth/login', data=json.dumps({'username':'cashier','password':'1234'}).encode(), headers={'content-type':'application/json'}); urllib.request.urlopen(rr)
        except urllib.error.HTTPError as e: print('demo cashier login rejected:', e.code)
        print('errors:', errs); await b.close()
asyncio.run(main()); srv.terminate()
