import sys, pathlib as _p; sys.path.insert(0, str(_p.Path(__file__).resolve().parent))
from _pg import pgenv
import asyncio, json, subprocess, time, urllib.request, pathlib, os, tempfile
from playwright.async_api import async_playwright
ui = pathlib.Path(__file__).resolve().parents[2]; bk = tempfile.mkdtemp()
srv = subprocess.Popen(['node','src/server.js'], cwd=ui/'backend', env=pgenv(PORT='3104', JWT_SECRET='t', BACKUP_DIR=bk), stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
def call(m, p, b=None, t=None):
    r = urllib.request.Request('http://localhost:3104'+p, method=m, data=json.dumps(b).encode() if b is not None else None, headers={'content-type':'application/json', **({'authorization':'Bearer '+t} if t else {})})
    with urllib.request.urlopen(r) as x: return x.status, json.loads(x.read())
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); errs=[]
        pg = await b.new_page(); await pg.route('**/fonts.g*', lambda r: r.abort()); await pg.goto('file://'+str(ui/'index.html')); seed = await pg.evaluate('TY.seed()')
        for _ in range(40):
            try: call('GET','/api/health'); break
            except Exception: time.sleep(.25)
        tok = call('POST','/api/auth/login',{'username':'admin','password':'1234'})[1]['token']; call('POST','/api/admin/import', seed, tok)
        call('POST','/api/expenses',{'cat':'اجاره','amount':5000},tok)
        pg2 = await b.new_page(viewport={'width':1400,'height':1000}); pg2.on('pageerror', lambda e: errs.append(str(e)))
        await pg2.route('**/fonts.g*', lambda r: r.abort()); await pg2.goto('http://localhost:3104/?api=1'); await pg2.wait_for_timeout(400)
        await pg2.fill('#lu','admin'); await pg2.fill('#lp','1234'); await pg2.press('#lp','Enter'); await pg2.wait_for_timeout(800)
        await pg2.click('#sidebar [data-nav="settings"]'); await pg2.wait_for_timeout(800); await pg2.click('.snv[data-tab="data"]'); await pg2.wait_for_timeout(300)
        print('reset hidden:', not await pg2.locator('#sReset').is_visible(), '| list:', (await pg2.inner_text('#sBkList')).strip()[:40])
        async with pg2.expect_download() as d: await pg2.click('#sBack')
        path = await (await d.value).path(); data = json.load(open(path)); print('downloaded format:', data['format'], 'products', len(data['tables']['products']))
        await pg2.click('#sBkNow'); await pg2.wait_for_timeout(700); print('server list now has rows:', await pg2.locator('[data-bk]').count())
        # damage data, then restore from the downloaded file via UI
        call('POST','/api/expenses',{'cat':'خراب','amount':1},tok); n0 = len(call('GET','/api/state',None,tok)[1]['expenses'])
        await pg2.set_input_files('#sFile', path); await pg2.wait_for_timeout(400); await pg2.click('[data-ok]'); await pg2.wait_for_timeout(1500)
        print('expenses before/after restore:', n0, len(call('GET','/api/state',None,tok)[1]['expenses']), '| local state expenses:', await pg2.evaluate('TY.s.state.expenses.length'))
        print('invalid file toast:', end=' ')
        open('/tmp/bad.json','w').write('{"x":1}'); await pg2.set_input_files('#sFile','/tmp/bad.json'); await pg2.wait_for_timeout(500); print((await pg2.locator('.tt').last.inner_text()).replace('\n',' ')[:40])
        print('files on disk:', sorted(os.listdir(bk))[:3], 'errors:', errs)
        await b.close()
asyncio.run(main()); srv.terminate()
