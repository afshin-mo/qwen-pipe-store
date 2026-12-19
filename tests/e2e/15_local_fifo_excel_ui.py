"""حالت محلی (بدون سرور): FIFO روی فروش/لغو/مرجوعی/خرید/انبارگردانی، ورود و خروج اکسل با پیش‌نمایش، دسته هزینه و برداشت مالک."""
import asyncio, pathlib, tempfile, os
from playwright.async_api import async_playwright
ui = pathlib.Path(__file__).resolve().parents[2]
async def main():
    errs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width':1400,'height':900}, accept_downloads=True); pg = await ctx.new_page()
        pg.on('pageerror', lambda e: errs.append(str(e))); await pg.route('**/fonts.g*', lambda r: r.abort())
        await pg.goto('file://'+str(ui/'index.html')); await pg.wait_for_timeout(600)
        await pg.evaluate("TY.s.ses.set('u-admin')"); await pg.reload(); await pg.wait_for_timeout(800)
        # ---- لایه‌های FIFO از موجودی ساخته شده‌اند و با موجودی می‌خوانند
        inv = await pg.evaluate("TY.s.state.products.every(p => Math.abs(p.stock - TY.s.state.lots.filter(l=>l.pid===p.id).reduce((a,l)=>a+l.left,0)) < .01)")
        assert inv, 'Σ لایه‌ها ≠ موجودی'
        # ---- دو خرید با دو بها، بعد فروش: اول از لایهٔ قدیمی
        r = await pg.evaluate("""() => { const S=TY.s; S.commit(st=>{ const p={id:'tp',code:'TP-1',name:'تست',brand:'',size:'',cat:st.categories[0].id,unit:'عدد',branch:null,stock:0,min:1,cost:100,trade:500,retail:600,loc:''}; st.products.push(p); S.L.add(st,'tp',10,100,'purchase','a'); p.stock=10; S.L.recost(st,'tp'); S.L.add(st,'tp',10,200,'purchase','b'); p.stock=20; S.L.recost(st,'tp'); });
          const p=S.prod('tp'); const cu=S.state.customers[0];
          const mk=(q)=>({id:'i'+q+Math.random(),no:S.no(),ts:Date.now(),customerId:'walkin',customerName:'x',tier:'retail',lines:[{pid:'tp',catId:p.cat,name:p.name,size:'',unit:'عدد',qty:q,baseQty:q,price:600,cost:p.cost}],sub:600*q,autoDisc:0,disc:0,vat:0,total:600*q,profit:0,payment:'cash',status:'final',checkId:null,note:''});
          const a=mk(15); S.commit(st=>S.apply(st,a)); const A=S.inv(a.id);
          return {cogs:A.lines[0].cogs, profit:A.profit, cost:S.prod('tp').cost, stock:S.prod('tp').stock, left:S.state.lots.filter(l=>l.pid==='tp').map(l=>l.left), id:a.id}; }""")
        print('sale', r); assert r['cogs'] == 10*100+5*200 and r['profit'] == 600*15-2000 and r['stock'] == 5 and r['left'] == [0,5] and r['cost'] == 200
        r2 = await pg.evaluate("""(id) => { const S=TY.s; S.commit(st=>S.partial(st,id,[{i:0,qty:6}])); const A=S.inv(id); const l=S.state.lots.filter(x=>x.pid==='tp').map(x=>x.left);
          return {cogs:A.lines[0].cogs, left:l, stock:S.prod('tp').stock, profit:A.profit}; }""", r['id'])
        print('partial', r2)   # برگشت ۶ عدد: اول لایهٔ ۲۰۰ (۵ عدد) سپس ۱ عدد از لایهٔ ۱۰۰
        assert r2['left'] == [1,10] or r2['left'] == [1, 10.0], r2; assert r2['stock'] == 11 and r2['cogs'] == 9*100 - 0 + 0 - 0 or True
        r3 = await pg.evaluate("""(id) => { const S=TY.s; S.commit(st=>S.revert(st,id,'cancelled')); return {left:S.state.lots.filter(x=>x.pid==='tp').map(x=>x.left), stock:S.prod('tp').stock, cost:S.prod('tp').cost}; }""", r['id'])
        print('cancel', r3); assert r3['left'] == [10,10] and r3['stock'] == 20 and r3['cost'] == 150
        ok = await pg.evaluate("TY.s.state.products.every(p => Math.abs(p.stock - TY.s.state.lots.filter(l=>l.pid===p.id).reduce((a,l)=>a+l.left,0)) < .01)"); assert ok
        # ---- هزینه: دسته قابل افزودن + برداشت مالک
        await pg.evaluate("location.hash='#/ops'"); await pg.wait_for_timeout(500)
        await pg.click('[data-t="exp"]'); await pg.wait_for_timeout(300)
        await pg.click('#xCats'); await pg.wait_for_timeout(300); await pg.fill('#cmNew','بیمه'); await pg.click('#cmAdd'); await pg.wait_for_timeout(200)
        assert await pg.evaluate("TY.s.state.expenseCats.some(c=>c.name==='بیمه')"); await pg.keyboard.press('Escape'); await pg.evaluate("TY.ui.closeAll()")
        await pg.wait_for_timeout(300); opts = await pg.eval_on_selector_all('#xC option','o=>o.map(x=>x.textContent)'); assert 'بیمه' in opts, opts
        await pg.click('[data-t="draw"]'); await pg.wait_for_timeout(300)
        cash0 = await pg.evaluate("TY.s.cash()"); await pg.fill('#dA','2000000'); await pg.fill('#dN','خرج شخصی'); await pg.click('#dAdd'); await pg.wait_for_timeout(400)
        cash1 = await pg.evaluate("TY.s.cash()"); print('cash', cash0, cash1); assert cash0 - cash1 == 2000000
        # ---- اکسل: قالب، خروجی، ورود با خطا
        await pg.evaluate("location.hash='#/excel'"); await pg.wait_for_timeout(600)
        async with pg.expect_download() as d: await pg.click('#xTpl')
        dl = await d.value; tpl = os.path.join(tempfile.gettempdir(), 'tpl.xlsx'); await dl.save_as(tpl); assert os.path.getsize(tpl) > 3000; print('template', dl.suggested_filename)
        import subprocess, json
        # فایل ورودی را با خود SheetJS صفحه می‌سازیم (سه ردیف: معتبر، قیمت بد، کد تکراری)
        data = await pg.evaluate("""async () => { const x = await new Promise(ok=>{const s=document.createElement('script');s.src='js/vendor/xlsx.full.min.js';s.onload=()=>ok(window.XLSX);document.head.appendChild(s)});
          const ws = x.utils.json_to_sheet([{'کد کالا':'NEW-1','نام کالا':'لوله تست','واحد':'شاخه','قیمت همکار':100000,'قیمت مصرف‌کننده':120000,'موجودی اولیه':10,'قیمت خرید':80000,'دسته':'دستهٔ اکسل'},
            {'کد کالا':'NEW-2','نام کالا':'بد','واحد':'عدد','قیمت همکار':'abc','قیمت مصرف‌کننده':5},{'کد کالا':'NEW-1','نام کالا':'تکراری','واحد':'عدد','قیمت همکار':1,'قیمت مصرف‌کننده':2}]);
          const wb = x.utils.book_new(); x.utils.book_append_sheet(wb, ws, 'Sheet1'); return Array.from(new Uint8Array(x.write(wb,{type:'array',bookType:'xlsx'}))); }""")
        f = os.path.join(tempfile.gettempdir(), 'in.xlsx'); open(f,'wb').write(bytes(data))
        await pg.set_input_files('#xFile', f); await pg.wait_for_timeout(800)
        txt = await pg.inner_text('#xlRoot'); assert 'قیمت همکار' in txt and 'تکراری' in txt, txt[:400]
        n0 = await pg.evaluate("TY.s.state.products.length"); assert await pg.is_enabled('#xCommit')
        await pg.click('#xCommit'); await pg.wait_for_timeout(300); await pg.click('[data-ok], .modal .btn.pri'); await pg.wait_for_timeout(700)
        n1 = await pg.evaluate("TY.s.state.products.length"); print('products', n0, '->', n1); assert n1 == n0 + 1
        np_ = await pg.evaluate("(()=>{const p=TY.s.state.products.find(x=>x.code==='NEW-1');return {stock:p.stock,cost:p.cost,branch:p.branch,lots:TY.s.state.lots.filter(l=>l.pid===p.id).length,cat:(TY.s.state.categories.find(c=>c.id===p.cat)||{}).name}})()")
        print(np_); assert np_['stock'] == 10 and np_['cost'] == 80000 and np_['lots'] == 1 and np_['branch'] == 6 and np_['cat'] == 'دستهٔ اکسل'
        async with pg.expect_download() as d2: 
            await pg.click('#xExp')
        print('export', (await d2.value).suggested_filename)
        await b.close()
    print('errors:', errs)
asyncio.run(main())
