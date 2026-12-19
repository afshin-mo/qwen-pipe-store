/* داشبورد · صندوق فروش · انبار */
(()=>{const U=TY.u,S=TY.s,UI=TY.ui,CH=TY.ch,V=TY.v=TY.v||{};
const M=()=>TY.md;
const art=n=>TY.art?TY.art.get(n):'';
/* ---------- داشبورد ---------- */
const D={mode:'week',q:'',sort:'date'};
const days=n=>{const labels=[],total=[];
for(let d=n-1;d>=0;d--){const s=U.addDays(U.dayStart(Date.now()),-d),e=s+864e5,inv=S.fin().filter(i=>i.ts>=s&&i.ts<e);
labels.push(n===7?U.weekday(s):U.jalaliShort(s));total.push(U.sum(inv,i=>i.total))}
return{labels,total}};
const months=()=>{const labels=[],total=[];
for(let m=5;m>=0;m--){const r=new Date();r.setMonth(r.getMonth()-m);const j=U.jp(r.getTime());
const inv=S.fin().filter(i=>{const p=U.jp(i.ts);return p.y===j.y&&p.m===j.m});
labels.push(U.monthName(r.getTime()));total.push(U.sum(inv,i=>i.total))}
return{labels,total}};
function invRows(){
let l=S.state.invoices.slice();
if(D.q){const q=U.norm(D.q);l=l.filter(i=>U.match(i.no+' '+i.customerName, q))}
l.sort((a,b)=>D.sort==='amount'?b.total-a.total:b.ts-a.ts);
return l.slice(0,7);
}
function invTable(root){
const body=U.$('#dBody',root);if(!body)return;
const rows=invRows();
body.innerHTML=rows.length?rows.map(i=>
'<tr class="cl" data-inv="'+i.id+'"><td><div class="fx"><span class="av">'+U.esc(U.ini(i.customerName))+'</span>'
+'<div><b style="font-size:12.5px">'+U.esc(i.customerName)+'</b><div class="fa xs mono">'+U.esc(i.no)+'</div></div></div></td>'
+'<td class="nw">'+U.jalaliShort(i.ts)+' · '+U.time(i.ts)+'</td>'
+'<td>'+U.tierBg(i.tier)+'</td><td class="m"><b>'+U.fmt(i.total)+'</b></td>'
+'<td>'+U.payBg(i.payment)+'</td><td>'+U.invBg(i.status)+(i.partial?' <span class="bg war">جزئی</span>':'')+'</td>'
+'<td><div class="acts"><button class="ib s" data-pr="'+i.id+'" title="پیش‌نمایش و چاپ">'+U.icon('print',13)+'</button>'
+'<button class="ib s" data-eye="'+i.id+'" title="جزئیات">'+U.icon('eye',13)+'</button></div></td></tr>').join('')
:'<tr><td colspan="7"><div class="empty"><div style="width:200px">'+art('empty')+'</div><b>فاکتوری یافت نشد</b></div></td></tr>';
U.$$('[data-inv]',body).forEach(tr=>tr.addEventListener('click',e=>{if(e.target.closest('button'))return;M().invoice(tr.dataset.inv)}));
U.$$('[data-pr]',body).forEach(b=>b.addEventListener('click',()=>TY.pr.open('invoice',S.inv(b.dataset.pr))));
U.$$('[data-eye]',body).forEach(b=>b.addEventListener('click',()=>M().invoice(b.dataset.eye)));
}
V.dashboard={render(root){
const u=S.user();
const y=U.addDays(U.dayStart(Date.now()),-1);
const yest=U.sum(S.fin().filter(i=>i.ts>=y&&i.ts<y+864e5),i=>i.total);
const ti=S.fin().filter(i=>i.ts>=U.dayStart(Date.now())),tt=U.sum(ti,i=>i.total);
const ch=yest?(tt-yest)/yest*100:0,low=S.low(),pend=S.pend(),near=S.near(),nb=near?U.dueBadge(near):null,w=days(7);
const catVals=S.state.categories.map(c=>U.sum(S.state.products.filter(p=>p.cat===c.id),p=>p.stock*p.cost));
const chkVals=pend.slice(0,7).map(c=>c.amount);
const lowVals=low.slice(0,7).map(p=>Math.max(1,p.min-p.stock));
const tile=(icon,label,val,unit,sub,id,pm)=>'<div class="st'+(id?' click':'')+'"'+(id?' id="'+id+'"':'')+(pm?' data-perm="'+pm+'"':'')+'>'
+'<div class="l">'+U.icon(icon,16)+' '+label+'</div><div class="val"><span data-cu="'+val+'"'+(unit==='num'?' data-f="num"':'')+'>۰</span> <small>'+(unit==='num'?'قلم':'تومان')+'</small></div>'
+'<div class="s">'+sub+'</div><div class="mini" id="m-'+icon+'"></div></div>';
root.innerHTML='<div class="card hero"><div class="hero-t"><h2>خوش آمدید، '+U.esc(u.name)+'</h2>'
+'<div class="sub">'+U.jalaliFull(Date.now())+' · نبض فروشگاه، انبار و دفتر چک</div>'
+'<div class="hero-a" style="margin-top:14px"><button class="btn pri" id="dNew">'+U.icon('plus',16)+' فاکتور جدید</button>'
+'<button class="btn" id="dHelp">'+U.icon('keys',15)+' راهنمای کیبورد</button></div></div>'
+'<div class="hero-art">'+art('line')+'</div></div>'
+'<div class="card p" style="margin-bottom:16px"><div class="fx" style="margin-bottom:14px;flex-wrap:wrap">'
+'<div><div class="ct">نتایج فروش فروشگاه</div><div class="cs">وضعیت زندهٔ صندوق، انبار و چک‌ها</div></div>'
+'<div class="ca"><span class="chip">'+U.icon('cal',13)+' '+U.monthName(Date.now())+'</span>'
+'<button class="ib" id="dRefresh" title="بازخوانی">'+U.icon('refresh',16)+'</button></div></div>'
+'<div class="stats">'
+tile('chart','فروش خالص امروز',tt,'money','<span class="bg '+(ch>=0?'ok':'dan')+'">'+U.icon(ch>=0?'upR':'downR',11)+' '+U.pct(Math.abs(ch))+'</span> '+U.num(ti.length)+' فاکتور',null,'sales')
+tile('box','ارزش موجودی انبار',S.value(),'money',U.num(S.state.products.length)+' قلم در ۴ سالن',null,'cost')
+tile('ledger','چک‌های در جریان',U.sum(pend,c=>c.amount),'money',U.num(pend.length)+' فقره'+(nb?' · <span class="bg '+nb.c+'">'+nb.t+'</span>':''),null,'checks|reports')
+tile('alert','اقلام رو به اتمام',low.length,'num','کمتر از نقطه سفارش · بررسی انبار ←','dLow')
+'</div></div>'
+'<div class="g2" data-perm="sales"><div class="card"><div class="ch"><div><div class="ct">روند فروش</div><div class="cs">مجموع فروش هر بازه (تومان)</div></div>'
+'<div class="ca"><div class="seg" id="dMode"><button class="'+(D.mode==='week'?'on':'')+'" data-m="week">هفتگی</button>'
+'<button class="'+(D.mode==='month'?'on':'')+'" data-m="month">ماهانه</button></div></div></div>'
+'<div class="cb"><div class="chart" id="dCaps"></div></div></div>'
+'<div class="card"><div class="ch"><div><div class="ct">سهم گروه‌های کالایی</div><div class="cs">درآمد ۳۰ روز اخیر</div></div></div>'
+'<div class="cb" id="dDonut"></div></div></div>'
+'<div class="card" data-perm="sales"><div class="ch"><div><div class="ct">آخرین فاکتورهای ثبت‌شده</div><div class="cs">مشاهده، چاپ یا تغییر وضعیت</div></div>'
+'<div class="ca"><div class="sb" style="min-width:190px">'+U.icon('search',15)+'<input class="in" id="dQ" placeholder="جستجوی فاکتور…" value="'+U.esc(D.q)+'"></div>'
+'<button class="btn s" id="dSort">'+U.icon('sort',14)+' '+(D.sort==='date'?'جدیدترین':'بیشترین مبلغ')+'</button>'
+'<button class="btn s" id="dAll">همه فاکتورها</button></div></div>'
+'<div class="tw"><table class="tb"><thead><tr><th>خریدار / شماره</th><th>تاریخ</th><th>تعرفه</th><th>مبلغ (تومان)</th><th>تسویه</th><th>وضعیت</th><th>عملیات</th></tr></thead>'
+'<tbody id="dBody"></tbody></table></div></div>';
U.$$('[data-cu]',root).forEach(el=>U.countUp(el,+el.dataset.cu,el.dataset.f==='num'?U.num:U.fmt));
CH.mini(U.$('#m-chart',root),w.total,CH.v('--t1i'));
CH.mini(U.$('#m-box',root),catVals,CH.v('--t2i'));
CH.mini(U.$('#m-ledger',root),chkVals.length?chkVals:[1],CH.v('--t3i'));
CH.mini(U.$('#m-alert',root),lowVals.length?lowVals:[1],CH.v('--t4i'));
const caps=()=>{const box=U.$('#dCaps');if(!box)return;
const d=D.mode==='week'?days(7):months();
CH.caps(box,{labels:d.labels,values:d.total,height:268})};
caps();
const since=U.addDays(Date.now(),-30),rev={};
S.fin().filter(i=>i.ts>=since).forEach(i=>i.lines.forEach(l=>{rev[l.catId]=(rev[l.catId]||0)+l.price*l.qty}));
const donutItems=()=>S.state.categories.map(c=>({label:c.name,value:rev[c.id]||0,color:U.tone(c.tone)}));
CH.donut(U.$('#dDonut',root),{center:'مجموع فروش',items:donutItems()});
TY.app._charts=()=>{caps();const d=U.$('#dDonut');if(d)CH.donut(d,{center:'مجموع فروش',items:donutItems()})};
invTable(root);
U.$('#dHelp',root).addEventListener('click',()=>TY.help.open());
U.$('#dNew',root).addEventListener('click',()=>TY.app.go('pos'));
U.$('#dRefresh',root).addEventListener('click',()=>{TY.app.refresh();UI.toast('داده‌ها بازخوانی شد.','info')});
U.$('#dAll',root).addEventListener('click',()=>TY.app.go(S.can('reports')?'reports':'pos'));
U.$('#dLow',root).addEventListener('click',()=>{TY.wh.low=true;TY.wh.q='';TY.wh.cat='all';TY.app.go('warehouse')});
U.$('#dSort',root).addEventListener('click',()=>{D.sort=D.sort==='date'?'amount':'date';TY.app.refresh()});
U.$$('#dMode button',root).forEach(b=>b.addEventListener('click',()=>{D.mode=b.dataset.m;
U.$$('#dMode button',root).forEach(x=>x.classList.toggle('on',x===b));caps();TY.snd.play('click')}));
const q=U.$('#dQ',root);
q.addEventListener('input',U.debounce(()=>{D.q=q.value;invTable(root)},140));
q.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();q.value='';D.q='';invTable(root)}});
}};
/* ---------- صندوق ---------- */
const P=TY.pos={q:'',cat:'all',tier:'retail',cust:'walkin',cart:[],disc:0,pay:'card',cmode:'check',check:{sayadi:'',bank:'ملت',due:'',drawer:''},sort:'def',act:0,tab:'i',note:'',recv:0};
const cu=()=>P.cust==='walkin'?null:S.cust(P.cust);
const list=()=>{let l=S.state.products.filter(p=>P.cat==='all'||p.cat===P.cat);
if(P.q){const q=U.norm(U.toEn(P.q));l=l.filter(p=>U.match(p.name+' '+p.brand+' '+p.code+' '+p.size, q))}
if(P.sort==='cheap')l=[...l].sort((a,b)=>S.price(a,P.tier,a.unit)-S.price(b,P.tier,b.unit));
else if(P.sort==='exp')l=[...l].sort((a,b)=>S.price(b,P.tier,b.unit)-S.price(a,P.tier,a.unit));
else if(P.sort==='stock')l=[...l].sort((a,b)=>b.stock-a.stock);
return l};
const tot=()=>{const sub=U.sum(P.cart,l=>l.price*l.qty),c=cu(),auto=c?Math.round(sub*c.disc/100):0;
const disc=U.clamp(P.disc,0,Math.max(0,sub-auto)),vat=Math.round((sub-auto-disc)*S.state.settings.vat/100);
return{sub,auto,disc,vat,total:sub-auto-disc+vat}};
const over=()=>{const c=cu();return!!c&&P.pay==='check'&&P.cmode==='credit'&&c.debt+tot().total>c.limit};
const short=()=>P.pay==='cash'&&P.recv>0&&P.recv<tot().total;
V.pos={render(root){TY.app._charts=null;
if(P.cust!=='walkin'&&!S.cust(P.cust))P.cust='walkin';
root.innerHTML='<div class="hd"><div><h2>فروش سریع (POS)</h2><div class="sub">جستجو یا اسکن بارکد، افزودن با Enter، ثبت با F9</div></div>'
+'<div class="ha"><div class="seg" id="tier" data-perm="discount"><button class="'+(P.tier==='retail'?'on':'')+'" data-t="retail">مصرف‌کننده</button>'
+'<button class="'+(P.tier==='trade'?'on':'')+'" data-t="trade">نرخ همکار</button></div></div></div>'
+'<div class="seg pmob" id="ptabs" style="width:100%;justify-content:center"><button class="'+(P.tab==='i'?'on':'')+'" data-tab="i">'+U.icon('box',15)+' کالاها</button>'
+'<button class="'+(P.tab==='c'?'on':'')+'" data-tab="c">'+U.icon('cart',15)+' سبد <span class="cnt" id="tcnt">'+U.num(P.cart.length)+'</span></button></div>'
+'<div class="pos" data-t="'+P.tab+'">'
+'<section class="card pi"><div class="ptb"><div class="sb">'+U.icon('search',16)+'<input class="in" id="pq" placeholder="جستجو یا اسکن بارکد کالا…" value="'+U.esc(P.q)+'"></div>'
+'<select class="sel" id="psort" style="width:150px"><option value="def">مرتب‌سازی</option>'
+'<option value="cheap" '+(P.sort==='cheap'?'selected':'')+'>ارزان‌ترین</option>'
+'<option value="exp" '+(P.sort==='exp'?'selected':'')+'>گران‌ترین</option>'
+'<option value="stock" '+(P.sort==='stock'?'selected':'')+'>بیشترین موجودی</option></select></div>'
+'<div class="cats" id="pcats"></div><div class="pgw"><div class="pg" id="pgrid"></div><div id="pempty"></div></div></section>'
+'<section class="card pc"><div class="chead">'+U.icon('cart',17)+'<b style="font-size:13.5px">سبد فاکتور</b><span class="cnt" id="ccnt">'+U.num(P.cart.length)+'</span><div class="sp"></div>'
+'<button class="ib s" id="park" title="پارک سبد">'+U.icon('park',14)+'</button>'
+'<button class="ib s dan" id="clear" title="خالی کردن">'+U.icon('trash',14)+'</button></div>'
+'<div id="parks"></div>'
+'<div style="padding:10px 16px 3px"><div class="fld" style="margin-bottom:5px"><label>مشتری / تاسیسات‌کار</label>'
+'<div class="fx" style="gap:6px"><select class="sel" id="pcust" style="flex:1"><option value="walkin">مشتری حضوری</option>'
+S.state.customers.map(c=>'<option value="'+c.id+'" '+(P.cust===c.id?'selected':'')+'>'+U.esc(c.name)+' — '+U.pct(c.disc)+'</option>').join('')
+'</select><button class="ib" id="cadd" title="همکار جدید">'+U.icon('plus',15)+'</button></div></div>'
+'<div class="fld" style="margin-bottom:2px"><label>شرح فاکتور (چاپ می‌شود)</label>'
+'<input class="in" id="pnote" value="'+U.esc(P.note)+'" placeholder="پروژه، محل تحویل…" style="padding:7px 11px;font-size:12px"></div></div>'
+'<div class="lines" id="lines"></div><div class="tot" id="tot"></div>'
+'<div class="payf"><div class="seg" id="pay" style="width:100%;justify-content:center">'
+'<button class="'+(P.pay==='card'?'on':'')+'" data-p="card">'+U.icon('card',14)+' کارتخوان</button>'
+'<button class="'+(P.pay==='cash'?'on':'')+'" data-p="cash">'+U.icon('cash',14)+' نقدی</button>'
+'<button class="'+(P.pay==='check'?'on':'')+'" data-p="check">'+U.icon('ledger',14)+' چک / نسیه</button></div><div id="pextra"></div></div>'
+'<div class="subm"><button class="btn pri l bl" id="submit">'+U.icon('print',17)+' ثبت و پیش‌نمایش فاکتور</button></div></section></div>';
{const b=document.createElement('button');b.id='pcbar';b.className='pcbar';b.hidden=true;document.body.appendChild(b)}     // به body وصل می‌شود چون #page ترنسفورم دارد و position:fixed را می‌شکند
cats(root);grid(root);cart(root);extra(root);bind(root)}};
const cats=root=>{const el=U.$('#pcats',root);if(!el)return;
el.innerHTML='<button class="chip '+(P.cat==='all'?'on':'')+'" data-c="all">همه کالاها</button>'
+S.state.categories.map(c=>'<button class="chip '+(P.cat===c.id?'on':'')+'" data-c="'+c.id+'"><i class="dot" style="background:'+U.tone(c.tone)+'"></i>'+U.esc(c.name)+'</button>').join('');
U.$$('[data-c]',el).forEach(b=>b.addEventListener('click',()=>{P.cat=b.dataset.c;P.act=0;cats(root);grid(root);TY.snd.play('click')}))};
const grid=root=>{const g=U.$('#pgrid',root),em=U.$('#pempty',root);if(!g)return;const l=list();
P.act=U.clamp(P.act,0,Math.max(0,l.length-1));
g.innerHTML=l.map((p,i)=>{const pr=S.price(p,P.tier,p.unit),ot=S.price(p,P.tier==='trade'?'retail':'trade',p.unit),oos=p.stock<=0;
return '<button class="pcard '+(oos?'oos':'')+' '+(i===P.act?'on':'')+'" data-i="'+i+'" '+(oos?'disabled':'')+'>'
+'<div class="pn">'+U.esc(p.name)+'</div><div class="pm"><span>'+U.esc(p.size||p.brand||'')+'</span><span class="mono">'+U.esc(p.code)+'</span></div>'
+'<div class="pp">'+U.fmt(pr)+' <small>ت / '+U.esc(p.unit)+'</small></div>'
+(S.can('trade')||p.branch?'<div class="psub">'+(S.can('trade')?(P.tier==='trade'?'آزاد':'همکار')+': '+U.fmt(ot):'')+(p.branch?(S.can('trade')?' · ':'')+'متری '+U.fmt(Math.round(pr/p.branch)):'')+'</div>':'')
+'<div style="margin-top:auto">'+(oos?'<span class="bg dan">ناموجود</span>':U.stBg(p))+'</div></button>'}).join('');
em.innerHTML=l.length?'':'<div class="empty"><div style="width:210px">'+art('empty')+'</div><b>کالایی یافت نشد</b><button class="btn s" id="rf">پاک کردن فیلترها</button></div>';
const rf=U.$('#rf',em);
if(rf)rf.addEventListener('click',()=>{P.q='';P.cat='all';const q=U.$('#pq',root);if(q)q.value='';cats(root);grid(root)});
U.$$('.pcard',g).forEach(c=>c.addEventListener('click',()=>{P.act=+c.dataset.i;add(root,+c.dataset.i,c)}))};
const add=(root,i,el)=>{const p=list()[i];if(!p)return;
if(p.stock<=0){UI.toast('این کالا ناموجود است.','error');TY.snd.play('error');return}
const unit=p.unit,price=S.price(p,P.tier,unit),ln=P.cart.find(l=>l.pid===p.id&&l.unit===unit),av=S.avail(p,unit);
if((ln?ln.qty:0)+1>av){UI.toast('بیش از موجودی انبار نمی‌توان فروخت.','warn');TY.snd.play('error');return}
if(ln)ln.qty=U.r2(ln.qty+1);else P.cart.push({pid:p.id,unit,qty:1,price});
TY.snd.play('add');
if(el){el.classList.remove('add');void el.offsetWidth;el.classList.add('add')}
cart(root);
['#ccnt','#tcnt'].forEach(s=>{const b=U.$(s,root);if(b){b.classList.remove('bump');void b.offsetWidth;b.classList.add('bump')}})};
/* نوار شناور سبد (فقط موبایل): با اسکرول کالاها هم همیشه تعداد و مبلغ سبد دیده می‌شود و با یک لمس به سبد می‌رود */
const cbar=root=>{const el=document.getElementById('pcbar');if(!el)return;const n=P.cart.length,t=tot();
el.hidden=!n||P.tab==='c';el.innerHTML='<span class="pcb-i">'+U.icon('cart',18)+'<i class="cnt">'+U.num(n)+'</i></span><span class="pcb-t">مشاهده سبد و ثبت</span><b>'+U.money(t.total)+'</b>'};
const cart=root=>{const box=U.$('#lines',root);if(!box)return;const sc=box.scrollTop;cbar(root);
const c1=U.$('#ccnt',root),c2=U.$('#tcnt',root);
if(c1)c1.textContent=U.num(P.cart.length);
if(c2)c2.textContent=U.num(P.cart.length);
const pk=U.$('#parks',root);
pk.innerHTML=S.state.parked.length?'<div class="parks">'+S.state.parked.map(p=>{const c=p.cust==='walkin'?null:S.cust(p.cust);
return '<span class="park"><button data-res="'+p.id+'">'+U.icon('undo',12)+' '+U.esc(c?c.name:'حضوری')+' · '+U.num(p.cart.length)+'</button>'
+'<button data-drop="'+p.id+'">'+U.icon('x',11)+'</button></span>'}).join('')+'</div>':'';
U.$$('[data-res]',pk).forEach(b=>b.addEventListener('click',()=>{const p=S.state.parked.find(x=>x.id===b.dataset.res);if(!p)return;
P.cart=p.cart.filter(l=>S.prod(l.pid));P.cust=p.cust;P.tier=p.tier;P.disc=p.disc||0;
S.commit(st=>{st.parked=st.parked.filter(x=>x.id!==p.id)},{msg:'سبد بازیابی شد.',sound:'click'})}));
U.$$('[data-drop]',pk).forEach(b=>b.addEventListener('click',()=>S.commit(st=>{st.parked=st.parked.filter(x=>x.id!==b.dataset.drop)},{msg:'سبد پارک‌شده حذف شد.',undo:true})));
if(!P.cart.length)box.innerHTML='<div class="empty" style="flex:1;justify-content:center"><div style="width:190px">'+art('valve')+'</div><b>سبد خالی است</b><span class="sm">با جستجو کالا اضافه کنید</span></div>';
else{
box.innerHTML=P.cart.map((l,i)=>{const p=S.prod(l.pid);if(!p)return'';const av=S.avail(p,l.unit);
return '<div class="ln"><div class="lnt"><div class="lnn">'+U.esc(p.name)+'<small>'+U.esc(p.size||'')
+(p.branch&&l.unit==='متر'?' · ≈'+U.num1(l.qty/p.branch)+' شاخه':'')+' · موجودی '+U.num1(av)+'</small></div>'
+'<button class="ib s" style="border:0" data-rm="'+i+'">'+U.icon('x',13)+'</button></div>'
+'<div class="lnc"><div class="stp"><button data-dec="'+i+'">'+U.icon('minus',12)+'</button>'
+'<input class="qty" data-q="'+i+'" inputmode="decimal" value="'+U.num1(l.qty)+'">'
+'<button data-inc="'+i+'">'+U.icon('plus',12)+'</button></div>'
+(p.branch?'<select class="usel" data-u="'+i+'"><option '+(l.unit==='شاخه'?'selected':'')+'>شاخه</option><option '+(l.unit==='متر'?'selected':'')+'>متر</option></select>':'<span class="bg">'+U.esc(l.unit)+'</span>')
+(S.can('discount')?'<input class="fee money" data-fee="'+i+'" value="'+U.fmt(l.price)+'" title="فی (تومان)">':'<b class="fee ro">'+U.fmt(l.price)+'</b>')
+'<b class="lntot">'+U.fmt(l.price*l.qty)+'</b></div></div>'}).join('');
const cap=(i,v)=>{const l=P.cart[i],p=S.prod(l.pid),av=S.avail(p,l.unit);
if(v>av){UI.toast('به سقف موجودی محدود شد.','warn');v=av}
l.qty=U.r2(Math.max(.1,v))};
U.$$('[data-inc]',box).forEach(b=>b.addEventListener('click',()=>{const i=+b.dataset.inc;cap(i,P.cart[i].qty+1);TY.snd.play('add');cart(root)}));
U.$$('[data-dec]',box).forEach(b=>b.addEventListener('click',()=>{const i=+b.dataset.dec;if(P.cart[i].qty<=1)P.cart.splice(i,1);else cap(i,P.cart[i].qty-1);TY.snd.play('click');cart(root)}));
U.$$('[data-q]',box).forEach(i=>i.addEventListener('change',()=>{cap(+i.dataset.q,U.pf(i.value)||1);cart(root)}));
U.$$('[data-fee]',box).forEach(i=>{if(!i.disabled)i.addEventListener('change',()=>{const v=U.pi(i.value);if(v>0){P.cart[+i.dataset.fee].price=v;TY.snd.play('click')}cart(root)})});
U.$$('[data-rm]',box).forEach(b=>b.addEventListener('click',()=>{P.cart.splice(+b.dataset.rm,1);TY.snd.play('click');cart(root)}));
U.$$('[data-u]',box).forEach(s=>s.addEventListener('change',()=>{const i=+s.dataset.u,l=P.cart[i],p=S.prod(l.pid),nu=s.value;
if(nu===l.unit)return;
l.qty=nu==='متر'?U.r2(l.qty*p.branch):U.r2(Math.max(.25,l.qty/p.branch));
l.unit=nu;l.price=S.price(p,P.tier,nu);cap(i,l.qty);cart(root)}));
UI.money(box);
}
box.scrollTop=sc;totals(root)};
const totals=root=>{const el=U.$('#tot',root);if(!el)return;const t=tot(),c=cu();
el.innerHTML='<div class="tr"><span>جمع اقلام</span><b>'+U.money(t.sub)+'</b></div>'
+(c?'<div class="tr"><span>تخفیف همکاری ('+U.pct(c.disc)+')</span><b style="color:var(--acc2)">−'+U.fmt(t.auto)+'</b></div>':'')
+'<div class="tr" data-perm="discount"><span>تخفیف نقدی</span><input class="in money" id="pdisc" value="'+(P.disc?U.fmt(P.disc):'')+'" placeholder="۰"></div>'
+'<div class="tr"><span>مالیات ('+U.num(S.state.settings.vat)+'٪)</span><b>'+U.fmt(t.vat)+'</b></div>'
+'<div class="tr gr"><span>قابل پرداخت</span><b>'+U.money(t.total)+'</b></div>';
UI.money(el);
const d=U.$('#pdisc',el);
if(d)d.addEventListener('input',e=>{P.disc=U.pi(e.target.value);totals(root);extra(root);
const n=U.$('#pdisc',root);if(n){n.focus();try{n.setSelectionRange(n.value.length,n.value.length)}catch(x){}}});
subState(root);creditNote(root)};
const creditNote=root=>{const n=U.$('#pextra .note',root);if(!n||P.cmode!=='credit')return;
const c=cu(),t=tot();
if(!c){n.className='note bad';n.textContent='فروش نسیه فقط برای همکاران ثبت‌شده ممکن است.';return}
const a=c.debt+t.total,ov=a>c.limit;
n.className='note '+(ov?'bad':'good');
n.innerHTML='مانده پس از فروش: <b>'+U.money(a)+'</b> از سقف '+U.money(c.limit)+(ov?' — سقف کافی نیست!':'')};
const subState=root=>{const b=U.$('#submit',root);if(!b)return;
b.disabled=!P.cart.length||over()||short();
b.title=!P.cart.length?'سبد خالی است':over()?'سقف اعتبار کافی نیست':short()?'دریافتی کمتر از مبلغ فاکتور':''};
const extra=root=>{const el=U.$('#pextra',root);if(!el)return;
if(P.pay==='card'){el.innerHTML='';subState(root);return}
if(P.pay==='cash'){const t=tot(),ch=(P.recv||0)-t.total;
el.innerHTML='<div class="pbox"><div class="fld" style="margin:0"><label>دریافتی از مشتری (تومان)</label>'
+'<input class="in money" id="recv" value="'+(P.recv?U.fmt(P.recv):'')+'" placeholder="'+U.fmt(t.total)+'"></div>'
+'<div class="note '+(P.recv&&ch<0?'bad':'good')+'" id="chg">'+(P.recv?(ch>=0?'باقیمانده به مشتری: '+U.money(ch):'کسری دریافتی: '+U.money(-ch)):'خالی = دریافت دقیق مبلغ فاکتور')+'</div></div>';
UI.money(el);
U.$('#recv',el).addEventListener('input',e=>{P.recv=U.pi(e.target.value);
const c=(P.recv||0)-tot().total,b=U.$('#chg',el);
b.className='note '+(P.recv&&c<0?'bad':'good');
b.textContent=P.recv?(c>=0?'باقیمانده به مشتری: '+U.money(c):'کسری دریافتی: '+U.money(-c)):'خالی = دریافت دقیق مبلغ فاکتور';
subState(root)});
subState(root);return}
const today=U.dateInput(Date.now());
el.innerHTML='<div class="pbox"><div class="seg" id="cm" style="align-self:flex-start">'
+'<button class="'+(P.cmode==='check'?'on':'')+'" data-m="check">چک صیادی</button>'
+'<button class="'+(P.cmode==='credit'?'on':'')+'" data-m="credit">نسیه</button></div>'
+(P.cmode==='check'?'<div class="grid2">'
+'<div class="fld full"><label>شناسه صیادی ۱۶ رقمی</label><input class="in say" id="say" maxlength="16" value="'+U.esc(P.check.sayadi)+'"><span class="xs fa" id="sayc">'+U.num(P.check.sayadi.length)+'/۱۶</span></div>'
+'<div class="fld"><label>بانک</label><select class="sel" id="bank">'+['ملت','صادرات','تجارت','پاسارگاد','سامان','ملی','سپه'].map(b=>'<option '+(P.check.bank===b?'selected':'')+'>'+b+'</option>').join('')+'</select></div>'
+'<div class="fld"><label>سررسید</label><input class="in" type="date" id="due" min="'+today+'" value="'+(P.check.due||U.dateInput(U.addDays(Date.now(),30)))+'"><span class="xs" style="color:var(--acc2)" id="duep"></span></div>'
+'<div class="fld full"><label>صاحب حساب</label><input class="in" id="drawer" value="'+U.esc(P.check.drawer||(cu()?cu().name:''))+'"></div></div>'
:'<div class="note"></div>')+'</div>';
if(!P.check.due)P.check.due=U.dateInput(U.addDays(Date.now(),30));
U.$$('#cm button',el).forEach(b=>b.addEventListener('click',()=>{P.cmode=b.dataset.m;extra(root)}));
if(P.cmode==='check'){
const dp=()=>{const t=U.fromDate(U.$('#due',el).value);U.$('#duep',el).textContent=t?'≡ '+U.jalali(t):''};
U.$('#say',el).addEventListener('input',e=>{P.check.sayadi=U.toEn(e.target.value).replace(/\D/g,'').slice(0,16);e.target.value=P.check.sayadi;
const c=U.$('#sayc',el);c.textContent=U.num(P.check.sayadi.length)+'/۱۶';c.style.color=P.check.sayadi.length===16?'var(--acc2)':''});
U.$('#bank',el).addEventListener('change',e=>{P.check.bank=e.target.value});
U.$('#due',el).addEventListener('change',e=>{P.check.due=e.target.value;dp()});
U.$('#drawer',el).addEventListener('input',e=>{P.check.drawer=e.target.value});
dp();
}else creditNote(root);
subState(root)};
const bind=root=>{const q=U.$('#pq',root);
q.addEventListener('input',()=>{P.q=q.value;P.act=0;grid(root)});
q.addEventListener('keydown',e=>{
if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();e.stopPropagation();V.pos.move(e.key==='ArrowDown'?1:-1,true)}
else if(e.key==='Enter'){e.preventDefault();add(root,P.act,U.$('.pcard[data-i="'+P.act+'"]',root))}
else if(e.key==='Escape'){e.stopPropagation();if(q.value){q.value='';P.q='';grid(root)}else q.blur()}});
U.$('#psort',root).addEventListener('change',e=>{P.sort=e.target.value;grid(root)});
U.$('#pnote',root).addEventListener('input',e=>{P.note=e.target.value});
U.$('#cadd',root).addEventListener('click',()=>M().customer());
U.$$('#tier button',root).forEach(b=>b.addEventListener('click',()=>setTier(root,b.dataset.t)));
U.$$('#pay button',root).forEach(b=>b.addEventListener('click',()=>{P.pay=b.dataset.p;
U.$$('#pay button',root).forEach(x=>x.classList.toggle('on',x===b));extra(root);TY.snd.play('click')}));
const setTab=t=>{P.tab=t;U.$('.pos',root).dataset.t=t;U.$$('#ptabs button',root).forEach(x=>x.classList.toggle('on',x.dataset.tab===t));cbar(root);window.scrollTo({top:0,behavior:'smooth'})};
U.$$('#ptabs button',root).forEach(b=>b.addEventListener('click',()=>setTab(b.dataset.tab)));
document.getElementById('pcbar').addEventListener('click',()=>{TY.snd.play('click');setTab('c')});
U.$('#pcust',root).addEventListener('change',e=>{P.cust=e.target.value;
if(P.cust!=='walkin'&&S.can('discount'))P.tier='trade';
if(P.cust==='walkin')P.tier='retail';
P.cart.forEach(l=>{const p=S.prod(l.pid);if(p)l.price=S.price(p,P.tier,l.unit)});
U.$$('#tier button',root).forEach(x=>x.classList.toggle('on',x.dataset.t===P.tier));
grid(root);cart(root);extra(root)});
U.$('#clear',root).addEventListener('click',()=>V.pos.clear());
U.$('#park',root).addEventListener('click',()=>{
if(!P.cart.length){UI.toast('سبدی برای پارک نیست.','warn');return}
const snap={id:U.uid('pk'),ts:Date.now(),cust:P.cust,tier:P.tier,disc:P.disc,cart:JSON.parse(JSON.stringify(P.cart))};
P.cart=[];P.disc=0;
S.commit(st=>st.parked.push(snap),{msg:'سبد پارک شد.',sound:'click'})});
U.$('#submit',root).addEventListener('click',()=>V.pos.submit())};
const setTier=(root,t)=>{
if(t==='trade'&&!S.can('discount')){UI.toast('مجوز نرخ همکار ندارید.','error');TY.snd.play('error');return}
P.tier=t;
P.cart.forEach(l=>{const p=S.prod(l.pid);if(p)l.price=S.price(p,t,l.unit)});
U.$$('#tier button',root).forEach(x=>x.classList.toggle('on',x.dataset.t===t));
grid(root);cart(root);TY.snd.play('click')};
V.pos.toggleTier=()=>setTier(U.$('#page'),P.tier==='trade'?'retail':'trade');
V.pos.focusSearch=()=>{const q=U.$('#pq');if(q){q.focus();q.select()}};
V.pos.move=(d,vert)=>{const g=U.$('#pgrid');if(!g)return;const cs=U.$$('.pcard',g);if(!cs.length)return;
let cols=1;
if(vert){const t=cs[0].offsetTop;cols=cs.filter(c=>c.offsetTop===t).length||1}
P.act=U.clamp(P.act+d*(vert?cols:1),0,cs.length-1);
cs.forEach((c,i)=>c.classList.toggle('on',i===P.act));
cs[P.act].scrollIntoView({block:'nearest'})};
V.pos.addActive=()=>add(U.$('#page'),P.act,U.$('.pcard[data-i="'+P.act+'"]'));
V.pos.clear=()=>{if(!P.cart.length)return;
const b=JSON.parse(JSON.stringify({cart:P.cart,disc:P.disc,note:P.note,recv:P.recv}));
P.cart=[];P.disc=0;P.note='';P.recv=0;
const root=U.$('#page');cart(root);extra(root);
const n=U.$('#pnote',root);if(n)n.value='';
UI.toast('سبد خالی شد.','info',{label:'بازگردانی',fn:()=>{Object.assign(P,b);TY.app.refresh()}});
TY.snd.play('click')};
V.pos.submit=()=>{const root=U.$('#page');
if(!P.cart.length){UI.toast('سبد خالی است.','warn');TY.snd.play('error');return}
for(const l of P.cart){const p=S.prod(l.pid);
if(!p||l.qty>S.avail(p,l.unit)+.001){UI.toast('مقدار یکی از اقلام بیش از موجودی است.','error');TY.snd.play('error');cart(root);return}}
const t=tot(),c=cu(),payment=P.pay==='check'?(P.cmode==='credit'?'credit':'check'):P.pay;
let cd=null,cid=null;
if(payment==='credit'){
if(!c){UI.toast('نسیه فقط برای همکار ثبت‌شده.','error');TY.snd.play('error');return}
if(c.debt+t.total>c.limit){UI.toast('سقف اعتبار «'+c.name+'» کافی نیست.','error');TY.snd.play('error');return}}
if(payment==='cash'&&P.recv>0&&P.recv<t.total){UI.toast('دریافتی کمتر از مبلغ فاکتور است.','error');TY.snd.play('error');return}
if(payment==='check'){
const sayEl=U.$('#say',root),dueEl=U.$('#due',root),drEl=U.$('#drawer',root);
const say=P.check.sayadi,due=U.fromDate(P.check.due||(dueEl?dueEl.value:'')),dr=((P.check.drawer||(drEl?drEl.value:''))||'').trim();
if(say.length!==16){UI.toast('شناسه صیادی باید ۱۶ رقم باشد.','error');if(sayEl)sayEl.focus();TY.snd.play('error');return}
if(!due||U.dueDiff(due)<0){UI.toast('سررسید باید امروز یا آینده باشد.','error');return}
if(!dr){UI.toast('نام صاحب حساب الزامی است.','error');if(drEl)drEl.focus();return}
cid=U.uid('ch');cd={sayadi:say,bank:P.check.bank,due,drawer:dr}}
const recv=payment==='cash'?(P.recv||t.total):null;
const inv={id:U.uid('inv'),no:S.no(),ts:Date.now(),customerId:P.cust,customerName:c?c.name:'مشتری حضوری',tier:P.tier,
lines:P.cart.map(l=>{const p=S.prod(l.pid);return{pid:p.id,catId:p.cat,name:p.name,size:p.size,unit:l.unit,qty:l.qty,baseQty:S.base(p,l.qty,l.unit),price:l.price,cost:p.cost}}),
sub:t.sub,autoDisc:t.auto,disc:t.disc,vat:t.vat,total:t.total,
profit:Math.round(U.sum(P.cart,l=>{const p=S.prod(l.pid);return l.price*l.qty-p.cost*S.base(p,l.qty,l.unit)})-t.auto-t.disc),
payment,status:'final',checkId:cid,checkData:cd,note:P.note.trim(),received:recv,change:recv!=null?recv-t.total:null};
P.cart=[];P.disc=0;P.note='';P.recv=0;P.check={sayadi:'',bank:'ملت',due:'',drawer:''};
if(S.commit(st=>S.apply(st,inv),{sound:'ok'})){UI.toast('فاکتور '+inv.no+' ثبت شد.','ok');TY.pr.open('invoice',inv)}};
/* ---------- انبار ---------- */
const W=TY.wh={q:'',cat:'all',low:false,sk:'code',sd:1,sel:new Set(),view:'all'};
const filt=()=>{let l=S.state.products.filter(p=>(W.cat==='all'||p.cat===W.cat)&&(!W.low||p.stock<p.min));
if(W.q){const q=U.norm(U.toEn(W.q));l=l.filter(p=>U.match(p.name+' '+p.brand+' '+p.code+' '+p.size, q))}
const val=p=>W.sk==='name'?p.name:W.sk==='cat'?(S.cat(p.cat)?S.cat(p.cat).name:''):W.sk==='margin'?(p.retail-p.cost)/Math.max(1,p.cost):p[W.sk];
return l.slice().sort((a,b)=>{const x=val(a),y=val(b);return(typeof x==='string'?x.localeCompare(y,'fa'):x-y)*W.sd})};
const table=root=>{const body=U.$('#wbody',root);if(!body)return;const l=filt();
W.sel.forEach(id=>{if(!S.prod(id))W.sel.delete(id)});
const th=(k,t,pm)=>'<th class="srt" data-s="'+k+'"'+(pm?' data-perm="'+pm+'"':'')+'>'+t+' '+(W.sk===k?(W.sd===1?'▲':'▼'):'↕')+'</th>';
U.$('#whead',root).innerHTML='<tr><th style="width:34px"><input type="checkbox" id="wall" '+(l.length&&l.every(p=>W.sel.has(p.id))?'checked':'')+'></th>'
+th('code','کد')+th('name','کالا و برند')+'<th>سایز</th>'+th('cat','گروه')+th('stock','موجودی')+th('trade','همکار','trade')+th('retail','آزاد')+th('margin','سود','cost')+'<th>عملیات</th></tr>';
const mob=matchMedia('(max-width:700px)').matches;
const acts=p=>'<div class="acts">'+(S.can('stock')?'<button class="ib s" data-adj="'+p.id+'" title="ورود/خروج" aria-label="ورود/خروج">'+U.icon('box',15)+'</button>':'')
+(S.can('catalog')?'<button class="ib s" data-ed="'+p.id+'" aria-label="ویرایش">'+U.icon('pen',15)+'</button><button class="ib s dan" data-del="'+p.id+'" aria-label="حذف">'+U.icon('trash',15)+'</button>':'')+'</div>';
/* موبایل: هر کالا یک کارت خوانا (بدون اسکرول افقی)؛ همان data-attributeها پس همهٔ دکمه‌ها و صفحه‌بندی کار می‌کنند */
const card=p=>{const c=S.cat(p.cat),m=Math.round((p.retail-p.cost)/Math.max(1,p.cost)*100);
return '<tr class="cl wcr" data-r="'+p.id+'"><td colspan="10"><div class="wc"><div class="wc1"><input type="checkbox" data-sel="'+p.id+'" '+(W.sel.has(p.id)?'checked':'')+' aria-label="انتخاب">'
+'<div class="wn">'+U.esc(p.name)+'<small>'+U.esc(p.brand||'')+(p.loc?' · '+U.esc(p.loc):'')+'</small></div><div class="wst">'+U.stBg(p)+(p.branch?'<div class="fa xs">≈ '+U.num1(p.stock*p.branch)+' متر</div>':'')+'</div></div>'
+'<div class="wc2"><span class="mono">'+U.esc(p.code)+'</span>'+(p.size?'<span class="bg">'+U.esc(p.size)+'</span>':'')+'<span class="bg"><i class="dot" style="background:'+U.tone(c?c.tone:0)+'"></i>'+U.esc(c?c.name:'')+'</span></div>'
+'<div class="wc3"><div data-perm="trade"><small>همکار</small><b>'+U.fmt(p.trade)+'</b></div><div><small>آزاد</small><b>'+U.fmt(p.retail)+'</b></div><div data-perm="cost"><small>سود</small><span class="bg '+(m>=25?'ok':'')+'">'+U.pct(m)+'</span></div><div class="wc4">'+acts(p)+'</div></div></div></td></tr>'};
body.innerHTML=l.map(p=>{if(mob)return card(p);const c=S.cat(p.cat),m=Math.round((p.retail-p.cost)/Math.max(1,p.cost)*100);
return '<tr class="cl" data-r="'+p.id+'"><td><input type="checkbox" data-sel="'+p.id+'" '+(W.sel.has(p.id)?'checked':'')+'></td>'
+'<td><span class="mono">'+U.esc(p.code)+'</span></td>'
+'<td><div class="wn">'+U.esc(p.name)+'<small>'+U.esc(p.brand||'')+' · '+U.esc(p.loc||'')+'</small></div></td>'
+'<td class="nw">'+U.esc(p.size||'—')+'</td>'
+'<td><span class="bg"><i class="dot" style="background:'+U.tone(c?c.tone:0)+'"></i>'+U.esc(c?c.name:'')+'</span></td>'
+'<td>'+U.stBg(p)+(p.branch?'<div class="fa xs">≈ '+U.num1(p.stock*p.branch)+' متر</div>':'')+'</td>'
+'<td class="m" data-perm="trade">'+U.fmt(p.trade)+'</td><td class="m">'+U.fmt(p.retail)+'</td>'
+'<td data-perm="cost"><span class="bg '+(m>=25?'ok':'')+'">'+U.pct(m)+'</span></td>'
+'<td><div class="acts">'+(S.can('stock')?'<button class="ib s" data-adj="'+p.id+'" title="ورود/خروج">'+U.icon('box',13)+'</button>':'')
+(S.can('catalog')?'<button class="ib s" data-ed="'+p.id+'">'+U.icon('pen',13)+'</button><button class="ib s dan" data-del="'+p.id+'">'+U.icon('trash',13)+'</button>':'')
+'</div></td></tr>'}).join('')
||'<tr><td colspan="10"><div class="empty"><div style="width:210px">'+art('empty')+'</div><b>کالایی مطابق فیلتر نیست</b></div></td></tr>';
TY.pg.attach(body,'ware');U.$('#wfoot',root).innerHTML='<span>'+U.num(l.length)+' قلم</span><span data-perm="cost">ارزش: <b style="color:var(--acc2)">'+U.money(U.sum(l,p=>p.stock*p.cost))+'</b></span>';
const bk=U.$('#wbulk',root);
bk.innerHTML=W.sel.size?'<div class="bulk">'+U.icon('check',14)+' '+U.num(W.sel.size)+' قلم انتخاب شده '
+(S.can('catalog')?'<button class="btn dan s" id="bdel">حذف</button>':'')+'<button class="btn gh s" id="bclr">لغو</button></div>':'';
const bd=U.$('#bdel',root);if(bd)bd.addEventListener('click',()=>M().delProducts(Array.from(W.sel)));
const bc=U.$('#bclr',root);if(bc)bc.addEventListener('click',()=>{W.sel.clear();table(root)});
U.$('#wall',root).addEventListener('change',e=>{l.forEach(p=>e.target.checked?W.sel.add(p.id):W.sel.delete(p.id));table(root)});
U.$$('[data-sel]',body).forEach(c=>c.addEventListener('click',e=>{e.stopPropagation();
if(c.checked)W.sel.add(c.dataset.sel);else W.sel.delete(c.dataset.sel);table(root)}));
U.$$('[data-s]',root).forEach(h=>h.addEventListener('click',()=>{const k=h.dataset.s;
if(W.sk===k)W.sd*=-1;else{W.sk=k;W.sd=1}table(root)}));
U.$$('[data-r]',body).forEach(tr=>tr.addEventListener('click',e=>{if(e.target.closest('button,input'))return;M().productDrawer(S.prod(tr.dataset.r))}));
U.$$('[data-adj]',body).forEach(b=>b.addEventListener('click',()=>M().adjust(S.prod(b.dataset.adj))));
U.$$('[data-ed]',body).forEach(b=>b.addEventListener('click',()=>M().product(S.prod(b.dataset.ed))));
U.$$('[data-del]',body).forEach(b=>b.addEventListener('click',()=>M().delProducts([b.dataset.del])))};
V.warehouse={render(root){TY.app._charts=null;const vs=S.state.views;
if(W._mq)W._mq.removeEventListener('change',W._mqf);W._mq=matchMedia('(max-width:700px)');W._mqf=()=>{if(TY.app.cur==='warehouse'&&U.$('#wbody'))table(U.$('#page'))};W._mq.addEventListener('change',W._mqf);
root.innerHTML='<div class="hd"><div><h2>انبار مرکزی</h2><div class="sub">موجودی، گردش کالا و نرخ‌گذاری دوگانه</div></div>'
+'<div class="ha"><button class="btn" id="wcat">'+U.icon('tag',15)+' دسته‌ها</button>'
+'<button class="btn" id="wcsv">'+U.icon('down',15)+' CSV</button>'
+'<button class="btn" id="wpr">'+U.icon('print',15)+' چاپ انبار</button>'
+(S.can('catalog')?'<button class="btn pri" id="wnew">'+U.icon('plus',16)+' کالای جدید</button>':'')+'</div></div>'
+'<div class="strip">'+art('tee')+'</div>'
+'<div class="card"><div class="ptb">'
+'<div class="sb">'+U.icon('search',16)+'<input class="in" id="wq" placeholder="جستجوی کالا، برند، کد…" value="'+U.esc(W.q)+'"></div>'
+'<select class="sel" id="wfcat" style="width:160px"><option value="all">همه گروه‌ها</option>'
+S.state.categories.map(c=>'<option value="'+c.id+'" '+(W.cat===c.id?'selected':'')+'>'+U.esc(c.name)+'</option>').join('')+'</select>'
+'<select class="sel" id="wview" style="width:150px"><option value="all">نمای ذخیره‌شده…</option>'
+vs.map(v=>'<option value="'+v.id+'" '+(W.view===v.id?'selected':'')+'>'+U.esc(v.name)+'</option>').join('')+'</select>'
+'<button class="ib" id="wsave" title="ذخیره نما">'+U.icon('save',15)+'</button>'
+'<button class="chip '+(W.low?'on':'')+'" id="wlow">'+U.icon('alert',14)+' فقط کسری</button></div>'
+'<div id="wbulk"></div><div class="tw" style="max-height:calc(100vh - 380px)"><table class="tb"><thead id="whead"></thead><tbody id="wbody"></tbody></table></div>'
+'<div class="tf" id="wfoot"></div></div>';
table(root);
const q=U.$('#wq',root);
q.addEventListener('input',U.debounce(()=>{W.q=q.value;W.view='all';table(root)},120));
q.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();q.value='';W.q='';table(root)}});
U.$('#wfcat',root).addEventListener('change',e=>{W.cat=e.target.value;W.view='all';table(root)});
U.$('#wlow',root).addEventListener('click',()=>{W.low=!W.low;W.view='all';TY.app.refresh()});
U.$('#wview',root).addEventListener('change',e=>{const v=vs.find(x=>x.id===e.target.value);
if(v){W.q=v.q;W.cat=v.cat;W.low=v.low;W.sk=v.sk;W.sd=v.sd;W.view=v.id;W.sel.clear();TY.app.refresh()}else W.view='all'});
U.$('#wsave',root).addEventListener('click',()=>M().saveView(W));
U.$('#wcat',root).addEventListener('click',()=>TY.app.go('categories'));
U.$('#wpr',root).addEventListener('click',()=>TY.pr.open('inventory',null));
const wn=U.$('#wnew',root);if(wn)wn.addEventListener('click',()=>M().product());
U.$('#wcsv',root).addEventListener('click',()=>{
const cs=S.can('cost'),tr=S.can('trade'),rows=[['کد','کالا','برند','سایز','گروه','واحد','موجودی','حداقل'].concat(cs?['خرید']:[],tr?['همکار']:[],['آزاد','محل'])];
filt().forEach(p=>rows.push([p.code,p.name,p.brand,p.size,S.cat(p.cat)?S.cat(p.cat).name:'',p.unit,p.stock,p.min].concat(cs?[p.cost]:[],tr?[p.trade]:[],[p.retail,p.loc])));
U.download('warehouse-'+U.dateInput(Date.now())+'.csv','\uFEFF'+rows.map(r=>r.map(x=>'"'+String(x==null?'':x).replace(/"/g,'""')+'"').join(',')).join('\n'),'text/csv');
UI.toast('خروجی CSV دانلود شد.','ok')})}};
})();